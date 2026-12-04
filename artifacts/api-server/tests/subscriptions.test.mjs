import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { handlePulse, ephemeralLimit } from "../src/product/lib/pulse.ts";
import { subscriptionRights } from "../src/product/lib/subscriptions.ts";
import { canAccessAlbum, canAccessMessage } from "../src/product/lib/media-access.ts";

function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(dir).filter((file) => file.endsWith(".sql")).sort()) sql.exec(readFileSync(new URL(file, dir), "utf8"));
  function prepare(query, args = []) {
    if (args.length > 100) throw new Error("Limite D1 de 100 paramètres dépassée");
    const stmt = sql.prepare(query);
    const params = /\?\d/.test(query) ? [Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))] : args;
    const execute = () => ({ meta: { changes: Number(stmt.run(...params).changes) } });
    return { bind: (...v) => prepare(query, v), first: async () => stmt.get(...params) ?? null,
      all: async () => ({ results: stmt.all(...params) }), run: async () => execute(), execute };
  }
  const db = { prepare, batch: async (statements) => {
    sql.exec("BEGIN");
    try { const results = statements.map((s) => s.execute()); sql.exec("COMMIT"); return results; }
    catch (error) { sql.exec("ROLLBACK"); throw error; }
  } };
  const add = (id, details = {}) => sql.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,details) VALUES(?,?,?,?,?,?,?)")
    .run(id, `Test ${id}`, "1990-01-01", "Paris", "", "ok", JSON.stringify(details));
  for (const id of ["a", "b", "c"]) add(id);
  for (const peer of ["b", "c"]) {
    sql.prepare("INSERT INTO likes(author_id,target_id) VALUES(?,?)").run("a", peer);
    sql.prepare("INSERT INTO likes(author_id,target_id) VALUES(?,?)").run(peer, "a");
  }
  const tier = (id, value, until = new Date(Date.now() + 86_400_000).toISOString()) => sql.prepare("UPDATE members SET subscription_tier=?,subscription_until=? WHERE id=?").run(value, until, id);
  const call = async (id, payload, suffix = "") => {
    const origin = "https://pulsegay.test";
    const response = await handlePulse(new Request(origin + "/api/pulse" + suffix, payload ? {
      method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(payload),
    } : {}), db, id, async () => "Traduction simulée");
    return [response.status, await response.json()];
  };
  return { sql, db, tier, call, add };
}

test("matrice des droits : Gratuit, Essentiel, Libre, expiration et valeur inconnue", () => {
  for (const [tier, profiles, photos, paid, unlimited] of [["free", 50, 2, false, false], ["plus", 200, 5, true, false], ["gold", null, null, true, true]]) {
    const rights = subscriptionRights({ subscription_tier: tier });
    assert.equal(rights.discoveryLimit, profiles);
    assert.equal(rights.ephemeralLimit, photos);
    for (const name of ["readReceipts", "profileViews", "incognito", "privateAlbums", "fullProfile", "savedPhrases", "voice", "advancedFilters"]) assert.equal(rights[name], paid);
    for (const name of ["typing", "translate", "unsend"]) assert.equal(rights[name], unlimited);
  }
  assert.equal(ephemeralLimit("gold", "member"), null);
  for (const until of ["2000-01-01T00:00:00Z", "date-invalide"]) {
    assert.equal(subscriptionRights({ subscription_tier: "gold", subscription_until: until }).tier, "free");
  }
  assert.equal(subscriptionRights({ subscription_tier: "autre" }).discoveryLimit, 50);
  assert.equal(subscriptionRights({ subscription_tier: "free", role: "admin" }).unlimited, true);
});

test("un même compte ouvre les droits puis les perd immédiatement à chaque changement de formule", async (t) => {
  const f = fixture(t);
  f.sql.prepare("INSERT INTO profile_views(viewer_id,viewed_id,viewed_at) VALUES('b','a',?)").run(new Date().toISOString());
  for (const tier of ["free", "plus", "gold", "plus", "free"]) {
    f.tier("a", tier);
    const [, data] = await f.call("a");
    const paid = tier !== "free", gold = tier === "gold";
    assert.equal(data.account.rights.tier, tier);
    assert.equal(data.account.rights.readReceipts, paid);
    assert.equal((await f.call("a", undefined, "?viewed-me=1"))[0], paid ? 200 : 403);
    assert.equal((await f.call("a", { action: "save-phrase", id: "a", phrase: `Phrase test ${tier} ${crypto.randomUUID()}` }))[0], paid ? 200 : 403);
    assert.equal((await f.call("a", { action: "typing", id: "b", typing: true }))[0], gold ? 200 : 403);
    assert.equal((await f.call("a", undefined, "?match=b"))[1].rights.voice, paid);
    if (!paid) assert.deepEqual(data.account.phrases, []);
  }
});

test("limites découverte : 50 puis 200 puis tous, puis retour à 50 sans recréer le compte", async (t) => {
  const f = fixture(t);
  for (let i = 0; i < 205; i++) f.add(`profil-${i}`);
  for (const [tier, n] of [["free", 50], ["plus", 200], ["gold", 207], ["free", 50]]) {
    f.tier("a", tier);
    assert.equal((await f.call("a"))[1].members.length, n);
  }
});

test("expiration : aucun maintien des droits payants et incognito non persistant", async (t) => {
  const f = fixture(t);
  f.sql.prepare("UPDATE members SET incognito=1,details=? WHERE id='a'").run(JSON.stringify({ incognito: true }));
  f.tier("a", "gold", "2000-01-01T00:00:00Z");
  const [, data] = await f.call("a");
  assert.equal(data.account.subscriptionTier, "free");
  assert.equal(data.account.incognito, false);
  assert.equal(data.account.details.incognito, false);
  assert.ok((await f.call("b"))[1].members.some((m) => m.id === "a"));
  assert.equal((await f.call("a", { action: "save-phrase", id: "a", phrase: "Test abonnement expiré" }))[0], 403);
});


test("texte : un premier message gratuit possible, Libre libère la suite, rétrogradation bloque", async (t) => {
  const f = fixture(t);
  assert.equal((await f.call("a", undefined, "?match=b"))[1].rights.canSendText, true);
  assert.equal((await f.call("a", { action: "send-match", id: "b", body: "Salut" }))[0], 200);
  assert.equal((await f.call("a", undefined, "?match=b"))[1].rights.canSendText, false);
  f.tier("a", "plus");
  assert.equal((await f.call("a", { action: "send-match", id: "b", body: "Deuxième" }))[0], 403);
  // La description Essentiel annonce un message par discussion, pas un second quota supplémentaire.
  assert.equal((await f.call("a", { action: "send-match", id: "c", body: "Premier autre discussion" }))[0], 200);
  f.tier("a", "gold");
  assert.equal((await f.call("a", undefined, "?match=b"))[1].rights.canSendText, true);
  assert.equal((await f.call("a", { action: "send-match", id: "b", body: "Libre fonctionne" }))[0], 200);
  f.tier("a", "free");
  assert.equal((await f.call("a", { action: "send-match", id: "b", body: "Encore" }))[0], 403);
});

test("un faux préfixe Photo ne contourne plus la limite de texte", async (t) => {
  const f = fixture(t);
  await f.call("a", { action: "send-match", id: "b", body: "Salut" });
  assert.equal((await f.call("a", { action: "send-match", id: "b", body: "📷 Photo texte en plus" }))[0], 403);
  assert.equal((await f.call("a", { action: "send-match", id: "b", kind: "photo" }))[0], 200);
  assert.equal((await f.call("a", { action: "send-match", id: "b", kind: "voice" }))[0], 403);
  f.tier("a", "plus");
  assert.equal((await f.call("a", { action: "send-match", id: "b", kind: "voice" }))[0], 200);
});

test("profil complet : détails payants masqués au gratuit, visibles après abonnement, jamais les phrases privées", async (t) => {
  const f = fixture(t);
  f.sql.prepare("UPDATE members SET details=? WHERE id='b'").run(JSON.stringify({height:"182",showBody:true,tribes:["Geek"],visibility:{body:true,tribes:true}}));
  f.sql.prepare("INSERT INTO member_phrases(id,member_id,phrase,created_at) VALUES('secret','b','Phrase privée',?)").run(new Date().toISOString());
  for (const tier of ["free", "plus", "gold", "free"]) {
    f.tier("a", tier);
    const member = (await f.call("a", undefined, "?member=b"))[1].member;
    assert.equal(Boolean(member.details.body), tier !== "free");
    assert.equal(Object.hasOwn(member, "phrases"), false);
    assert.equal(Object.hasOwn((await f.call("a"))[1].members.find((m) => m.id === "b"), "details"), false);
  }
});

test("incognito : déblocage Essentiel, visite non tracée, retour Gratuit sans privilège", async (t) => {
  const f = fixture(t);
  const profile = { action:"profile", pseudo:"Test a", city:"Paris", bio:"", details:{incognito:true} };
  assert.equal((await f.call("a", profile))[0],403);
  f.tier("a","plus");
  assert.equal((await f.call("a",profile))[0],200);
  assert.equal((await f.call("b"))[1].members.some((m)=>m.id==="a"),false);
  await f.call("a",undefined,"?member=b");
  assert.equal(f.sql.prepare("SELECT count(*) n FROM profile_views WHERE viewer_id='a'").get().n,0);
  f.tier("a","free");
  assert.equal((await f.call("b"))[1].members.some((m)=>m.id==="a"),true);
  const own=(await f.call("a"))[1].account;
  assert.equal((await f.call("a",{action:"profile",pseudo:own.pseudo,city:own.city,bio:""}))[0],200);
});

test("médias : upload réservé à l’auteur et lecture aux participants, y compris après blocage",async(t)=>{
  const f=fixture(t);
  const [,sent]=await f.call("a",{action:"send-match",id:"b",kind:"photo"});
  assert.equal(await canAccessMessage(f.db,"a",null,sent.messageId,true),true);
  assert.equal(await canAccessMessage(f.db,"b",null,sent.messageId,true),false);
  assert.equal(await canAccessMessage(f.db,"b",null,sent.messageId),true);
  assert.equal(await canAccessMessage(f.db,"c",null,sent.messageId),false);
  f.sql.prepare("INSERT INTO blocks(author_id,target_id) VALUES('b','a')").run();
  assert.equal(await canAccessMessage(f.db,"b",null,sent.messageId),false);
});

test("albums privés : déblocage payant puis retrait après expiration et downgrade",async(t)=>{
  const f=fixture(t);
  assert.equal(await canAccessAlbum(f.db,"a","a","b"),false);
  f.tier("a","plus");f.tier("b","plus");
  assert.equal(await canAccessAlbum(f.db,"a","a","b"),true);
  assert.equal(await canAccessAlbum(f.db,"b","a","b"),true);
  assert.equal(await canAccessAlbum(f.db,"c","a","b"),false);
  f.tier("b","free");assert.equal(await canAccessAlbum(f.db,"b","a","b"),false);
  f.tier("b","gold");f.tier("a","gold","2000-01-01T00:00:00Z");
  assert.equal(await canAccessAlbum(f.db,"b","a","b"),false);
});


test("texte concurrent : un seul message est accepté sur un compte limité", async (t) => {
  const f = fixture(t);
  f.tier("a", "plus");
  const responses = await Promise.all([f.call("a", {action:"send-match",id:"b",body:"Un"}),f.call("a", {action:"send-match",id:"b",body:"Deux"})]);
  assert.deepEqual(responses.map(([status])=>status).sort(),[200,403]);
});

test("Libre : traduction simulée et annulation autorisées, retrait immédiat en Essentiel",async(t)=>{
  const f=fixture(t);
  f.tier("a","gold");
  const [,sent]=await f.call("a",{action:"send-match",id:"b",body:"Bonjour"});
  assert.equal((await f.call("a",{action:"translate",id:"b",text:"Hello"}))[1].translation,"Traduction simulée");
  f.tier("a","plus");
  assert.equal((await f.call("a",{action:"translate",id:"b",text:"Hello"}))[0],403);
  assert.equal((await f.call("a",{action:"unsend",id:"b",messageId:sent.messageId}))[0],403);
  f.tier("a","gold");
  assert.equal((await f.call("a",{action:"unsend",id:"b",messageId:sent.messageId}))[0],200);
});

test("l’indicateur de frappe disparaît après rétrogradation du correspondant",async(t)=>{
  const f=fixture(t);f.tier("a","gold");f.tier("b","gold");
  await f.call("b",{action:"typing",id:"a",typing:true});
  assert.equal((await f.call("a",undefined,"?match=b"))[1].typingPeer,true);
  f.tier("b","free");
  assert.equal((await f.call("a",undefined,"?match=b"))[1].typingPeer,false);
});

test("filtres présence/âge : requêtes API verrouillées en Gratuit, déblocage aux deux paliers et expiration",async(t)=>{
  const f=fixture(t);
  const now=Date.now();
  f.sql.prepare("UPDATE members SET birthdate='2000-01-01',last_seen_at=? WHERE id='b'").run(new Date(now-60_000).toISOString());
  f.sql.prepare("UPDATE members SET birthdate='1980-01-01',last_seen_at=? WHERE id='c'").run(new Date(now-2*3_600_000).toISOString());
  for(const tier of ["free","plus","gold","free"]) {
    f.tier("a",tier);
    for(const options of ["filter=online","filter=recent","online=1","recent=1","ageMin=30&ageMax=60","age_min=30&age_max=60"]) {
      const [status,data]=await f.call("a",undefined,"?"+options);
      assert.equal(status,tier==="free"?403:200);
      if(status===200) {
        if(options.includes("online"))assert.deepEqual(data.members.map(m=>m.id),["b"]);
        if(options.includes("recent"))assert.deepEqual(data.members.map(m=>m.id).sort(),["b","c"]);
        if(options.startsWith("age"))assert.deepEqual(data.members.map(m=>m.id),["c"]);
      }
    }
  }
  f.tier("a","gold","2000-01-01T00:00:00Z");
  assert.equal((await f.call("a",undefined,"?filter=online"))[0],403);
});

test("sélection automatique gratuite : actifs puis récents avant LIMIT 50, sans remontée par score",async(t)=>{
  const f=fixture(t);
  for(let i=0;i<55;i++)f.add(`ancien-${i}`);
  f.add("recent");f.add("actif");f.add("masque");
  const at=(ms)=>new Date(Date.now()-ms).toISOString();
  f.sql.prepare("UPDATE members SET last_seen_at=?,city='Lyon',details=? WHERE id='recent'").run(at(2*3_600_000),JSON.stringify({gender:"homme",tribes:["Geek"]}));
  f.sql.prepare("UPDATE members SET last_seen_at=?,city='Lyon' WHERE id='actif'").run(at(30_000));
  f.sql.prepare("UPDATE members SET last_seen_at=?,hide_online=1 WHERE id='masque'").run(at(1000));
  const [,data]=await f.call("a");
  assert.equal(data.members.length,50);
  assert.deepEqual(data.members.slice(0,2).map(m=>m.id),["actif","recent"]);
  assert.equal(data.members[0].online,true);assert.equal(data.members[1].online,false);
  assert.equal(data.members[1].recentlyActive,true);
  assert.equal((await f.call("a",undefined,"?q=ancien"))[1].members.some(m=>m.id==="actif"),false);
});

test("filtres payants : présence masquée non révélée et âge masqué non deviné",async(t)=>{
  const f=fixture(t);f.tier("a","plus");
  f.sql.prepare("UPDATE members SET last_seen_at=?,hide_online=1,show_age=0 WHERE id='b'").run(new Date().toISOString());
  f.sql.prepare("UPDATE members SET last_seen_at=? WHERE id='c'").run(new Date(Date.now()-2*86_400_000).toISOString());
  assert.deepEqual((await f.call("a",undefined,"?filter=online"))[1].members,[]);
  assert.deepEqual((await f.call("a",undefined,"?filter=recent"))[1].members,[]);
  const [,filtered]=await f.call("a",undefined,"?ageMin=70&ageMax=90");
  assert.deepEqual(filtered.members.map(m=>m.id),["b"]);
  assert.equal(filtered.members[0].age,null);
});
