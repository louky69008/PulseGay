export type AnnouncementKind = "installation" | "promotion" | "event" | "birthday" | "update" | "information";
export type Announcement = {
  id: string;
  version: number;
  kind: AnnouncementKind;
  eyebrow: string;
  title: string;
  accent?: string;
  description: string;
  startsAt?: string;
  endsAt?: string;
  details?: readonly { title: string; body: string }[];
  action?: { label: string; href: string };
};

export const ANNOUNCEMENT_STORAGE_KEY = "pulsegay-announcements:v1";

// Une seule annonce publiée à la fois à l'écran. Les futures campagnes se déclarent ici.
export const ANNOUNCEMENTS: readonly Announcement[] = [{
  id: "installation-ecran-accueil",
  version: 1,
  kind: "installation",
  eyebrow: "TON PULSE, PARTOUT AVEC TOI",
  title: "Les belles rencontres,",
  accent: "à portée de main.",
  description: "Un raccourci vers tes prochains chills. Ajoute PulseGay à ton écran d’accueil, sans passer par un store.",
}];

export function announcementKey(announcement: Pick<Announcement, "id" | "version">) {
  return `${announcement.id}@${announcement.version}`;
}

export function readDismissedAnnouncements(raw: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string").slice(-100) : [];
  } catch {
    return [];
  }
}

export function selectAnnouncement(
  announcements: readonly Announcement[],
  dismissed: readonly string[],
  { installed = false, now = Date.now() }: { installed?: boolean; now?: number } = {},
): Announcement | null {
  return announcements.find((announcement) => {
    if (dismissed.includes(announcementKey(announcement))) return false;
    if (installed && announcement.kind === "installation") return false;
    if (announcement.startsAt && !(Date.parse(announcement.startsAt) <= now)) return false;
    if (announcement.endsAt && !(now < Date.parse(announcement.endsAt))) return false;
    return true;
  }) ?? null;
}

// Une annonce ne peut envoyer vers une URL arbitraire, javascript: ou une autre origine.
export function announcementActionPath(value: string): string | null {
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return null;
  try {
    const url = new URL(value, "https://pulsegay.invalid");
    return url.origin === "https://pulsegay.invalid" ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
