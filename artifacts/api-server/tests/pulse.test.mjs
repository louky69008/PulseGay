import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { handlePulse } from "../src/product/lib/pulse.ts";
import { handlePortrait } from "../src/product/lib/portrait.ts";
import { handleMemberMap } from "../src/product/lib/member-map.ts";
import { reportQueue, removeReportedMessage } from "../src/product/lib/moderation.ts";
import { tasteScore } from "../src/product/lib/recommandations.ts";
import { canViewReadReceipts, SUBSCRIPTION_PLANS } from "../src/product/lib/profile-options.ts";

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
  const db = {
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
  };
  const call = async (id, payload, query = "") => {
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
    const response = await handlePulse(request, db, id, async () => "Traduction simulée");
    return [response.status, await response.json()];
  };
  call.portrait = (
    id,
    method,
    bytes,
    target = id,
    contentType = "image/webp",
  ) => {
    const origin = "https://pulsegay.test";
    return handlePortrait(
      new Request(origin + "/api/portrait?id=" + encodeURIComponent(target), {
        method,
        headers:
          method === "GET" ? {} : { origin, "content-type": contentType },
        body: bytes,
      }),
      db,
      id,
    );
  };
  call.map = async (id, payload, origin = "https://pulsegay.test") => {
    const request = new Request("https://pulsegay.test/api/carte", payload
      ? {
          method: "POST",
          headers: { "content-type": "application/json", origin },
          body: JSON.stringify(payload),
        }
      : {});
    const response = await handleMemberMap(request, db, id);
    return [response.status, await response.json(), response.headers];
  };
  call.sql = sql;
  call.db = db;
  return call;
}

const profile = (pseudo, birthdate = "1998-03-18") => ({
  action: "profile",
  pseudo,
  birthdate,
  city: "Paris",
  bio: "",
  consent: true,
});

const setTier = (call, id, tier) =>
  call.sql.prepare("UPDATE members SET subscription_tier=?, subscription_until=? WHERE id=?").run(tier, new Date(Date.now() + 30 * 86_400_000).toISOString(), id);

test("la migration du profil conserve les comptes déjà inscrits", () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  const migrations = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(migrations).filter((f) => /^000[0-4]_.*\.sql$/.test(f)).sort())
    sql.exec(readFileSync(new URL(file, migrations), "utf8"));
  sql.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,joined_at) VALUES(?,?,?,?,?,?,?)")
    .run("legacy", "Ancien membre", "1990-01-01", "Paris", "Bio", "2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
  sql.prepare("INSERT INTO member_locations(member_id,mode,latitude,longitude,updated_at) VALUES(?,?,?,?,?)")
    .run("legacy", "approximate", 48000000, 2000000, "2026-01-01T00:00:00.000Z");
  sql.exec("BEGIN");
  for (const file of readdirSync(migrations).filter((f) => /^000[5-7]_.*\.sql$/.test(f)).sort())
    sql.exec(readFileSync(new URL(file, migrations), "utf8"));
  sql.exec("COMMIT");
  const migrated = sql.prepare("SELECT pseudo,show_age,x_handle,identity,health_preference FROM members WHERE id='legacy'").get();
  assert.deepEqual({ ...migrated }, { pseudo: "Ancien membre", show_age: 1, x_handle: "", identity: null, health_preference: null });
  assert.equal(sql.prepare("SELECT mode FROM member_locations WHERE member_id='legacy'").get().mode, "approximate");
  assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(), []);
  assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(), []);
  assert.throws(() => sql.prepare("UPDATE members SET show_age=2 WHERE id='legacy'").run());
});

test("la grille et les portraits exigent un profil PulseGay inscrit", async () => {
  const call = fixture();
  assert.equal((await call("membre", profile("Membre existant")))[0], 200);
  assert.equal((await call(null))[0], 401);
  assert.equal(
    (await call.portrait(null, "GET", undefined, "membre")).status,
    401,
  );
  assert.equal(
    (await call.portrait("nouveau", "GET", undefined, "membre")).status,
    403,
  );
  const [status, beforeProfile] = await call("nouveau");
  assert.equal(status, 200);
  assert.equal(beforeProfile.account, null);
  assert.deepEqual(beforeProfile.members, []);
  assert.equal((await call("nouveau", profile("Nouveau membre")))[0], 200);
  const [afterStatus, registered] = await call("nouveau");
  assert.equal(afterStatus, 200);
  assert.equal(registered.members[0].pseudo, "Membre existant");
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

test("l’âge masqué reste visible pour son propriétaire, pas pour les autres membres ni les matchs", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  await call("b", profile("Bravo"));
  const edit = { action: "profile", pseudo: "Bravo", city: "Paris", bio: "Salut" };
  assert.equal((await call("b"))[1].account.showAge, true);
  assert.equal((await call("b", { ...edit, showAge: false, bio: "a".repeat(500) }))[0], 200);
  assert.equal((await call("b", { ...edit, bio: "b".repeat(501) }))[0], 422);
  assert.equal((await call("b", { ...edit, showAge: "false" }))[0], 422);
  const own = (await call("b"))[1].account;
  assert.equal(typeof own.age, "number");
  assert.equal(own.showAge, false);
  const peers = (await call("a"))[1].members;
  assert.equal(peers[0].age, null);
  assert.equal("birthdate" in peers[0], false);
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  assert.equal((await call("a"))[1].matches[0].age, null);
  assert.equal((await call("a", undefined, "?member=b"))[1].member.age, null);
  const exported = (await call("b", undefined, "?export=1"))[1].profile;
  assert.equal(exported.show_age, 0);
  assert.equal((await call("b", edit))[0], 200);
  assert.equal((await call("b"))[1].account.showAge, false);
  assert.equal((await call("b", { ...edit, showAge: true }))[0], 200);
  assert.equal(typeof (await call("a"))[1].members[0].age, "number");
});

test("les identifiants sociaux sont publiés sur le détail, effaçables et absents des listes", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  await call("b", profile("Bravo"));
  const edit = { action: "profile", pseudo: "Bravo", city: "Paris", bio: "Salut" };
  assert.equal((await call("b", { ...edit, xHandle: "@bravo.x", snapchatHandle: "bravo_snap", instagramHandle: "bravo.insta" }))[0], 200);
  const account = (await call("b"))[1].account;
  assert.equal(account.xHandle, "bravo.x");
  assert.equal(account.snapchatHandle, "bravo_snap");
  assert.equal(account.instagramHandle, "bravo.insta");
  const grid = (await call("a"))[1].members[0];
  assert.equal("xHandle" in grid, false);
  assert.equal("x_handle" in grid, false);
  assert.equal("birthdate" in grid, false);
  assert.equal((await call("a", undefined, "?member=b"))[1].member.instagramHandle, "bravo.insta");
  assert.equal((await call(null, undefined, "?member=b"))[0], 401);
  assert.equal((await call("stranger", undefined, "?member=b"))[0], 403);
  assert.equal((await call("b", { ...edit, xHandle: "https://example.com" }))[0], 422);
  assert.equal((await call("b", { ...edit, snapchatHandle: "avec espace" }))[0], 422);
  assert.equal((await call("b", { ...edit, xHandle: "" }))[0], 200);
  assert.equal((await call("b"))[1].account.xHandle, "");
  assert.equal((await call("a", undefined, "?member=b"))[1].member.snapchatHandle, "bravo_snap");
  await call("a", { action: "block", id: "b" });
  assert.equal((await call("a", undefined, "?member=b"))[0], 404);
  assert.equal((await call("b", undefined, "?member=a"))[0], 404);
});

test("les choix sensibles exigent un accord distinct et disparaissent dès leur retrait", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  await call("b", profile("Bravo"));
  const edit = { action: "profile", pseudo: "Bravo", city: "Paris", bio: "Salut" };
  assert.equal((await call("b", { ...edit, identity: "gay" }))[0], 422);
  assert.equal((await call("b", { ...edit, healthPreference: "prep" }))[0], 422);
  assert.equal((await call("b", { ...edit, identity: "unknown", identityConsent: true }))[0], 422);
  assert.equal((await call("b", { ...edit, identity: "bi", identityConsent: true, healthPreference: "prep", healthConsent: true }))[0], 200);
  const own = (await call("b"))[1].account;
  assert.equal(own.identity, "bi");
  assert.equal(own.identityConsent, true);
  assert.equal(own.healthPreference, "prep");
  assert.equal(own.healthConsent, true);
  assert.equal((await call("b", edit))[0], 200);
  assert.equal((await call("b"))[1].account.healthPreference, "prep");
  assert.equal((await call("a", undefined, "?member=b"))[1].member.identity, "bi");
  assert.equal((await call("a", undefined, "?member=b"))[1].member.healthPreference, "prep");
  assert.equal("identity" in (await call("a"))[1].members[0], false);
  call.sql.prepare("UPDATE members SET identity_consent_at=NULL,health_consent_at=NULL WHERE id='b'").run();
  assert.equal((await call("a", undefined, "?member=b"))[1].member.identity, "");
  assert.equal((await call("a", undefined, "?member=b"))[1].member.healthPreference, "");
  assert.equal((await call("b", { ...edit, identity: "bi", identityConsent: true, healthPreference: "prep", healthConsent: true }))[0], 200);
  const exported = (await call("b", undefined, "?export=1"))[1].profile;
  assert.equal(exported.identity, "bi");
  assert.match(exported.identity_consent_at, /^\d{4}-/);
  assert.equal((await call("b", { ...edit, identity: "", healthPreference: "" }))[0], 200);
  assert.equal((await call("a", undefined, "?member=b"))[1].member.identity, "");
  assert.equal((await call("a", undefined, "?member=b"))[1].member.healthPreference, "");
  const cleared = (await call("b", undefined, "?export=1"))[1].profile;
  assert.equal(cleared.identity, null);
  assert.equal(cleared.identity_consent_at, null);
  assert.equal(cleared.health_preference, null);
  assert.equal(cleared.health_consent_at, null);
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
  await setTier(call, "a", "gold");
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

function webp(chunks = [["VP8L", Uint8Array.of(0x2f, 0, 0, 0, 0)]]) {
  const total =
    12 +
    chunks.reduce(
      (size, [, data]) => size + 8 + data.length + (data.length & 1),
      0,
    );
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  const tag = (at, value) => bytes.set(new TextEncoder().encode(value), at);
  tag(0, "RIFF");
  view.setUint32(4, total - 8, true);
  tag(8, "WEBP");
  let offset = 12;
  for (const [name, data] of chunks) {
    tag(offset, name);
    view.setUint32(offset + 4, data.length, true);
    bytes.set(data, offset + 8);
    offset += 8 + data.length + (data.length & 1);
  }
  return bytes;
}

test("la découverte expose seulement la présence approximative et les likes sortants", async () => {
  const call = fixture();
  for (const [id, name] of [
    ["a", "Alpha"],
    ["b", "Bravo"],
    ["c", "Charlie"],
  ])
    assert.equal((await call(id, profile(name)))[0], 200);
  const first = (await call("a"))[1];
  assert.equal(first.account.photo, null);
  assert.equal(first.members.find((m) => m.id === "b").liked, false);
  assert.equal(first.members.find((m) => m.id === "b").online, false);
  assert.match(
    first.members.find((m) => m.id === "b").joined_at,
    /^\d{4}-\d\d-\d\dT/,
  );
  await call("b");
  assert.equal(
    (await call("a"))[1].members.find((m) => m.id === "b").online,
    true,
  );
  assert.equal(
    (await call("a", { action: "like", id: "b", liked: true }))[0],
    200,
  );
  assert.equal(
    (await call("a", { action: "like", id: "b", liked: true }))[0],
    200,
  );
  assert.equal(
    (await call("a"))[1].members.find((m) => m.id === "b").liked,
    true,
  );
  assert.equal(
    (await call("b"))[1].members.find((m) => m.id === "a").liked,
    false,
  );
  assert.equal(
    (await call("a", { action: "like", id: "b", liked: false }))[0],
    200,
  );
  assert.equal(
    (await call("a", { action: "like", id: "b", liked: false }))[0],
    200,
  );
  assert.equal(
    (await call("a", { action: "like", id: "missing", liked: true }))[0],
    404,
  );
  assert.equal((await call("b", { action: "block", id: "a" }))[0], 200);
  assert.equal(
    (await call("a", { action: "like", id: "b", liked: true }))[0],
    404,
  );
  assert.equal(
    (await call("a"))[1].members.some((m) => m.id === "b"),
    false,
  );
  call.sql
    .prepare("UPDATE members SET last_seen_at=? WHERE id=?")
    .run("2000-01-01T00:00:00.000Z", "c");
  assert.equal(
    (await call("a"))[1].members.find((m) => m.id === "c").online,
    false,
  );
});

test("les likes réciproques ouvrent seuls une discussion privée et son export", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]])
    assert.equal((await call(id, profile(name)))[0], 200);
  for (const id of ["a", "b"]) await setTier(call, id, "gold");
  assert.deepEqual((await call("a"))[1].matches, []);
  assert.equal((await call("a", { action: "like", id: "b", liked: true }))[0], 200);
  assert.deepEqual((await call("a"))[1].matches, []);
  assert.equal((await call("a", undefined, "?match=b"))[0], 404);
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Salut" }))[0], 404);
  assert.equal((await call("b", { action: "like", id: "a", liked: true }))[0], 200);
  const match = (await call("a"))[1].matches[0];
  assert.equal(match.id, "b");
  assert.equal(match.pseudo, "Bravo");
  assert.equal(match.last_message, null);
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Salut" }))[0], 200);
  const sent = (await call("b", undefined, "?match=a"))[1].messages;
  assert.equal(sent.length, 1);
  assert.equal(sent[0].sender_id, "a");
  assert.equal(sent[0].body, "Salut");
  assert.equal((await call("c", undefined, "?match=a"))[0], 404);
  assert.equal((await call("c", { action: "send-match", id: "a", body: "Intrus" }))[0], 404);
  assert.equal((await call("a", undefined, "?match=a"))[0], 404);
  assert.equal((await call("a"))[1].matches[0].last_message, "Salut");
  const exported = (await call("a", undefined, "?export=1"))[1];
  assert.equal(exported.match_messages.length, 1);
  assert.equal(exported.match_messages[0].body, "Salut");
  assert.equal((await call("b", undefined, "?export=1"))[1].match_messages.length, 0);
});

test("retirer un like ou bloquer masque immédiatement l’historique conservé", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]])
    await call(id, profile(name));
  for (const id of ["a", "b"]) await setTier(call, id, "gold");
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  await call("a", { action: "send-match", id: "b", body: "Message privé" });
  await call("b", { action: "like", id: "a", liked: false });
  assert.deepEqual((await call("a"))[1].matches, []);
  assert.equal((await call("a", undefined, "?match=b"))[0], 404);
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Non" }))[0], 404);
  await call("b", { action: "like", id: "a", liked: true });
  assert.equal((await call("b", undefined, "?match=a"))[1].messages.length, 1);
  await call("b", { action: "block", id: "a" });
  assert.deepEqual((await call("a"))[1].matches, []);
  assert.equal((await call("a", undefined, "?match=b"))[0], 404);
  assert.equal((await call("b", { action: "send-match", id: "a", body: "Non" }))[0], 404);
});

test("un message de match ne peut être signalé que par un participant autorisé", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]])
    await call(id, profile(name));
  for (const id of ["a", "b"]) await setTier(call, id, "gold");
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  await call("a", { action: "send-match", id: "b", body: "À signaler" });
  const id = (await call("a", undefined, "?match=b"))[1].messages[0].id;
  assert.equal((await call("c", { action: "report", id, kind: "message", reason: "Spam" }))[0], 404);
  assert.equal((await call("b", { action: "report", id, kind: "message", reason: "Spam" }))[0], 200);
  const queued = (await reportQueue(call.db)).results;
  assert.equal(queued[0].subject, "À signaler");
  await removeReportedMessage(call.db, queued[0].id, id, new Date().toISOString());
  assert.equal((await call("b", undefined, "?match=a"))[1].messages.length, 0);
  assert.ok((await reportQueue(call.db)).results[0].resolved_at);
  await call("b", { action: "like", id: "a", liked: false });
  assert.equal((await call("a", { action: "report", id, kind: "message", reason: "Spam" }))[0], 404);
});

test("le destinataire peut signaler un message de match après unlike ou blocage", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]])
    await call(id, profile(name));
  for (const id of ["a", "b"]) await setTier(call, id, "gold");
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  await call("a", { action: "send-match", id: "b", body: "Premier message" });
  await call("a", { action: "send-match", id: "b", body: "Deuxième message" });
  const messages = (await call("b", undefined, "?match=a"))[1].messages;
  const closedQuery = "?match-reports=closed";
  assert.deepEqual((await call("b", undefined, closedQuery))[1].reportable, []);
  await call("b", { action: "like", id: "a", liked: false });
  const reportable = (await call("b", undefined, closedQuery))[1].reportable;
  assert.equal(reportable.length, 2);
  assert.deepEqual(reportable.map((item) => item.id).sort(), messages.map((item) => item.id).sort());
  for (const item of reportable) {
    assert.deepEqual(Object.keys(item).sort(), ["created_at", "id", "pseudo"]);
    assert.equal(item.pseudo, "Alpha");
  }
  assert.deepEqual((await call("a", undefined, closedQuery))[1].reportable, []);
  assert.deepEqual((await call("c", undefined, closedQuery))[1].reportable, []);
  assert.equal((await call("b", undefined, "?match=a"))[0], 404);
  assert.equal((await call("b", { action: "send-match", id: "a", body: "Réponse" }))[0], 404);
  assert.equal((await call("c", { action: "report", id: messages[0].id, kind: "message", reason: "Spam" }))[0], 404);
  assert.equal((await call("a", { action: "report", id: messages[0].id, kind: "message", reason: "Spam" }))[0], 404);
  assert.equal((await call("b", { action: "report", id: messages[0].id, kind: "message", reason: "Spam" }))[0], 200);
  await call("b", { action: "block", id: "a" });
  assert.equal((await call("b", undefined, "?match=a"))[0], 404);
  assert.deepEqual((await call("b", undefined, closedQuery))[1].reportable.map((item) => item.id), [messages[1].id]);
  assert.equal((await call("b", { action: "report", id: messages[1].id, kind: "message", reason: "Spam" }))[0], 200);
});

test("la carte exige un membre majeur et des choix de partage explicites", async () => {
  const call = fixture();
  assert.equal((await call.map(null))[0], 401);
  assert.equal((await call.map("inconnu"))[0], 403);
  assert.equal((await call("a", profile("Alpha")))[0], 200);
  call.sql.prepare("INSERT INTO members (id,pseudo,birthdate,city,bio,consent_at) VALUES ('minor','Mineur','2015-01-01','Paris','','ok'),('no_consent','Sans consentement','1998-01-01','Paris','',''),('invalid_age','Âge invalide','pas-une-date','Paris','','ok')").run();
  assert.equal((await call.map("minor"))[0], 403);
  assert.equal((await call.map("no_consent"))[0], 403);
  assert.equal((await call.map("invalid_age"))[0], 403);
  assert.deepEqual((await call.map("a"))[1], { own: null, members: [] });
  assert.equal((await call.map("a", { mode: "approximate", latitude: 48.8566, longitude: 2.3522 }, "https://intrus.test"))[0], 403);
  assert.equal((await call.map("a", { mode: "exact", latitude: 48.8566, longitude: 2.3522 }))[0], 422);
  assert.equal((await call.map("a", { mode: "approximate", latitude: 86, longitude: 2.3522 }))[0], 422);
  assert.equal((await call.map("a", { mode: "approximate", latitude: 48.8566, longitude: Infinity }))[0], 422);
  assert.equal((await call.map("a", { mode: "approximate", latitude: 48.8566, longitude: 2.3522 }))[0], 200);
  assert.equal((await call.map("a"))[1].own.mode, "approximate");
  assert.equal((await call.map("a", { mode: "hidden" }))[0], 200);
  assert.deepEqual((await call.map("a"))[1], { own: null, members: [] });
  assert.equal((await call("a", undefined, "?export=1"))[1].location, null);
});

test("la carte arrondit le partage approximatif et masque les membres bloqués", async () => {
  const call = fixture();
  for (const [id, pseudo] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]])
    assert.equal((await call(id, profile(pseudo)))[0], 200);
  assert.equal((await call.map("a", { mode: "approximate", latitude: 48.8566, longitude: 2.3522 }))[0], 200);
  const own = (await call.map("a"))[1].own;
  assert.deepEqual([own.mode, own.latitude, own.longitude], ["approximate", 48.86, 2.36]);
  assert.deepEqual((await call.map("b"))[1].members.map(({ id, latitude, longitude }) => [id, latitude, longitude]), [["a", 48.86, 2.36]]);
  assert.deepEqual((await call("a", undefined, "?export=1"))[1].location.latitude, 48.86);
  assert.equal((await call.map("b", { mode: "exact", latitude: 43.6047, longitude: 1.4442 }))[0], 422);
  await call.map("b", { mode: "approximate", latitude: 43.6047, longitude: 1.4442 });
  const bravo = (await call.map("c"))[1].members.find(({ id }) => id === "b");
  assert.deepEqual([bravo.mode, bravo.latitude, bravo.longitude], ["approximate", 43.6, 1.44]);
  assert.deepEqual((await call.map("c"))[1].members.map(({ id }) => id), ["a", "b"]);
  await call("b", { action: "block", id: "a" });
  assert.deepEqual((await call.map("b"))[1].members, []);
  assert.deepEqual((await call.map("a"))[1].members, []);
  assert.deepEqual((await call.map("c"))[1].members.map(({ id }) => id), ["a", "b"]);
  await call.map("a", { mode: "hidden" });
  assert.deepEqual((await call.map("c"))[1].members.map(({ id }) => id), ["b"]);
  call.sql.prepare("DELETE FROM members WHERE id='b'").run();
  assert.deepEqual((await call.map("c"))[1].members, []);
});

test("les portraits WebP sont privés, bornés, sans métadonnées et supprimés en cascade", async () => {
  const call = fixture();
  const valid = webp();
  assert.equal((await call.portrait(null, "GET", undefined, "a")).status, 401);
  assert.equal((await call.portrait("a", "PUT", valid)).status, 403);
  for (const [id, name] of [
    ["a", "Alpha"],
    ["b", "Bravo"],
  ])
    assert.equal((await call(id, profile(name)))[0], 200);
  assert.equal(
    (await call.portrait("a", "PUT", valid, "a", "image/png")).status,
    415,
  );
  assert.equal(
    (await call.portrait("a", "PUT", new Uint8Array(300_001))).status,
    413,
  );
  const withExif = webp([
    ["VP8L", Uint8Array.of(0x2f, 0, 0, 0, 0)],
    ["EXIF", Uint8Array.of(1)],
  ]);
  assert.equal((await call.portrait("a", "PUT", withExif)).status, 422);
  assert.equal((await call.portrait("a", "PUT", valid)).status, 200);
  assert.equal((await call("a"))[1].account.photo, "/api/portrait?id=a");
  assert.equal(
    (await call("b"))[1].members.find((m) => m.id === "a").photo,
    "/api/portrait?id=a",
  );
  const response = await call.portrait("b", "GET", undefined, "a");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), valid);
  assert.equal(
    (await call("a", undefined, "?export=1"))[1].portrait.photo,
    "/api/portrait?id=a",
  );
  assert.equal((await call("b", { action: "block", id: "a" }))[0], 200);
  assert.equal((await call.portrait("b", "GET", undefined, "a")).status, 404);
  assert.equal((await call.portrait("a", "GET", undefined, "a")).status, 200);
  assert.equal(
    (await call("a", { action: "delete", confirm: "SUPPRIMER" }))[0],
    200,
  );
  assert.equal(
    call.sql.prepare("SELECT COUNT(*) AS count FROM portraits").get().count,
    0,
  );
});

test("les portraits bornent aussi les dimensions décodées des trois variantes WebP", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  // Images produites avec sharp et dimensions vérifiées par son décodeur.
  const samples = [
    [
      "UklGRjQAAABXRUJQVlA4ICgAAACQAQCdASoBAAEAAUAmJYgCdLoAA5gA/vmo7+1Niqnnd+hRsol8wAAA",
      200,
    ], // VP8 1x1
    ["UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAdQmkrUqv+BiOh/AAA=", 200], // VP8L 1x1
    [
      "UklGRlAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAgFZQOCAoAAAAkAEAnQEqAQABAAFAJiWIAnS6AAOYAP75qO/tTYqp53foUbKJfMAAAA==",
      200,
    ], // VP8X 1x1
    [
      "UklGRmAAAABXRUJQVlA4IFQAAACwBgCdASoBBAEAPm02mUmkIyKhIIgAgA2JaW7hdUlwAAE9tiLxBUc9sReIKjntiLxBUc9sReIKjntiLxBT0AD+/1SX//FAKRw53/6+AKeJAAAAAAA=",
      422,
    ], // VP8 1025x1
    ["UklGRh4AAABXRUJQVlA4TBEAAAAvAAQAAAdQmkrUqv+BiOh/AAA=", 422], // VP8L 1025x1
    [
      "UklGRk4AAABXRUJQVlA4TEEAAAAv58P5AAdQmkrUqv8BAUnS//9kRP8z/vOf//znP//5z3/+85///Oc///nPf/7zn//85z//+c9//vOf//znP/8nAwA=",
      200,
    ], // VP8L 1000x1000
    [
      "UklGRkwAAABXRUJQVlA4TEAAAAAv6MP5AAdQmkrUqv8BAEX6/58i+p/63//+97///e9///vf//73v//973//+9///ve///3vf//73//+97///c8E",
      422,
    ], // VP8L 1001x1000
    [
      "UklGRoQAAABXRUJQVlA4WAoAAAAQAAAAAAQAAAAAQUxQSAoAAAABB1DAiAhERP8DVlA4IFQAAACwBgCdASoBBAEAPm02mUmkIyKhIIgAgA2JaW7hdUlwAAE9tiLxBUc9sReIKjntiLxBUc9sReIKjntiLxBT0AD+/1SX//FAKRw53/6+AKeJAAAAAAA=",
      422,
    ], // VP8X 1025x1
  ];
  for (const [base64, expected] of samples) {
    const response = await call.portrait(
      "a",
      "PUT",
      Buffer.from(base64, "base64"),
    );
    assert.equal(response.status, expected);
  }
  const mismatch = Buffer.from(samples[2][0], "base64");
  mismatch[24] = 1; // VP8X canvas 2x1 while its VP8 frame is 1x1.
  assert.equal((await call.portrait("a", "PUT", mismatch)).status, 422);

  const original = Buffer.from(samples[2][0], "base64");
  const withIcc = Buffer.alloc(original.length + 12);
  original.copy(withIcc, 0, 0, 30);
  Buffer.from("ICCP").copy(withIcc, 30);
  withIcc.writeUInt32LE(4, 34);
  withIcc.set([1, 2, 3, 4], 38);
  original.copy(withIcc, 42, 30);
  withIcc.writeUInt32LE(withIcc.length - 8, 4);
  withIcc[20] = 0x30; // ICC + alpha in VP8X.
  assert.equal((await call.portrait("a", "PUT", withIcc)).status, 200);
  const stored = await call.portrait("a", "GET", undefined, "a");
  assert.deepEqual(
    new Uint8Array(await stored.arrayBuffer()),
    new Uint8Array(original),
  );
});

test("le profil étendu respecte la visibilité, les vues et le mode incognito", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  await call("b", profile("Bravo"));
  setTier(call, "a", "plus");
  const extended = {
    action: "profile",
    pseudo: "Bravo",
    city: "Paris",
    bio: "Salut",
    birthdate: "",
    details: {
      gender: "homme-trans",
      genderMore: ["Androgyne"],
      tribes: ["Ours", "Geek"],
      interestedTribes: ["Twink"],
      lookingFor: ["Amitié", "Plaisir"],
      meetingPlaces: ["Bar"],
      height: "180",
      weight: "75",
      morphology: "Sportif",
      position: "Versa",
      ethnicity: "Métis",
      relationship: "Célibataire",
      showBody: true,
      travel: [{ city: "Lyon", postal: "69000", start: "2026-12-01", end: "2026-12-05" }],
      hivStatus: "Négatif",
      lastTest: "2026-10-01",
      protection: ["Préservatif"],
      chatOrder: "Visage d'abord",
      nsfw: "Me demander à chaque fois",
      spotify: "bravo",
      visibility: { body: true, tribes: true, health: true, travel: true, socials: true },
      incognito: true,
    },
  };
  assert.equal((await call("b", extended))[0], 403);

  delete extended.details.incognito;
  assert.equal((await call("b", extended))[0], 200);
  const account = (await call("b"))[1].account;
  assert.deepEqual(account.details.tribes, ["Ours", "Geek"]);
  assert.equal(account.details.body, undefined);

  const seen = (await call("a", undefined, "?member=b"))[1].member;
  assert.deepEqual(seen.details.tribes, ["Ours", "Geek"]);
  assert.equal(seen.details.body.height, "180");
  assert.equal(seen.details.health.hivStatus, "Négatif");
  assert.equal(seen.details.music.spotify, "bravo");

  extended.details.visibility = { body: false, tribes: false, health: false, travel: false, socials: false };
  assert.equal((await call("b", extended))[0], 200);
  const hidden = (await call("a", undefined, "?member=b"))[1].member;
  assert.equal(hidden.details.body, null);
  assert.deepEqual(hidden.details.tribes, []);
  assert.equal(hidden.details.health, null);
  assert.deepEqual(hidden.details.travel, []);
  assert.equal(hidden.details.music, null);

  const reverse = (await call("b", undefined, "?member=a"))[1].member;
  assert.equal(reverse.viewedMe, false); // Gratuit ne voit pas ses visiteurs.
});

test("Gratuit et Essentiel limitent à un message par discussion, Libre permet de continuer", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]])
    await call(id, profile(name));
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Salut" }))[0], 200);
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Encore gratuit" }))[0], 403);
  await setTier(call, "a", "plus");
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Salut" }))[0], 403);
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Encore" }))[0], 403);
  await setTier(call, "a", "gold");
  assert.equal((await call("a", { action: "send-match", id: "b", body: "Encore" }))[0], 200);
});

test("les accusés de lecture sont annoncés uniquement dans les offres payantes", () => {
  const freePlan = SUBSCRIPTION_PLANS.find((plan) => plan.id === "free");
  const plusPlan = SUBSCRIPTION_PLANS.find((plan) => plan.id === "plus");
  const goldPlan = SUBSCRIPTION_PLANS.find((plan) => plan.id === "gold");
  assert.ok(freePlan.features.every((feature) => !/statut lu|accusés/i.test(feature)));
  assert.ok(plusPlan.features.includes("Accusés de lecture des messages"));
  assert.ok(goldPlan.features.includes("Tout Essentiel"));
  for (const tier of ["free", "inconnu", undefined, null]) assert.equal(canViewReadReceipts(tier, "member"), false);
  for (const tier of ["plus", "gold"]) assert.equal(canViewReadReceipts(tier, "member"), true);
  assert.equal(canViewReadReceipts("free", "moderator"), false);
  assert.equal(canViewReadReceipts("free", "admin"), true);
});

test("un gratuit ne reçoit pas les accusés, un abonné les voit même si le destinataire est gratuit", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]]) await call(id, profile(name));
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  const [status, sent] = await call("a", { action: "send-match", id: "b", body: "Salut" });
  assert.equal(status, 200);
  const received = (await call("b", undefined, "?match=a"))[1].messages;
  assert.equal(Object.hasOwn(received[0], "read_at"), false);
  const timestamp = call.sql.prepare("SELECT read_at FROM match_messages WHERE id=?").get(sent.messageId).read_at;
  assert.ok(timestamp);
  const freeMessages = (await call("a", undefined, "?match=b"))[1].messages;
  assert.equal(freeMessages[0].body, "Salut");
  assert.equal(Object.hasOwn(freeMessages[0], "read_at"), false);
  for (const tier of ["plus", "gold"]) {
    setTier(call, "a", tier);
    const messages = (await call("a", undefined, "?match=b"))[1].messages;
    assert.equal(messages[0].read_at, timestamp);
  }
  setTier(call, "a", "free");
  assert.equal(Object.hasOwn((await call("a", undefined, "?match=b"))[1].messages[0], "read_at"), false);
});

test("l’export gratuit ne permet pas de contourner les accusés de lecture payants", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]]) await call(id, profile(name));
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  await call("a", { action: "send-match", id: "b", body: "Message exporté" });
  await call("b", undefined, "?match=a");
  const freeExport = (await call("a", undefined, "?export=1"))[1].match_messages;
  assert.equal(freeExport.length, 1);
  assert.equal(freeExport[0].body, "Message exporté");
  assert.equal(Object.hasOwn(freeExport[0], "read_at"), false);
  setTier(call, "a", "plus");
  assert.ok((await call("a", undefined, "?export=1"))[1].match_messages[0].read_at);
});

test("ouvrir une discussion ne marque pas les messages d’autres discussions comme lus", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]]) await call(id, profile(name));
  for (const peer of ["b", "c"]) {
    await call("a", { action: "like", id: peer, liked: true });
    await call(peer, { action: "like", id: "a", liked: true });
    assert.equal((await call(peer, { action: "send-match", id: "a", body: `Bonjour ${peer}` }))[0], 200);
  }
  await call("a", undefined, "?match=b");
  const state = () => call.sql.prepare("SELECT sender_id,read_at FROM match_messages ORDER BY sender_id").all();
  const rows = state();
  assert.ok(rows[0].read_at);
  assert.equal(rows[1].read_at, null);
  await call("a", undefined, "?match=b");
  assert.equal(state()[0].read_at, rows[0].read_at);
  await call("a", undefined, "?match=c");
  assert.ok(state()[1].read_at);
});

test("le privilège administrateur conserve les accusés sans les accorder aux modérateurs gratuits", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]]) await call(id, profile(name));
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  await call("a", { action: "send-match", id: "b", body: "Salut" });
  await call("b", undefined, "?match=a");
  call.sql.prepare("UPDATE members SET role='moderator' WHERE id='a'").run();
  assert.equal(Object.hasOwn((await call("a", undefined, "?match=b"))[1].messages[0], "read_at"), false);
  call.sql.prepare("UPDATE members SET role='admin' WHERE id='a'").run();
  assert.ok((await call("a", undefined, "?match=b"))[1].messages[0].read_at);
});

test("l’accusé de lecture est affiché dans la discussion", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]])
    await call(id, profile(name));
  for (const id of ["a", "b"]) await setTier(call, id, "gold");
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  await call("a", { action: "send-match", id: "b", body: "Salut" });
  const messages = (await call("b", undefined, "?match=a"))[1].messages;
  assert.equal(messages[0].read_at != null, true);
  assert.equal(messages[0].sender_id, "a");
});

test("l’indicateur de frappe nécessite l’abonnement Sans Limite", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]])
    await call(id, profile(name));
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  assert.equal((await call("a", { action: "typing", id: "b", typing: true }))[0], 403);
  await setTier(call, "a", "gold");
  assert.equal((await call("a", { action: "typing", id: "b", typing: true }))[0], 200);
  assert.equal((await call("b", undefined, "?match=a"))[1].typingPeer, false);
  setTier(call, "b", "gold");
  assert.equal((await call("b", undefined, "?match=a"))[1].typingPeer, true);
});

test("l’annulation d’un envoi nécessite l’abonnement Sans Limite", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]])
    await call(id, profile(name));
  for (const id of ["a", "b"]) await setTier(call, id, "gold");
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  const [, first] = await call("a", { action: "send-match", id: "b", body: "Envoisé" });
  assert.equal((await call("a", { action: "unsend", id: "b", messageId: first.messageId }))[0], 200);
  assert.equal((await call("a", { action: "unsend", id: "b", messageId: first.messageId }))[0], 404);
});

test("la traduction nécessite l’abonnement Sans Limite", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"]])
    await call(id, profile(name));
  await call("a", { action: "like", id: "b", liked: true });
  await call("b", { action: "like", id: "a", liked: true });
  assert.equal((await call("a", { action: "translate", id: "b", text: "Hello" }))[0], 403);
  await setTier(call, "a", "gold");
  const [status] = await call("a", { action: "translate", id: "b", text: "Hello" });
  assert.equal(status, 200);
});

test("la découverte est limitée à 50 profils pour le Gratuit et à 200 pour l’Essentiel", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  for (let i = 0; i < 60; i++) {
    await call(`m${i}`, profile(`Membre ${i}`));
  }
  const freeMembers = (await call("a"))[1].members;
  assert.equal(freeMembers.length, 50);
  await setTier(call, "a", "plus");
  const plusMembers = (await call("a"))[1].members;
  assert.equal(plusMembers.length, 60);
  await setTier(call, "a", "gold");
  const goldMembers = (await call("a"))[1].members;
  assert.equal(goldMembers.length, 60);
});

test("le score de goût reconnaît la compatibilité sexuelle, les tribus communes, les intérêts et le chat", () => {
  const viewer = {
    gender: "femme", genderMore: [], tribes: [], interestedTribes: ["Twink"],
    lookingFor: ["Discuter"], meetingPlaces: ["Café"], chatOrder: "Visage d'abord", tags: [],
  };
  const target = {
    gender: "femme", genderMore: [], tribes: ["Twink"], interestedTribes: [],
    lookingFor: ["Discuter"], meetingPlaces: ["Café"], chatOrder: "Visage d'abord", tags: [],
  };
  assert.equal(tasteScore(viewer, target), 15 + 3 + 2 + 2 + 5);
  assert.equal(tasteScore(null, target), 0);
  assert.equal(tasteScore(viewer, null), 0);
});

test("le goût inverse compte les tribus plus, les tags communs et le boost des offres", () => {
  const viewer = {
    gender: "femme", genderMore: [], tribes: ["Twink", "Bear"], interestedTribes: ["Sauna"],
    lookingFor: ["Discuter"], meetingPlaces: ["Café"], chatOrder: "Visage d'abord", tags: [],
  };
  const target = {
    gender: "femme", genderMore: [], tribes: ["Twink", "Bear"], interestedTribes: ["Twink", "Bear"],
    lookingFor: ["Discuter"], meetingPlaces: ["Café"], chatOrder: "Visage d'abord", tags: [],
  };
  assert.equal(tasteScore(viewer, target), 15 + 4 + 2 + 2 + 5);
  assert.equal(tasteScore(viewer, target, { viewerTags: ["sportif"], targetTags: ["sportif"] }), 15 + 4 + 2 + 2 + 5 + 1);
  assert.equal(tasteScore(viewer, target, { tier: "plus" }), Math.round(28 * 1.1));
  assert.equal(tasteScore(viewer, target, { tier: "gold", mutualLike: true }), Math.round((28 + 30) * 1.3));
});

test("le score de goût n’ajoute rien sans compatibilité ni match mutuel", () => {
  const viewer = {
    gender: "femme", genderMore: [], tribes: [], interestedTribes: ["Twink"],
    lookingFor: [], meetingPlaces: [], chatOrder: "", tags: [],
  };
  const target = {
    gender: "homme", genderMore: [], tribes: [], interestedTribes: [],
    lookingFor: [], meetingPlaces: [], chatOrder: "", tags: [],
  };
  assert.equal(tasteScore(viewer, target), 0);
  assert.equal(tasteScore(viewer, target, { mutualLike: false }), 0);
});

test("messages directs sans like ni match, privés et bloqués dans les deux sens", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]])
    assert.equal((await call(id, profile(name)))[0], 200);
  const msg = (who, peer, body) => call(who, { action: "send-direct", id: peer, body });
  assert.equal((await call("a", undefined, "?direct=b"))[0], 200);
  assert.equal((await msg("a", "a", "Ne pas me contacter moi-même"))[0], 404);
  const [sendStatus, sent] = await msg("a", "b", "Bonjour Bravo !");
  assert.equal(sendStatus, 200);
  assert.equal((await msg("a", "b", "Un deuxième message gratuit"))[0], 403);
  const [readStatus, read] = await call("b", undefined, "?direct=a");
  assert.equal(readStatus, 200);
  assert.equal(read.messages[0].body, "Bonjour Bravo !");
  assert.equal((await msg("b", "a", "Bonjour Alpha !"))[0], 200);
  assert.equal((await call("b"))[1].directThreads[0].id, "a");
  assert.deepEqual((await call("a"))[1].matches, []);
  assert.equal((await call("a", undefined, "?match=b"))[0], 404);
  assert.deepEqual((await call("c", undefined, "?direct=b"))[1].messages, []);
  assert.equal((await call("c", { action: "report", kind: "message", id: sent.messageId, reason: "Ce n’est pas mon message." }))[0], 404);
  assert.equal((await call("b", { action: "block", id: "a" }))[0], 200);
  assert.equal((await call("a", undefined, "?direct=b"))[0], 404);
  assert.equal((await msg("b", "a", "Contact bloqué"))[0], 404);
  assert.equal((await call("b", { action: "report", kind: "message", id: sent.messageId, reason: "Message reçu." }))[0], 200);
});

test("distance : deux partages GPS, arrondi, aucune coordonnée dans la fiche et retrait immédiat", async () => {
  const call = fixture();
  for (const [id, pseudo] of [["a", "Alpha"], ["b", "Bravo"]])
    assert.equal((await call(id, profile(pseudo)))[0], 200);
  const card = async () => (await call("a"))[1].members.find(m => m.id === "b");
  const detail = async () => (await call("a", undefined, "?member=b"))[1].member;
  assert.equal((await card()).distance, undefined);
  assert.equal((await call.map("a", { mode: "approximate", latitude: 45.7597, longitude: 4.8417 }))[0], 200);
  assert.equal((await detail()).distance, undefined);
  assert.equal((await call.map("b", { mode: "approximate", latitude: 45.781, longitude: 4.8411 }))[0], 200);
  assert.deepEqual((await call.map("b"))[1].own.latitude, 45.78);
  for (const profile of [await card(), await detail()]) {
    assert.equal(profile.distance, 2);
    for (const key of ["latitude", "longitude", "location_latitude", "location_longitude"])
      assert.equal(Object.hasOwn(profile, key), false);
  }
  assert.equal((await call("b", undefined, "?member=a"))[1].member.distance, 2);
  assert.equal((await call.map("b", { mode: "hidden" }))[0], 200);
  assert.equal((await card()).distance, undefined);
  assert.equal((await detail()).distance, undefined);
  call.sql.prepare("INSERT INTO member_locations (member_id,mode,latitude,longitude,updated_at) VALUES (?,?,?,?,?)")
    .run("b", "exact", 45781001, 4841101, new Date().toISOString());
  assert.deepEqual((await call.map("a"))[1].members, []);
  assert.equal((await detail()).distance, undefined);
});

test("Now s’active 30 minutes, s’arrête à la demande et respecte la présence masquée", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  await call("b", profile("Bravo"));
  assert.equal((await call("b", { action: "profile-now", enabled: true }))[1].now, true);
  assert.equal((await call("b"))[1].account.now, true);
  assert.equal((await call("a"))[1].members.find(m => m.id === "b").now, true);
  call.sql.prepare("UPDATE members SET hide_online=1 WHERE id=?").run("b");
  assert.equal((await call("a"))[1].members.find(m => m.id === "b").now, false);
  assert.equal((await call("b", { action: "profile-now", enabled: true }))[0], 403);
  assert.equal((await call("b", { action: "profile-now", enabled: false }))[1].now, false);
  assert.equal((await call("b"))[1].account.now, false);
});

test("favoris privés, persistants et indépendants des likes et des matchs", async () => {
  const call = fixture();
  for (const id of ["favori-a", "favori-b", "favori-c"]) {
    assert.equal((await call(id, profile(id)))[0], 200);
  }
  const action = { action: "favorite", id: "favori-b", favorite: true };
  assert.equal((await call(null, action))[0], 401);
  assert.equal((await call("favori-a", { ...action, id: "favori-a" }))[0], 404);
  assert.equal((await call("favori-a", { ...action, id: "absent" }))[0], 404);
  assert.equal((await call("favori-a", { ...action, favorite: "true" }))[0], 422);
  assert.equal((await call("favori-a", action))[0], 200);
  assert.equal((await call("favori-a", action))[0], 200);
  const own = (await call("favori-a"))[1];
  assert.deepEqual(own.favoriteMembers.map((member) => member.id), ["favori-b"]);
  assert.equal(own.members.find((member) => member.id === "favori-b").favorite, true);
  assert.deepEqual(own.likedMembers, []);
  assert.deepEqual(own.matches, []);
  assert.deepEqual((await call("favori-b"))[1].favoriteMembers, []);
  assert.equal((await call("favori-c"))[1].members.find((member) => member.id === "favori-b").favorite, false);
  assert.deepEqual((await call("favori-a", null, "?export"))[1].favorites.map((item) => item.target_id), ["favori-b"]);

  assert.equal((await call("favori-a", { action: "like", id: "favori-b", liked: true }))[0], 200);
  assert.equal((await call("favori-a", { ...action, favorite: false }))[0], 200);
  const after = (await call("favori-a"))[1];
  assert.deepEqual(after.favoriteMembers, []);
  assert.deepEqual(after.likedMembers.map((member) => member.id), ["favori-b"]);
});

test("les favoris disparaissent si le profil devient indisponible ou bloque le membre", async () => {
  const call = fixture();
  for (const id of ["favori-visible", "favori-discret"]) {
    assert.equal((await call(id, profile(id)))[0], 200);
  }
  const action = { action: "favorite", id: "favori-discret", favorite: true };
  assert.equal((await call("favori-visible", action))[0], 200);
  setTier(call, "favori-discret", "gold");
  call.sql.prepare("UPDATE members SET incognito=1 WHERE id=?").run("favori-discret");
  assert.deepEqual((await call("favori-visible"))[1].favoriteMembers, []);
  assert.equal((await call("favori-visible", action))[0], 404);
  call.sql.prepare("UPDATE members SET incognito=0 WHERE id=?").run("favori-discret");
  assert.equal((await call("favori-visible"))[1].favoriteMembers.length, 1);
  assert.equal((await call("favori-discret", { action: "block", id: "favori-visible" }))[0], 200);
  assert.deepEqual((await call("favori-visible"))[1].favoriteMembers, []);
  assert.equal((await call("favori-visible", action))[0], 404);
  call.sql.prepare("DELETE FROM members WHERE id=?").run("favori-discret");
  assert.equal(call.sql.prepare("SELECT count(*) AS total FROM member_favorites").get().total, 0);
});

test("un favori reste accessible quand il ne figure plus dans le lot Découvrir ou le salon", async () => {
  const call = fixture();
  for (const [id, pseudo] of [["lecteur", "Lecteur"], ["favori", "ZZ Membre"]]) {
    assert.equal((await call(id, profile(pseudo)))[0], 200);
  }
  assert.equal((await call("lecteur", { action: "favorite", id: "favori", favorite: true }))[0], 200);
  for (let i = 0; i < 50; i++) {
    assert.equal((await call(`autre-${i}`, profile(`Membre ${i}`)))[0], 200);
  }
  const main = (await call("lecteur"))[1];
  assert.equal(main.members.length, 50);
  assert.equal(main.members.some((member) => member.id === "favori"), false);
  assert.deepEqual(main.favoriteMembers.map((member) => member.id), ["favori"]);
  const room = (await call("lecteur", null, "?room=trans-trav"))[1];
  assert.ok(Array.isArray(room.members));
  assert.deepEqual(room.favoriteMembers.map((member) => member.id), ["favori"]);
});

test("recherche avancée : projection opt-in seulement pour la grille autorisée", async () => {
  const call = fixture();
  for (const [id, pseudo] of [["viewer", "Créateur"], ["target", "Cible"], ["other", "Autre"]])
    assert.equal((await call(id, profile(pseudo)))[0], 200);
  call.sql.prepare("INSERT INTO member_profile_details(member_id, tagline, interests, mobility, oral_role, public_fields) VALUES(?,?,?,?,?,?)")
    .run("target", "Accroche masquée", '["Randonnée"]', "travels", "giving", '["interests","oralRole"]');
  const lookup = (result) => result[1].members.find((entry) => entry.id === "target");
  assert.equal(lookup(await call("viewer")).searchProfile, undefined);
  setTier(call, "viewer", "plus");
  const target = lookup(await call("viewer"));
  assert.deepEqual(target.searchProfile, { keywords: ["Randonnée"] });
  for (const privateKey of ["public_fields", "mobility", "oral_role", "tagline", "location_latitude", "details"])
    assert.equal(privateKey in target, false);
  assert.equal((await call("viewer", { action: "block", id: "target" }))[0], 200);
  assert.equal(lookup(await call("viewer")), undefined);
});

test("son de message : signale seulement une réception autorisée, sans contenu ni expéditeur", async () => {
  const call = fixture();
  for (const [id, pseudo] of [["alice", "Alice"], ["bob", "Bob"], ["charlie", "Charlie"]])
    assert.equal((await call(id, profile(pseudo)))[0], 200);
  const check = (id) => call(id, undefined, "?message-signal");
  assert.equal((await check(null))[0], 401);
  assert.deepEqual((await check("bob"))[1], { incoming: [] });
  assert.equal((await call("alice", { action: "send-direct", id: "bob", body: "Contenu privé" }))[0], 200);
  const [direct] = (await check("bob"))[1].incoming;
  assert.equal(direct.kind, "direct");
  assert.deepEqual(Object.keys(direct).sort(), ["created_at","id","kind"]);
  assert.deepEqual((await check("alice"))[1], { incoming: [] });
  assert.deepEqual((await check("charlie"))[1], { incoming: [] });
  call.sql.prepare("INSERT INTO blocks(author_id,target_id) VALUES(?,?)").run("bob", "alice");
  assert.deepEqual((await check("bob"))[1], { incoming: [] });
});

test("son de message : chargement muet, un signal par nouveauté, pas de réannonce après retrait", async () => {
  const { advanceMessageCursor } = await import("../../pulsegay/src/lib/message-chime.ts");
  const early = { id: "1", kind: "direct", created_at: "2026-12-01T10:00:00.000Z" };
  const later = { id: "2", kind: "direct", created_at: "2026-12-01T10:00:01.000Z" };
  const match = { ...later, kind: "match" };
  const baseline = advanceMessageCursor(null, [early]);
  assert.equal(baseline.play, false);
  const arrival = advanceMessageCursor(baseline.next, [later, match]);
  assert.equal(arrival.play, true);
  assert.equal(advanceMessageCursor(arrival.next, [later, match]).play, false);
  assert.equal(advanceMessageCursor(arrival.next, [early]).play, false);
  assert.equal(advanceMessageCursor(advanceMessageCursor(null, []).next, [early]).play, true);
});

test("médias directs : accès limité aux deux membres, expiration et blocage immédiat", async () => {
  const call = fixture();
  for (const [id, name] of [["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]])
    assert.equal((await call(id, profile(name)))[0], 200);
  const bytes = Uint8Array.of(255, 216, 255, 217);
  const request = (who, query, init) => handlePulse(new Request("https://pulsegay.test/api/pulse" + query, init), call.db, who);
  const upload = (origin = "https://pulsegay.test", file = bytes, type = "image/jpeg") => {
    const form = new FormData();
    form.set("file", new Blob([file], { type }), "fichier");
    return request("a", "?direct-upload=b", { method: "POST", headers: { origin }, body: form });
  };
  assert.equal((await upload("https://ailleurs.test")).status, 403);
  assert.equal((await upload(undefined, new TextEncoder().encode("<svg />"))).status, 415);
  assert.equal((await upload(undefined, bytes, "audio/mp4")).status, 403);
  const first = await upload();
  assert.equal(first.status, 200);
  const { messageId } = await first.json();
  assert.equal((await upload()).status, 200);
  assert.equal((await upload()).status, 403);
  const [, thread] = await call("b", undefined, "?direct=a");
  const photo = thread.messages.find((message) => message.id === messageId);
  assert.equal(photo.kind, "photo");
  assert.equal(photo.mediaUrl, "/api/pulse?direct-media=" + messageId);
  assert.equal(Object.hasOwn(photo, "media"), false);
  const findImage = (who) => request(who, "?direct-media=" + messageId);
  assert.equal((await findImage(null)).status, 401);
  assert.equal((await findImage("c")).status, 404);
  const image = await findImage("b");
  assert.equal(image.headers.get("content-type"), "image/jpeg");
  assert.equal(image.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), bytes);
  call.sql.prepare("UPDATE direct_messages SET media_expires_at='2001-01-01' WHERE id=?").run(messageId);
  assert.equal((await findImage("b")).status, 404);
  assert.equal((await call("b", undefined, "?direct=a"))[1].messages.find((m) => m.id === messageId).mediaUrl, null);
  const other = thread.messages.find((m) => m.id !== messageId);
  assert.equal((await call("b", { action: "block", id: "a" }))[0], 200);
  assert.equal((await request("b", "?direct-media=" + other.id)).status, 404);
});

test("discussion directe : position arrondie côté serveur et sans publication sur la carte", async () => {
  const call = fixture();
  await call("a", profile("Alpha"));
  await call("b", profile("Bravo"));
  assert.equal((await call("a", { action: "send-direct", id: "b", kind: "position",
    metadata: { lat: 45.751234, lng: 4.852345 } }))[0], 200);
  const message = (await call("b", undefined, "?direct=a"))[1].messages[0];
  assert.deepEqual(JSON.parse(message.metadata), { lat: 45.75, lng: 4.85 });
  assert.equal((await call.map("b"))[1].members.length, 0);
});

test("vocal direct : abonnement requis et lecture réservée aux participants", async () => {
  const call = fixture();
  for (const id of ["al", "br", "ch"]) await call(id, profile(id));
  call.sql.prepare("UPDATE members SET subscription_tier='plus',subscription_until='2099-01-01' WHERE id=?").run("al");
  const form = new FormData();
  const bytes = Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3, 0);
  form.append("file", new Blob([bytes], { type: "audio/webm" }), "voice.webm");
  const origin = "https://pulsegay.test";
  const send = await handlePulse(new Request(origin + "/api/pulse?direct-upload=br", {
    method: "POST", headers: { origin }, body: form,
  }), call.db, "al");
  assert.equal(send.status, 200);
  const { messageId } = await send.json();
  const get = (id) => handlePulse(new Request(origin + "/api/pulse?direct-media=" + messageId), call.db, id);
  const audio = await get("br");
  assert.equal(audio.headers.get("content-type"), "audio/webm");
  assert.deepEqual(new Uint8Array(await audio.arrayBuffer()), bytes);
  assert.equal((await get("ch")).status, 404);
});

test("vidéo de discussion directe : envoi conservé et lecture partielle réservée aux participants", async () => {
  const call = fixture();
  for (const id of ["al", "br", "ch"]) await call(id, profile(id));
  const clip = new Uint8Array(readFileSync(new URL("../../pulsegay/public/media/video-de-demonstration.mp4", import.meta.url)));
  const form = new FormData();
  form.set("file", new Blob([clip], { type: "video/mp4" }), "clip.mp4");
  form.set("photo_mode", "conversation");
  const origin = "https://pulsegay.test";
  const send = await handlePulse(new Request(origin + "/api/pulse?direct-upload=br", {
    method: "POST", headers: { origin }, body: form,
  }), call.db, "al");
  assert.equal(send.status, 200);
  const { messageId } = await send.json();
  assert.equal(call.sql.prepare("SELECT media_expires_at FROM direct_messages WHERE id=?").get(messageId).media_expires_at, null);
  const get = (id) => handlePulse(new Request(origin + "/api/pulse?direct-media=" + messageId, {
    headers: { range: "bytes=0-19" },
  }), call.db, id);
  const media = await get("br");
  assert.equal(media.status, 206);
  assert.equal(media.headers.get("content-type"), "video/mp4");
  assert.deepEqual(new Uint8Array(await media.arrayBuffer()), clip.slice(0, 20));
  assert.equal((await get("ch")).status, 404);
});

test("GPS actuel : coordonnées exactes uniquement sur choix explicite, dans la discussion privée", async () => {
  const call = fixture();
  for (const id of ["al", "br", "ch"]) await call(id, profile(id));
  const point = { lat: 45.7512345, lng: 4.8523456, precision: "exact" };
  assert.equal((await call("al", { action: "send-direct", id: "br", kind: "position", metadata: { ...point, lat: 95 } }))[0], 422);
  assert.equal((await call("al", { action: "send-direct", id: "br", kind: "position", metadata: { ...point, address: "  Adresse de test  " } }))[0], 200);
  const partner = (await call("br", undefined, "?direct=al"))[1].messages[0];
  assert.deepEqual(JSON.parse(partner.metadata), { ...point, address: "Adresse de test" });
  assert.deepEqual((await call("ch", undefined, "?direct=al"))[1].messages, []);
  assert.equal((await call.map("br"))[1].members.length, 0);
});
