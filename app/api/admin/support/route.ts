import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { canAccessOps } from "../../../../lib/ops-access";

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
  if (!canAccessOps(user, env.PULSEGAY_MODERATOR_EMAIL)) {
    return Response.json({ error: "Accès refusé." }, { status: 403, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const tickets = await env.DB.prepare(
      `SELECT t.id,t.subject,t.body,t.status,t.admin_note,t.created_at,t.updated_at,t.resolved_at,
              m.pseudo AS author_pseudo, m.email AS author_email
       FROM support_tickets t
       JOIN members m ON m.id=t.author_id
       ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, t.created_at DESC
       LIMIT 100`,
    ).all();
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
    const id = String(body.id ?? "");
    const status = String(body.status ?? "");
    const adminNote = String(body.admin_note ?? "").trim().slice(0, 2000);
    if (!/^[\da-f-]{36}$/i.test(id) || !["open", "in_progress", "resolved", "closed"].includes(status)) {
      return Response.json({ error: "Paramètres invalides." }, { status: 422, headers: responseHeaders });
    }
    const now = new Date().toISOString();
    const resolvedAt = status === "resolved" || status === "closed" ? now : null;
    const result = await env.DB.prepare(
      `UPDATE support_tickets
       SET status=?1, admin_note=?2, updated_at=?3, resolved_at=CASE WHEN ?4 IS NOT NULL THEN ?4 ELSE resolved_at END
       WHERE id=?5`,
    )
      .bind(status, adminNote || null, now, resolvedAt, id)
      .run();
    if (!result.meta?.changes) {
      return Response.json({ error: "Ticket introuvable." }, { status: 404, headers: responseHeaders });
    }
    return Response.json({ ok: true }, { headers: responseHeaders });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
