export const PROFILE_ROOMS = [
  {
    id: "general",
    label: "Général GAY BI",
    description: "La découverte générale PulseGay — Gay / Bi.",
  },
  {
    id: "trans-trav",
    label: "TRANS+TRAV",
    description:
      "Un espace ouvert aux personnes et aux rencontres autour de ce thème, sans classement automatique de genre.",
  },
  {
    id: "pompeurs",
    label: "Les Pompeurs",
    description:
      "Un espace thématique pour les adultes qui souhaitent s’y présenter volontairement.",
  },
] as const;

export const AFTER_SALON = {
  id: "after",
  label: "Soirée Touze",
  description: "Soirées en appartement entre adultes consentants.",
} as const;

/** Navigation Accueil + espace : les 4 salons, mêmes libellés et URLs. */
export const NAV_SALONS = [
  ...PROFILE_ROOMS.map((room) => ({
    id: room.id,
    label: room.label,
    href: `/espace?onglet=profils&salon=${room.id}`,
  })),
  {
    id: AFTER_SALON.id,
    label: AFTER_SALON.label,
    href: "/espace?onglet=after",
  },
] as const;

export type ProfileRoom = (typeof PROFILE_ROOMS)[number]["id"];
export type ThemedRoom = Exclude<ProfileRoom, "general">;
export type NavSalonId = (typeof NAV_SALONS)[number]["id"];

export function isProfileRoom(value: unknown): value is ProfileRoom {
  return PROFILE_ROOMS.some((room) => room.id === value);
}

export function isThemedRoom(value: unknown): value is ThemedRoom {
  return value === "trans-trav" || value === "pompeurs";
}

export function salonHref(id: NavSalonId | string): string {
  const entry = NAV_SALONS.find((salon) => salon.id === id);
  return entry?.href ?? "/espace?onglet=profils&salon=general";
}

export const AFTER_LISTING_KINDS = [
  { id: "host", label: "J’organise une soirée" },
  { id: "looking", label: "Je cherche une soirée" },
] as const;
export type AfterListingKind = (typeof AFTER_LISTING_KINDS)[number]["id"];
