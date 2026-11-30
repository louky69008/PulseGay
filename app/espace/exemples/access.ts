import { env } from "cloudflare:workers";
import { getChatGPTUser, type ChatGPTUser } from "../../chatgpt-auth";
import { ageOf } from "../../../lib/pulse";
import { designerPreviewUnlocked, isSiteDesigner } from "../owner";

export async function exampleAccess(): Promise<200 | 401 | 403 | 503> {
  if (designerPreviewUnlocked(env)) return 200;
  const user = await getChatGPTUser();
  if (!user) return 401;
  if (isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL)) return 200;
  return memberAccess(user);
}

export async function memberAccess(user: ChatGPTUser): Promise<200 | 403 | 503> {
  if (!env.DB) return 503;

  const profile = await env.DB.prepare(
    "SELECT birthdate, consent_at FROM members WHERE id=?",
  )
    .bind(user.userId)
    .first<{ birthdate: string; consent_at: string }>();

  return profile?.consent_at && ageOf(profile.birthdate) >= 18 ? 200 : 403;
}
