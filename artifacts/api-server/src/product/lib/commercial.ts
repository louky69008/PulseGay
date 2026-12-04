import type { Database } from "./pulse";

type Row = Record<string, string | number | null>;

export const PROTECTED_KEYS = [
  "price_basic_24h",
  "price_basic_monthly",
  "price_basic_quarterly",
  "price_basic_yearly",
  "price_unlimited_24h",
  "price_unlimited_monthly",
  "price_unlimited_quarterly",
  "price_unlimited_yearly",
  "price_boost",
  "terms_of_service",
  "privacy_policy",
  "boost_duration_hours",
] as const;

export type ProtectedKey = (typeof PROTECTED_KEYS)[number];

export async function getSetting(db: Database, key: string): Promise<{ value: string; approved: boolean } | null> {
  const row = await db
    .prepare("SELECT value, approved FROM app_settings WHERE key = ?")
    .bind(key)
    .first<{ value: string; approved: number }>();
  if (!row) return null;
  return { value: row.value, approved: row.approved === 1 };
}

export async function setSetting(
  db: Database,
  key: string,
  value: string,
  approved: boolean,
  updatedBy: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO app_settings (key, value, approved, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value, approved=excluded.approved, updated_at=excluded.updated_at, updated_by=excluded.updated_by`,
    )
    .bind(key, value, approved ? 1 : 0, now, updatedBy)
    .run();
}

export async function isProtected(key: string): Promise<boolean> {
  return (PROTECTED_KEYS as readonly string[]).includes(key);
}

export async function requireApproved(db: Database, key: string): Promise<string> {
  const setting = await getSetting(db, key);
  if (!setting || !setting.approved) {
    throw new Error(`Le paramètre "${key}" n'est pas approuvé pour publication.`);
  }
  return setting.value;
}
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/lib/commercial.ts"