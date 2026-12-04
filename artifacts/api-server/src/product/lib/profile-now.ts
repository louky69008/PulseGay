const NOW_AVAILABILITY_MS = 30 * 60 * 1000;

export function nowAvailabilityUntil(enabled: boolean, now = Date.now()): string | null {
  return enabled ? new Date(now + NOW_AVAILABILITY_MS).toISOString() : null;
}

export function isNowAvailable(until: unknown, now = Date.now()): boolean {
  if (typeof until !== "string") return false;
  const expiresAt = Date.parse(until);
  return expiresAt > now && new Date(expiresAt).toISOString() === until;
}

export function isPublicNowAvailable(until: unknown, hidden: boolean, now = Date.now()): boolean {
  return !hidden && isNowAvailable(until, now);
}
