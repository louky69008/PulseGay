// Scénario local explicite : salons volontaires et annonces After d'After, pas de salon collectif.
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
const profile=mkdtempSync(path.join(tmpdir(),"pulsegay-rooms-"));
const chrome=spawn(process.env.PULSEGAY_TEST_CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--disable-gpu","--no-first-run","--no-default-browser-check","--disable-background-networking","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"],{stdio:"ignore"});
const accounts=[],pending=new Map(),errors=[];let ws,seq=0;
function rpc(method,params={}) {return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(new Error(`Timeout ${method}`));},25_000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await rpc("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error("Exception JavaScript du scénario");return r.result.value;}
async function until(expression,label){for(let i=0;i<100;i++){if(await evaluate(`Boolean(${expression})`))return;await wait(150);}throw new Error(`Non vérifié: ${label}`);}
async function navigate(route){await rpc("Page.navigate",{url:base+route});await until("document.readyState==='complete'","navigation");}
async function api(route,body){return evaluate(`(async()=>{const r=await fetch(${JSON.stringify(route)},${body?JSON.stringify({method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}):"{}"});return {status:r.status,data:await r.json()};})()`);}
async function login(account){assert.equal((await api("/api/auth/login",account)).status,200);}
async function choose(selector,value){await evaluate(`(()=>{const select=document.querySelector(${JSON.stringify(selector)});select.value=${JSON.stringify(value)};select.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);}
async function field(label,value){await evaluate(`(()=>{const label=[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith(${JSON.stringify(label)}));const input=label.querySelector('input,textarea');Object.getOwnPropertyDescriptor(input.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);}
async function button(text){await evaluate(`([...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)})).click()`);}
async function screenshot(name){const shot=await rpc("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});const file=path.join(tmpdir(),`pulsegay-rooms-${name}.png`);writeFileSync(file,Buffer.from(shot.data,"base64"));console.log("Capture",file);}
const cards="document.querySelectorAll('.discovery-open-profile')";
const listingFuture=()=>{const d=new Date(Date.now()+7*86_400_000);return new Date(d-d.getTimezoneOffset()*60_000).toISOString().slice(0,16);};

try{
  for(let i=0;i<100&&!existsSync(path.join(profile,"DevToolsActivePort"));i++)await wait(100);
  const [port]=readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").trim().split("\n");
  const targets=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
  ws.addEventListener("message",({data})=>{const m=JSON.parse(String(data));if(m.id&&pending.has(m.id)){const p=pending.get(m.id);clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(new Error(m.error.message));else p.resolve(m.result);}if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.text);});
  await rpc("Page.enable");await rpc("Runtime.enable");
  await rpc("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await navigate("/connexion");
  for(let i=0;i<3;i++){
    const account={email:`audit-${crypto.randomUUID()}@example.test`,password:crypto.randomUUID()+crypto.randomUUID(),pseudo:"RoomTest"+crypto.randomUUID().slice(0,7),birthdate:"1990-01-01",city:"Paris",consent:true};
    const registered=await api('/api/auth/register',account);assert.equal(registered.status,201);accounts.push({...account,id:registered.data.userId});
  }

  const [viewer,trans,pompeurs]=accounts;
  await login(trans);assert.equal((await api('/api/pulse',{action:'room',room:'trans-trav',visible:true,consent:true})).status,200);
  await login(pompeurs);assert.equal((await api('/api/pulse',{action:'room',room:'pompeurs',visible:true,consent:true})).status,200);
  await login(viewer);await navigate('/espace?onglet=profils');
  await until("document.querySelector('[aria-label=\"Choisir un salon\"]')",'menu salons');
  await choose('[aria-label="Choisir un salon"]','trans-trav');
  await until("document.querySelector('.discovery-intro h1')?.textContent==='Trans/Trav'",'salon Trans/Trav');
  await until(`${cards}.length===1`,'seul membre Trans/Trav');
  assert.equal(await evaluate(`${cards}[0].getAttribute('aria-label')`),'Voir le profil de '+trans.pseudo);
  assert.equal(await evaluate("document.querySelector('.discovery-filter-info input[type=checkbox]').checked"),false);
  await evaluate("document.querySelector('.discovery-filter-info input[type=checkbox]').click()");
  await until("document.querySelector('.discovery-filter-info input[type=checkbox]').checked",'inscription volontaire');
  assert.equal((await api('/api/pulse')).data.account.rooms.includes('trans-trav'),true);
  await screenshot('trans-trav');
  await choose('[aria-label="Choisir un salon"]','pompeurs');
  await until("document.querySelector('.discovery-intro h1')?.textContent==='Pompeurs/Pompeuses'",'salon Pompeurs/Pompeuses');
  await until(`${cards}.length===1`,'membre thème distinct');
  assert.equal(await evaluate(`${cards}[0].getAttribute('aria-label')`),'Voir le profil de '+pompeurs.pseudo);
  await choose('[aria-label="Choisir un salon"]','trans-trav');
  await until("document.querySelector('.discovery-filter-info input[type=checkbox]')?.checked",'choix conservé');
  await evaluate("document.querySelector('.discovery-filter-info input[type=checkbox]').click()");
  await until("!document.querySelector('.discovery-filter-info input[type=checkbox]').checked",'retrait volontaire');
  assert.equal((await api('/api/search?type=members&room=trans-trav')).data.members.some(m=>m.id===viewer.id),false);
  console.log('PASS salons: grilles identiques, populations distinctes, inscription/retrait volontaires');
  await navigate('/espace?onglet=profils&salon=pompeurs');
  await until("document.querySelector('.discovery-intro h1')?.textContent==='Pompeurs/Pompeuses'",'lien direct salon');
  await until(`${cards}.length===1`,'population du lien direct');
  await choose('[aria-label="Choisir un salon"]','trans-trav');
  await choose('[aria-label="Choisir un salon"]','pompeurs');
  await until("document.querySelector('.discovery-intro h1')?.textContent==='Pompeurs/Pompeuses'",'changement rapide salons');
  await until(`${cards}.length===1`,'réponse récente retenue');
  assert.equal(await evaluate(`${cards}[0].getAttribute('aria-label')`),'Voir le profil de '+pompeurs.pseudo);
  console.log('PASS liens directs et changements rapides: pas de mélange entre salons');

  // Un like non réciproque doit rester gérable depuis n’importe quel salon.
  for (const tier of ['free', 'plus', 'gold']) {
    db.prepare('UPDATE members SET subscription_tier=?,subscription_until=? WHERE id=?')
      .run(tier, new Date(Date.now() + 86_400_000).toISOString(), viewer.id);
    await navigate('/espace?onglet=profils&salon=trans-trav');
    await until(`${cards}.length===1`, 'profil à aimer dans son salon');
    await evaluate(`document.querySelector(${JSON.stringify('[aria-label="Aimer ' + trans.pseudo + '"]')}).click()`);
    await until(`document.querySelector(${JSON.stringify('[aria-label="Retirer ' + trans.pseudo + ' des favoris"]')})?.getAttribute('aria-pressed')==='true'`, 'like enregistré');
    for (const room of ['pompeurs', 'general', 'trans-trav']) {
      await choose('[aria-label="Choisir un salon"]', room);
      await until(`document.querySelector('[aria-label="Choisir un salon"]')?.value===${JSON.stringify(room)}`, 'salon sélectionné');
      await button('Likes');await button('Profils aimés');
      await until(`document.querySelector('.likes-list')?.textContent.includes(${JSON.stringify(trans.pseudo)})`, 'like conservé hors de son salon');
      assert.equal((await api('/api/pulse?room=' + room)).data.matches.some(match => match.id === trans.id), false);
      await button('Profils & salons');
      await until("document.querySelector('[aria-label=\"Choisir un salon\"]')", 'retour grille');
    }
    await choose('[aria-label="Choisir un salon"]', 'pompeurs');
    await until(`${cards}.length===1&&${cards}[0].getAttribute('aria-label')===${JSON.stringify('Voir le profil de ' + pompeurs.pseudo)}`, 'autre salon chargé');
    await button('Likes');await button('Profils aimés');
    await until(`document.querySelector('.likes-list')?.textContent.includes(${JSON.stringify(trans.pseudo)})`, 'like à retirer');
    await button('Retirer');
    await until("document.querySelector('[role=tabpanel]')?.textContent.includes('Aucun profil aimé')", 'retrait du like depuis un autre salon');
    assert.equal(db.prepare('SELECT COUNT(*) n FROM likes WHERE author_id=? AND target_id=?').get(viewer.id, trans.id).n, 0);
    console.log('PASS profils aimés globaux et retrait hors salon, formule', tier);
  }
  db.prepare("UPDATE members SET subscription_tier='free',subscription_until=NULL WHERE id=?").run(viewer.id);
  await button('Profils & salons');
  await until("document.querySelector('[aria-label=\"Choisir un salon\"]')", 'retour salons après likes');
  await choose('[aria-label="Choisir un salon"]','after');
  await until("document.querySelector('h2')?.textContent==='After d’After'",'espace annonces');
  await button('J’organise une soirée');
  await until("document.querySelector('[aria-label=\"Type d’annonce\"]')",'formulaire organisateur');
  await field('Titre','AfterTest organisation');await field('Description','Annonce fictive entre adultes pour le test local.');
  await field('Ville','Paris');await field('Date et heure',listingFuture());await field('Adresse exacte','12 adresse privée test');
  await wait(150);await button('Publier l’annonce');
  await until("document.querySelector('.chill-card h3')?.textContent==='AfterTest organisation'",'organisation publiée');
  const hostListing=(await api('/api/pulse')).data.chills.find(c=>c.title==='AfterTest organisation'&&c.owner_id===viewer.id);
  assert.ok(hostListing);assert.equal(hostListing.listing_kind,'host');
  await button('Je cherche une soirée');
  await field('Titre','AfterTest recherche');await field('Description','Recherche fictive de soirée entre adultes pour le test local.');
  await field('Date et heure',listingFuture());
  assert.equal(await evaluate("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Adresse exacte')).querySelector('input').disabled"),true);
  await button('Publier l’annonce');
  await until("document.querySelector('.chill-card h3')?.textContent==='AfterTest recherche'",'recherche publiée');
  const searchListing=(await api('/api/pulse')).data.chills.find(c=>c.title==='AfterTest recherche'&&c.owner_id===viewer.id);
  assert.equal(searchListing.listing_kind,'looking');assert.equal(searchListing.address,undefined);
  await screenshot('after-desktop');
  console.log('PASS After d’After: annonce organisateur et annonce de recherche publiées par formulaire');
  await login(pompeurs);await navigate('/espace?onglet=after');
  await until("document.querySelector('[aria-label=\"Type d’annonce After d’After\"]')",'recherches à consulter');
  await choose('[aria-label="Type d’annonce After d’After"]','looking');
  await until("[...document.querySelectorAll('.chill-card')].some(c=>c.textContent.includes('AfterTest recherche'))",'annonce recherche reçue');
  await evaluate("[...document.querySelectorAll('.chill-card')].find(c=>c.textContent.includes('AfterTest recherche')).querySelector('button.button-gradient').click()");
  await until("document.querySelector('#apply-title')?.textContent==='Proposer une soirée'",'proposition de soirée');
  await field('Message privé','Je propose une soirée, test local.');await button('Envoyer ma demande');
  await until("!document.querySelector('[aria-labelledby=\"apply-title\"]')",'proposition enregistrée');
  await login(viewer);
  assert.ok((await api('/api/pulse')).data.applications.some(a=>a.chill_id===searchListing.id&&a.applicant_id===pompeurs.id));
  console.log('PASS recherches: un organisateur peut répondre par proposition privée');

  await login(trans);await navigate('/espace?onglet=after');
  await until("document.querySelector('[aria-label=\"Type d’annonce After d’After\"]')",'annonces autre membre');
  await choose('[aria-label="Type d’annonce After d’After"]','host');
  await until("[...document.querySelectorAll('.chill-card')].some(c=>c.textContent.includes('AfterTest organisation'))",'soirée reçue');
  assert.equal(await evaluate("document.body.textContent.includes('12 adresse privée test')"),false);
  await evaluate("[...document.querySelectorAll('.chill-card')].find(c=>c.textContent.includes('AfterTest organisation')).querySelector('button.button-gradient').click()");
  await until("document.querySelector('[aria-labelledby=\"apply-title\"]')",'candidature privée');
  await field('Message privé','Bonjour, candidature de test.');await button('Envoyer ma demande');
  await until("!document.querySelector('[aria-labelledby=\"apply-title\"]')",'candidature enregistrée');
  await login(viewer);
  const applications=await api('/api/pulse');
  const application=applications.data.applications.find(a=>a.chill_id===hostListing.id&&a.applicant_id===trans.id);
  assert.ok(application);assert.equal((await api('/api/pulse',{action:'decide',id:application.id,status:'accepted'})).status,200);
  await login(trans);assert.equal((await api('/api/pulse')).data.chills.find(c=>c.id===hostListing.id).address,'12 adresse privée test');
  await login(pompeurs);assert.equal((await api('/api/pulse')).data.chills.find(c=>c.id===hostListing.id).address,undefined);
  await navigate('/espace?onglet=after');await until("document.querySelector('[aria-label=\"Type d’annonce After d’After\"]')",'annonces mobile');
  await rpc('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await wait(300);await screenshot('after-mobile');
  assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"),true);
  console.log('PASS confidentialité: adresse uniquement après acceptation, autre membre refusé');
  assert.deepEqual(errors,[]);console.log('PASS aucune exception JavaScript');
} finally {
  try {if(ws?.readyState===WebSocket.OPEN)for(const account of accounts){await login(account);assert.equal((await api('/api/pulse',{action:'delete',confirm:'SUPPRIMER'})).status,200);}}
  finally {for(const account of accounts)db.prepare('DELETE FROM members WHERE id=?').run(account.id);db.close();for(const p of pending.values())clearTimeout(p.timer);pending.clear();if(ws?.readyState===WebSocket.OPEN)ws.close();chrome.kill('SIGTERM');console.log('Nettoyage comptes, participations salons et annonces terminé');}
}
