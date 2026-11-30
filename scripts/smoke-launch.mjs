#!/usr/bin/env node
/** Smoke HTTP des pages publiques + APIs protégées. Usage : npm run smoke -- [baseUrl] */
const base = (process.argv[2] || "http://127.0.0.1:8787").replace(/\/$/, "");

const publicPages = [
  "/",
  "/connexion",
  "/inscription",
  "/confidentialite",
  "/cgu",
  "/mentions-legales",
  "/abonnement",
  "/after-d-after",
  "/salons",
  "/a-propos",
  "/partenaires",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
];

const lockedApis = ["/api/pulse", "/api/search", "/api/carte"];

async function check(path, expectStatuses, init) {
  const url = `${base}${path}`;
  try {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      ...init,
    });
    const ok = expectStatuses.includes(res.status);
    console.log(`${ok ? "✔" : "✖"} ${res.status} ${path}`);
    return ok;
  } catch (error) {
    console.log(`✖ ERR ${path} — ${error instanceof Error ? error.message : error}`);
    return false;
  }
}

let failed = 0;
console.log(`Smoke PulseGay → ${base}`);
for (const path of publicPages) {
  if (!(await check(path, [200]))) failed += 1;
}
for (const path of lockedApis) {
  if (!(await check(path, [401, 403]))) failed += 1;
}
// Checkout sans session → 401 ; webhook sans secret/signature → 400/503
if (
  !(await check("/api/stripe/checkout", [401, 403, 503], {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
    },
    body: JSON.stringify({ offerId: "plus_week" }),
  }))
)
  failed += 1;
if (
  !(await check("/api/stripe/webhook", [400, 503], {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }))
)
  failed += 1;

if (failed) {
  console.error(`Échec : ${failed} contrôle(s). Démarre le serveur (npm run start) si besoin.`);
  process.exit(1);
}
console.log("Smoke OK.");
