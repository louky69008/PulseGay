import assert from "node:assert/strict";
import { test } from "node:test";
import { PRICE_OFFERS, formatEuro, offerById, offersForTier } from "../lib/pricing.ts";
import { verifyStripeWebhook } from "../lib/stripe.ts";

test("grille tarifaire Essentiel / Libre alignée", () => {
  assert.equal(offersForTier("plus")[0].amountCents, 799);
  assert.equal(offersForTier("plus")[0].label, "1 semaine");
  assert.equal(offersForTier("gold")[0].amountCents, 999);
  assert.equal(formatEuro(799), "7,99 €");
  assert.equal(offerById("plus_month")?.amountCents, 999);
  assert.equal(PRICE_OFFERS.length, 8);
});

test("signature webhook Stripe valide / invalide", async () => {
  const secret = "whsec_test_secret";
  const body = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_test" } } });
  const timestamp = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const digest = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  assert.equal(await verifyStripeWebhook(body, `t=${timestamp},v1=${digest}`, secret), true);
  assert.equal(await verifyStripeWebhook(body, `t=${timestamp},v1=deadbeef`, secret), false);
  assert.equal(await verifyStripeWebhook(body, null, secret), false);
});
