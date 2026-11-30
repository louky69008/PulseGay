import { env } from "cloudflare:workers";
import { offerById } from "../../../../lib/pricing";
import { verifyStripeWebhook } from "../../../../lib/stripe";

export const dynamic = "force-dynamic";

type CheckoutSession = {
  id: string;
  payment_status?: string;
  metadata?: Record<string, string>;
  client_reference_id?: string | null;
};

async function applyCheckout(session: CheckoutSession) {
  if (!env.DB) return;
  if (session.payment_status && session.payment_status !== "paid") return;

  const offerId = session.metadata?.offer_id ?? "";
  const offer = offerById(offerId);
  const memberId = session.metadata?.member_id || session.client_reference_id || "";
  if (!offer || !memberId) return;

  const row = await env.DB.prepare(
    "SELECT status FROM stripe_checkouts WHERE session_id=?",
  )
    .bind(session.id)
    .first<{ status: string }>();
  if (row?.status === "completed") return;

  const now = Date.now();
  const current = await env.DB.prepare(
    "SELECT subscription_tier,subscription_until FROM members WHERE id=?",
  )
    .bind(memberId)
    .first<{ subscription_tier: string; subscription_until: string | null }>();
  if (!current) return;

  let base = now;
  if (
    current.subscription_tier === offer.tier &&
    current.subscription_until &&
    Number.isFinite(Date.parse(current.subscription_until)) &&
    Date.parse(current.subscription_until) > now
  ) {
    base = Date.parse(current.subscription_until);
  }
  const until = new Date(base + offer.durationMs).toISOString();
  const completedAt = new Date().toISOString();

  await env.DB.batch([
    env.DB.prepare(
      "UPDATE members SET subscription_tier=?, subscription_until=? WHERE id=?",
    ).bind(offer.tier, until, memberId),
    env.DB.prepare(
      `UPDATE stripe_checkouts SET status='completed', completed_at=? WHERE session_id=?`,
    ).bind(completedAt, session.id),
  ]);
}

export async function POST(request: Request) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ error: "STRIPE_WEBHOOK_SECRET manquant." }, { status: 503 });
  }
  const raw = await request.text();
  const ok = await verifyStripeWebhook(raw, request.headers.get("stripe-signature"), secret);
  if (!ok) {
    return Response.json({ error: "Signature invalide." }, { status: 400 });
  }

  let event: { type?: string; data?: { object?: CheckoutSession } };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return Response.json({ error: "JSON invalide." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" && event.data?.object) {
    try {
      await applyCheckout(event.data.object);
    } catch (error) {
      console.error("stripe webhook apply failed", error);
      return Response.json({ error: "Traitement échoué." }, { status: 500 });
    }
  }

  return Response.json({ received: true });
}
