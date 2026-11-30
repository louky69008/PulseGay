import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyEmailBlocksForMember, recordEmailBlock } from "../lib/email-blocks.ts";
import { handlePulse } from "../lib/pulse.ts";

function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    sql.exec(readFileSync(new URL(file, dir), "utf8"));
  }
  function prepare(query, args = []) {
    const stmt = sql.prepare(query);
    const params = /\?\d/.test(query) ? [Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))] : args;
    return {
      bind: (...v) => prepare(query, v),
      first: async () => stmt.get(...params) ?? null,
      all: async () => ({ results: stmt.all(...params) }),
      run: async () => ({ meta: { changes: Number(stmt.run(...params).changes) } }),
    };
  }
  const db = { prepare, batch: async () => [] };
  const add = (id, email) =>
    sql.prepare(
      "INSERT INTO members(id,email,pseudo,birthdate,city,bio,consent_at,details) VALUES(?,?,?,?,?,?,?,?)",
    ).run(id, email, `User ${id}`, "1990-01-01", "Paris", "", "ok", "{}");
  return { sql, db, add };
}

test("blocage e-mail survit à la suppression puis recréation du compte cible", async (t) => {
  const f = fixture(t);
  f.add("author", "author@test.local");
  f.add("target", "prey@test.local");
  await recordEmailBlock(f.db, "author", "target", "prey@test.local");
  assert.ok(f.sql.prepare("SELECT 1 FROM blocks WHERE author_id='author' AND target_id='target'").get());
  assert.ok(f.sql.prepare("SELECT 1 FROM email_blocks WHERE author_id='author'").get());

  f.sql.prepare("DELETE FROM members WHERE id='target'").run();
  assert.equal(f.sql.prepare("SELECT 1 FROM blocks WHERE author_id='author' AND target_id='target'").get(), undefined);
  assert.ok(f.sql.prepare("SELECT 1 FROM email_blocks WHERE author_id='author'").get(), "hash email conservé");

  f.add("reborn", "prey@test.local");
  await applyEmailBlocksForMember(f.db, "reborn", "prey@test.local");
  assert.ok(f.sql.prepare("SELECT 1 FROM blocks WHERE author_id='author' AND target_id='reborn'").get());
});

test("action block PulseGay enregistre email_blocks", async (t) => {
  const f = fixture(t);
  f.add("a", "a@test.local");
  f.add("b", "b@test.local");
  const origin = "https://pulsegay.test";
  const response = await handlePulse(
    new Request(origin + "/api/pulse", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ action: "block", id: "b" }),
    }),
    f.db,
    "a",
  );
  assert.equal(response.status, 200);
  assert.ok(f.sql.prepare("SELECT 1 FROM email_blocks WHERE author_id='a'").get());
});

test("block libère les places chill acceptées", async (t) => {
  const f = fixture(t);
  f.add("host", "host@test.local");
  f.add("guest", "guest@test.local");
  const starts = new Date(Date.now() + 86_400_000).toISOString();
  f.sql
    .prepare(
      "INSERT INTO chills(id,owner_id,title,description,category,city,district,starts_at,capacity,listing_kind) VALUES(?,?,?,?,?,?,?,?,?,?)",
    )
    .run("ch1", "host", "Soirée test", "Description assez longue", "soiree", "Paris", "", starts, 4, "host");
  f.sql
    .prepare(
      "INSERT INTO applications(id,chill_id,applicant_id,note,status,created_at) VALUES(?,?,?,?,?,?)",
    )
    .run("app1", "ch1", "guest", "Salut", "accepted", new Date().toISOString());
  const origin = "https://pulsegay.test";
  const response = await handlePulse(
    new Request(origin + "/api/pulse", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ action: "block", id: "guest" }),
    }),
    f.db,
    "host",
  );
  assert.equal(response.status, 200);
  const row = f.sql.prepare("SELECT status FROM applications WHERE id='app1'").get();
  assert.equal(row.status, "rejected");
});
