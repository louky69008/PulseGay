import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { bumpSessionVersion, clearSessionCookieHeader } from "../../../../lib/session";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

async function endpoint(request: Request) {
  if (request.method !== "POST") {
    return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
  }
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
  }
  try {
    const user = await getChatGPTUser();
    if (user && env.DB) await bumpSessionVersion(env.DB, user.userId);
  } catch {
    // On efface le cookie même si la révocation serveur échoue.
  }
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        ...responseHeaders,
        "Set-Cookie": clearSessionCookieHeader(),
      },
    },
  );
}

export const POST = endpoint;
