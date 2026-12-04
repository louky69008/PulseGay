import { env } from "../../../../../../runtime/environment";
import { getChatGPTUser } from "../../../../chatgpt-auth";
import { uploadAdvertisementImage } from "../../../../../lib/advertisements-admin";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!env.DB) return Response.json({ error: "Base indisponible." }, { status: 503 });
  const user = await getChatGPTUser();
  return uploadAdvertisementImage(request, env.DB, user?.userId ?? null);
}
