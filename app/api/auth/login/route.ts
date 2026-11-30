import { env } from "cloudflare:workers";
import { normalizeEmail, verifyPassword } from "../../../../lib/auth";
import {
  authResponseHeaders,
  clientAttemptKey,
  consumeAuthRateLimit,
  readAuthJson,
} from "../../../../lib/auth-request";
import { createSessionToken, sessionCookieHeader } from "../../../../lib/session";
import { applyEmailBlocksForMember } from "../../../../lib/email-blocks";
import { requireVerifiedEmail } from "../../../../lib/launch";

export const dynamic = "force-dynamic";

const responseHeaders = authResponseHeaders;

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
  const body = await readAuthJson(request);
  if (!body) {
    return Response.json(
      { error: "La demande doit être envoyée depuis PulseGay au format JSON." },
      { status: 400, headers: responseHeaders },
    );
  }
  const email = normalizeEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");

  if (!email || !password) {
    return Response.json({ error: "L'adresse e-mail et le mot de passe sont requis." }, { status: 422, headers: responseHeaders });
  }

  const allowed = await consumeAuthRateLimit(env.DB, clientAttemptKey(request, email));
  if (!allowed) {
    return Response.json(
      { error: "Trop de tentatives. Réessaie dans une minute." },
      { status: 429, headers: responseHeaders },
    );
  }

  const member = await env.DB.prepare(
    "SELECT id, password_hash, session_version, email_verified_at, suspended_at FROM members WHERE lower(email)=?",
  )
    .bind(email)
    .first<{ id: string; password_hash: string | null; session_version: number; email_verified_at: string | null; suspended_at: string | null }>();

  if (!member || !member.password_hash) {
    return Response.json({ error: "Identifiants invalides." }, { status: 401, headers: responseHeaders });
  }
  const ok = await verifyPassword(password, member.password_hash);
  if (!ok) {
    return Response.json({ error: "Identifiants invalides." }, { status: 401, headers: responseHeaders });
  }
  if (member.suspended_at) {
    return Response.json({ error: "Ce compte est suspendu." }, { status: 403, headers: responseHeaders });
  }

  await applyEmailBlocksForMember(env.DB, member.id, email);

  const token = await createSessionToken(member.id, member.session_version);
  return Response.json(
    { ok: true, userId: member.id, verificationRequired: requireVerifiedEmail(env) && !member.email_verified_at },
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
