import { env } from "../../../../runtime/environment";
import { getChatGPTUser } from "../../chatgpt-auth";
import { searchChills } from "../../../lib/catalog";
import { handlePulse, ageOf } from "../../../lib/pulse";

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

  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "chills";
  const q = url.searchParams.get("q") ?? "";
  const city = url.searchParams.get("city") ?? "";
  const category = url.searchParams.get("category") ?? "";

  if (type === "chills") {
    const profile = await env.DB.prepare("SELECT birthdate,consent_at FROM members WHERE id=?").bind(user.userId)
      .first<{ birthdate: string; consent_at: string }>();
    if (!profile?.consent_at || !(ageOf(profile.birthdate) >= 18)) {
      return Response.json({ error: "Profil adulte et consentement requis." }, { status: 403, headers: responseHeaders });
    }
    const results = await searchChills(env.DB, user.userId, q, city, category);
    return Response.json({ chills: results }, { headers: responseHeaders });
  }

  if (type === "members") {
    // Même quota, mêmes droits et mêmes données publiques que la grille principale.
    const endpoint = new URL("/api/pulse", request.url);
    for (const key of ["room", "filter", "online", "recent", "ageMin", "ageMax", "age_min", "age_max", "q", "city"]) {
      const value = url.searchParams.get(key);
      if (value !== null) endpoint.searchParams.set(key, value);
    }
    const response = await handlePulse(new Request(endpoint, { headers: request.headers }), env.DB, user.userId);
    const result = await response.json() as { members?: unknown[]; error?: string };
    return Response.json(response.ok ? { members: result.members ?? [] } : { error: result.error }, { status: response.status, headers: responseHeaders });
  }

  return Response.json({ error: "Type de recherche inconnu." }, { status: 422, headers: responseHeaders });
}

export const GET = endpoint;
