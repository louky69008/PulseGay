import { env } from "../../../../../../runtime/environment";
import { authResponseHeaders } from "../../../../../lib/auth-request";
import { requestEmailVerification } from "../../../../../lib/email-verification";
import { readSessionUserId } from "../../../../../lib/session";
import { createResetMailer } from "../../../../../lib/reset-mail";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!env.DB) return Response.json({ error: "La base est indisponible." }, { status: 503, headers: authResponseHeaders });
  const memberId = await readSessionUserId(request, env.DB);
  return requestEmailVerification(request, env.DB, memberId, createResetMailer({
    apiKey: env.BREVO_API_KEY, sender: env.PULSEGAY_MAIL_FROM, publicUrl: env.PULSEGAY_PUBLIC_URL,
    allowLoopback: process.env.NODE_ENV !== "production",
  }, "verification"));
}
