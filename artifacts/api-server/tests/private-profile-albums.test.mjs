import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { handlePrivateProfileAlbums } from "../src/product/lib/private-profile-albums.ts";
import { handlePulse } from "../src/product/lib/pulse.ts";

const origin = "https://pulsegay.test";
const webp = Uint8Array.from(Buffer.from("UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAdQmkrUqv+BiOh/AAA=", "base64"));

function fixture(t) {
  const sql = new DatabaseSync(":memory:"); t.after(() => sql.close()); sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) sql.exec(readFileSync(new URL(f,dir),"utf8"));
  function prepare(query, args = []) {
    const stmt = sql.prepare(query);
    const params = /\?\d/.test(query) ? [Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))] : args;
    return {
      bind: (...values) => prepare(query, values),
      first: async () => stmt.get(...params) ?? null,
      all: async () => ({ results: stmt.all(...params) }),
      run: async () => ({ meta: { changes: Number(stmt.run(...params).changes) } }),
    };
  }
  const db = { prepare };
  for (const [id, tier, birthdate, consent] of [
    ["alice", "plus", "1990-01-01", "yes"], ["ben", "plus", "1990-01-01", "yes"],
    ["charlie", "gold", "1990-01-01", "yes"], ["outsider", "gold", "1990-01-01", "yes"],
    ["free", "free", "1990-01-01", "yes"], ["minor", "plus", "2020-01-01", "yes"], ["no-consent", "plus", "1990-01-01", ""],
  ]) sql.prepare("INSERT INTO members(id,pseudo,birthdate,city,bio,consent_at,subscription_tier) VALUES(?,?,?,?,?,?,?)")
    .run(id, id, birthdate, "Paris", "", consent, tier);
  const api = (viewer = "alice", params = {}, init) => handlePrivateProfileAlbums(
    new Request(origin + "/api/private-profile-albums?" + new URLSearchParams(params), init), db, viewer);
  const post = (body, viewer = "alice", params = {}, source = origin) => api(viewer, params, {
    method: "POST", headers: { origin: source, "content-type": "application/json" }, body: JSON.stringify(body),
  });
  const put = (album, viewer = "alice", body = webp, source = origin, mime = "image/webp") => api(viewer, { album }, {
    method: "PUT", headers: { origin: source, "content-type": mime }, body,
  });
  async function create(title = "Album test", viewer = "alice") {
    const r = await post({ action: "createAlbum", title }, viewer); assert.equal(r.status, 201);
    return (await r.json()).id;
  }
  const owned = async (viewer = "alice") => (await (await api(viewer)).json()).owned;
  const received = async (viewer, params = {}) => (await (await api(viewer, params)).json()).received;
  return { sql, db, api, post, put, create, owned, received };
}

test("un album nommé reste séparé de la galerie et seul son propriétaire le modifie", async (t) => {
  const f = fixture(t);
  const album = await f.create("   Photos privées   ");
  assert.equal((await f.owned())[0].title, "Photos privées");
  assert.equal((await f.post({ action: "renameAlbum", title: "test" }, "ben", { album })).status, 404);
  assert.equal((await f.put(album, "ben")).status, 404);
  assert.equal((await f.post({ action: "deleteAlbum" }, "ben", { album })).status, 404);
  assert.equal((await f.post({ action: "renameAlbum", title: "Autre nom" }, "alice", { album })).status, 200);
  assert.equal((await f.put(album)).status, 201);
  const ownerView = (await f.owned())[0];
  assert.equal(ownerView.title, "Autre nom");
  const [photo] = ownerView.photos;
  assert.equal(photo.url, "/api/private-profile-albums?photo=" + photo.id);
  const response = await f.api("alice", { photo: photo.id });
  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), webp);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("cross-origin-resource-policy"), "same-origin");
  assert.equal((await f.post({ action: "deletePhoto", photoId: photo.id }, "alice", { album })).status, 200);
  assert.equal((await f.api("alice", { photo: photo.id })).status, 404);
  assert.equal((await f.post({ action: "deleteAlbum" }, "alice", { album })).status, 200);
  assert.deepEqual(await f.owned(), []);
});

test("partage nominatif distinct pour plusieurs personnes, retrait immédiat et aucun aperçu pour les tiers", async (t) => {
  const f = fixture(t);
  const album = await f.create();
  await f.put(album);
  const [photo] = (await f.owned())[0].photos;
  assert.deepEqual(await f.received("ben"), []);
  assert.equal((await f.api(null, { photo: photo.id })).status, 401);
  assert.equal((await f.api("ben", { photo: photo.id })).status, 404);
  for (const recipient of ["ben", "charlie"]) {
    assert.equal((await f.post({ action: "grant", recipient }, "alice", { album })).status, 200);
    assert.deepEqual((await f.received(recipient, { peer: "alice" }))[0].photos, [photo]);
    assert.deepEqual((await f.received(recipient))[0].photos, [photo]);
    assert.equal((await f.api(recipient, { photo: photo.id })).status, 200);
    assert.equal((await f.post({ action: "grant", recipient: "outsider" }, recipient, { album })).status, 404);
  }
  assert.equal((await f.api("outsider", { photo: photo.id })).status, 404);
  assert.deepEqual(await f.received("outsider", { peer: "alice" }), []);
  assert.equal((await f.post({ action: "revoke", recipient: "ben" }, "alice", { album })).status, 200);
  assert.deepEqual(await f.received("ben"), []);
  assert.equal((await f.api("ben", { photo: photo.id })).status, 404);
  assert.equal((await f.api("charlie", { photo: photo.id })).status, 200);
  assert.equal((await f.post({ action: "deleteAlbum" }, "alice", { album })).status, 200);
  assert.equal((await f.api("charlie", { photo: photo.id })).status, 404);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS count FROM profile_private_album_grants").get().count, 0);
});

test("un blocage dans les deux sens révoque le partage même après déblocage", async (t) => {
  const f = fixture(t);
  const album = await f.create();
  await f.put(album);
  const photo = (await f.owned())[0].photos[0].id;
  for (const [author, target] of [["alice","ben"], ["ben","alice"]]) {
    const recipient = "ben";
    assert.equal((await f.post({ action: "grant", recipient }, "alice", { album })).status, 200);
    f.sql.prepare("INSERT INTO blocks(author_id,target_id) VALUES(?,?)").run(author,target);
    assert.equal((await f.api("ben", { photo })).status, 404);
    assert.equal((await f.post({ action: "grant", recipient }, "alice", { album })).status, 404);
    f.sql.prepare("DELETE FROM blocks WHERE author_id=? AND target_id=?").run(author,target);
    assert.equal((await f.api("ben", { photo })).status, 404);
    assert.deepEqual((await f.owned())[0].grants, []);
  }
});

test("éligibilité des deux membres et refus des écritures cross-origin, fichiers invalides et limites", async (t) => {
  const f = fixture(t);
  assert.equal((await f.post({ action: "createAlbum", title: "X" }, "free")).status, 403);
  const album = await f.create();
  assert.equal((await f.post({ action: "renameAlbum", title: "non" }, "alice", { album }, "https://elsewhere.test")).status, 403);
  assert.equal((await f.put(album, "alice", webp, origin, "image/svg+xml")).status, 415);
  assert.equal((await f.put(album, "alice", new Uint8Array(300_001))).status, 413);
  assert.equal((await f.put(album, "alice", new Uint8Array(32))).status, 422);
  for (const recipient of ["free", "minor", "no-consent", "alice"]) {
    assert.equal((await f.post({ action: "grant", recipient }, "alice", { album })).status, 404);
  }
  for (let i = 0; i < 12; i++) assert.equal((await f.put(album)).status, 201);
  assert.equal((await f.put(album)).status, 409);
  for (let i = 0; i < 7; i++) await f.create("Album " + i);
  assert.equal((await f.post({ action: "createAlbum", title: "Neuvième" })).status, 409);
  await f.post({ action: "grant", recipient: "ben" }, "alice", { album });
  const photo = (await f.owned()).find((a) => a.id === album).photos[0].id;
  f.sql.prepare("UPDATE members SET subscription_until=? WHERE id=?").run("2000-01-01", "alice");
  assert.equal((await f.api("ben",{photo})).status,404);
  assert.equal((await f.api("alice",{photo})).status,200);
  assert.equal((await f.post({action:"revoke",recipient:"ben"},"alice",{album})).status,200);
});

test("l’export JSON ne répertorie que les albums créés par le titulaire", async (t) => {
  const f = fixture(t);
  const album = await f.create("Personnel");
  await f.put(album);
  await f.post({ action: "grant", recipient: "ben" }, "alice", { album });
  const ownResponse = await handlePulse(new Request(origin + "/api/pulse?export=1"), f.db, "alice");
  assert.equal(ownResponse.status, 200);
  const own = (await ownResponse.json()).private_albums;
  assert.equal(own[0].title, "Personnel");
  assert.equal(own[0].photos.length, 1);
  assert.deepEqual(own[0].grants, [{ recipient_id: "ben" }]);
  const otherResponse = await handlePulse(new Request(origin + "/api/pulse?export=1"), f.db, "ben");
  assert.equal(otherResponse.status, 200);
  assert.deepEqual((await otherResponse.json()).private_albums, []);
});

test("vidéo d’album privé : lecture partielle sur autorisation, invisible sur le profil", async (t) => {
  const f = fixture(t);
  const album = await f.create("Clip privé");
  const clip = new Uint8Array(readFileSync(new URL("../../pulsegay/public/media/video-de-demonstration.mp4", import.meta.url)));
  assert.equal((await f.put(album, "alice", clip, origin, "video/mp4")).status, 201);
  const [file] = (await f.owned())[0].photos;
  assert.equal(file.contentType, "video/mp4");
  const range = { headers: { range: "bytes=0-31" } };
  assert.equal((await f.api("ben", { photo: file.id }, range)).status, 404);
  assert.equal((await f.post({ action: "grant", recipient: "ben" }, "alice", { album })).status, 200);
  const response = await f.api("ben", { photo: file.id }, range);
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), `bytes 0-31/${clip.length}`);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), clip.slice(0, 32));
  const card = await handlePulse(new Request(origin + "/api/pulse?member=alice"), f.db, "ben");
  assert.ok(!(await card.text()).includes(file.id));
  await f.post({ action: "revoke", recipient: "ben" }, "alice", { album });
  assert.equal((await f.api("ben", { photo: file.id }, range)).status, 404);
});
