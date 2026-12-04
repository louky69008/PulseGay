import { env } from "../../../../runtime/environment";
import { getChatGPTUser } from "../../chatgpt-auth";
import { handlePortrait } from "../../../lib/portrait";

export const dynamic = "force-dynamic";

async function endpoint(request: Request) {
  const user = await getChatGPTUser();
  if (!env.DB) {
    return Response.json(
      { error: "La base PulseGay est momentanément indisponible." },
      {
        status: 503,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
  return handlePortrait(request, env.DB, user?.userId ?? null);
}

export const GET = endpoint;
export const PUT = endpoint;
export const DELETE = endpoint;
