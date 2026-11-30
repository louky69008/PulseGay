import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { reportQueue, opsDashboard } from "../lib/moderation.ts";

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
      batch: async () => [],
    };
  }
  const db = {
    prepare: (q) => prepare(q),
    batch: async (statements) => {
      const results = [];
      for (const s of statements) results.push(await s.run());
      return results;
    },
  };
  sql.prepare(
    "INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,details,role) VALUES(?,?,?,?,?,?,?,?)",
  ).run("admin", "Admin", "1990-01-01", "Paris", "", "ok", "{}", "admin");
  sql.prepare(
    "INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,details) VALUES(?,?,?,?,?,?,?)",
  ).run("user", "User", "1990-01-01", "Paris", "", "ok", "{}");
  return { sql, db };
}

test("ops dashboard compte salons, After d’After, tickets et signalements", async (t) => {
  const f = fixture(t);
  const now = new Date(Date.now() + 86_400_000).toISOString();
  f.sql.prepare(
    "INSERT INTO chills(id,owner_id,title,description,category,city,district,starts_at,capacity,listing_kind) VALUES(?,?,?,?,?,?,?,?,?,?)",
  ).run("c1", "user", "Soirée", "Description longue", "soiree", "Paris", "", now, 8, "host");
  f.sql.prepare("INSERT INTO member_rooms(member_id,room,consent_at) VALUES(?,?,?)").run("user", "trans-trav", "ok");
  f.sql.prepare("INSERT INTO member_rooms(member_id,room,consent_at) VALUES(?,?,?)").run("user", "pompeurs", "ok");
  f.sql.prepare(
    "INSERT INTO support_tickets(id,author_id,subject,body,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
  ).run("t1", "user", "Aide", "Message de test assez long", "open", now, now);
  f.sql.prepare(
    "INSERT INTO reports(id,author_id,kind,target_id,reason,created_at) VALUES(?,?,?,?,?,?)",
  ).run("r1", "admin", "member", "user", "Motif de test", now);

  const stats = await opsDashboard(f.db);
  assert.equal(stats.after_listings, 1);
  assert.equal(stats.room_trans, 1);
  assert.equal(stats.room_pompeurs, 1);
  assert.equal(stats.open_tickets, 1);
  assert.equal(stats.open_reports, 1);

  const queue = await reportQueue(f.db);
  assert.equal(queue.results[0].kind, "member");
  assert.equal(queue.results[0].target_id, "user");
});
