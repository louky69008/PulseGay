import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { mediaAccount } from "../../../lib/media-access";
import { type Database, profilePhotos } from "../../../lib/pulse";
import {
  assertUploadType,
  mediaResponseHeaders,
  PROFILE_IMAGE_TYPES,
  PROFILE_VIDEO_TYPES,
} from "../../../lib/upload-media";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

const MAX_PROFILE_PHOTOS = 6;
const MAX_PROFILE_PHOTO_BYTES = 1 * 1024 * 1024;

async function endpoint(request: Request) {
  if (!env.DB) {
    return Response.json(
      { error: "La base PulseGay est momentanément indisponible." },
      { status: 503, headers: responseHeaders },
    );
  }
  const user = await getChatGPTUser();
  if (!user) {
    return Response.json({ error: "Connecte-toi à PulseGay pour continuer." }, { status: 401, headers: responseHeaders });
  }
  const db = env.DB as unknown as Database;
  if (!await mediaAccount(db, user.userId)) return Response.json({ error: "Profil adulte requis." }, { status: 403, headers: responseHeaders });

  if (request.method === "POST") {
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
    }
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return Response.json({ error: "Format invalide." }, { status: 400, headers: responseHeaders });
    }
    const file = formData.get("file") as File | null;
    if (!file) {
      return Response.json({ error: "Fichier requis." }, { status: 422, headers: responseHeaders });
    }
    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      return Response.json({ error: "La photo de profil ne doit pas dépasser 1 Mo." }, { status: 422, headers: responseHeaders });
    }
    const isVideo = String(formData.get("is_video") ?? "").trim() === "1";
    const bytes = new Uint8Array(await file.arrayBuffer());
    const checked = assertUploadType(bytes, isVideo ? PROFILE_VIDEO_TYPES : PROFILE_IMAGE_TYPES);
    if (!checked.ok) {
      return Response.json({ error: checked.error }, { status: 422, headers: responseHeaders });
    }
    const existing = await profilePhotos(db, user.userId);
    const existingVideos = existing.filter((p) => p.is_video).length;
    const hasVideo = existing.some((p) => p.is_video);
    if (existing.length >= MAX_PROFILE_PHOTOS || (isVideo && hasVideo)) {
      return Response.json(
        { error: `Limite de photos de profil atteinte (max ${MAX_PROFILE_PHOTOS}, vidéo incluse).` },
        { status: 403, headers: responseHeaders },
      );
    }
    if (!isVideo && existingVideos === 1 && existing.length === MAX_PROFILE_PHOTOS) {
      return Response.json({ error: "Limite de photos de profil atteinte (max 6, vidéo comprise)." }, { status: 403, headers: responseHeaders });
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO member_photos (id, member_id, image, content_type, is_video, order_idx, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, user.userId, bytes, checked.contentType, isVideo ? 1 : 0, existing.length, now)
      .run();
    return Response.json({ ok: true, id, url: `/api/member-photo?id=${id}` }, { status: 201, headers: responseHeaders });
  }

  if (request.method === "DELETE") {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "ID requis." }, { status: 400, headers: responseHeaders });
    const result = await env.DB.prepare(
      "DELETE FROM member_photos WHERE id=?1 AND member_id=?2",
    )
      .bind(id, user.userId)
      .run();
    if (!result.meta?.changes) {
      return Response.json({ error: "Photo introuvable." }, { status: 404, headers: responseHeaders });
    }
    return Response.json({ ok: true }, { status: 200, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "ID requis." }, { status: 400, headers: responseHeaders });
    const row = await env.DB.prepare(
      "SELECT image, content_type, member_id, is_video FROM member_photos WHERE id=?",
    )
      .bind(id)
      .first<{ image: ArrayBuffer; content_type: string; member_id: string; is_video: number }>();
    const blocked = row && await db.prepare("SELECT 1 FROM blocks WHERE (author_id=?1 AND target_id=?2) OR (author_id=?2 AND target_id=?1)")
      .bind(user.userId, row.member_id).first();
    if (!row || blocked) {
      return Response.json({ error: "Photo introuvable." }, { status: 404, headers: responseHeaders });
    }
    const allowed = Number(row.is_video) === 1 ? PROFILE_VIDEO_TYPES : PROFILE_IMAGE_TYPES;
    const sniffed = assertUploadType(new Uint8Array(row.image), allowed);
    const contentType = sniffed.ok ? sniffed.contentType : "application/octet-stream";
    return new Response(row.image, {
      headers: mediaResponseHeaders(contentType, sniffed.ok && !row.is_video ? "inline" : "attachment"),
    });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
export const DELETE = endpoint;
