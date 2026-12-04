import { env } from "../../../../../runtime/environment";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { advertisementImage } from "../../../../lib/advertisement-image";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!env.DB) return new Response(null, { status: 503 });
  const user = await getChatGPTUser();
  return advertisementImage(request, env.DB, user?.userId ?? null);
}
