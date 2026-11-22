import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { isSiteDesigner } from "../../../espace/owner";
import { getSetting, setSetting, isProtected, PROTECTED_KEYS } from "../../../../lib/commercial";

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
  if (!user || !isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL)) {
    return Response.json({ error: "Accès refusé." }, { status: 403, headers: responseHeaders });
  }

  if (request.method === "GET") {
    const settings: Record<string, { value: string; approved: boolean }> = {};
    for (const key of PROTECTED_KEYS) {
      const setting = await getSetting(env.DB, key);
      if (setting) settings[key] = setting;
    }
    return Response.json({ settings }, { headers: responseHeaders });
  }

  if (request.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "La demande est invalide." }, { status: 400, headers: responseHeaders });
    }
    const key = String(body.key ?? "");
    const value = String(body.value ?? "");
    const approved = body.approved === true;

    if (!(await isProtected(key))) {
      return Response.json({ error: "Ce paramètre n'est pas protégé." }, { status: 422, headers: responseHeaders });
    }
    if (!value) {
      return Response.json({ error: "La valeur est requise." }, { status: 422, headers: responseHeaders });
    }

    await setSetting(env.DB, key, value, approved, user.userId);
    return Response.json({ ok: true, key, approved }, { headers: responseHeaders });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/admin/settings/route.ts"