import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { searchChills, searchMembers } from "../../../lib/catalog";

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
  const online = url.searchParams.get("online") === "1";

  if (type === "chills") {
    const results = await searchChills(env.DB, user.userId, q, city, category);
    return Response.json({ chills: results }, { headers: responseHeaders });
  }

  if (type === "members") {
    const results = await searchMembers(env.DB, user.userId, q, city, online);
    return Response.json({ members: results }, { headers: responseHeaders });
  }

  return Response.json({ error: "Type de recherche inconnu." }, { status: 422, headers: responseHeaders });
}

export const GET = endpoint;
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/search/route.ts"