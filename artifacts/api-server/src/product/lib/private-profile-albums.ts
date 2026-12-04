import { privateMediaResponse, videoHeader, videoLimit, videoTypes } from "./chat-media.ts";
import { mediaAccount } from "./media-access.ts";
import { sanitizeAdvertisementImage as sanitizeWebP } from "./portrait.ts";
import { paidSubscriptionSql, subscriptionRights } from "./subscriptions.ts";
import type { Database } from "./pulse.ts";

const headers = {
  "Cache-Control": "private, no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};
const json = (body: object, status = 200) => Response.json(body, { status, headers });
const error = (status: number, message: string) => json({ error: message }, status);
const albumMissing = () => error(404, "Album introuvable.");
const unavailable = () => error(404, "Membre indisponible.");
const premium = () => error(403, "Les albums privés nécessitent Essentiel ou Libre.");
const validAlbumId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
const validMemberId = (id: unknown): id is string => typeof id === "string" && id.length > 0 && id.length <= 120;
const photoUrl = (id: string) => "/api/private-profile-albums?photo=" + encodeURIComponent(id);
const notBlocked = (left: string, right: string) => `NOT EXISTS (
  SELECT 1 FROM blocks b WHERE (b.author_id=${left} AND b.target_id=${right})
  OR (b.author_id=${right} AND b.target_id=${left}))`;

async function boundedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return bytes.subarray(0, length);
      if (length + value.length > limit) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.length;
    }
  } finally { reader.releaseLock(); }
}

type AlbumRow = { id: string; title: string };
type PhotoRow = { id: string; album_id: string; content_type: string };
type GrantRow = { album_id: string; member_id: string; pseudo: string };

export async function handlePrivateProfileAlbums(request: Request, db: Database, viewerId: string | null) {
  if (!viewerId) return error(401, "Connecte-toi à PulseGay pour continuer.");
  const viewer = await mediaAccount(db, viewerId);
  if (!viewer) return error(403, "Cette fonction est réservée aux membres adultes inscrits.");
  const entitled = subscriptionRights(viewer).privateAlbums;
  const url = new URL(request.url);
  const statement = (sql: string, ...args: (string | number | Uint8Array)[]) => db.prepare(sql).bind(...(args as (string | number)[]));
  const list = async <T>(sql: string, ...args: (string | number | Uint8Array)[]) =>
    (await statement(sql, ...args).all()).results as T[];
  const ownerRead = `(a.owner_id=?1 OR (?2=1 AND ${paidSubscriptionSql("owner")} AND
    owner.consent_at<>'' AND date(owner.birthdate)<=date('now','-18 years')
    AND EXISTS (SELECT 1 FROM profile_private_album_grants g WHERE g.album_id=a.id AND g.recipient_id=?1)
    AND ${notBlocked("a.owner_id", "?1")}))`;

  if (request.method === "GET") {
    const photoId = url.searchParams.get("photo");
    if (photoId !== null) {
      if (!validAlbumId(photoId)) return error(404, "Photo introuvable.");
      const row = await statement(`SELECT p.image,p.content_type FROM profile_private_album_photos p
        JOIN profile_private_albums a ON a.id=p.album_id JOIN members owner ON owner.id=a.owner_id
        WHERE ${ownerRead} AND p.id=?3`, viewerId, Number(entitled), photoId).first<{ image: Uint8Array | ArrayBuffer | number[]; content_type: string }>();
      if (!row) return error(404, "Photo introuvable.");
      return privateMediaResponse(request, row.image, row.content_type, headers);
    }
    const peer = url.searchParams.get("peer");
    if (peer !== null && (!validMemberId(peer) || peer === viewerId)) return unavailable();
    const [albums, photos, grants] = await Promise.all([
      list<AlbumRow>("SELECT id,title FROM profile_private_albums WHERE owner_id=? ORDER BY created_at,id", viewerId),
      list<PhotoRow>(`SELECT p.id,p.album_id,p.content_type FROM profile_private_album_photos p JOIN profile_private_albums a ON a.id=p.album_id
        WHERE a.owner_id=? ORDER BY p.position,p.id`, viewerId),
      list<GrantRow>(`SELECT g.album_id,g.recipient_id AS member_id,m.pseudo FROM profile_private_album_grants g
        JOIN profile_private_albums a ON a.id=g.album_id JOIN members m ON m.id=g.recipient_id
        WHERE a.owner_id=? ORDER BY m.pseudo,g.recipient_id`, viewerId),
    ]);
    const peerAccount = peer && entitled ? await mediaAccount(db, peer) : null;
    const canShare = Boolean(peer && peerAccount && subscriptionRights(peerAccount).privateAlbums &&
      await statement(`SELECT 1 WHERE ${notBlocked("?1", "?2")}`, viewerId, peer).first());
    const incoming = entitled && (peer === null || canShare) ? await list<AlbumRow & { photo_id: string | null; owner_pseudo: string; content_type: string }>(`
      SELECT a.id,a.title,p.id AS photo_id,p.content_type,owner.pseudo AS owner_pseudo FROM profile_private_albums a JOIN members owner ON owner.id=a.owner_id
      LEFT JOIN profile_private_album_photos p ON p.album_id=a.id
      WHERE ${ownerRead} AND a.owner_id<>?1 AND (?3='' OR a.owner_id=?3) ORDER BY a.created_at,a.id,p.position,p.id`,
      viewerId, Number(entitled), peer ?? "") : [];
    const received = new Map<string, { id: string; title: string; owner: string; photos: { id: string; url: string; contentType?: string }[] }>();
    for (const row of incoming) {
      if (!received.has(row.id)) received.set(row.id, { id: row.id, title: row.title, owner: row.owner_pseudo, photos: [] });
      if (row.photo_id) received.get(row.id)?.photos.push({ id: row.photo_id, url: photoUrl(row.photo_id), ...(row.content_type !== "image/webp" ? { contentType: row.content_type } : {}) });
    }
    return json({
      entitled,
      canShare,
      owned: albums.map(({ id, title }) => ({
        id, title,
        photos: photos.filter((photo) => photo.album_id === id).map((photo) => ({ id: photo.id, url: photoUrl(photo.id), ...(photo.content_type !== "image/webp" ? { contentType: photo.content_type } : {}) })),
        grants: grants.filter((grant) => grant.album_id === id).map(({ member_id, pseudo }) => ({ id: member_id, pseudo })),
      })),
      received: [...received.values()],
    });
  }

  if (request.headers.get("origin") !== url.origin) return error(403, "Cette action doit être lancée depuis PulseGay.");
  const album = url.searchParams.get("album");
  if (album !== null && (!validAlbumId(album) ||
    !await statement("SELECT id FROM profile_private_albums WHERE id=? AND owner_id=?", album, viewerId).first())) return albumMissing();

  if (request.method === "PUT") {
    if (!album) return albumMissing();
    if (!entitled) return premium();
    const type = request.headers.get("content-type") ?? "";
    const video = videoTypes.includes(type);
    if (type !== "image/webp" && !video) return error(415, "Format invalide : WebP, MP4, MOV ou WebM.");
    const body = await boundedBody(request, video ? videoLimit : 300_000);
    if (!body) return error(413, video ? "La vidéo dépasse 15 Mo." : "L’image dépasse 300 Ko.");
    const image = video ? videoHeader(type, body) ? body : null : sanitizeWebP(body);
    if (!image) return error(422, "Contenu invalide ou format non reconnu.");
    const saved = await statement(`INSERT INTO profile_private_album_photos (id,album_id,image,position,content_type)
      SELECT ?1,a.id,?2,COALESCE(MAX(p.position)+1,0),?5 FROM profile_private_albums a
      LEFT JOIN profile_private_album_photos p ON p.album_id=a.id WHERE a.id=?3 AND a.owner_id=?4
      GROUP BY a.id HAVING COUNT(p.id)<12`, crypto.randomUUID(), image, album, viewerId, type).run();
    return saved.meta.changes ? json({ ok: true }, 201) : error(409, "La limite de douze fichiers est atteinte.");
  }

  if (request.method !== "POST") return error(405, "Méthode non autorisée.");
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error(415, "Format de données invalide.");
  const bytes = await boundedBody(request, 4096);
  if (!bytes) return error(413, "Demande trop volumineuse.");
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return error(400, "Demande invalide.");
    body = parsed as Record<string, unknown>;
  } catch { return error(400, "Demande invalide."); }

  if (body.action === "createAlbum" || body.action === "renameAlbum") {
    if (body.action === "createAlbum" && !entitled) return premium();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > 60) return error(422, "Le nom de l’album doit comporter entre 1 et 60 caractères.");
    if (body.action === "renameAlbum") {
      if (!album) return albumMissing();
      const saved = await statement("UPDATE profile_private_albums SET title=? WHERE id=? AND owner_id=?", title, album, viewerId).run();
      return saved.meta.changes ? json({ ok: true }) : albumMissing();
    }
    const id = crypto.randomUUID();
    const saved = await statement(`INSERT INTO profile_private_albums(id,owner_id,title,created_at)
      SELECT ?1,?2,?3,?4 WHERE (SELECT COUNT(*) FROM profile_private_albums WHERE owner_id=?2)<8`,
      id, viewerId, title, new Date().toISOString()).run();
    return saved.meta.changes ? json({ ok: true, id }, 201) : error(409, "La limite de huit albums est atteinte.");
  }
  if (!album) return albumMissing();
  if (body.action === "deleteAlbum") {
    const removed = await statement("DELETE FROM profile_private_albums WHERE id=? AND owner_id=?", album, viewerId).run();
    return removed.meta.changes ? json({ ok: true }) : albumMissing();
  }
  if (body.action === "deletePhoto") {
    if (!validAlbumId(body.photoId)) return error(404, "Photo introuvable.");
    const removed = await statement(`DELETE FROM profile_private_album_photos WHERE album_id=?1 AND id=?2
      AND EXISTS(SELECT 1 FROM profile_private_albums WHERE id=?1 AND owner_id=?3)`, album, body.photoId, viewerId).run();
    return removed.meta.changes ? json({ ok: true }) : error(404, "Photo introuvable.");
  }
  if (body.action === "grant" || body.action === "revoke") {
    const recipient = body.recipient;
    if (!validMemberId(recipient) || recipient === viewerId) return unavailable();
    if (body.action === "revoke") {
      await statement(`DELETE FROM profile_private_album_grants WHERE album_id=?1 AND recipient_id=?2
        AND EXISTS(SELECT 1 FROM profile_private_albums WHERE id=?1 AND owner_id=?3)`, album, recipient, viewerId).run();
      return json({ ok: true });
    }
    if (!entitled) return premium();
    const target = await mediaAccount(db, recipient);
    if (!target || !subscriptionRights(target).privateAlbums) return unavailable();
    const saved = await statement(`INSERT OR IGNORE INTO profile_private_album_grants(album_id,recipient_id)
      SELECT a.id,?2 FROM profile_private_albums a WHERE a.id=?1 AND a.owner_id=?3 AND ${notBlocked("?3", "?2")}`,
      album, recipient, viewerId).run();
    if (saved.meta.changes) return json({ ok: true });
    const stillGranted = await statement(`SELECT 1 FROM profile_private_album_grants g JOIN profile_private_albums a ON a.id=g.album_id
      WHERE a.id=?1 AND g.recipient_id=?2 AND a.owner_id=?3 AND ${notBlocked("?3", "?2")}`, album, recipient, viewerId).first();
    return stillGranted ? json({ ok: true }) : unavailable();
  }
  return error(422, "Action inconnue.");
}
