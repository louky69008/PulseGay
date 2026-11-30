import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { mediaAccount } from "../../../lib/media-access";
import type { Database } from "../../../lib/pulse";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

async function endpoint(request: Request) {
  if (!env.DB) {
    return Response.json({ error: "Base indisponible." }, { status: 503, headers: responseHeaders });
  }
  const user = await getChatGPTUser();
  if (!user) {
    return Response.json({ error: "Connecte-toi pour continuer." }, { status: 401, headers: responseHeaders });
  }
  const db = env.DB as unknown as Database;
  if (!await mediaAccount(db, user.userId)) {
    return Response.json({ error: "Profil adulte requis." }, { status: 403, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const tickets = await env.DB.prepare(
      `SELECT id,subject,status,created_at,updated_at,resolved_at
       FROM support_tickets WHERE author_id=? ORDER BY created_at DESC LIMIT 20`,
    )
      .bind(user.userId)
      .all();
    return Response.json({ tickets: tickets.results }, { headers: responseHeaders });
  }

  if (request.method === "POST") {
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
    }
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Demande invalide." }, { status: 400, headers: responseHeaders });
    }
    const subject = String(body.subject ?? "").trim();
    const text = String(body.body ?? "").trim();
    if (subject.length < 3 || subject.length > 120) {
      return Response.json({ error: "Le sujet doit faire entre 3 et 120 caractères." }, { status: 422, headers: responseHeaders });
    }
    if (text.length < 10 || text.length > 4000) {
      return Response.json({ error: "Le message doit faire entre 10 et 4000 caractères." }, { status: 422, headers: responseHeaders });
    }
    const recent = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM support_tickets
       WHERE author_id=?1 AND created_at>=?2`,
    )
      .bind(user.userId, new Date(Date.now() - 3_600_000).toISOString())
      .first<{ n: number }>();
    if (Number(recent?.n ?? 0) >= 3) {
      return Response.json({ error: "Limite de tickets atteinte pour l’heure. Réessaie plus tard." }, { status: 429, headers: responseHeaders });
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO support_tickets (id,author_id,subject,body,status,created_at,updated_at)
       VALUES (?,?,?,?, 'open', ?, ?)`,
    )
      .bind(id, user.userId, subject, text, now, now)
      .run();
    return Response.json({ ok: true, id }, { status: 201, headers: responseHeaders });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
