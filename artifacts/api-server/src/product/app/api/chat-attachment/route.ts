import { privateMediaResponse, videoHeader, videoLimit, videoTypes } from "../../../lib/chat-media";
import { env } from "../../../../runtime/environment";
import { getChatGPTUser } from "../../chatgpt-auth";
import { EPHEMERAL_TTL_MS, type Database } from "../../../lib/pulse";
import { subscriptionRights } from "../../../lib/subscriptions";
import { mediaAccount, canAccessMessage } from "../../../lib/media-access";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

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
  const account = await mediaAccount(db, user.userId);
  if (!account) return Response.json({ error: "Profil adulte requis." }, { status: 403, headers: responseHeaders });
  if (request.method === "POST") {
    if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
    // Upload attachment
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return Response.json({ error: "Format invalide." }, { status: 400, headers: responseHeaders });
    }
    const file = formData.get("file") as File | null;
    const messageId = formData.get("message_id") as string | null;
    const matchMessageId = formData.get("match_message_id") as string | null;

    if (!(file instanceof File) || (!messageId && !matchMessageId)) {
      return Response.json({ error: "Fichier et message requis." }, { status: 422, headers: responseHeaders });
    }


    if (!await canAccessMessage(db, user.userId, messageId, matchMessageId, true)) {
      return Response.json({ error: "Message introuvable ou accès refusé." }, { status: 404, headers: responseHeaders });
    }
    const mediaType = file.type.toLowerCase();
    const video = videoTypes.includes(mediaType);
    if (!video && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mediaType))
      return Response.json({ error: "Choisis une image ou une vidéo MP4, MOV ou WebM." }, { status: 415, headers: responseHeaders });
    if (file.size === 0 || file.size > (video ? videoLimit : 5 * 1024 * 1024))
      return Response.json({ error: "Limite : 5 Mo par image, 15 Mo par vidéo." }, { status: 413, headers: responseHeaders });
    const limit = subscriptionRights(account).ephemeralLimit;

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const bytes = await file.arrayBuffer();
    if (video && !videoHeader(mediaType, new Uint8Array(bytes)))
      return Response.json({ error: "Format vidéo invalide." }, { status: 415, headers: responseHeaders });
    const inserted = await env.DB.prepare(
      `INSERT INTO chat_attachments (id, message_id, match_message_id, sender_id, image, content_type, created_at, expires_at)
       SELECT ?1,?2,?3,?4,?5,?6,?7,?8 WHERE ?9 IS NULL OR
       ((SELECT COUNT(*) FROM chat_attachments WHERE sender_id=?4 AND substr(created_at,1,10)=substr(?7,1,10)) +
       (SELECT COUNT(*) FROM direct_messages WHERE sender_id=?4 AND kind='photo' AND substr(created_at,1,10)=substr(?7,1,10)))<?9`,
    ).bind(id, messageId, matchMessageId, user.userId, bytes, mediaType, now,
      formData.get("photo_mode") === "conversation" ? null : new Date(Date.parse(now) + EPHEMERAL_TTL_MS).toISOString(), limit).run();
    if (!inserted.meta.changes) return Response.json({ error: `Limite de photos du jour atteinte (${limit}/jour).` }, { status: 403, headers: responseHeaders });

    return Response.json({ ok: true, id, url: `/api/chat-attachment?id=${id}` }, { status: 201, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return Response.json({ error: "ID requis." }, { status: 400, headers: responseHeaders });
    }
    const row = await env.DB.prepare(
      "SELECT image, content_type, sender_id, expires_at, message_id, match_message_id FROM chat_attachments WHERE id = ?",
    )
      .bind(id)
      .first<{ image: ArrayBuffer; content_type: string; sender_id: string; expires_at: string | null; message_id: string | null; match_message_id: string | null }>();
    if (!row || !await canAccessMessage(db, user.userId, row.message_id, row.match_message_id)) {
      return Response.json({ error: "Attachment introuvable." }, { status: 404, headers: responseHeaders });
    }
    if (row.expires_at && Date.parse(String(row.expires_at)) < Date.now()) {
      return Response.json({ error: "Ce document a expiré." }, { status: 404, headers: responseHeaders });
    }
    return privateMediaResponse(request, row.image, row.content_type, responseHeaders);
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
