import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { generateChillDescription } from "../../../../lib/ai";
import { mediaAccount } from "../../../../lib/media-access";
import type { Database } from "../../../../lib/pulse";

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
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
  }
  const user = await getChatGPTUser();
  if (!user) {
    return Response.json({ error: "Connecte-toi à PulseGay pour continuer." }, { status: 401, headers: responseHeaders });
  }
  if (!await mediaAccount(env.DB as unknown as Database, user.userId)) {
    return Response.json({ error: "Profil adulte requis." }, { status: 403, headers: responseHeaders });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "La demande est invalide." }, { status: 400, headers: responseHeaders });
  }

  const title = String(body.title ?? "").trim();
  const city = String(body.city ?? "").trim();
  const ambiance = String(body.ambiance ?? "chill").trim();

  if (!title || title.length > 100) {
    return Response.json({ error: "Le titre est requis (100 caractères max)." }, { status: 422, headers: responseHeaders });
  }
  if (!city || city.length > 60) {
    return Response.json({ error: "La ville est requise (60 caractères max)." }, { status: 422, headers: responseHeaders });
  }

  const description = await generateChillDescription(title, city, ambiance);
  if (!description) {
    return Response.json({ error: "La génération de description n'est pas disponible." }, { status: 503, headers: responseHeaders });
  }

  return Response.json({ description }, { headers: responseHeaders });
}

export const POST = endpoint;
