import { env } from "../../../../../runtime/environment";
import { getChatGPTUser } from "../../../chatgpt-auth";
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
  if (!user || !isAdmin(user.role)) {
    return Response.json({ error: "Accès refusé. Droits administrateur requis." }, { status: 403, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const members = await env.DB.prepare(
      "SELECT id, pseudo, email, role, city, joined_at FROM members ORDER BY joined_at DESC",
    ).all<{ id: string; pseudo: string; email: string | null; role: string; city: string; joined_at: string }>();
    return Response.json({ members: members.results }, { headers: responseHeaders });
  }

  if (request.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "La demande est invalide." }, { status: 400, headers: responseHeaders });
    }
    const targetId = String(body.target_id ?? "");
    const newRole = String(body.role ?? "");
    if (!targetId || !["member", "moderator", "admin"].includes(newRole)) {
      return Response.json({ error: "Paramètres invalides." }, { status: 422, headers: responseHeaders });
    }
    if (targetId === user.userId) {
      return Response.json({ error: "Vous ne pouvez pas modifier votre propre rôle." }, { status: 422, headers: responseHeaders });
    }
    await env.DB.prepare("UPDATE members SET role = ? WHERE id = ?")
      .bind(newRole, targetId)
      .run();
    return Response.json({ ok: true, target_id: targetId, role: newRole }, { headers: responseHeaders });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/admin/users/route.ts"