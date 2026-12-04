import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { discoveryAdvertisements, discoverySlots, HOUSE_AD, safeAdvertisementUrl, rotateAdvertisements } from "../src/product/lib/advertisements.ts";
import { manageAdvertisements, uploadAdvertisementImage } from "../src/product/lib/advertisements-admin.ts";
import { advertisementImage } from "../src/product/lib/advertisement-image.ts";
import { handlePulse } from "../src/product/lib/pulse.ts";

const origin = "https://pulsegay.test";
const campaign = { action: "save", advertiser: "Entreprise test", title: "Une campagne test", description: "Annonce fictive des tests uniquement.", destination: "https://example.org/partenaire", active: false };
const request = (body, source = origin) => new Request(origin + "/api/admin/advertisements", body ? { method:"POST",headers:{origin:source,"content-type":"application/json"},body:JSON.stringify(body) } : {});
const webp = Uint8Array.from(Buffer.from("UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAdQmkrUqv+BiOh/AAA=", "base64"));

function fixture(t) {
  const sql = new DatabaseSync(":memory:"); t.after(() => sql.close()); sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) sql.exec(readFileSync(new URL(f,dir),"utf8"));
  function prepare(query,args=[]) {
    const stmt=sql.prepare(query); const params=/\?\d/.test(query)?[Object.fromEntries(args.map((v,i)=>[`?${i+1}`,v]))]:args;
    return {bind:(...v)=>prepare(query,v),first:async()=>stmt.get(...params)??null,all:async()=>({results:stmt.all(...params)}),run:async()=>({meta:{changes:Number(stmt.run(...params).changes)}})};
  }
  const db={prepare,batch:async(s)=>Promise.all(s.map((s)=>s.run()))};
  for(const [id,role,tier] of [["admin","admin","free"],["member","member","free"],["plus","member","plus"],["gold","member","gold"],["mod","moderator","free"]]) {
    sql.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,role,subscription_tier) VALUES(?,?,?,?,?,?,?,?)")
      .run(id,id,"1990-01-01","Paris","","ok",role,tier);
  }
  const manage=(body,id="admin",source=origin)=>manageAdvertisements(request(body,source),db,id);
  const image=(id,viewer)=>advertisementImage(new Request(origin+"/api/advertisements/image?id="+id),db,viewer);
  const upload=(id,viewer="admin",bytes=webp,type="image/webp")=>uploadAdvertisementImage(new Request(origin+"/api/admin/advertisements/image?id="+id,{method:"POST",headers:{origin,"content-type":type},body:bytes}),db,viewer);
  return {sql,db,manage,image,upload};
}

test("URL annonce : HTTPS uniquement, pas de code ni URL locale",()=>{
  assert.equal(safeAdvertisementUrl("https://example.org/offre"),"https://example.org/offre");
  for(const url of ["javascript:alert(1)","http://example.org","https://user:pass@example.org","https://127.0.0.1","https://2130706433","https://[::1]","https://serveur.local","//example.org","https://example.org/ x"]) assert.equal(safeAdvertisementUrl(url),null);
});

test("insertion espacée : aucun profil remplacé, aucune publicité présentée comme membre",()=>{
  const members=Array.from({length:40},(_,i)=>({id:`m${i}`}));
  const ads=Array.from({length:5},(_,i)=>({...HOUSE_AD,id:`ad${i}`}));
  const slots=discoverySlots(members,ads);
  assert.equal(slots.filter(s=>s.kind==="member").length,40);
  assert.equal(slots[8].kind,"advertisement");
  assert.equal(slots.filter(s=>s.kind==="advertisement").length,3);
  assert.equal(new Set(slots.map(s=>s.key)).size,slots.length);
  assert.deepEqual(discoverySlots([],ads),[]);
  assert.equal(discoverySlots(members.slice(0,3),ads).length,4);
  assert.equal(discoverySlots(members,[]).length,40);
});

test("rotation globale : toutes les campagnes peuvent occuper le premier emplacement sans profilage",()=>{
  const ads=Array.from({length:5},(_,i)=>({...HOUSE_AD,id:`ad${i}`}));
  for(let i=0;i<5;i++) {
    assert.equal(rotateAdvertisements(ads,i*15*60_000)[0].id,`ad${i}`);
    assert.equal(rotateAdvertisements(ads,i*15*60_000+1000)[0].id,`ad${i}`);
  }
  assert.deepEqual(rotateAdvertisements([],0),[]);
  assert.equal(ads[0].id,"ad0");
});

test("campagnes : aucun accès anonyme, membre ou modérateur",async(t)=>{
  const f=fixture(t);
  assert.equal((await f.manage(campaign,null)).status,401);
  for(const id of ["member","plus","gold","mod"]) assert.equal((await f.manage(campaign,id)).status,403);
  assert.equal((await f.manage(campaign,"admin","https://intrus.test")).status,400);
  assert.equal(f.sql.prepare("SELECT count(*) n FROM advertisements").get().n,0);
});

test("campagne créée en brouillon, puis activée, suspendue et modifiée",async(t)=>{
  const f=fixture(t);
  const created=await f.manage(campaign);assert.equal(created.status,201);const {id}=await created.json();
  assert.deepEqual(await discoveryAdvertisements(f.db,true),[HOUSE_AD]);
  assert.equal((await f.manage({action:"toggle",id,active:true})).status,200);
  assert.equal((await discoveryAdvertisements(f.db,true))[0].id,id);
  assert.deepEqual(await discoveryAdvertisements(f.db,false),[]);
  await f.manage({...campaign,id,active:true,title:"Campagne modifiée"});
  assert.equal((await discoveryAdvertisements(f.db,true))[0].title,"Campagne modifiée");
  await f.manage({action:"toggle",id,active:false});
  assert.deepEqual(await discoveryAdvertisements(f.db,true),[HOUSE_AD]);
});


test("dates : campagnes futures/expirées exclues, dates incohérentes refusées",async(t)=>{
  const f=fixture(t);
  const future=new Date(Date.now()+86_400_000).toISOString();
  const past=new Date(Date.now()-86_400_000).toISOString();
  assert.equal((await f.manage({...campaign,active:true,starts_at:future})).status,201);
  assert.equal((await f.manage({...campaign,active:true,ends_at:past})).status,201);
  assert.deepEqual(await discoveryAdvertisements(f.db,true),[HOUSE_AD]);
  assert.equal((await f.manage({...campaign,starts_at:future,ends_at:past})).status,422);
  assert.equal((await f.manage({...campaign,destination:"javascript:alert(1)"})).status,422);
});

test("visuels hébergés : accès membres gratuits, pas anonymes ni abonnés, campagne inactive cachée",async(t)=>{
  const f=fixture(t);const {id}=await(await f.manage({...campaign,active:true})).json();
  assert.equal((await f.upload(id)).status,200);
  const image=await f.image(id,"member");assert.equal(image.status,200);
  assert.equal(image.headers.get("content-type"),"image/webp");
  assert.equal(image.headers.get("cache-control"),"private, no-store");
  assert.equal((await f.image(id,null)).status,401);
  assert.equal((await f.image(id,"plus")).status,404);
  assert.equal((await f.image(id,"gold")).status,404);
  await f.manage({action:"toggle",id,active:false});
  assert.equal((await f.image(id,"member")).status,404);
  assert.equal((await f.image(id,"admin")).status,200);
});

test("visuels invalides ou upload non administrateur rejetés",async(t)=>{
  const f=fixture(t);const {id}=await(await f.manage(campaign)).json();
  assert.equal((await f.upload(id,"member")).status,403);
  assert.equal((await f.upload(id,"admin",new Uint8Array([1,2,3]))).status,422);
  assert.equal((await f.upload(id,"admin",new Uint8Array(300_001))).status,413);
  assert.equal((await f.upload(id,"admin",webp,"image/svg+xml")).status,415);
});

test("données publicitaires présentes uniquement pour Gratuit, retour après expiration",async(t)=>{
  const f=fixture(t);const {id}=await(await f.manage({...campaign,active:true})).json();
  const get=async(member)=>{const response=await handlePulse(new Request(origin+"/api/pulse"),f.db,member);assert.equal(response.status,200);return response.json();};
  assert.equal((await get("member")).advertisements[0].id,id);
  assert.deepEqual((await get("plus")).advertisements,[]);
  assert.deepEqual((await get("gold")).advertisements,[]);
  f.sql.prepare("UPDATE members SET subscription_tier='plus' WHERE id='member'").run();
  assert.deepEqual((await get("member")).advertisements,[]);
  f.sql.prepare("UPDATE members SET subscription_until='2000-01-01T00:00:00Z' WHERE id='member'").run();
  assert.equal((await get("member")).advertisements[0].id,id);
  // Les annonces ne consomment pas le quota de membres et ne sont pas dans les matchs.
  const data=await get("member");assert.equal(data.members.length,4);assert.equal(data.matches.length,0);
});
