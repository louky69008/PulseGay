import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { handlePulse } from "../src/product/lib/pulse.ts";
import { isProfileRoom, isThemedRoom } from "../src/product/lib/rooms.ts";
import { searchChills } from "../src/product/lib/catalog.ts";

function fixture(t) {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");t.after(()=>sql.close());
  const dir=new URL("../drizzle/",import.meta.url);
  for(const file of readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(new URL(file,dir),"utf8"));
  function prepare(query,args=[]) {
    if(args.length>100)throw new Error("Budget D1");
    const stmt=sql.prepare(query),params=/\?\d/.test(query)?[Object.fromEntries(args.map((v,i)=>[`?${i+1}`,v]))]:args;
    const execute=()=>({meta:{changes:Number(stmt.run(...params).changes)}});
    return {bind:(...v)=>prepare(query,v),first:async()=>stmt.get(...params)??null,all:async()=>({results:stmt.all(...params)}),run:async()=>execute(),execute};
  }
  const db={prepare,batch:async(statements)=>{sql.exec("BEGIN");try{const r=statements.map(s=>s.execute());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}}};
  const add=(id)=>sql.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at) VALUES(?,?,?,?,?,?)").run(id,`Salon ${id}`,"1990-01-01","Paris","","ok");
  for(const id of ["a","b","c","host"])add(id);
  const tier=(id,tier)=>sql.prepare("UPDATE members SET subscription_tier=?,subscription_until=? WHERE id=?").run(tier,new Date(Date.now()+86_400_000).toISOString(),id);
  const call=async(id,body,suffix="")=>{
    const origin="https://pulsegay.test";
    const response=await handlePulse(new Request(origin+"/api/pulse"+suffix,body?{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)}:{}),db,id,async()=>"test");
    return [response.status,await response.json()];
  };
  const join=(id,room="trans-trav")=>call(id,{action:"room",room,visible:true,consent:true});
  const listing=(kind="host",extra={})=>call("host",{action:"create",listing_kind:kind,title:"Annonce soirée test",description:"Soirée entre adultes consentants.",category:"soiree",city:"Paris",district:"Centre",starts_at:"2099-02-01T18:00:00.000Z",capacity:2,address:kind==="host"?"12 rue privée test":"",...extra});
  return {sql,db,add,tier,call,join,listing};
}

test("salons : identifiants autorisés et pas de classement automatique par identité",async(t)=>{
  const f=fixture(t);
  assert.equal(isProfileRoom("general"),true);assert.equal(isThemedRoom("general"),false);assert.equal(isThemedRoom("trans-trav"),true);assert.equal(isProfileRoom("invalide"),false);
  f.sql.prepare("UPDATE members SET identity='trans',identity_consent_at='ok' WHERE id='b'").run();
  assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members,[]);
  assert.deepEqual((await f.call("b"))[1].account.rooms,[]);
  assert.equal((await f.call("a",undefined,"?room=invalide"))[0],422);
});

test("salons : inscription volontaire et retrait uniquement sur son propre profil",async(t)=>{
  const f=fixture(t);
  assert.equal((await f.call("b",{action:"room",room:"trans-trav",visible:true}))[0],422);
  assert.equal((await f.call("b",{action:"room",room:"general",visible:true,consent:true}))[0],422);
  assert.equal((await f.join("b"))[0],200);
  assert.equal((await f.join("b"))[0],200);
  assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members.map(m=>m.id),["b"]);
  assert.deepEqual((await f.call("a",undefined,"?room=pompeurs"))[1].members,[]);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM member_rooms WHERE member_id='b'").get().n,1);
  await f.call("a",{action:"room",room:"trans-trav",visible:false,member_id:"b"});
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM member_rooms WHERE member_id='b'").get().n,1);
  await f.call("b",{action:"room",room:"trans-trav",visible:false});
  assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members,[]);
});

test("salons supplémentaires : rejoindre les deux thèmes ne retire ni ne duplique le profil général",async(t)=>{
  const f=fixture(t);
  const ids=(data)=>data.members.map(member=>member.id).sort();
  for(const tier of ["free","plus","gold"]) {
    f.tier("a",tier);
    const baseline=(await f.call("a",undefined,"?room=general"))[1];
    const original=baseline.members.find(member=>member.id==="b");
    assert.ok(original);
    await f.join("b","trans-trav");await f.join("b","pompeurs");await f.join("b","trans-trav");
    const general=(await f.call("a",undefined,"?room=general"))[1];
    assert.deepEqual(ids(general),ids(baseline));
    assert.equal(general.members.filter(member=>member.id==="b").length,1);
    for(const room of ["trans-trav","pompeurs"]) {
      const themed=(await f.call("a",undefined,"?room="+room))[1];
      assert.deepEqual(ids(themed),["b"]);
      for(const key of ["id","pseudo","city","age","bio","photo"]) assert.equal(themed.members[0][key],original[key]);
    }
    await f.call("b",{action:"room",room:"trans-trav",visible:false});
    assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members,[]);
    assert.deepEqual(ids((await f.call("a",undefined,"?room=pompeurs"))[1]),["b"]);
    assert.deepEqual(ids((await f.call("a",undefined,"?room=general"))[1]),ids(baseline));
    await f.call("b",{action:"room",room:"pompeurs",visible:false});
    assert.deepEqual(ids((await f.call("a"))[1]),ids(baseline));
    assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM members").get().n,4);
    assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM member_rooms WHERE member_id='b'").get().n,0);
  }
});

test("profil commun : modification partagée entre salons, likes et conversation conservés après retrait",async(t)=>{
  const f=fixture(t);await f.join("b","trans-trav");await f.join("b","pompeurs");
  assert.equal((await f.call("b",{action:"profile",pseudo:"Profil commun",city:"Lyon",bio:"Une seule biographie"}))[0],200);
  for(const room of ["general","trans-trav","pompeurs"]) {
    const member=(await f.call("a",undefined,"?room="+room))[1].members.find(member=>member.id==="b");
    assert.ok(member);assert.equal(member.pseudo,"Profil commun");assert.equal(member.city,"Lyon");assert.equal(member.bio,"Une seule biographie");
  }
  await f.call("a",{action:"like",id:"b",liked:true});await f.call("b",{action:"like",id:"a",liked:true});
  const [sent,message]=await f.call("a",{action:"send-match",id:"b",body:"Même discussion privée"});assert.equal(sent,200);
  for(const room of ["trans-trav","pompeurs"])await f.call("b",{action:"room",room,visible:false});
  for(const room of ["general","trans-trav","pompeurs"]) {
    const data=(await f.call("a",undefined,"?room="+room))[1];
    assert.equal(data.matches.filter(match=>match.id==="b").length,1);
  }
  const messages=(await f.call("b",undefined,"?match=a"))[1].messages;
  assert.equal(messages.length,1);assert.equal(messages[0].id,message.messageId);assert.equal(messages[0].body,"Même discussion privée");
  const general=(await f.call("a",undefined,"?room=general"))[1].members.find(member=>member.id==="b");
  assert.ok(general);assert.equal(general.liked,true);
});

test("profils aimés : indépendants du salon et retirables sans match pour chaque formule", async (t) => {
  const f = fixture(t);
  await f.join("c", "trans-trav");
  for (const tier of ["free", "plus", "gold"]) {
    f.tier("a", tier);
    assert.equal((await f.call("a", { action: "like", id: "b", liked: true }))[0], 200);
    for (const room of ["general", "trans-trav", "pompeurs"]) {
      const [status, data] = await f.call("a", undefined, "?room=" + room);
      assert.equal(status, 200);
      assert.deepEqual(data.likedMembers.map(member => member.id), ["b"]);
      assert.equal(data.likedMembers[0].liked, true);
      assert.deepEqual(data.matches, []);
      if (room !== "general") assert.equal(data.members.some(member => member.id === "b"), false);
    }
    await f.join("b");
    await f.call("b", { action: "room", room: "trans-trav", visible: false });
    assert.deepEqual((await f.call("a", undefined, "?room=trans-trav"))[1].likedMembers.map(member => member.id), ["b"]);
    assert.equal((await f.call("a", { action: "like", id: "b", liked: false }))[0], 200);
    assert.deepEqual((await f.call("a", undefined, "?room=trans-trav"))[1].likedMembers, []);
    assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM likes WHERE author_id='a'").get().n, 0);
  }
});

test("profils aimés : le quota de découverte ne cache pas un like existant", async (t) => {
  const f = fixture(t);
  for (let i = 0; i < 55; i++) f.add(`active-${i}`);
  f.sql.prepare("UPDATE members SET last_seen_at=? WHERE id<>'b'").run(new Date().toISOString());
  await f.call("a", { action: "like", id: "b", liked: true });
  const [, data] = await f.call("a", undefined, "?room=general");
  assert.equal(data.members.length, 50);
  assert.equal(data.members.some(member => member.id === "b"), false);
  assert.deepEqual(data.likedMembers.map(member => member.id), ["b"]);
});

test("profils aimés : consentement, majorité, incognito et présence masquée respectés", async (t) => {
  const f = fixture(t);
  await f.call("a", { action: "like", id: "b", liked: true });
  const liked = async () => (await f.call("a", undefined, "?room=pompeurs"))[1].likedMembers;
  for (const [birthdate, consent] of [["2015-01-01", "ok"], ["invalide", "ok"], ["1990-01-01", ""]]) {
    f.sql.prepare("UPDATE members SET birthdate=?,consent_at=? WHERE id='b'").run(birthdate, consent);
    assert.deepEqual(await liked(), []);
  }
  f.sql.prepare("UPDATE members SET birthdate='1990-01-01',consent_at='ok',show_age=0,hide_online=1,last_seen_at=? WHERE id='b'").run(new Date().toISOString());
  let members = await liked();
  assert.equal(members[0].age, null);
  assert.equal(members[0].online, false);
  assert.equal(members[0].recentlyActive, false);
  assert.equal(Object.hasOwn(members[0], "birthdate"), false);
  assert.equal(Object.hasOwn(members[0], "details"), false);
  f.tier("b", "plus");
  f.sql.prepare("UPDATE members SET incognito=1 WHERE id='b'").run();
  assert.deepEqual(await liked(), []);
  f.sql.prepare("UPDATE members SET subscription_until=? WHERE id='b'").run(new Date(Date.now() - 1_000).toISOString());
  members = await liked();
  assert.equal(members[0].id, "b");
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM likes WHERE author_id='a' AND target_id='b'").get().n, 1);
});

test("profils aimés : aucun accès après blocage dans un sens ou dans l’autre", async (t) => {
  const f = fixture(t);
  await f.call("a", { action: "like", id: "b", liked: true });
  for (const [author, target] of [["a", "b"], ["b", "a"]]) {
    f.sql.prepare("INSERT INTO blocks(author_id,target_id) VALUES(?,?)").run(author, target);
    assert.deepEqual((await f.call("a", undefined, "?room=general"))[1].likedMembers, []);
    f.sql.prepare("DELETE FROM blocks WHERE author_id=? AND target_id=?").run(author, target);
  }
});

test("premier profil : un salon valide permet l’accueil sans exposer de données", async (t) => {
  const f = fixture(t);
  await f.join("b");
  await f.listing();
  for (const suffix of ["", "?room=general", "?room=trans-trav", "?room=pompeurs"]) {
    const [status, data] = await f.call("nouveau", undefined, suffix);
    assert.equal(status, 200);
    assert.equal(data.account, null);
    for (const key of ["members", "likedMembers", "matches", "chills", "applications", "notifications"]) {
      assert.deepEqual(data[key], []);
    }
  }
  assert.equal((await f.call("nouveau", undefined, "?room=invalide"))[0], 422);
  assert.equal((await f.call(null, undefined, "?room=general"))[0], 401);
});

test("premier profil : paramètres sensibles et actions restent refusés avant inscription", async (t) => {
  const f = fixture(t);
  for (const suffix of ["?member=b", "?chat=discussion", "?match=b", "?export=1", "?room=general&member=b", "?room=trans-trav&q=Salon"]) {
    const [status, data] = await f.call("nouveau", undefined, suffix);
    assert.equal(status, 403);
    assert.deepEqual(Object.keys(data), ["error"]);
  }
  for (const body of [{ action: "like", id: "b", liked: true }, { action: "room", room: "trans-trav", visible: true, consent: true }]) {
    assert.equal((await f.call("nouveau", body, "?room=general"))[0], 403);
  }
  assert.equal((await f.call("nouveau", { action: "profile", pseudo: "Premier profil", birthdate: "1990-01-01", city: "Paris", bio: "", consent: true }, "?room=general"))[0], 200);
  const [status, data] = await f.call("nouveau", undefined, "?room=general");
  assert.equal(status, 200);
  assert.equal(data.account.pseudo, "Premier profil");
  assert.ok(data.members.length > 0);
});

test("salons : participation exportée uniquement pour soi et supprimée avec le compte",async(t)=>{
  const f=fixture(t);await f.join("b");
  assert.equal((await f.call("b",undefined,"?export=1"))[1].rooms[0].room,"trans-trav");
  const other=(await f.call("a",undefined,"?member=b"))[1].member;
  assert.equal(Object.hasOwn(other,"rooms"),false);
  await f.call("b",{action:"delete",confirm:"SUPPRIMER"});
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM member_rooms").get().n,0);
});


test("salons : majorité et consentement exigés pour entrer ou être visible",async(t)=>{
  const f=fixture(t);
  assert.equal((await f.call(null,undefined,"?room=trans-trav"))[0],401);
  await f.join("b");
  for(const [birthdate,consent] of [["2015-01-01","ok"],["invalide","ok"],["1990-01-01",""]]) {
    f.sql.prepare("UPDATE members SET birthdate=?,consent_at=? WHERE id='b'").run(birthdate,consent);
    assert.equal((await f.call("b",{action:"room",room:"pompeurs",visible:true,consent:true}))[0],403);
    assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members,[]);
  }
});

test("salons : blocage réciproque et incognito respectés dans chaque catégorie",async(t)=>{
  const f=fixture(t);await f.join("b");
  f.tier("b","plus");
  f.sql.prepare("UPDATE members SET incognito=1 WHERE id='b'").run();
  assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members,[]);
  f.sql.prepare("UPDATE members SET incognito=0 WHERE id='b'").run();
  await f.call("a",{action:"block",id:"b"});
  assert.deepEqual((await f.call("a",undefined,"?room=trans-trav"))[1].members,[]);
});

test("salons : sélection avant quota et droits Gratuit/Essentiel/Libre inchangés",async(t)=>{
  const f=fixture(t);
  for(let i=0;i<60;i++) {const id=`theme-${i}`;f.add(id);await f.join(id,"pompeurs");}
  for(const [tier,total] of [["free",50],["plus",60],["gold",60]]) {
    f.tier("a",tier);const [,data]=await f.call("a",undefined,"?room=pompeurs");
    assert.equal(data.members.length,total);
    assert.ok(data.members.every(m=>m.id.startsWith("theme-")));
    assert.equal((await f.call("a",undefined,"?room=pompeurs&filter=online"))[0],tier==="free"?403:200);
  }
});

test("salons : les mêmes likes réciproques ouvrent une discussion privée existante",async(t)=>{
  const f=fixture(t);await f.join("a");await f.join("b");
  assert.equal((await f.call("a",{action:"send-match",id:"b",body:"Bonjour"}))[0],404);
  await f.call("a",{action:"like",id:"b",liked:true});await f.call("b",{action:"like",id:"a",liked:true});
  assert.equal((await f.call("a",{action:"send-match",id:"b",body:"Bonjour"}))[0],200);
  assert.equal((await f.call("b",undefined,"?match=a"))[1].messages.length,1);
  assert.equal((await f.call("c",undefined,"?match=a"))[0],404);
});

test("After d’After : création d’une soirée et adresse uniquement après acceptation",async(t)=>{
  const f=fixture(t);const [status,event]=await f.listing();assert.equal(status,200);
  const listing=(await f.call("a"))[1].chills.find(c=>c.id===event.id);
  assert.equal(listing.listing_kind,"host");assert.equal(listing.address,undefined);
  await f.call("a",{action:"apply",id:event.id,note:"Je souhaite rejoindre."});
  const application=(await f.call("host"))[1].applications[0];
  assert.equal((await f.call("a"))[1].chills[0].address,undefined);
  await f.call("host",{action:"decide",id:application.id,status:"accepted"});
  assert.equal((await f.call("a"))[1].chills[0].address,"12 rue privée test");
  assert.equal((await f.call("b"))[1].chills[0].address,undefined);
  await f.call("host",{action:"cancel",id:event.id});
  assert.equal((await f.call("a"))[1].chills[0].address,undefined);
});

test("After d’After : annonce de recherche, propositions privées et aucune adresse",async(t)=>{
  const f=fixture(t);const [status,event]=await f.listing("looking");assert.equal(status,200);
  const listing=(await f.call("a"))[1].chills[0];assert.equal(listing.listing_kind,"looking");assert.equal(listing.address,undefined);
  await f.call("a",{action:"apply",id:event.id,note:"Je peux proposer une soirée."});
  const application=(await f.call("host"))[1].applications[0];
  assert.equal((await f.call("a",{action:"send",id:application.id,body:"Parlons en privé."}))[0],200);
  assert.equal((await f.call("host",undefined,"?chat="+application.id))[1].messages.length,1);
  assert.equal((await f.call("b",undefined,"?chat="+application.id))[0],404);
  await f.call("host",{action:"decide",id:application.id,status:"accepted"});
  for(const id of ["a","host","b"])assert.equal((await f.call(id))[1].chills[0].address,undefined);
  assert.equal((await f.listing("looking",{address:"Une adresse privée"}))[0],422);
  assert.equal((await f.listing("looking",{category:"sortie"}))[0],422);
  assert.equal((await f.listing("invalide"))[0],422);
});

test("recherche After d’After : blocages respectés et aucune adresse dans les résultats",async(t)=>{
  const f=fixture(t);await f.listing("host");await f.listing("looking");
  const listings=await searchChills(f.db,"a","","Paris","soiree");
  assert.equal(listings.length,2);assert.ok(listings.some(item=>item.listing_kind==="looking"));
  assert.ok(listings.every(item=>!Object.hasOwn(item,"address")));
  await f.call("a",{action:"block",id:"host"});
  assert.deepEqual(await searchChills(f.db,"a","","Paris","soiree"),[]);
});

test("migration : anciennes annonces conservées comme organisateurs sans auto-inscription salon",(t)=>{
  const sql=new DatabaseSync(":memory:");t.after(()=>sql.close());sql.exec("PRAGMA foreign_keys=ON");
  const dir=new URL("../drizzle/",import.meta.url);
  for(const file of readdirSync(dir).filter(f=>f.endsWith(".sql")&&f<"0026_").sort())sql.exec(readFileSync(new URL(file,dir),"utf8"));
  sql.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at) VALUES('host','Ancien hôte','1990-01-01','Paris','','ok')").run();
  sql.prepare("INSERT INTO chills(id,owner_id,title,description,category,city,district,starts_at,capacity) VALUES('legacy','host','Ancienne soirée','description','soiree','Paris','','2099-01-01',4)").run();
  sql.prepare("INSERT INTO meeting_places(chill_id,address) VALUES('legacy','Adresse privée historique')").run();
  sql.exec(readFileSync(new URL("0026_themed_rooms_after_listings.sql",dir),"utf8"));
  const row=sql.prepare("SELECT title,listing_kind FROM chills WHERE id='legacy'").get();
  assert.equal(row.title,"Ancienne soirée");assert.equal(row.listing_kind,"host");
  assert.equal(sql.prepare("SELECT address FROM meeting_places WHERE chill_id='legacy'").get().address,"Adresse privée historique");
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM member_rooms").get().n,0);
});
