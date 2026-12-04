// Scénario local explicite : aucun paiement ou service externe n'est appelé.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const project = fileURLToPath(new URL("../", import.meta.url));
const base = process.env.PULSEGAY_TEST_URL ?? "http://127.0.0.1:5199";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
const dbPath = process.env.PULSEGAY_TEST_DB;
assert.ok(dbPath && path.resolve(dbPath).startsWith(path.join(project, ".wrangler", "state") + path.sep), "Base locale du projet requise");
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys=ON");
const profile = mkdtempSync(path.join(tmpdir(), "pulsegay-subscriptions-"));
const chromePath = process.env.PULSEGAY_TEST_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
assert.ok(existsSync(chromePath), "Chrome doit déjà être installé");
const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--disable-background-networking", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
  `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const accounts = [], seeded = [], errors = [], pending = new Map();
let ws, seq = 0;
function rpc(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout ${method}`)); }, 30_000);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await rpc("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error("Exception JavaScript dans le scénario");
  return result.result.value;
}
async function until(expression, label) {
  for (let i = 0; i < 90; i++) { if (await evaluate(`Boolean(${expression})`)) return; await wait(200); }
  throw new Error(`Non vérifié : ${label}`);
}
async function api(route, body) {
  return evaluate(`(async()=>{const r=await fetch(${JSON.stringify(route)},${body === undefined ? "{}" : JSON.stringify({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })});return {status:r.status,data:await r.json()};})()`);
}
function setTier(account, tier, expired = false) {
  assert.ok(accounts.some((a) => a.id === account.id), "Comptes créés par le test uniquement");
  db.prepare("UPDATE members SET subscription_tier=?,subscription_until=? WHERE id=?")
    .run(tier, new Date(Date.now() + (expired ? -1 : 86_400_000)).toISOString(), account.id);
}
async function navigate(route) {
  await rpc("Page.navigate", { url: base + route });
  await until("document.readyState==='complete'", "navigation");
}
async function login(account) { assert.equal((await api("/api/auth/login", account)).status, 200); }
async function openChat(peer) {
  await navigate("/espace?onglet=profils");
  await until("document.querySelector('.discovery-grid')", "grille");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Messages').click()");
  await until("document.querySelector('.match-thread')", "match");
  await evaluate(`([...document.querySelectorAll('.match-thread')].find(b=>b.textContent.includes(${JSON.stringify(peer.pseudo)}))).click()`);
  await until("document.querySelector('.chat-send input[aria-label=\"Votre message\"]')", "chat ouvert");
  await wait(500);
}
async function upload(route, messageId, type = "image/webp") {
  return evaluate(`(async()=>{const f=new FormData();f.append('file',new Blob([new Uint8Array([1,2,3])],{type:${JSON.stringify(type)}}),'test');f.append('match_message_id',${JSON.stringify(messageId)});const r=await fetch(${JSON.stringify(route)},{method:'POST',body:f});return {status:r.status,data:await r.json()};})()`);
}

try {
  for (let i = 0; i < 100 && !existsSync(path.join(profile, "DevToolsActivePort")); i++) await wait(100);
  const [port] = readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").trim().split("\n");
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
  ws.addEventListener("message", ({ data }) => {
    const msg = JSON.parse(String(data));
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); clearTimeout(p.timer); pending.delete(msg.id); if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result); }
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.text);
  });
  await rpc("Page.enable"); await rpc("Runtime.enable");
  await navigate("/connexion");

  for (let i = 0; i < 3; i++) {
    const account = { email: `audit-${crypto.randomUUID()}@example.test`, password: crypto.randomUUID() + crypto.randomUUID(),
      pseudo: "Audit" + crypto.randomUUID().slice(0, 8), birthdate: "1990-01-01", city: "Paris", consent: true };
    const registered = await api("/api/auth/register", account);
    assert.equal(registered.status, 201);
    accounts.push({ ...account, id: registered.data.userId });
  }
  const [viewer, peer, stranger] = accounts;
  const initialCount = db.prepare("SELECT COUNT(*) n FROM members").get().n;
  db.prepare("UPDATE members SET details=? WHERE id=?").run(JSON.stringify({height:"182",showBody:true,tribes:["Geek"],visibility:{body:true,tribes:true}}),peer.id);
  for (const [a,b] of [[viewer.id,peer.id],[peer.id,viewer.id]]) db.prepare("INSERT INTO likes(author_id,target_id) VALUES(?,?)").run(a,b);
  const now = new Date().toISOString();
  const initialMessage=crypto.randomUUID();
  db.prepare("INSERT INTO match_messages(id,sender_id,recipient_id,body,created_at) VALUES(?,?,?,?,?)").run(initialMessage,peer.id,viewer.id,"Message test abonnements",now);
  db.prepare("INSERT INTO profile_views(viewer_id,viewed_id,viewed_at) VALUES(?,?,?)").run(peer.id,viewer.id,now);
  for (let i=0;i<202;i++) {
    const id=crypto.randomUUID();seeded.push(id);
    db.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at) VALUES(?,?,?,?,?,?)").run(id,"AuditSeed"+id.slice(0,8),"1990-01-01","Paris","",now);
  }
  await login(viewer);
  const photoMessage=await api("/api/pulse",{action:"send-match",id:peer.id,kind:"photo"});
  assert.equal(photoMessage.status,200);
  const photoId=photoMessage.data.messageId;
  let albumPhoto, audio, photo;
  for (const [tier,profiles,paid,gold] of [["free",50,false,false],["plus",200,true,false],["gold",null,true,true],["plus",200,true,false],["free",50,false,false]]) {
    setTier(viewer,tier);
    const account=await api("/api/pulse");
    assert.equal(account.data.account.subscriptionTier,tier);
    assert.equal(account.data.members.length,profiles ?? seeded.length+initialCount-1);
    assert.equal(account.data.account.rights.ephemeralLimit,gold?null:paid?5:2);
    assert.equal((await api("/api/pulse?viewed-me=1")).status,paid?200:403);
    assert.equal(Boolean((await api('/api/pulse?member='+peer.id)).data.member.details.body),paid);
    assert.equal((await api('/api/pulse',{action:'save-phrase',phrase:'Phrase '+crypto.randomUUID()})).status,paid?200:403);
    assert.equal((await api('/api/pulse',{action:'typing',id:peer.id,typing:true})).status,gold?200:403);
    if(!gold) assert.equal((await api('/api/pulse',{action:'translate',id:peer.id,text:'Texte test'})).status,403);
    assert.equal((await api('/api/album')).status,paid?200:403);
    await navigate('/espace?onglet=profil');
    await until("document.querySelector('fieldset.profile-section input[type=checkbox]')",'profil chargé');
    await until(`document.body.innerText.includes('Formule actuelle :') && document.body.innerText.includes(${JSON.stringify(tier === 'free' ? 'Gratuit' : tier === 'plus' ? 'Essentiel' : 'Libre')})`,'formule profil affichée');
    assert.equal(await evaluate("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Mode incognito')).querySelector('input').disabled"),!paid);
    await openChat(peer);
    assert.equal(await evaluate("!document.querySelector('[aria-label=\"Phrases prédéfinies\"]').disabled"),paid && (await api('/api/pulse?match='+peer.id)).data.rights.canSendText);
    assert.equal(await evaluate("Boolean(document.querySelector('[aria-label=\"Phrases personnelles\"]'))"),paid);
    assert.equal(await evaluate("[...document.querySelectorAll('.chat-send button')].find(b=>b.textContent.includes('🎤'))?.disabled===false"),paid);
    assert.equal(await evaluate("[...document.querySelectorAll('.chat-actions button')].some(b=>b.textContent==='Traduire')"),gold);
    if (!photo) {
      assert.equal((await upload('/api/chat-attachment',photoId)).status,201);
      photo=(await upload('/api/chat-attachment',photoId)).data.url;
      assert.equal((await upload('/api/chat-attachment',photoId)).status,403);
      console.log('PASS photos Gratuit : 2/jour, troisième refusée');
    }
    if(tier==='plus'&&!audio) {
      for(let i=0;i<3;i++) assert.equal((await upload('/api/chat-attachment',photoId)).status,201);
      assert.equal((await upload('/api/chat-attachment',photoId)).status,403);
      const vocal=await api('/api/pulse',{action:'send-match',id:peer.id,kind:'voice'});
      assert.equal(vocal.status,200); const sent=await upload('/api/voice-message',vocal.data.messageId,'audio/webm');assert.equal(sent.status,201);audio=sent.data.url;
      const album=await api('/api/album',{target_id:peer.id});assert.equal(album.status,201);
      setTier(peer,'plus');
      const stored=await evaluate(`(async()=>{const f=new FormData();f.append('album_id',${JSON.stringify(album.data.id)});f.append('file',new Blob([new Uint8Array([1,2,3])],{type:'image/webp'}),'test');const r=await fetch('/api/album',{method:'POST',body:f});return {status:r.status,data:await r.json()};})()`);
      assert.equal(stored.status,201);albumPhoto=stored.data.url;
      console.log('PASS Essentiel : 5 photos/jour, voix, album privé');
    }
    if(gold) {for(let i=0;i<6;i++) assert.equal((await upload('/api/chat-attachment',photoId)).status,201);console.log('PASS Libre : dépassement de 5 photos autorisé');}
    if (!paid && audio) assert.equal((await upload('/api/voice-message',photoId,'audio/webm')).status,403);
    if(albumPhoto) assert.equal(await evaluate(`fetch(${JSON.stringify(albumPhoto)}).then(r=>r.status)`),paid?200:404);
    console.log('PASS compte unique : '+tier+' API et boutons cohérents');
  }

  // Déblocage sans déconnexion/rechargement : le polling du chat actualise les droits.
  setTier(viewer,'gold');
  await until("[...document.querySelectorAll('.chat-actions button')].some(b=>b.textContent==='Traduire')",'Libre à chaud');
  setTier(viewer,'free');
  await until("![...document.querySelectorAll('.chat-actions button')].some(b=>b.textContent==='Traduire')",'retour Gratuit à chaud');
  console.log('PASS changements à chaud : droits actualisés sans reconnexion');
  setTier(viewer,'gold',true);
  assert.equal((await api('/api/pulse')).data.account.subscriptionTier,'free');
  assert.equal((await api('/api/album')).status,403);
  console.log('PASS expiration : retour effectif aux droits gratuits');
  await login(peer);
  assert.equal(await evaluate(`fetch(${JSON.stringify(audio)}).then(r=>r.status)`),200);
  await login(stranger);setTier(stranger,'gold');
  for(const url of [audio,photo,albumPhoto]) assert.equal(await evaluate(`fetch(${JSON.stringify(url)}).then(r=>r.status)`),404);
  console.log('PASS accès tiers : médias/album privés refusés même à un autre abonné Libre');
  await login(viewer); setTier(viewer,'free');
  assert.equal((await api('/api/pulse',{action:'send-match',id:peer.id,body:'Premier texte gratuit'})).status,200);
  assert.equal((await api('/api/pulse',{action:'send-match',id:peer.id,body:'Second gratuit refusé'})).status,403);
  setTier(viewer,'plus');assert.equal((await api('/api/pulse',{action:'send-match',id:peer.id,body:'Second Essentiel refusé'})).status,403);
  setTier(viewer,'gold');const sent=await api('/api/pulse',{action:'send-match',id:peer.id,body:'Texte Libre'});assert.equal(sent.status,200);
  assert.equal((await api('/api/pulse',{action:'unsend',id:peer.id,messageId:sent.data.messageId})).status,200);
  setTier(viewer,'free');assert.equal((await api('/api/pulse',{action:'unsend',id:peer.id,messageId:initialMessage})).status,403);
  console.log('PASS texte/annulation : quotas conservés, Libre débloqué, retour Gratuit refusé');
  assert.deepEqual(errors,[]);
  console.log('PASS aucune exception JavaScript');
} finally {
  try {
    if(ws?.readyState===WebSocket.OPEN) {
      for(const account of accounts) {
        await login(account);
        assert.equal((await api('/api/pulse',{action:'delete',confirm:'SUPPRIMER'})).status,200);
      }
    }
  } finally {
    // Uniquement les identités enregistrées dans ce scénario ; aucun membre préexistant.
    for(const id of [...accounts.map((a)=>a.id),...seeded]) db.prepare('DELETE FROM members WHERE id=?').run(id);
    db.close();
    for(const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('Test terminé')); }
    pending.clear();
    if(ws?.readyState===WebSocket.OPEN)ws.close();
    chrome.kill('SIGTERM');
    console.log('Nettoyage comptes et médias temporaires terminé');
  }
}
