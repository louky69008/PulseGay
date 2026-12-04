import { env } from "../../../../runtime/environment";
import { getChatGPTUser } from "../../chatgpt-auth";
import { handlePrivateProfileAlbums } from "../../../lib/private-profile-albums";

async function endpoint(request: Request) {
  const user = await getChatGPTUser();
  return handlePrivateProfileAlbums(request, env.DB, user?.userId ?? null);
}
export const GET = endpoint;
export const POST = endpoint;
export const PUT = endpoint;
