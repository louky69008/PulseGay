import { env } from "../../../../../runtime/environment";
import { authResponseHeaders } from "../../../../lib/auth-request";
import { confirmEmailVerification } from "../../../../lib/email-verification";
import { readSessionUserId } from "../../../../lib/session";
import { createResetMailer } from "../../../../lib/reset-mail";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!env.DB) return Response.json({ error: "La base est indisponible." }, { status: 503, headers: authResponseHeaders });
  const memberId = await readSessionUserId(request, env.DB);
  if (!memberId) return Response.json({ authenticated: false }, { headers: authResponseHeaders });
  const member = await env.DB.prepare("SELECT email_verified_at FROM members WHERE id=?")
    .bind(memberId).first<{ email_verified_at: string | null }>();
  const mailer = createResetMailer({ apiKey: env.BREVO_API_KEY, sender: env.PULSEGAY_MAIL_FROM,
    publicUrl: env.PULSEGAY_PUBLIC_URL, allowLoopback: process.env.NODE_ENV !== "production" }, "verification");
  return Response.json({ authenticated: true, verified: Boolean(member?.email_verified_at), deliveryEnabled: Boolean(mailer) }, { headers: authResponseHeaders });
}

export async function POST(request: Request) {
  if (!env.DB) return Response.json({ error: "La base est indisponible." }, { status: 503, headers: authResponseHeaders });
  return confirmEmailVerification(request, env.DB);
}
