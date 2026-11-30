export type Tier = "free" | "plus" | "gold";
export type SubscriptionAccount = {
  subscription_tier?: unknown;
  subscription_until?: unknown;
  role?: unknown;
};

/** Profils gratuits visibles par fenêtre de 24 h (style Pompeurs). Payant = illimité. */
export const FREE_DISCOVERY_QUOTA = 50;
export const DISCOVERY_QUOTA_WINDOW_MS = 24 * 60 * 60_000;

export function subscriptionRights(account: SubscriptionAccount | null | undefined, now = Date.now()) {
  const raw = account?.subscription_tier;
  const expiry = account?.subscription_until;
  const active = expiry == null || expiry === "" ||
    (typeof expiry === "string" && Number.isFinite(Date.parse(expiry)) && Date.parse(expiry) > now);
  const tier: Tier = active && (raw === "plus" || raw === "gold") ? raw : "free";
  const admin = account?.role === "admin";
  const paid = admin || tier === "plus" || tier === "gold";
  const unlimited = admin || tier === "gold";
  // Pompeurs : gratuit = découverte (quota) + chat. Payant = confort / discrétion.
  return {
    tier, paid, unlimited,
    showAdvertisements: !paid,
    /** null = illimité (Essentiel / Libre / admin). */
    discoveryLimit: paid ? null : FREE_DISCOVERY_QUOTA,
    ephemeralLimit: unlimited ? null : tier === "plus" ? 5 : 2,
    textLimit: null,
    readReceipts: paid, profileViews: paid, incognito: paid,
    advancedFilters: paid,
    privateAlbums: paid, fullProfile: paid, savedPhrases: paid, voice: paid,
    typing: unlimited, translate: unlimited, unsend: unlimited,
    /** Gratuit = 1 salon thématique. Payant = plusieurs. */
    multiRooms: paid,
  };
}

export type SubscriptionRights = ReturnType<typeof subscriptionRights>;

export type DiscoveryQuotaState = {
  locked: boolean;
  limit: number | null;
  used: number;
  resetAt: string | null;
};

export function discoveryQuotaState(
  rights: SubscriptionRights,
  startedAt: string | null | undefined,
  used: number,
  now = Date.now(),
): DiscoveryQuotaState {
  if (rights.discoveryLimit == null) {
    return { locked: false, limit: null, used: 0, resetAt: null };
  }
  const started = typeof startedAt === "string" ? Date.parse(startedAt) : NaN;
  const fresh = !Number.isFinite(started) || now - started >= DISCOVERY_QUOTA_WINDOW_MS;
  if (fresh) {
    return {
      locked: false,
      limit: rights.discoveryLimit,
      used: 0,
      resetAt: new Date(now + DISCOVERY_QUOTA_WINDOW_MS).toISOString(),
    };
  }
  const locked = used >= rights.discoveryLimit;
  return {
    locked,
    limit: rights.discoveryLimit,
    used: Math.min(used, rights.discoveryLimit),
    resetAt: new Date(started + DISCOVERY_QUOTA_WINDOW_MS).toISOString(),
  };
}

// Alias internes fixes uniquement ; les valeurs utilisateur restent liées aux requêtes.
export function paidSubscriptionSql(alias: string) {
  return `(${alias}.role='admin' OR (${alias}.subscription_tier IN ('plus','gold') AND
    (${alias}.subscription_until IS NULL OR ${alias}.subscription_until='' OR julianday(${alias}.subscription_until)>julianday('now'))))`;
}
