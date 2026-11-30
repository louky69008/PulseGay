import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { canAccessOps } from "../../../../lib/ops-access";
import { isAdmin } from "../../../../lib/roles";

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
  if (!canAccessOps(user, env.PULSEGAY_MODERATOR_EMAIL)) {
    return Response.json({ error: "Accès refusé." }, { status: 403, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";
    const members = q
      ? await env.DB.prepare(
          `SELECT id, pseudo, email, role, city, joined_at, suspended_at FROM members
           WHERE lower(pseudo) LIKE ?1 OR lower(coalesce(email,'')) LIKE ?1 OR lower(city) LIKE ?1
           ORDER BY joined_at DESC LIMIT 100`,
        )
          .bind(`%${q}%`)
          .all()
      : await env.DB.prepare(
          "SELECT id, pseudo, email, role, city, joined_at, suspended_at FROM members ORDER BY joined_at DESC LIMIT 100",
        ).all();
    return Response.json({ members: members.results }, { headers: responseHeaders });
  }

  if (request.method === "POST") {
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
    }
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "La demande est invalide." }, { status: 400, headers: responseHeaders });
    }
    const targetId = String(body.target_id ?? "");
    const action = String(body.action ?? "role");
    if (!targetId || targetId === user!.userId) {
      return Response.json({ error: "Paramètres invalides." }, { status: 422, headers: responseHeaders });
    }

    if (action === "suspend" || action === "unsuspend") {
      const suspendedAt = action === "suspend" ? new Date().toISOString() : null;
      const result = await env.DB.prepare(
        "UPDATE members SET suspended_at=?1,session_version=session_version+1 WHERE id=?2 AND id<>?3",
      )
        .bind(suspendedAt, targetId, user!.userId)
        .run();
      if (!result.meta?.changes) {
        return Response.json({ error: "Membre introuvable." }, { status: 404, headers: responseHeaders });
      }
      return Response.json({ ok: true, target_id: targetId, suspended: action === "suspend" }, { headers: responseHeaders });
    }

    if (!isAdmin(user!.role)) {
      return Response.json({ error: "Droits administrateur requis pour changer un rôle." }, { status: 403, headers: responseHeaders });
    }
    const newRole = String(body.role ?? "");
    if (!["member", "moderator", "admin"].includes(newRole)) {
      return Response.json({ error: "Paramètres invalides." }, { status: 422, headers: responseHeaders });
    }
    const result = await env.DB.prepare("UPDATE members SET role = ? WHERE id = ?")
      .bind(newRole, targetId)
      .run();
    if (!result.meta?.changes) {
      return Response.json({ error: "Membre introuvable." }, { status: 404, headers: responseHeaders });
    }
    return Response.json({ ok: true, target_id: targetId, role: newRole }, { headers: responseHeaders });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
