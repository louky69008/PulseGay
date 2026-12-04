import { env } from "../../../../../runtime/environment";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { manageAdvertisements } from "../../../../lib/advertisements-admin";

export const dynamic = "force-dynamic";
async function endpoint(request: Request) {
  if (!env.DB) return Response.json({ error: "Base indisponible." }, { status: 503 });
  const user = await getChatGPTUser();
  return manageAdvertisements(request, env.DB, user?.userId ?? null);
}
export const GET = endpoint;
export const POST = endpoint;
