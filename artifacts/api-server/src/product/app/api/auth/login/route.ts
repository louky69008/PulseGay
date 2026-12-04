import { env } from "../../../../../runtime/environment";
import { normalizeEmail, verifyPassword } from "../../../../lib/auth";
import { createSessionToken, sessionCookieHeader } from "../../../../lib/session";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

async function endpoint(request: Request) {
  if (!env.DB) {
    return Response.json(
      { error: "La base PulseGay est momentanément indisponible." },
      { status: 503, headers: responseHeaders },
    );
  }
  if (request.method !== "POST") {
    return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "La demande est invalide." }, { status: 400, headers: responseHeaders });
  }
  const email = normalizeEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");

  if (!email || !password) {
    return Response.json({ error: "L'adresse e-mail et le mot de passe sont requis." }, { status: 422, headers: responseHeaders });
  }

  const member = await env.DB.prepare(
    "SELECT id, password_hash, session_version, email_verified_at FROM members WHERE lower(email)=?",
  )
    .bind(email)
    .first<{ id: string; password_hash: string | null; session_version: number; email_verified_at: string | null }>();

  if (!member || !member.password_hash) {
    return Response.json({ error: "Identifiants invalides." }, { status: 401, headers: responseHeaders });
  }
  const ok = await verifyPassword(password, member.password_hash);
  if (!ok) {
    return Response.json({ error: "Identifiants invalides." }, { status: 401, headers: responseHeaders });
  }

  const token = await createSessionToken(member.id, member.session_version);
  return Response.json(
    { ok: true, userId: member.id, verificationRequired: env.PULSEGAY_REQUIRE_VERIFIED_EMAIL === "true" && !member.email_verified_at },
    {
      status: 200,
      headers: {
        ...responseHeaders,
        "Set-Cookie": sessionCookieHeader(token),
      },
    },
  );
}

export const POST = endpoint;
