import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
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
  const db = {
    prepare,
    batch: async (statements) => {
      sql.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        sql.exec("COMMIT");
        return results;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  sql.prepare(
    "INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,details) VALUES(?,?,?,?,?,?,?)",
  ).run("a", "Host", "1990-01-01", "Paris", "", "ok", "{}");
  const call = async (payload) => {
    const origin = "https://pulsegay.test";
    const response = await handlePulse(
      new Request(origin + "/api/pulse", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
      db,
      "a",
    );
    return [response.status, await response.json()];
  };
  return { sql, call };
}

test("édition d’un chill : propriétaire peut modifier titre et adresse", async (t) => {
  const f = fixture(t);
  const starts = new Date(Date.now() + 86_400_000).toISOString();
  const [createStatus, created] = await f.call({
    action: "create",
    listing_kind: "host",
    title: "Soirée initiale",
    description: "Description assez longue",
    category: "soiree",
    city: "Paris",
    district: "11e",
    starts_at: starts,
    capacity: 8,
    address: "12 rue secrète",
  });
  assert.equal(createStatus, 200);
  const [editStatus] = await f.call({
    action: "edit",
    id: created.id,
    title: "Soirée mise à jour",
    description: "Nouvelle description OK",
    category: "soiree",
    city: "Lyon",
    district: "Part-Dieu",
    starts_at: new Date(Date.now() + 172_800_000).toISOString(),
    capacity: 10,
    address: "99 avenue privée",
  });
  assert.equal(editStatus, 200);
  const row = f.sql.prepare("SELECT title,city FROM chills WHERE id=?").get(created.id);
  assert.equal(row.title, "Soirée mise à jour");
  assert.equal(row.city, "Lyon");
  const place = f.sql.prepare("SELECT address FROM meeting_places WHERE chill_id=?").get(created.id);
  assert.equal(place.address, "99 avenue privée");
});
