import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { sendEmailVerification, requestEmailVerification, confirmEmailVerification } from "../src/product/lib/email-verification.ts";
import { confirmPasswordReset } from "../src/product/lib/password-reset.ts";
import { createSessionToken, readSessionUserId } from "../src/product/lib/session.ts";
import { createResetMailer } from "../src/product/lib/reset-mail.ts";

const origin = "https://pulsegay.test";
const request = (body, source = origin) => new Request(`${origin}/api/auth/verify`, {
  method: "POST", headers: { origin: source, "content-type": "application/json" }, body: JSON.stringify(body),
});
const hash = (token) => createHash("sha256").update(token).digest("hex");

function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) sql.exec(readFileSync(new URL(file, dir), "utf8"));
  function prepare(query, args = []) {
    const stmt = sql.prepare(query);
    const params = /\?\d/.test(query) ? [Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))] : args;
    const execute = () => ({ meta: { changes: Number(stmt.run(...params).changes) } });
    return { bind: (...v) => prepare(query, v), first: async () => stmt.get(...params) ?? null, run: async () => execute(), execute };
  }
  const db = { prepare, batch: async (statements) => {
    sql.exec("BEGIN");
    try { const results = statements.map((s) => s.execute()); sql.exec("COMMIT"); return results; }
    catch (error) { sql.exec("ROLLBACK"); throw error; }
  } };
  for (const [id, email, pseudo] of [["a", "alpha@example.test", "Alpha"], ["b", "bravo@example.test", "Bravo"]]) {
    sql.prepare("INSERT INTO members(id,email,password_hash,pseudo,birthdate,city,bio,consent_at) VALUES(?,?,?,?,?,?,?,?)")
      .run(id, email, "empreinte-fictive", pseudo, "1990-01-01", "Paris", "", "ok");
  }
  const deliveries = [];
  const mailer = { origin, send: async (email, link) => { deliveries.push({ email, link }); return true; } };
  const tokenAt = (i = 0) => new URLSearchParams(new URL(deliveries[i].link).hash.slice(1)).get("token");
  const send = (id = "a", delivery = mailer) => sendEmailVerification(db, id, delivery);
  const confirm = (token) => confirmEmailVerification(request({ token }), db);
  return { sql, db, deliveries, mailer, tokenAt, send, confirm };
}

test("e-mail vérification : lien reçu simulé, empreinte seule stockée, validité 24 h", async (t) => {
  const f = fixture(t);
  assert.equal(await f.send(), "sent");
  assert.equal(f.deliveries[0].email, "alpha@example.test");
  const row = f.sql.prepare("SELECT * FROM email_verifications").get();
  assert.equal(row.token_hash, hash(f.tokenAt()));
  assert.notEqual(row.token_hash, f.tokenAt());
  assert.equal(Date.parse(row.expires_at) - Date.parse(row.created_at), 86_400_000);
  assert.equal(new URL(f.deliveries[0].link).pathname, "/verifier-email");
  assert.equal(new URL(f.deliveries[0].link).search, "");
});

test("e-mail vérification : confirmation unique, autres membres inchangés", async (t) => {
  const f = fixture(t);
  await f.send();
  const response = await f.confirm(f.tokenAt());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.ok(f.sql.prepare("SELECT email_verified_at FROM members WHERE id='a'").get().email_verified_at);
  assert.equal(f.sql.prepare("SELECT email_verified_at FROM members WHERE id='b'").get().email_verified_at, null);
  assert.equal((await f.confirm(f.tokenAt())).status, 422);
  assert.equal(await f.send(), "verified");
});


test("e-mail vérification : compte utilisable localement, blocage optionnel avant confirmation", async (t) => {
  const f = fixture(t);
  const token = await createSessionToken("a");
  const session = new Request(origin, { headers: { cookie: `pulsegay_session=${token}` } });
  assert.equal(await readSessionUserId(session, f.db), "a");
  assert.equal(await readSessionUserId(session, f.db, true), null);
  await f.send(); await f.confirm(f.tokenAt());
  assert.equal(await readSessionUserId(session, f.db, true), "a");
});

test("e-mail vérification : absence service ne crée aucun jeton et ne valide pas le compte", async (t) => {
  const f = fixture(t);
  assert.equal(await f.send("a", null), "disabled");
  assert.equal((await requestEmailVerification(request({}), f.db, "a", null)).status, 503);
  assert.equal(f.sql.prepare("SELECT count(*) n FROM email_verifications").get().n, 0);
  assert.equal(f.sql.prepare("SELECT email_verified_at FROM members WHERE id='a'").get().email_verified_at, null);
});

test("e-mail vérification : demande réservée au compte connecté, aucun jeton HTTP", async (t) => {
  const f = fixture(t);
  assert.equal((await requestEmailVerification(request({}), f.db, null, f.mailer)).status, 401);
  const response = await requestEmailVerification(request({ email: "bravo@example.test" }), f.db, "a", f.mailer);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.token, undefined);
  assert.equal(body.preview, undefined);
  assert.equal(f.deliveries[0].email, "alpha@example.test");
});

test("e-mail vérification : expiration, inconnu et format invalide refusés", async (t) => {
  const f = fixture(t);
  await f.send();
  assert.equal((await f.confirm("invalide")).status, 422);
  assert.equal((await f.confirm("0".repeat(64))).status, 422);
  f.sql.prepare("UPDATE email_verifications SET expires_at=?").run(new Date(Date.now() - 1).toISOString());
  assert.equal((await f.confirm(f.tokenAt())).status, 422);
});

test("e-mail vérification : refus si adresse du compte modifiée depuis l’envoi", async (t) => {
  const f = fixture(t);
  await f.send();
  f.sql.prepare("UPDATE members SET email='autre@example.test' WHERE id='a'").run();
  assert.equal((await f.confirm(f.tokenAt())).status, 422);
  assert.equal(f.sql.prepare("SELECT email_verified_at FROM members WHERE id='a'").get().email_verified_at, null);
});

test("e-mail vérification : confirmations concurrentes et invalidation des autres liens", async (t) => {
  const f = fixture(t);
  await f.send();
  f.sql.prepare("UPDATE email_verifications SET created_at=?").run(new Date(Date.now() - 61_000).toISOString());
  await f.send();
  const responses = await Promise.all([f.confirm(f.tokenAt(1)), f.confirm(f.tokenAt(1))]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 422]);
  assert.equal((await f.confirm(f.tokenAt(0))).status, 422);
  assert.equal(f.sql.prepare("SELECT count(*) n FROM email_verifications WHERE used_at IS NULL").get().n, 0);
});

test("e-mail vérification : liens mot de passe et vérification non interchangeables", async (t) => {
  const f = fixture(t);
  await f.send();
  assert.equal((await confirmPasswordReset(request({ token: f.tokenAt(), password: "nouveau-password-test" }), f.db)).status, 422);
  const resetToken = "a".repeat(64);
  f.sql.prepare("INSERT INTO password_resets(id,member_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)")
    .run("reset", "a", hash(resetToken), new Date(Date.now() + 60_000).toISOString(), new Date().toISOString());
  assert.equal((await f.confirm(resetToken)).status, 422);
});

test("e-mail vérification : renvoi limité par minute et par heure", async (t) => {
  const f = fixture(t);
  const deliveries = await Promise.all([f.send(), f.send()]);
  assert.deepEqual(deliveries.sort(), ["limited", "sent"]);
  for (let i = 1; i < 6; i++) {
    f.sql.prepare("UPDATE email_verifications SET created_at=?").run(new Date(Date.now() - 61_000).toISOString());
    await f.send();
  }
  assert.equal(f.deliveries.length, 5);
  assert.equal((await requestEmailVerification(request({}), f.db, "a", f.mailer)).status, 429);
});

test("e-mail vérification : échec livraison invalide le lien et conserve le compte non vérifié", async (t) => {
  const f = fixture(t);
  const failed = { origin, send: async (email, link) => { f.deliveries.push({ email, link }); throw new Error("test"); } };
  assert.equal(await f.send("a", failed), "failed");
  assert.equal((await f.confirm(f.tokenAt())).status, 422);
  assert.equal(f.sql.prepare("SELECT email_verified_at FROM members WHERE id='a'").get().email_verified_at, null);
});

test("e-mail vérification : origine étrangère et requête volumineuse refusées", async (t) => {
  const f = fixture(t);
  assert.equal((await requestEmailVerification(request({}, "https://intrus.test"), f.db, "a", f.mailer)).status, 400);
  assert.equal((await f.confirm("x".repeat(5000))).status, 400);
  assert.equal((await confirmEmailVerification(new Request(origin + "/api/auth/verify"), f.db)).status, 400);
  assert.equal(f.deliveries.length, 0);
});

test("e-mail vérification : échec transaction annule toute validation", async (t) => {
  const f = fixture(t);
  await f.send();
  f.sql.exec("CREATE TRIGGER fail_verification BEFORE UPDATE ON email_verifications WHEN NEW.used_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'rollback'); END;");
  assert.equal((await f.confirm(f.tokenAt())).status, 503);
  assert.equal(f.sql.prepare("SELECT email_verified_at FROM members WHERE id='a'").get().email_verified_at, null);
  assert.equal(f.sql.prepare("SELECT used_at FROM email_verifications").get().used_at, null);
});

test("e-mail vérification : message fournisseur simulé, sans réseau réel", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    payload = JSON.parse(options.body);
    return new Response(null, { status: 201 });
  });
  const mailer = createResetMailer({ apiKey: "cle-fictive-test", sender: "service@example.test", publicUrl: origin }, "verification");
  assert.equal(await mailer.send("alpha@example.test", origin + "/verifier-email#token=exemple"), true);
  assert.match(payload.subject, /Confirme/);
  assert.match(payload.textContent, /24 heures/);
});
