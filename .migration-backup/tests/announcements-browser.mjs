// Contrôles locaux sans compte, sans envoi de message ni modification de base.
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const base = process.env.PULSEGAY_TEST_URL ?? "http://127.0.0.1:5199";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const profile = mkdtempSync(path.join(tmpdir(), "pulsegay-announcement-"));
const chrome = spawn(process.env.PULSEGAY_TEST_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const pending = new Map();
const errors = [];
let ws, seq = 0;
function rpc(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout ${method}`)); }, 20_000);
    pending.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await rpc("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error("Exception JavaScript dans le scénario");
  return result.result.value;
}
async function until(expression, label) {
  for (let i = 0; i < 80; i++) { if (await evaluate(`Boolean(${expression})`)) return; await wait(100); }
  throw new Error(`Non vérifié : ${label}`);
}
async function navigate(route) { await rpc("Page.navigate", { url: base + route }); await until("document.readyState==='complete'", "page chargée"); }
async function reopen() {
  await evaluate("location.hash='';");
  await wait(150);
  await evaluate("location.hash='apercu-annonce';");
  await until("document.querySelector('dialog.pulse-announcement[open]')", "aperçu rouvert");
  await wait(500);
}
async function key(key, shift = false) {
  const windowsVirtualKeyCode = key === "Escape" ? 27 : key === "Tab" ? 9 : undefined;
  await rpc("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode, modifiers: shift ? 8 : 0 });
  await rpc("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode, modifiers: shift ? 8 : 0 });
}
async function click(selector) { await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); }
async function screenshot(name) {
  const shot = await rpc("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const file = path.join(tmpdir(), `pulsegay-announcement-${name}.png`);
  writeFileSync(file, Buffer.from(shot.data, "base64")); console.log("Capture", file);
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
  await rpc("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate("/");
  await until("document.querySelector('.pulse-announcement[open]')", "première visite");
  await wait(600);
  const geometry = await evaluate("(()=>{const d=document.querySelector('.pulse-announcement'),r=d.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,scroll:d.scrollWidth,client:d.clientWidth};})()");
  assert.ok(Math.abs(geometry.x + geometry.w / 2 - geometry.vw / 2) < 3);
  assert.ok(Math.abs(geometry.y + geometry.h / 2 - geometry.vh / 2) < 3);
  assert.ok(geometry.scroll <= geometry.client + 1);
  assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), "Fermer cette information");
  assert.equal(await evaluate("document.body.style.overflow"), "hidden");
  await screenshot("desktop");
  console.log("PASS bureau : fenêtre centrée et focus sur la croix");

  await evaluate("[...document.querySelectorAll('.pulse-announcement-platforms button')].find(b=>b.textContent.includes('Android')).click()");
  assert.equal(await evaluate("document.querySelector('.pulse-announcement-steps').textContent.includes('Ouvre Chrome')"), true);
  // Boucle de focus native du dialogue, dans les deux sens.
  for (let i = 0; i < 9; i++) { await key("Tab"); assert.equal(await evaluate("document.activeElement.closest('.pulse-announcement')!==null"), true); }
  for (let i = 0; i < 8; i++) { await key("Tab", true); assert.equal(await evaluate("document.activeElement.closest('.pulse-announcement')!==null"), true); }
  await key("Escape");
  await until("!document.querySelector('.pulse-announcement[open]')", "fermeture Échap");
  assert.equal(await evaluate("document.body.style.overflow"), "");
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('pulsegay-announcements:v1')).includes('installation-ecran-accueil@1')"), true);
  await rpc("Page.reload"); await wait(2100);
  assert.equal(await evaluate("Boolean(document.querySelector('.pulse-announcement[open]'))"), false);
  console.log("PASS fermeture mémorisée : plus de retour automatique après rechargement");
  // Le focus reprend l'élément déclencheur si l'utilisateur ouvre volontairement l'aperçu.
  await evaluate("document.querySelector('.hero-actions a').focus()");
  await reopen();
  await click(".pulse-announcement-close");
  await until("!document.querySelector('.pulse-announcement[open]')", "fermeture croix");
  assert.equal(await evaluate("document.activeElement.matches('.hero-actions a')"), true);
  await reopen();
  await click(".pulse-announcement-later");
  await until("!document.querySelector('.pulse-announcement[open]')", "fermeture plus tard");
  await reopen();
  await click(".pulse-announcement-primary");
  await until("!document.querySelector('.pulse-announcement[open]')", "fermeture bouton principal");
  await reopen();
  await rpc("Input.dispatchMouseEvent", { type: "mousePressed", x: 8, y: 8, button: "left", clickCount: 1 });
  await rpc("Input.dispatchMouseEvent", { type: "mouseReleased", x: 8, y: 8, button: "left", clickCount: 1 });
  await until("!document.querySelector('.pulse-announcement[open]')", "clic hors fenêtre");
  console.log("PASS fermeture : croix, bouton principal, Plus tard, Échap et clic extérieur");
  await rpc("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await reopen();
  const mobile = await evaluate("(()=>{const d=document.querySelector('.pulse-announcement'),r=d.getBoundingClientRect();return{x:r.left,right:r.right,y:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight,overflow:d.scrollWidth>d.clientWidth};})()");
  assert.ok(mobile.x>=0 && mobile.right<=mobile.width+1 && mobile.y>=0 && mobile.bottom<=mobile.height+1);
  assert.equal(mobile.overflow,false);
  await screenshot("mobile");
  await click(".pulse-announcement-close");
  await rpc("Emulation.setDeviceMetricsOverride", { width: 320, height: 568, deviceScaleFactor: 1, mobile: true });
  await reopen();
  assert.equal(await evaluate("document.querySelector('.pulse-announcement').scrollWidth<=document.querySelector('.pulse-announcement').clientWidth+1"),true);
  await click(".pulse-announcement-close");
  console.log("PASS responsive : 390 px et 320 px sans débordement horizontal");
  await rpc("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await reopen();
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.pulse-announcement')).animationName"),"none");
  await click(".pulse-announcement-close");
  await navigate("/connexion");
  await wait(1600);
  assert.equal(await evaluate("Boolean(document.querySelector('.pulse-announcement[open]'))"),false);
  console.log("PASS accessibilité : animations réduites et formulaire de connexion non interrompu");
  const blockedStorage = await rpc("Page.addScriptToEvaluateOnNewDocument", { source: "Storage.prototype.getItem=function(){throw new DOMException('Test stockage refusé','SecurityError')};Storage.prototype.setItem=function(){throw new DOMException('Test stockage refusé','SecurityError')};" });
  await navigate("/");
  await until("document.querySelector('.pulse-announcement[open]')", "stockage refusé");
  await click(".pulse-announcement-close");
  await until("!document.querySelector('.pulse-announcement[open]')", "fermeture sans stockage");
  await rpc("Page.removeScriptToEvaluateOnNewDocument", { identifier: blockedStorage.identifier });
  console.log("PASS stockage refusé : aucune installation ni persistance imposée");
  await rpc("Page.addScriptToEvaluateOnNewDocument", { source: "Object.defineProperty(navigator,'standalone',{value:true,configurable:true})" });
  await navigate("/");
  await wait(1700);
  assert.equal(await evaluate("Boolean(document.querySelector('.pulse-announcement[open]'))"), false);
  console.log("PASS mode webapp : l’aide d’installation n’est plus présentée");
  assert.deepEqual(errors,[]);
  console.log("PASS aucune exception JavaScript");
} finally {
  for (const p of pending.values()) clearTimeout(p.timer);
  pending.clear();
  if (ws?.readyState===WebSocket.OPEN) ws.close();
  chrome.kill("SIGTERM");
}
