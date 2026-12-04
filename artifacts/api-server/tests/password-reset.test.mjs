import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { requestPasswordReset, confirmPasswordReset } from "../src/product/lib/password-reset.ts";
import { hashPassword, verifyPassword } from "../src/product/lib/auth.ts";
import { createSessionToken, readSessionUserId } from "../src/product/lib/session.ts";
import { createResetMailer } from "../src/product/lib/reset-mail.ts";

const origin = "https://pulsegay.test";
const request = (route, body, source = origin) => new Request(`${origin}/api/auth/${route}`, {
  method: "POST", headers: { origin: source, "content-type": "application/json" }, body: JSON.stringify(body),
});
const digest = (token) => createHash("sha256").update(token).digest("hex");

async function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) sql.exec(readFileSync(new URL(file, dir), "utf8"));
  function prepare(query, args = []) {
    const stmt = sql.prepare(query);
    const parameters = /\?\d/.test(query)
      ? [Object.fromEntries(args.map((value, i) => [`?${i + 1}`, value]))] : args;
    return {
      bind: (...values) => prepare(query, values),
      first: async () => stmt.get(...parameters) ?? null,
      execute: () => ({ meta: { changes: Number(stmt.run(...parameters).changes) } }),
      run: async () => ({ meta: { changes: Number(stmt.run(...parameters).changes) } }),
    };
  }
  const db = { prepare, batch: async (statements) => {
    sql.exec("BEGIN");
    try { const results = statements.map((stmt) => stmt.execute()); sql.exec("COMMIT"); return results; }
    catch (error) { sql.exec("ROLLBACK"); throw error; }
  } };
  const oldPassword = "ancien-mot-de-passe-test";
  const oldHash = await hashPassword(oldPassword);
  sql.prepare("INSERT INTO members (id,email,password_hash,pseudo,birthdate,city,bio,consent_at) VALUES (?,?,?,?,?,?,?,?)")
    .run("test", "test@example.test", oldHash, "TestReset", "1990-01-01", "Paris", "", "ok");
  const deliveries = [];
  const mailer = { origin, send: async (email, link) => { deliveries.push({ email, link }); return true; } };
  const tokenAt = (i = 0) => new URLSearchParams(new URL(deliveries[i].link).hash.slice(1)).get("token");
  const forgot = (email = "test@example.test", delivery = mailer) => requestPasswordReset(request("forgot", { email }), db, delivery);
  const reset = (token, password = "nouveau-mot-de-passe-test") => confirmPasswordReset(request("reset", { token, password }), db);
  return { sql, db, mailer, deliveries, tokenAt, forgot, reset, oldPassword, oldHash };
}

test("réinitialisation : réponse identique, sans jeton, pour adresse connue et inconnue", async (t) => {
  const f = await fixture(t);
  const known = await f.forgot(" TEST@EXAMPLE.TEST ");
  const body = await known.json();
  const unknown = await f.forgot("absent@example.test");
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(await unknown.json(), body);
  assert.equal(body.preview, undefined);
  assert.equal(body.token, undefined);
  assert.equal(known.headers.get("cache-control"), "private, no-store");
  assert.equal(f.deliveries.length, 1);
  const token = f.tokenAt();
  assert.match(token, /^[a-f0-9]{64}$/);
  const row = f.sql.prepare("SELECT token_hash,expires_at,created_at FROM password_resets").get();
  assert.equal(row.token_hash, digest(token));
  assert.notEqual(row.token_hash, token);
  assert.equal(Date.parse(row.expires_at) - Date.parse(row.created_at), 1_800_000);
  assert.equal(new URL(f.deliveries[0].link).search, "");
});

test("réinitialisation : aucun lien ni jeton créé sans service e-mail", async (t) => {
  const f = await fixture(t);
  const response = await f.forgot("test@example.test", null);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.preview, undefined);
  assert.equal(f.sql.prepare("SELECT count(*) n FROM password_resets").get().n, 0);
});

test("réinitialisation : ancien mot de passe remplacé, lien et anciennes sessions invalidés", async (t) => {
  const f = await fixture(t);
  const oldSession = await createSessionToken("test");
  const sessionRequest = (token) => new Request(origin, { headers: { cookie: `pulsegay_session=${token}` } });
  assert.equal(await readSessionUserId(sessionRequest(oldSession), f.db), "test");
  await f.forgot();
  assert.equal((await f.reset(f.tokenAt())).status, 200);
  const row = f.sql.prepare("SELECT password_hash,session_version FROM members WHERE id='test'").get();
  assert.equal(await verifyPassword("nouveau-mot-de-passe-test", row.password_hash), true);
  assert.equal(await verifyPassword(f.oldPassword, row.password_hash), false);
  assert.equal(row.session_version, 1);
  assert.equal((await f.reset(f.tokenAt())).status, 422);
  assert.equal(await readSessionUserId(sessionRequest(oldSession), f.db), null);
  const newSession = await createSessionToken("test", row.session_version);
  assert.equal(await readSessionUserId(sessionRequest(newSession), f.db), "test");
});


test("réinitialisation : expiration, jeton inconnu et mot de passe trop court refusés", async (t) => {
  const f = await fixture(t);
  await f.forgot();
  assert.equal((await f.reset(f.tokenAt(), "court")).status, 422);
  assert.equal((await f.reset("invalide")).status, 422);
  assert.equal((await f.reset("0".repeat(64))).status, 422);
  f.sql.prepare("UPDATE password_resets SET expires_at=?").run(new Date(Date.now() - 1).toISOString());
  assert.equal((await f.reset(f.tokenAt())).status, 422);
  assert.equal(f.sql.prepare("SELECT password_hash FROM members WHERE id='test'").get().password_hash, f.oldHash);
});

test("réinitialisation : deux confirmations concurrentes ne réussissent pas deux fois", async (t) => {
  const f = await fixture(t);
  await f.forgot();
  const responses = await Promise.all([f.reset(f.tokenAt()), f.reset(f.tokenAt(), "autre-nouveau-mot-de-passe")]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 422]);
  assert.equal(f.sql.prepare("SELECT session_version FROM members WHERE id='test'").get().session_version, 1);
});

test("réinitialisation : tous les autres liens sont invalidés après un changement", async (t) => {
  const f = await fixture(t);
  await f.forgot();
  f.sql.prepare("UPDATE password_resets SET created_at=?").run(new Date(Date.now() - 61_000).toISOString());
  await f.forgot();
  assert.equal(f.deliveries.length, 2);
  assert.equal((await f.reset(f.tokenAt(1))).status, 200);
  assert.equal((await f.reset(f.tokenAt(0))).status, 422);
});

test("réinitialisation : cadence d’une minute et plafond de cinq envois par heure", async (t) => {
  const f = await fixture(t);
  await Promise.all([f.forgot(), f.forgot()]);
  assert.equal(f.deliveries.length, 1);
  for (let n = 1; n < 6; n++) {
    f.sql.prepare("UPDATE password_resets SET created_at=?").run(new Date(Date.now() - 61_000).toISOString());
    assert.equal((await f.forgot()).status, 200);
  }
  assert.equal(f.deliveries.length, 5);
});

test("réinitialisation : refus origine externe, corps surdimensionné et JSON invalide", async (t) => {
  const f = await fixture(t);
  assert.equal((await requestPasswordReset(request("forgot", { email: "test@example.test" }, "https://intrus.test"), f.db, f.mailer)).status, 400);
  assert.equal((await requestPasswordReset(request("forgot", { email: "x".repeat(5000) }), f.db, f.mailer)).status, 400);
  const malformed = new Request(`${origin}/api/auth/reset`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: "{" });
  assert.equal((await confirmPasswordReset(malformed, f.db)).status, 400);
  assert.equal(f.deliveries.length, 0);
});

test("réinitialisation : échec de livraison neutre et lien invalidé", async (t) => {
  const f = await fixture(t);
  const failedMailer = { origin, send: async (email, link) => { f.deliveries.push({ email, link }); throw new Error("refus"); } };
  const known = await f.forgot("test@example.test", failedMailer);
  const unknown = await f.forgot("absent@example.test", failedMailer);
  assert.deepEqual(await known.json(), await unknown.json());
  assert.equal((await f.reset(f.tokenAt())).status, 422);
});

test("réinitialisation : échec de transaction ne change ni mot de passe ni session", async (t) => {
  const f = await fixture(t);
  await f.forgot();
  f.sql.exec("CREATE TRIGGER fail_reset BEFORE UPDATE ON password_resets WHEN NEW.used_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'test rollback'); END;");
  assert.equal((await f.reset(f.tokenAt())).status, 503);
  const row = f.sql.prepare("SELECT password_hash,session_version FROM members WHERE id='test'").get();
  assert.equal(row.password_hash, f.oldHash);
  assert.equal(row.session_version, 0);
  assert.equal(f.sql.prepare("SELECT used_at FROM password_resets").get().used_at, null);
});

test("e-mail : envoi Brevo simulé sans appel réseau réel", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.method, "POST");
    payload = JSON.parse(options.body);
    return new Response(null, { status: 201 });
  });
  const mailer = createResetMailer({ apiKey: "cle-fictive-test", sender: "service@example.test", publicUrl: origin });
  assert.equal(await mailer.send("test@example.test", `${origin}/reinitialiser#token=exemple`), true);
  assert.equal(payload.to[0].email, "test@example.test");
  assert.match(payload.textContent, /30 minutes/);
});

test("e-mail : configuration obligatoire et origine de lien autorisée", () => {
  assert.equal(createResetMailer({}), null);
  const base = { apiKey: "cle-fictive-test", sender: "service@example.test" };
  assert.equal(createResetMailer({ ...base, publicUrl: "http://pulsegay.test" }), null);
  assert.equal(createResetMailer({ ...base, publicUrl: "https://user:pass@pulsegay.test" }), null);
  assert.equal(createResetMailer({ ...base, publicUrl: "https://pulsegay.test/path" }), null);
  assert.equal(createResetMailer({ ...base, publicUrl: origin }).origin, origin);
  assert.equal(createResetMailer({ ...base, publicUrl: "http://127.0.0.1:5199", allowLoopback: true }).origin, "http://127.0.0.1:5199");
});
