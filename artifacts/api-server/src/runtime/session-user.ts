import { env } from "./environment";
import { requestContext } from "./request-context";
import { readSessionUserId } from "../product/lib/session";

export type ChatGPTUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
  role: string;
};

// Only the app's signed session cookie is trusted, never legacy host-injected headers.
export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  const request = requestContext.getStore();
  if (!request) return null;
  const id = await readSessionUserId(request, env.DB, env.PULSEGAY_REQUIRE_VERIFIED_EMAIL === "true");
  if (!id) return null;
  const member = await env.DB.prepare("SELECT id,pseudo,email,role FROM members WHERE id=?").bind(id).first();
  return member ? { userId: member.id, displayName: member.pseudo, email: member.email ?? "", fullName: null, role: member.role ?? "member" } : null;
}
export async function requireChatGPTUser(returnTo: string) {
  const user = await getChatGPTUser();
  if (!user) throw new Error(`Authentication required for ${returnTo}`);
  return user;
}
export const chatGPTSignInPath = (returnTo: string) => `/connexion?return_to=${encodeURIComponent(returnTo)}`;
export const chatGPTSignOutPath = () => "/api/auth/logout";
