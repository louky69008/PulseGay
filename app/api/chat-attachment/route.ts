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

  if (request.method === "POST") {
    // Upload attachment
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
    if (file.size > 5 * 1024 * 1024) {
      return Response.json({ error: "Le fichier ne doit pas dépasser 5 Mo." }, { status: 422, headers: responseHeaders });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const bytes = await file.arrayBuffer();
    await env.DB.prepare(
      `INSERT INTO chat_attachments (id, message_id, match_message_id, sender_id, image, content_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, messageId, matchMessageId, user.userId, bytes, file.type || "image/webp", now)
      .run();

    return Response.json({ ok: true, id, url: `/api/chat-attachment?id=${id}` }, { status: 201, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return Response.json({ error: "ID requis." }, { status: 400, headers: responseHeaders });
    }
    const row = await env.DB.prepare(
      "SELECT image, content_type, sender_id FROM chat_attachments WHERE id = ?",
    )
      .bind(id)
      .first<{ image: ArrayBuffer; content_type: string; sender_id: string }>();
    if (!row) {
      return Response.json({ error: "Attachment introuvable." }, { status: 404, headers: responseHeaders });
    }
    return new Response(row.image, {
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
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/chat-attachment/route.ts"