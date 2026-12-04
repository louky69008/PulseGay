export type Tier = "free" | "plus" | "gold";
export type SubscriptionAccount = {
  subscription_tier?: unknown;
  subscription_until?: unknown;
  role?: unknown;
};

export function subscriptionRights(account: SubscriptionAccount | null | undefined, now = Date.now()) {
  const raw = account?.subscription_tier;
  const expiry = account?.subscription_until;
  const active = expiry == null || expiry === "" ||
    (typeof expiry === "string" && Number.isFinite(Date.parse(expiry)) && Date.parse(expiry) > now);
  const tier: Tier = active && (raw === "plus" || raw === "gold") ? raw : "free";
  const admin = account?.role === "admin";
  const paid = admin || tier === "plus" || tier === "gold";
  const unlimited = admin || tier === "gold";
  return {
    tier, paid, unlimited,
    showAdvertisements: !paid,
    discoveryLimit: unlimited ? null : tier === "plus" ? 200 : 50,
    ephemeralLimit: unlimited ? null : tier === "plus" ? 5 : 2,
    textLimit: unlimited ? null : 1,
    readReceipts: paid, profileViews: paid, incognito: paid,
    advancedFilters: paid,
    privateAlbums: paid, fullProfile: paid, savedPhrases: paid, voice: paid,
    typing: unlimited, translate: unlimited, unsend: unlimited,
  };
}

export type SubscriptionRights = ReturnType<typeof subscriptionRights>;

// Alias internes fixes uniquement ; les valeurs utilisateur restent liées aux requêtes.
export function paidSubscriptionSql(alias: string) {
  return `(${alias}.role='admin' OR (${alias}.subscription_tier IN ('plus','gold') AND
    (${alias}.subscription_until IS NULL OR ${alias}.subscription_until='' OR julianday(${alias}.subscription_until)>julianday('now'))))`;
}
