import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";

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
  const account = await (env.DB as unknown as { prepare: (sql: string) => { bind: (v: string) => { first: () => Promise<{ subscription_tier: string; role: string } | null> } } }).prepare("SELECT subscription_tier, role FROM members WHERE id=?")
    .bind(user.userId)
    .first();
  const tier = String(account?.subscription_tier ?? "free");
  const isAdminRole = String(account?.role ?? "member") === "admin";
  if (!isAdminRole && tier !== "plus" && tier !== "gold") {
    return Response.json(
      { error: "Les messages vocaux nécessitent l’abonnement Essentiel ou Libre." },
      { status: 403, headers: responseHeaders },
    );
  }

  if (request.method === "POST") {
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

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const bytes = await file.arrayBuffer();
    await env.DB.prepare(
      `INSERT INTO voice_messages (id, message_id, match_message_id, sender_id, audio, content_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, messageId, matchMessageId, user.userId, bytes, file.type || "audio/webm", now)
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
      "SELECT audio, content_type, sender_id FROM voice_messages WHERE id = ?",
    )
      .bind(id)
      .first<{ audio: ArrayBuffer; content_type: string; sender_id: string }>();
    if (!row) {
      return Response.json({ error: "Message vocal introuvable." }, { status: 404, headers: responseHeaders });
    }
    return new Response(row.audio, {
      headers: {
        "Content-Type": row.content_type,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
