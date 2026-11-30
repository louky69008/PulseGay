import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { subscriptionRights } from "../../../lib/subscriptions";
import { mediaAccount, canAccessMessage } from "../../../lib/media-access";
import type { Database } from "../../../lib/pulse";
import {
  assertUploadType,
  mediaResponseHeaders,
  VOICE_AUDIO_TYPES,
} from "../../../lib/upload-media";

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
  if (request.method === "POST" && !subscriptionRights(account).voice) {
    return Response.json(
      { error: "Les messages vocaux nécessitent l’abonnement Essentiel ou Libre." },
      { status: 403, headers: responseHeaders },
    );
  }

  if (request.method === "POST") {
    if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return Response.json({ error: "Format invalide." }, { status: 400, headers: responseHeaders });
    }
    const file = formData.get("file") as File | null;
    const messageId = formData.get("message_id") as string | null;
    const matchMessageId = formData.get("match_message_id") as string | null;

    if (!file || (!messageId && !matchMessageId)) {
      return Response.json({ error: "Fichier et message requis." }, { status: 422, headers: responseHeaders });
    }
    if (file.size > 10 * 1024 * 1024) {
      return Response.json({ error: "Le fichier ne doit pas dépasser 10 Mo." }, { status: 422, headers: responseHeaders });
    }

    if (!await canAccessMessage(db, user.userId, messageId, matchMessageId, true)) {
      return Response.json({ error: "Message introuvable ou accès refusé." }, { status: 404, headers: responseHeaders });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const checked = assertUploadType(bytes, VOICE_AUDIO_TYPES);
    if (!checked.ok) {
      return Response.json({ error: checked.error }, { status: 422, headers: responseHeaders });
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO voice_messages (id, message_id, match_message_id, sender_id, audio, content_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, messageId, matchMessageId, user.userId, bytes, checked.contentType, now)
      .run();

    return Response.json({ ok: true, id, url: `/api/voice-message?id=${id}` }, { status: 201, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return Response.json({ error: "ID requis." }, { status: 400, headers: responseHeaders });
    }
    const row = await env.DB.prepare(
      "SELECT audio, content_type, sender_id, message_id, match_message_id FROM voice_messages WHERE id = ?",
    )
      .bind(id)
      .first<{ audio: ArrayBuffer; content_type: string; sender_id: string; message_id: string | null; match_message_id: string | null }>();
    if (!row || !await canAccessMessage(db, user.userId, row.message_id, row.match_message_id)) {
      return Response.json({ error: "Message vocal introuvable." }, { status: 404, headers: responseHeaders });
    }
    const sniffed = assertUploadType(new Uint8Array(row.audio), VOICE_AUDIO_TYPES);
    const contentType = sniffed.ok ? sniffed.contentType : "application/octet-stream";
    return new Response(row.audio, {
      headers: mediaResponseHeaders(contentType, "attachment"),
    });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
