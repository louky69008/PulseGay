import { env } from "cloudflare:workers";
import { readSessionUserId } from "../../../../lib/session";
import { requireVerifiedEmail } from "../../../../lib/launch";
import { offerById, TIER_LABEL, formatEuro } from "../../../../lib/pricing";
import { stripeConfigured, stripeRequest } from "../../../../lib/stripe";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function POST(request: Request) {
  if (!env.DB) {
    return Response.json({ error: "Base indisponible." }, { status: 503, headers });
  }
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Origine invalide." }, { status: 403, headers });
  }
  if (!stripeConfigured(env)) {
    return Response.json(
      {
        error:
          "Paiements non configurés. Renseigne STRIPE_SECRET_KEY (sk_…) et PULSEGAY_PUBLIC_URL.",
      },
      { status: 503, headers },
    );
  }
  const memberId = await readSessionUserId(request, env.DB, requireVerifiedEmail(env));
  if (!memberId) {
    return Response.json({ error: "Connecte-toi pour souscrire." }, { status: 401, headers });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON invalide." }, { status: 400, headers });
  }
  const offerId = String(body.offerId ?? "");
  const offer = offerById(offerId);
  if (!offer) {
    return Response.json({ error: "Offre inconnue." }, { status: 422, headers });
  }

  const member = await env.DB.prepare(
    "SELECT id,email,pseudo,stripe_customer_id FROM members WHERE id=?",
  )
    .bind(memberId)
    .first<{ id: string; email: string | null; pseudo: string; stripe_customer_id: string | null }>();
  if (!member?.email) {
    return Response.json({ error: "Compte e-mail requis." }, { status: 422, headers });
  }

  const publicUrl = (env.PULSEGAY_PUBLIC_URL ?? "").replace(/\/$/, "");
  if (!publicUrl.startsWith("https://") && !publicUrl.startsWith("http://127.0.0.1") && !publicUrl.startsWith("http://localhost")) {
    return Response.json(
      { error: "PULSEGAY_PUBLIC_URL doit être l’URL publique du site." },
      { status: 503, headers },
    );
  }

  let customerId = member.stripe_customer_id;
  if (!customerId) {
    const created = await stripeRequest<{ id?: string; error?: { message?: string } }>(
      env.STRIPE_SECRET_KEY!,
      "/customers",
      {
        body: new URLSearchParams({
          email: member.email,
          name: member.pseudo,
          "metadata[member_id]": member.id,
        }),
      },
    );
    if (!created.ok || !created.data.id) {
      return Response.json(
        { error: created.data.error?.message ?? "Impossible de créer le client Stripe." },
        { status: 502, headers },
      );
    }
    customerId = created.data.id;
    await env.DB.prepare("UPDATE members SET stripe_customer_id=? WHERE id=?")
      .bind(customerId, memberId)
      .run();
  }

  const params = new URLSearchParams({
    mode: "payment",
    customer: customerId,
    success_url: `${publicUrl}/abonnement?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${publicUrl}/abonnement?cancel=1`,
    client_reference_id: memberId,
    "metadata[member_id]": memberId,
    "metadata[offer_id]": offer.id,
    "metadata[tier]": offer.tier,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(offer.amountCents),
    "line_items[0][price_data][product_data][name]": `PulseGay ${TIER_LABEL[offer.tier]} — ${offer.label}`,
    "line_items[0][price_data][product_data][description]": `Accès ${TIER_LABEL[offer.tier]} pendant ${offer.label} (${formatEuro(offer.amountCents)})`,
  });

  const session = await stripeRequest<{
    id?: string;
    url?: string;
    error?: { message?: string };
  }>(env.STRIPE_SECRET_KEY!, "/checkout/sessions", { body: params });

  if (!session.ok || !session.data.id || !session.data.url) {
    return Response.json(
      { error: session.data.error?.message ?? "Checkout Stripe indisponible." },
      { status: 502, headers },
    );
  }

  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO stripe_checkouts (session_id,member_id,offer_id,tier,amount_cents,currency,status,created_at)
     VALUES (?,?,?,?,?, 'eur','open',?)`,
  )
    .bind(session.data.id, memberId, offer.id, offer.tier, offer.amountCents, now)
    .run();

  return Response.json({ ok: true, url: session.data.url }, { status: 200, headers });
}
