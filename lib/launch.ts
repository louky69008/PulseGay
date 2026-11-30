/** Flags d’activation production. */

type EnvLike = {
  PULSEGAY_REQUIRE_VERIFIED_EMAIL?: string;
  BREVO_API_KEY?: string;
  PULSEGAY_MAIL_FROM?: string;
  PULSEGAY_PUBLIC_URL?: string;
  PULSEGAY_SESSION_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
};

/** En production, la vérification e-mail est exigée sauf override explicite "false". */
export function requireVerifiedEmail(env: EnvLike): boolean {
  const raw = env.PULSEGAY_REQUIRE_VERIFIED_EMAIL;
  if (raw === "false") return false;
  if (raw === "true") return true;
  return process.env.NODE_ENV === "production";
}

export function mailConfigured(env: EnvLike): boolean {
  return Boolean(env.BREVO_API_KEY && env.PULSEGAY_MAIL_FROM && env.PULSEGAY_PUBLIC_URL);
}

export function sessionSecretConfigured(env: EnvLike): boolean {
  return Boolean(env.PULSEGAY_SESSION_SECRET && env.PULSEGAY_SESSION_SECRET.length >= 32);
}

export function stripeCheckoutConfigured(env: EnvLike): boolean {
  return Boolean(env.STRIPE_SECRET_KEY?.startsWith("sk_") && env.PULSEGAY_PUBLIC_URL);
}

export function stripeWebhookConfigured(env: EnvLike): boolean {
  return Boolean(env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_"));
}

/** Checklist code-side pour un lancement (sans inventer de secrets). */
export function launchReadiness(env: EnvLike) {
  return {
    sessionSecret: sessionSecretConfigured(env),
    mail: mailConfigured(env),
    stripeCheckout: stripeCheckoutConfigured(env),
    stripeWebhook: stripeWebhookConfigured(env),
    verifiedEmailDefault: requireVerifiedEmail(env),
  };
}
