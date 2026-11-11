import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { handlePulse } from "../lib/pulse.ts";

function fixture() {
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  const migrations = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    sql.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  function prepare(query, args = []) {
    const stmt = sql.prepare(query);
    const parameters = /\?\d/.test(query)
      ? [Object.fromEntries(args.map((value, i) => [`?${i + 1}`, value]))]
      : args;
    return {
      bind: (...values) => prepare(query, values),
      first: async () => stmt.get(...parameters) ?? null,
      all: async () => ({ results: stmt.all(...parameters) }),
      run: async () => ({ meta: { changes: stmt.run(...parameters).changes } }),
    };
  }
  return async (id, payload, query = "") => {
    const origin = "https://pulsegay.test";
    const request = new Request(
      origin + "/api/pulse" + query,
      payload
        ? {
            method: "POST",
            headers: { "content-type": "application/json", origin },
            body: JSON.stringify(payload),
          }
        : {},
    );
    const response = await handlePulse(
      request,
      {
        prepare,
        batch: async (statements) => {
          sql.exec("BEGIN");
          try {
            const result = await Promise.all(statements.map((s) => s.run()));
            sql.exec("COMMIT");
            return result;
          } catch (error) {
            sql.exec("ROLLBACK");
            throw error;
          }
        },
      },
      id,
    );
    return [response.status, await response.json()];
  };
}

const profile = (pseudo, birthdate = "1998-03-18") => ({
  action: "profile",
  pseudo,
  birthdate,
  city: "Paris",
  bio: "",
  consent: true,
});

test("les membres non inscrits, mineurs et sans consentement sont bloqués", async () => {
  const call = fixture();
  assert.equal((await call(null))[0], 401);
  assert.equal((await call("adult", { action: "create" }))[0], 403);
  assert.equal((await call("minor", profile("Mineur", "2015-01-01")))[0], 422);
  assert.equal(
    (await call("adult", { ...profile("Membre"), consent: false }))[0],
    422,
  );
});

test("le membre peut modifier son profil sans ressaisir sa date de naissance", async () => {
  const call = fixture();
  assert.equal((await call("adult", profile("Membre")))[0], 200);
  assert.equal(
    (
      await call("adult", {
        action: "profile",
        pseudo: "Membre mis à jour",
        city: "Lyon",
        bio: "Bonjour",
        birthdate: "",
      })
    )[0],
    200,
  );
  const account = (await call("adult"))[1].account;
  assert.equal(account.city, "Lyon");
  assert.equal(account.birthdate, undefined);
  const exported = (await call("adult", undefined, "?export=1"))[1];
  assert.equal(exported.profile.birthdate, "1998-03-18");
  assert.equal((await call("adult", profile("Membre", "1995-01-01")))[0], 422);
});

test("seul un candidat accepté peut lire l’adresse et la capacité est respectée", async () => {
  const call = fixture();
  for (const [id, name] of [
    ["host", "Hôte"],
    ["a", "Alpha"],
    ["b", "Bravo"],
    ["out", "Externe"],
  ]) {
    assert.equal((await call(id, profile(name)))[0], 200);
  }
  const [created, chill] = await call("host", {
    action: "create",
    title: "Soirée ensemble",
    description: "On se retrouve pour un apéro.",
    category: "sortie",
    city: "Paris",
    district: "11e",
    starts_at: "2099-02-01T18:00:00.000Z",
    capacity: 1,
    address: "123 rue privée",
  });
  assert.equal(created, 200);
  assert.equal((await call("a"))[1].chills[0].address, undefined);
  for (const id of ["a", "b"])
    assert.equal(
      (await call(id, { action: "apply", id: chill.id, note: "Hello !" }))[0],
      200,
    );
  const applications = (await call("host"))[1].applications;
  const target = applications.find((a) => a.applicant_id === "a").id;
  assert.equal((await call("out", undefined, "?chat=" + target))[0], 404);
  assert.equal(
    (
      await call("out", { action: "decide", id: target, status: "accepted" })
    )[0],
    404,
  );
  assert.equal(
    (await call("a", { action: "send", id: target, body: "Bonjour !" }))[0],
    200,
  );
  assert.equal(
    (await call("host", undefined, "?chat=" + target))[1].messages.length,
    1,
  );
  const outcomes = await Promise.all(
    applications.map((a) =>
      call("host", { action: "decide", id: a.id, status: "accepted" }),
    ),
  );
  assert.deepEqual(outcomes.map((x) => x[0]).sort(), [200, 409]);
  for (const id of ["a", "b"]) {
    const record = (await call(id))[1].chills[0];
    assert.equal(
      record.address,
      record.status === "accepted" ? "123 rue privée" : undefined,
    );
  }
  assert.equal((await call("out"))[1].chills[0].address, undefined);
  assert.equal(
    (await call("host", { action: "cancel", id: chill.id }))[0],
    200,
  );
  for (const id of ["a", "b"]) {
    const cancelled = (await call(id))[1];
    assert.equal(cancelled.chills[0].address, undefined);
    assert.equal(cancelled.notifications[0].chill_id, chill.id);
    assert.ok(cancelled.notifications[0].cancelled_at);
  }
  assert.equal((await call("a", { action: "block", id: "host" }))[0], 200);
  assert.equal((await call("a"))[1].chills.length, 0);
  assert.equal((await call("a", undefined, "?chat=" + target))[0], 404);
  assert.equal(
    (await call("host", { action: "delete", confirm: "SUPPRIMER" }))[0],
    200,
  );
  assert.equal((await call("out"))[1].chills.length, 0);
});
