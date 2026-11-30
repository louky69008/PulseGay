/** Grille tarifaire unique (accueil, /abonnement, Stripe). Montants en centimes. */

export type PaidTier = "plus" | "gold";
export type PricePeriod = "week" | "month" | "quarter" | "year";

export type PriceOffer = {
  id: string;
  tier: PaidTier;
  period: PricePeriod;
  label: string;
  amountCents: number;
  /** Durée accordée après paiement (ms). */
  durationMs: number;
};

const DAY = 86_400_000;

export const PRICE_OFFERS: PriceOffer[] = [
  { id: "plus_week", tier: "plus", period: "week", label: "1 semaine", amountCents: 799, durationMs: 7 * DAY },
  { id: "plus_month", tier: "plus", period: "month", label: "1 mois", amountCents: 999, durationMs: 30 * DAY },
  { id: "plus_quarter", tier: "plus", period: "quarter", label: "3 mois", amountCents: 2499, durationMs: 90 * DAY },
  { id: "plus_year", tier: "plus", period: "year", label: "1 an", amountCents: 7999, durationMs: 365 * DAY },
  { id: "gold_week", tier: "gold", period: "week", label: "1 semaine", amountCents: 999, durationMs: 7 * DAY },
  { id: "gold_month", tier: "gold", period: "month", label: "1 mois", amountCents: 1999, durationMs: 30 * DAY },
  { id: "gold_quarter", tier: "gold", period: "quarter", label: "3 mois", amountCents: 4999, durationMs: 90 * DAY },
  { id: "gold_year", tier: "gold", period: "year", label: "1 an", amountCents: 14999, durationMs: 365 * DAY },
];

export function formatEuro(cents: number) {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

export function offerById(id: string) {
  return PRICE_OFFERS.find((o) => o.id === id) ?? null;
}

export function offersForTier(tier: PaidTier) {
  return PRICE_OFFERS.filter((o) => o.tier === tier);
}

export const TIER_LABEL: Record<PaidTier, string> = {
  plus: "Essentiel",
  gold: "Libre",
};
