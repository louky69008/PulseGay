import { env } from "cloudflare:workers";
import { isValidEmail, normalizeEmail, hashPassword } from "../../../../lib/auth";
import {
  authResponseHeaders,
  clientAttemptKey,
  consumeAuthRateLimit,
  readAuthJson,
} from "../../../../lib/auth-request";
import { applyEmailBlocksForMember } from "../../../../lib/email-blocks";
import { createSessionToken, sessionCookieHeader } from "../../../../lib/session";
import { createResetMailer } from "../../../../lib/reset-mail";
import { sendEmailVerification } from "../../../../lib/email-verification";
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
  const pseudo = String(body.pseudo ?? "").trim();
  const birthdate = String(body.birthdate ?? "").trim();
  const city = String(body.city ?? "").trim();
  const consent = body.consent === true;

  const allowed = await consumeAuthRateLimit(env.DB, clientAttemptKey(request, email || "register"), 5, 20);
  if (!allowed) {
    return Response.json(
      { error: "Trop de tentatives. Réessaie dans une minute." },
      { status: 429, headers: responseHeaders },
    );
  }

  if (!isValidEmail(email)) {
    return Response.json({ error: "L'adresse e-mail est invalide." }, { status: 422, headers: responseHeaders });
  }
  if (password.length < 8 || password.length > 128) {
    return Response.json({ error: "Le mot de passe doit comporter entre 8 et 128 caractères." }, { status: 422, headers: responseHeaders });
  }
  if (pseudo.length < 2 || pseudo.length > 32) {
    return Response.json({ error: "Le pseudo doit comporter entre 2 et 32 caractères." }, { status: 422, headers: responseHeaders });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
    return Response.json({ error: "La date de naissance est invalide." }, { status: 422, headers: responseHeaders });
  }
  const parsedBirthdate = new Date(`${birthdate}T00:00:00.000Z`);
  if (
    !Number.isFinite(+parsedBirthdate) ||
    parsedBirthdate.toISOString().slice(0, 10) !== birthdate
  ) {
    return Response.json({ error: "La date de naissance est invalide." }, { status: 422, headers: responseHeaders });
  }
  const age = (await import("../../../../lib/pulse")).ageOf(birthdate);
  if (age < 18 || age > 120) {
    return Response.json({ error: "PulseGay est réservé aux adultes de 18 ans et plus." }, { status: 422, headers: responseHeaders });
  }
  if (!city || city.length > 60) {
    return Response.json({ error: "La ville est requise." }, { status: 422, headers: responseHeaders });
  }
  if (!consent) {
    return Response.json({ error: "Ton consentement est requis." }, { status: 422, headers: responseHeaders });
  }

  const existing = await env.DB.prepare("SELECT id FROM members WHERE lower(email)=?").bind(email).first<{ id: string }>();
  if (existing) {
    // Message neutre — ne confirme pas l’existence du compte.
    return Response.json(
      { error: "Impossible de créer ce compte avec ces informations." },
      { status: 409, headers: responseHeaders },
    );
  }

  const mailer = createResetMailer({ apiKey: env.BREVO_API_KEY, sender: env.PULSEGAY_MAIL_FROM,
    publicUrl: env.PULSEGAY_PUBLIC_URL, allowLoopback: process.env.NODE_ENV !== "production" }, "verification");
  if (requireVerifiedEmail(env) && !mailer) {
    return Response.json({ error: "La vérification des adresses est momentanément indisponible. Réessaie plus tard." }, { status: 503, headers: responseHeaders });
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  try {
    await env.DB.prepare(
      `INSERT INTO members (id,email,password_hash,pseudo,birthdate,city,bio,consent_at,joined_at,show_age,x_handle,snapchat_handle,instagram_handle,facebook_handle)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
      .bind(id, email, passwordHash, pseudo, birthdate, city, "", now, now, 1, "", "", "", "")
      .run();
  } catch {
    return Response.json({ error: "Impossible de créer ce compte avec ces informations." }, { status: 409, headers: responseHeaders });
  }

  await applyEmailBlocksForMember(env.DB, id, email);

  const verification = await sendEmailVerification(env.DB, id, mailer);
  const token = await createSessionToken(id);
  return Response.json(
    { ok: true, userId: id, verification, verificationRequired: requireVerifiedEmail(env) },
    {
      status: 201,
      headers: {
        ...responseHeaders,
        "Set-Cookie": sessionCookieHeader(token),
      },
    },
  );
}

export const POST = endpoint;
