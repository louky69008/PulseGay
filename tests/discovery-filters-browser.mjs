// Test local explicite sans paiement, avec comptes et profils temporaires nettoyés.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
const project=fileURLToPath(new URL("../",import.meta.url));
const base=process.env.PULSEGAY_TEST_URL??"http://127.0.0.1:5199";
assert.ok(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const dbPath=process.env.PULSEGAY_TEST_DB;
assert.ok(dbPath&&path.resolve(dbPath).startsWith(path.join(project,".wrangler","state")+path.sep));
const db=new DatabaseSync(dbPath);db.exec("PRAGMA foreign_keys=ON");
const profile=mkdtempSync(path.join(tmpdir(),"pulsegay-filters-"));
const chrome=spawn(process.env.PULSEGAY_TEST_CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--disable-gpu","--no-first-run","--no-default-browser-check","--disable-background-networking","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"],{stdio:"ignore"});
const accounts=[],seeded=[],errors=[],pending=new Map();let ws,seq=0;
function rpc(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(new Error(`Timeout ${method}`));},25_000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await rpc("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error("Exception JS du scénario");return r.result.value;}
async function until(expression,label){for(let i=0;i<130;i++){if(await evaluate(`Boolean(${expression})`))return;await wait(150);}throw new Error(`Non vérifié : ${label}`);}
async function api(route,body){return evaluate(`(async()=>{const r=await fetch(${JSON.stringify(route)},${body?JSON.stringify({method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}):"{}"});return {status:r.status,data:await r.json()};})()`);}
async function navigate(route){await rpc("Page.navigate",{url:base+route});await until("document.readyState==='complete'","navigation");}
async function clickFilter(label){await evaluate(`([...document.querySelectorAll('.discovery-filters button')].find(b=>b.textContent.startsWith(${JSON.stringify(label)}))).click()`);}
function setTier(account,tier,expired=false){assert.ok(accounts.some(a=>a.id===account.id));db.prepare("UPDATE members SET subscription_tier=?,subscription_until=? WHERE id=?").run(tier,new Date(Date.now()+(expired?-1:86_400_000)).toISOString(),account.id);}
async function field(label,value){await evaluate(`(()=>{const input=[...document.querySelectorAll('.discovery-filter-info label')].find(l=>l.textContent.includes(${JSON.stringify(label)})).querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);}
const realCards="document.querySelectorAll('.discovery-grid .discovery-open-profile')";
try {
  for(let i=0;i<100&&!existsSync(path.join(profile,"DevToolsActivePort"));i++)await wait(100);
  const [port]=readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").trim().split("\n");
  const targets=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
  ws.addEventListener("message",({data})=>{const m=JSON.parse(String(data));if(m.id&&pending.has(m.id)){const p=pending.get(m.id);clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(new Error(m.error.message));else p.resolve(m.result);}if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.text);});
  await rpc("Page.enable");await rpc("Runtime.enable");
  await rpc("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await navigate("/connexion");
  const account={email:`audit-${crypto.randomUUID()}@example.test`,password:crypto.randomUUID()+crypto.randomUUID(),pseudo:"Audit"+crypto.randomUUID().slice(0,8),birthdate:"1990-01-01",city:"Paris",consent:true};
  const registered=await api("/api/auth/register",account);assert.equal(registered.status,201);accounts.push({...account,id:registered.data.userId});
  const viewer=accounts[0],now=Date.now(),at=(minutes)=>new Date(now-minutes*60_000).toISOString();
  for(let i=0;i<55;i++){
    const id=crypto.randomUUID();seeded.push(id);
    db.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,joined_at,last_seen_at,hide_online) VALUES(?,?,?,?,?,?,?,?,?)")
      .run(id,`FilterSeed${i.toString().padStart(2,'0')}`,i%2?"1980-01-01":"2000-01-01","Paris","",at(100),at(100),at(i<10?1:i<30?120:3000),i===0?1:0);
  }

  await navigate('/espace?onglet=profils');await until(`${realCards}.length===50`,'50 profils gratuits');
  const before=await evaluate(`${realCards}.length`);
  await clickFilter('En ligne');assert.equal(await evaluate(`${realCards}.length`),before);
  assert.equal(await evaluate("document.querySelector('.discovery-filters button[aria-pressed=true]').textContent"),'Découvrir');
  await clickFilter('Récents');assert.equal(await evaluate(`${realCards}.length`),before);
  await evaluate("document.querySelector('[aria-label=\"Afficher les filtres\"]').click()");
  assert.equal(await evaluate("[...document.querySelectorAll('.discovery-filter-info input[type=number]')].every(i=>i.disabled)"),true);
  assert.equal(await evaluate("Boolean(document.querySelector('.discovery-filter-info a[href=\"/abonnement\"]'))"),true);
  for(const route of ['/api/pulse?filter=online','/api/pulse?filter=recent','/api/pulse?ageMin=30','/api/search?type=members&online=1','/api/search?type=members&ageMax=45'])assert.equal((await api(route)).status,403);
  console.log('PASS Gratuit : 50 profils automatiques, filtres verrouillés et API protégée');
  const initial=(await api('/api/pulse')).data.members;
  assert.equal(initial[0].online,true);
  assert.equal(initial.find(m=>m.id===seeded[0])?.online??false,false);
  const searchBaseline=await api('/api/search?type=members');
  assert.equal(searchBaseline.status,200);assert.equal(searchBaseline.data.members.length,50);
  assert.equal(searchBaseline.data.members.some(m=>Object.hasOwn(m,'birthdate')||Object.hasOwn(m,'last_seen_at')),false);
  for(const tier of ['plus','gold']) {
    setTier(viewer,tier);await navigate('/espace?onglet=profils');
    await until("document.querySelector('.discovery-filters button[aria-pressed]')",'filtres payants');
    await until("[...document.querySelectorAll('.discovery-filters button')].find(b=>b.textContent.startsWith('En ligne'))?.getAttribute('aria-disabled')==='false'",'déblocage présence');
    const all=(await api('/api/pulse')).data.members;
    await clickFilter('En ligne');await wait(150);
    assert.equal(await evaluate(`${realCards}.length`),all.filter(m=>m.online).length);
    await clickFilter('Récents');await wait(150);
    assert.equal(await evaluate(`${realCards}.length`),all.filter(m=>m.recentlyActive).length);
    await clickFilter('Découvrir');
    await evaluate("document.querySelector('[aria-label=\"Afficher les filtres\"]').click()");
    assert.equal(await evaluate("[...document.querySelectorAll('.discovery-filter-info input[type=number]')].every(i=>!i.disabled)"),true);
    await field('Âge min','40');await field('Âge max','60');await wait(200);
    assert.equal(await evaluate(`${realCards}.length`),all.filter(m=>m.age===null||(m.age>=40&&m.age<=60)).length);
    for(const route of ['/api/pulse?filter=online','/api/search?type=members&online=1','/api/search?type=members&filter=recent&ageMin=40&ageMax=60'])assert.equal((await api(route)).status,200);
    console.log('PASS '+tier+' : En ligne, Connexion récente et Âge débloqués sur le même compte');
  }
  // Sans recharger ni se reconnecter : le rafraîchissement de 15 s détecte le retour au Gratuit.
  setTier(viewer,'free');
  await until("[...document.querySelectorAll('.discovery-filters button')].find(b=>b.textContent.startsWith('En ligne'))?.getAttribute('aria-disabled')==='true'",'retrait à chaud');
  await until(`${realCards}.length===50`,'ancienne plage âge retirée');
  assert.equal(await evaluate("document.querySelector('.discovery-filters button[aria-pressed=true]').textContent"),'Découvrir');
  console.log('PASS rétrogradation à chaud : filtres et plage d’âge effacés, 50 profils rétablis');
  setTier(viewer,'plus');await navigate('/espace?onglet=profils');
  await until("document.querySelector('.discovery-filters button')",'nouveau passage payant');
  setTier(viewer,'plus',true);await navigate('/espace?onglet=profils');
  await until("[...document.querySelectorAll('.discovery-filters button')].find(b=>b.textContent.startsWith('En ligne'))?.getAttribute('aria-disabled')==='true'",'expiration');
  assert.equal((await api('/api/search?type=members&online=1')).status,403);
  await rpc('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await wait(300);
  assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"),true);
  console.log('PASS expiration et mobile : restriction rétablie, pas de débordement');
  assert.deepEqual(errors,[]);console.log('PASS aucune exception JavaScript');
} finally {
  try { if(ws?.readyState===WebSocket.OPEN) for(const account of accounts) {
    await api('/api/auth/login',account);
    assert.equal((await api('/api/pulse',{action:'delete',confirm:'SUPPRIMER'})).status,200);
  } } finally {
    for(const id of [...accounts.map(a=>a.id),...seeded])db.prepare('DELETE FROM members WHERE id=?').run(id);
    db.close();for(const p of pending.values())clearTimeout(p.timer);pending.clear();
    if(ws?.readyState===WebSocket.OPEN)ws.close();chrome.kill('SIGTERM');console.log('Nettoyage comptes et profils temporaires terminé');
  }
}
