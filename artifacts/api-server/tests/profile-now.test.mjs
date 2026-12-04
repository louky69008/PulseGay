import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import {
  isNowAvailable,
  isPublicNowAvailable,
  nowAvailabilityUntil,
} from "../src/product/lib/profile-now.ts";

const start = Date.parse("2026-12-04T10:00:00.000Z");
const expiry = "2026-12-04T10:30:00.000Z";

test("Now is an opt-in and expires after 30 minutes", () => {
  assert.equal(nowAvailabilityUntil(true, start), expiry);
  assert.equal(nowAvailabilityUntil(false, start), null);
  assert.equal(isNowAvailable(expiry, start), true);
  assert.equal(isNowAvailable(expiry, Date.parse(expiry) - 1), true);
  assert.equal(isNowAvailable(expiry, Date.parse(expiry)), false);
  assert.equal(isNowAvailable(expiry, Date.parse(expiry) + 1), false);
});

test("Now does not expose a hidden or invalid status to other members", () => {
  assert.equal(isPublicNowAvailable(expiry, false, start), true);
  assert.equal(isPublicNowAvailable(expiry, true, start), false);
  assert.equal(isPublicNowAvailable(expiry, false, Date.parse(expiry)), false);
  for (const invalid of [null, undefined, 0, "bogus", "2099", "2099-02-31T10:00:00.000Z"]) {
    assert.equal(isNowAvailable(invalid, start), false);
    assert.equal(isPublicNowAvailable(invalid, false, start), false);
  }
});

test("migration leaves existing members opted out and permits setting and clearing Now", () => {
  const sql = new DatabaseSync(":memory:");
  try {
    const dir = new URL("../drizzle/", import.meta.url);
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql") && f < "0027").sort()) {
      sql.exec(readFileSync(new URL(file, dir), "utf8"));
    }
    sql.prepare(
      "INSERT INTO members (id, pseudo, birthdate, city, bio, consent_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run("m1", "Milo", "1998-06-02", "Lyon", "", new Date(start).toISOString());
    sql.exec(readFileSync(new URL("0027_profile_now.sql", dir), "utf8"));

    const read = sql.prepare("SELECT now_until FROM members WHERE id = 'm1'");
    const update = sql.prepare("UPDATE members SET now_until = ? WHERE id = 'm1'");
    assert.equal(read.get().now_until, null);
    update.run(nowAvailabilityUntil(true, start));
    assert.equal(read.get().now_until, expiry);
    update.run(nowAvailabilityUntil(false, start));
    assert.equal(read.get().now_until, null);
  } finally {
    sql.close();
  }
});
