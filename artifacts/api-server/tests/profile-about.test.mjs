import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfileAbout, validateProfileAbout } from "../src/product/lib/profile-about.ts";
import { handlePulse } from "../src/product/lib/pulse.ts";

const directory = new URL("../drizzle/", import.meta.url);

function fixture(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  sqlite.exec("PRAGMA foreign_keys=ON");
  for (const file of readdirSync(directory).filter((entry) => entry.endsWith(".sql")).sort())
    sqlite.exec(readFileSync(new URL(file, directory), "utf8"));
  function prepare(sql, args = []) {
    const statement = sqlite.prepare(sql);
    const parameters = /\?\d/.test(sql)
      ? [Object.fromEntries(args.map((value, i) => [`?${i + 1}`, value]))]
      : args;
    return {
      bind: (...values) => prepare(sql, values),
      first: async () => statement.get(...parameters) ?? null,
      all: async () => ({ results: statement.all(...parameters) }),
      run: async () => ({ meta: { changes: statement.run(...parameters).changes } }),
    };
  }
  const db = {
    prepare,
    batch: async (statements) => {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
  const call = async (viewer, query = "", payload) => {
    const origin = "https://pulsegay.test";
    const request = new Request(`${origin}/api/pulse${query}`, payload ? {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify(payload),
    } : {});
    const response = await handlePulse(request, db, viewer);
    return { status: response.status, data: await response.json() };
  };
  return { call, sqlite };
}

const createProfile = (pseudo, fields = {}) => ({
  action: "profile", pseudo, city: "Lyon", bio: "Présentation", birthdate: "1990-01-01",
  consent: true, ...fields,
});

test("l’éditeur refuse les données non valides et limite les champs à ceux connus", () => {
  const about = emptyProfileAbout();
  assert.ok(validateProfileAbout(about));
  assert.equal(validateProfileAbout({ ...about, publicFields: ["constructor"] }), null);
  assert.equal(validateProfileAbout({ ...about, tagline: "a".repeat(101) }), null);
  assert.equal(validateProfileAbout({ ...about, meetingTypes: ["meeting"] }), null);
  assert.equal(validateProfileAbout({ ...about, mobility: "unknown" }), null);
});

test("un champ reste privé tant que son propriétaire ne l’autorise pas, puis peut être masqué à nouveau", async (t) => {
  const { call, sqlite } = fixture(t);
  const about = { ...emptyProfileAbout(), tagline: "Accroche de démonstration", pronouns: "Secret",
    languages: "français, espagnol, français", meetingTypes: ["date", "date"], publicFields: ["tagline", "languages", "meetingTypes"] };
  assert.equal((await call("a", "", createProfile("Milo", { about }))).status, 200);
  assert.equal((await call("b", "", createProfile("Élias"))).status, 200);
  const owner = await call("a");
  assert.equal(owner.status, 200);
  assert.equal(owner.data.account.about.pronouns, "Secret");
  assert.deepEqual(owner.data.account.about.meetingTypes, ["date"]);
  assert.deepEqual((await call("b", "?member=a")).data.member.about, {
    tagline: "Accroche de démonstration", languages: "français, espagnol", meetingTypes: ["date"],
  });
  assert.equal((await call("a", "?export=1")).data.profile.about.pronouns, "Secret");
  sqlite.prepare("UPDATE members SET subscription_tier='plus',incognito=1 WHERE id='a'").run();
  assert.deepEqual((await call("b", "?member=a")).data.member.about, {});
  sqlite.prepare("UPDATE members SET incognito=0 WHERE id='a'").run();
  assert.equal((await call("a", "", createProfile("Milo", { about: { ...about, publicFields: [] } }))).status, 200);
  assert.deepEqual((await call("b", "?member=a")).data.member.about, {});
});

test("une fiche invalide ou un pseudo indisponible ne modifie pas les champs sauvegardés", async (t) => {
  const { call, sqlite } = fixture(t);
  const about = { ...emptyProfileAbout(), tagline: "Avant", publicFields: ["tagline"] };
  assert.equal((await call("a", "", createProfile("Milo", { about }))).status, 200);
  assert.equal((await call("b", "", createProfile("Élias"))).status, 200);
  const change = { ...about, tagline: "Après" };
  assert.equal((await call("a", "", createProfile("Milo", { about: { ...change, publicFields: ["invalid"] } }))).status, 422);
  assert.equal((await call("a", "", createProfile("Élias", { about: change }))).status, 409);
  assert.equal((await call("a", "", createProfile("Milo"))).status, 200);
  assert.equal((await call("a")).data.account.about.tagline, "Avant");
  assert.equal((await call("a", "", { action: "delete", confirm: "SUPPRIMER" })).status, 200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM member_profile_details").get().n, 0);
});
