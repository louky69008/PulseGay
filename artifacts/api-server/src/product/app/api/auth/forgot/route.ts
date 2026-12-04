import { env } from "../../../../../runtime/environment";
import { requestPasswordReset } from "../../../../lib/password-reset";
import { createResetMailer } from "../../../../lib/reset-mail";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!env.DB) {
    return Response.json({ error: "La base PulseGay est momentanément indisponible." }, {
      status: 503, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  }
  return requestPasswordReset(request, env.DB, createResetMailer({
    apiKey: env.BREVO_API_KEY,
    sender: env.PULSEGAY_MAIL_FROM,
    publicUrl: env.PULSEGAY_PUBLIC_URL,
    allowLoopback: process.env.NODE_ENV !== "production",
  }));
}
