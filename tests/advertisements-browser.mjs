// Test local : aucune navigation vers le site annonceur et aucun paiement.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";

const root=fileURLToPath(new URL("../",import.meta.url));
const base=process.env.PULSEGAY_TEST_URL??"http://127.0.0.1:5199";
assert.ok(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const dbPath=process.env.PULSEGAY_TEST_DB;
assert.ok(dbPath&&path.resolve(dbPath).startsWith(path.join(root,".wrangler","state")+path.sep));
const db=new DatabaseSync(dbPath);db.exec("PRAGMA foreign_keys=ON");
const profile=mkdtempSync(path.join(tmpdir(),"pulsegay-ads-"));
const chrome=spawn(process.env.PULSEGAY_TEST_CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new","--disable-gpu","--no-first-run","--no-default-browser-check","--disable-background-networking","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"],{stdio:"ignore"});
const accounts=[],campaigns=[],seeded=[],pending=new Map(),errors=[];
let ws,seq=0;
function rpc(method,params={}) {return new Promise((resolve,reject)=>{
  const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(new Error(`Timeout ${method}`));},25_000);
  pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
});}
async function evaluate(expression) {const result=await rpc("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw new Error("Exception JavaScript du scénario");return result.result.value;}
async function until(expression,label) {for(let i=0;i<90;i++){if(await evaluate(`Boolean(${expression})`))return;await wait(150);}throw new Error(`Non vérifié: ${label}`);}
async function navigate(route) {await rpc("Page.navigate",{url:base+route});await until("document.readyState==='complete'","navigation");}
async function api(route,body) {return evaluate(`(async()=>{const r=await fetch(${JSON.stringify(route)},${body===undefined?"{}":JSON.stringify({method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)})});return {status:r.status,data:await r.json()};})()`);}
async function login(account) {assert.equal((await api("/api/auth/login",account)).status,200);}
async function setField(label,value) {
  await evaluate(`(()=>{const label=[...document.querySelectorAll('label')].find(l=>l.textContent.includes(${JSON.stringify(label)}));const input=label.querySelector('input,textarea');Object.getOwnPropertyDescriptor(input.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
}
function setTier(account,tier) {assert.ok(accounts.some(a=>a.id===account.id));db.prepare("UPDATE members SET subscription_tier=?,subscription_until=? WHERE id=?").run(tier,new Date(Date.now()+86_400_000).toISOString(),account.id);}
async function screenshot(name) {const shot=await rpc("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});const file=path.join(tmpdir(),`pulsegay-advertisements-${name}.png`);writeFileSync(file,Buffer.from(shot.data,"base64"));console.log("Capture",file);}

try {
  for(let i=0;i<100&&!existsSync(path.join(profile,"DevToolsActivePort"));i++)await wait(100);
  const [port]=readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").trim().split("\n");
  const targets=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
  ws.addEventListener("message",({data})=>{const msg=JSON.parse(String(data));if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);clearTimeout(p.timer);pending.delete(msg.id);if(msg.error)p.reject(new Error(msg.error.message));else p.resolve(msg.result);}if(msg.method==="Runtime.exceptionThrown")errors.push(msg.params.exceptionDetails.text);});
  await rpc("Page.enable");await rpc("Runtime.enable");
  await rpc("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await navigate("/connexion");

  for(let i=0;i<2;i++) {
    const account={email:`audit-${crypto.randomUUID()}@example.test`,password:crypto.randomUUID()+crypto.randomUUID(),pseudo:"Audit"+crypto.randomUUID().slice(0,8),birthdate:"1990-01-01",city:"Paris",consent:true};
    const result=await api("/api/auth/register",account);assert.equal(result.status,201);accounts.push({...account,id:result.data.userId});
  }
  const [admin,member]=accounts;
  assert.equal((await api("/api/admin/advertisements")).status,403);
  db.prepare("UPDATE members SET role='admin' WHERE id=?").run(admin.id);
  await login(admin);await navigate("/administration/publicites");
  await until("document.querySelector('.campaign-manager form')","administration publicitaire");
  await wait(350);
  await setField("Entreprise / annonceur","Entreprise Démo Test");
  await setField("Titre","Une activité à découvrir");
  await setField("Description","Annonce fictive réservée au test local, pas un partenaire réel.");
  await setField("Site de l’entreprise","https://example.org/offre-test");
  await wait(150);await evaluate("document.querySelector('.campaign-manager form').requestSubmit()");
  await until("document.querySelector('[role=status]')?.textContent.includes('Brouillon')","création brouillon");
  const all=await api("/api/admin/advertisements");
  const campaign=all.data.advertisements.find(a=>a.advertiser==="Entreprise Démo Test");assert.ok(campaign);campaigns.push(campaign.id);
  assert.equal(campaign.active,0);
  await evaluate("[...document.querySelectorAll('.campaign-item button')].find(b=>b.textContent==='Activer').click()");
  await until("document.querySelector('[role=status]')?.textContent.includes('activée')","activation");
  console.log("PASS administration: formulaire brouillon puis activation");
  const webp="UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAdQmkrUqv+BiOh/AAA=";
  const imageUpload=await evaluate(`(async()=>{const binary=atob(${JSON.stringify(webp)});const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));const r=await fetch('/api/admin/advertisements/image?id='+${JSON.stringify(campaign.id)},{method:'POST',headers:{'content-type':'image/webp'},body:bytes});return {status:r.status,data:await r.json()};})()`);
  assert.equal(imageUpload.status,200,'Visuel test accepté par D1');
  await until("document.querySelector('.campaign-preview')","aperçu admin");
  console.log("PASS visuel: fichier WebP de test enregistré, hébergé uniquement sur PulseGay");
  // Créer 9 membres de test pour vérifier l'insertion exactement après le huitième profil.
  for(let i=0;i<9;i++) {const id=crypto.randomUUID();seeded.push(id);db.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at) VALUES(?,?,?,?,?,?)").run(id,"AdSeed"+id.slice(0,8),"1990-01-01","Paris","",new Date().toISOString());}
  await login(member);await navigate("/espace?onglet=profils");
  await until("document.querySelector('.sponsored-card')","annonce dans la grille");
  assert.equal(await evaluate("document.querySelectorAll('.discovery-grid > article')[8].classList.contains('sponsored-card')"),true);
  assert.equal(await evaluate("document.querySelector('.sponsored-card-label').textContent"),"Publicité · Sponsorisé");
  assert.equal(await evaluate("Boolean(document.querySelector('.sponsored-card .discovery-heart, .sponsored-card .discovery-online'))"),false);
  const link=await evaluate("(()=>{const a=document.querySelector('.sponsored-card-link');return {target:a.target,rel:a.rel,policy:a.referrerPolicy,href:a.href};})()");
  assert.equal(link.policy,"no-referrer");assert.match(link.rel,/sponsored/);assert.match(link.rel,/noopener/);assert.equal(link.target,"_blank");
  await until("document.querySelector('.sponsored-card-image')?.complete && document.querySelector('.sponsored-card-image')?.naturalWidth>0","visuel servi et décodé");
  const imageRoute='/api/advertisements/image?id='+campaign.id;
  const imageResponse=await evaluate(`fetch(${JSON.stringify(imageRoute)}).then(r=>({status:r.status,cache:r.headers.get('cache-control')}))`);
  assert.equal(imageResponse.status,200);assert.equal(imageResponse.cache,'private, no-store');
  await evaluate("document.querySelector('.sponsored-card').scrollIntoView({block:'center'})");await wait(350);await screenshot("desktop");
  await rpc("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await wait(350);await evaluate("document.querySelector('.sponsored-card').scrollIntoView({block:'center'})");await screenshot("mobile");
  assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"),true);
  const compact=await evaluate("(()=>{const label=document.querySelector('.sponsored-card-label').getBoundingClientRect(),copy=document.querySelector('.sponsored-card-copy').getBoundingClientRect();return {labelBottom:label.bottom,copyTop:copy.top};})()");
  assert.ok(compact.labelBottom<=compact.copyTop,'Mention publicitaire et texte sans chevauchement');
  console.log("PASS grille: carte distincte, après 8 membres, sans like ni fuite de référent");
  for(const tier of ["plus","gold","free"]) {
    setTier(member,tier);await navigate("/espace?onglet=profils");
    await until("document.querySelector('.discovery-grid')","grille rechargée");await wait(350);
    assert.equal(await evaluate("Boolean(document.querySelector('.sponsored-card'))"),tier==="free");
    assert.equal((await api('/api/pulse')).data.advertisements.length,tier==="free"?1:0);
    assert.equal(await evaluate(`fetch(${JSON.stringify(imageRoute)}).then(r=>r.status)`),tier==='free'?200:404);
  }
  console.log("PASS abonnements: annonce Gratuit seulement, retour après rétrogradation");
  await login(admin);await navigate("/administration/publicites");
  await until("document.querySelector('.campaign-item')","gestion campagne");
  await evaluate("[...document.querySelectorAll('.campaign-item button')].find(b=>b.textContent==='Suspendre').click()");
  await until("document.querySelector('[role=status]')?.textContent.includes('suspendue')","suspension");
  await login(member);assert.equal((await api('/api/pulse')).data.advertisements[0].house,true);
  assert.equal(await evaluate(`fetch(${JSON.stringify(imageRoute)}).then(r=>r.status)`),404);
  await navigate('/espace?onglet=profils');await until("document.querySelector('.sponsored-card')","emplacement de démonstration");
  assert.equal(await evaluate("document.querySelector('.sponsored-card').textContent.includes('Votre entreprise ici')"),true);
  console.log("PASS suspension: campagne retirée, emplacement interne explicite");
  assert.deepEqual(errors,[]);console.log("PASS aucune exception JavaScript");
} finally {
  try {
    if(ws?.readyState===WebSocket.OPEN) for(const account of accounts) {await login(account);assert.equal((await api('/api/pulse',{action:'delete',confirm:'SUPPRIMER'})).status,200);}
  } finally {
    for(const id of campaigns)db.prepare('DELETE FROM advertisements WHERE id=?').run(id);
    // Nettoyage limité aux identités exactes créées par ce scénario.
    for(const id of [...accounts.map(a=>a.id),...seeded])db.prepare('DELETE FROM members WHERE id=?').run(id);
    db.close();for(const p of pending.values())clearTimeout(p.timer);pending.clear();
    if(ws?.readyState===WebSocket.OPEN)ws.close();chrome.kill('SIGTERM');
    console.log('Nettoyage campagnes et comptes temporaires terminé');
  }
}
