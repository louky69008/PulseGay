/** Client Stripe minimal (fetch) — compatible Workers. */

export type StripeEnv = {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  PULSEGAY_PUBLIC_URL?: string;
};

export function stripeConfigured(env: StripeEnv) {
  return Boolean(env.STRIPE_SECRET_KEY?.startsWith("sk_"));
}

export async function stripeRequest<T = Record<string, unknown>>(
  secretKey: string,
  path: string,
  init?: { method?: string; body?: URLSearchParams; stripeAccount?: string },
): Promise<{ ok: boolean; status: number; data: T }> {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method: init?.method ?? "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: init?.body,
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json()) as T;
  return { ok: response.ok, status: response.status, data };
}

/** Vérifie la signature Stripe (v1) sans SDK. */
export async function verifyStripeWebhook(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): Promise<boolean> {
  if (!signatureHeader || !secret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((chunk) => {
      const [k, ...rest] = chunk.split("=");
      return [k, rest.join("=")];
    }),
  ) as Record<string, string>;
  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const payload = `${timestamp}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const digest = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (digest.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < digest.length; i++) diff |= digest.charCodeAt(i)! ^ signature.charCodeAt(i)!;
  return diff === 0;
}
