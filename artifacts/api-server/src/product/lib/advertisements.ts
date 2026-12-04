export type Advertisement = {
  id: string;
  advertiser: string;
  title: string;
  description: string;
  destination: string;
  image: string | null;
  house?: boolean;
};
export type AdvertisementRow = {
  id: string; advertiser: string; title: string; description: string; destination: string;
  active: number; starts_at: string | null; ends_at: string | null; has_image: number;
};
export type AdsDatabase = {
  prepare(query: string): {
    bind(...values: (string | number | null | Uint8Array)[]): ReturnType<AdsDatabase["prepare"]>;
    first<T>(): Promise<T | null>;
    all<T>(): Promise<{ results: T[] }>;
    run(): Promise<{ meta: { changes: number } }>;
  };
};

export const HOUSE_AD: Advertisement = {
  id: "pulsegay-partenaires", advertiser: "Votre entreprise ici", title: "Faites partie des rencontres.",
  description: "Un lieu, une marque, un événement ? Présentez votre activité à la communauté.",
  destination: "/partenaires", image: null, house: true,
};

export function safeAdvertisementUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 2000 || /[\\\u0000-\u0020]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    // Pas d'URL locale, d'adresse IP ou de code fourni par un annonceur.
    if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".localhost") ||
        host.endsWith(".internal") || host.startsWith("[") || /^[\d.]+$/.test(host)) return null;
    return url.href;
  } catch { return null; }
}

export const AD_COLUMNS = "id,advertiser,title,description,destination,active,starts_at,ends_at,image IS NOT NULL AS has_image";
export const ACTIVE_AD_SQL = "active=1 AND (starts_at IS NULL OR starts_at<=?1) AND (ends_at IS NULL OR ends_at>?1)";

export function publicAdvertisement(row: AdvertisementRow): Advertisement | null {
  const destination = safeAdvertisementUrl(row.destination);
  if (!destination) return null;
  return { id: row.id, advertiser: row.advertiser, title: row.title, description: row.description,
    destination, image: row.has_image ? `/api/advertisements/image?id=${encodeURIComponent(row.id)}` : null };
}

export function rotateAdvertisements(ads: readonly Advertisement[], now = Date.now()): Advertisement[] {
  if (!ads.length) return [];
  // Rotation commune toutes les 15 minutes : pas d'identifiant ni de préférence membre.
  const start = Math.floor(now / (15 * 60_000)) % ads.length;
  return [...ads.slice(start), ...ads.slice(0, start)];
}

export async function discoveryAdvertisements(db: AdsDatabase, showAds: boolean): Promise<Advertisement[]> {
  if (!showAds) return [];
  const rows = await db.prepare(`SELECT ${AD_COLUMNS} FROM advertisements WHERE ${ACTIVE_AD_SQL} ORDER BY created_at,id LIMIT 50`)
    .bind(new Date().toISOString()).all<AdvertisementRow>();
  const ads = rows.results.map(publicAdvertisement).filter((ad): ad is Advertisement => ad !== null);
  return ads.length ? rotateAdvertisements(ads) : [HOUSE_AD];
}

export type DiscoverySlot<T> = { kind: "member"; member: T; key: string } | { kind: "advertisement"; advertisement: Advertisement; key: string };

export function discoverySlots<T extends { id: string }>(members: readonly T[], ads: readonly Advertisement[]): DiscoverySlot<T>[] {
  const slots: DiscoverySlot<T>[] = [];
  let adIndex = 0;
  members.forEach((member, i) => {
    slots.push({ kind: "member", member, key: `member-${member.id}` });
    // Une carte après 8 membres, puis 16, 24... Jamais d'annonce répétée sur la page.
    if (ads.length && (i + 1) % 8 === 0 && adIndex < ads.length && adIndex < 3) {
      const advertisement = ads[adIndex++];
      slots.push({ kind: "advertisement", advertisement, key: `ad-${advertisement.id}` });
    }
  });
  if (members.length > 0 && members.length < 8 && ads[0]) {
    slots.push({ kind: "advertisement", advertisement: ads[0], key: `ad-${ads[0].id}` });
  }
  return slots;
}
