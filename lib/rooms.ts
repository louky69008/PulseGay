export const PROFILE_ROOMS = [
  {
    id: "general",
    label: "Pulse Gay / Bi / Hétéro",
    description: "Le salon général : tout le monde, toutes orientations, une seule découverte.",
  },
  {
    id: "trans-trav",
    label: "Trans/Trav",
    description: "Un espace ouvert aux personnes et aux rencontres autour de ce thème, sans classement automatique de genre.",
  },
  {
    id: "pompeurs",
    label: "Les suceurs",
    description: "Un espace thématique pour les adultes qui souhaitent s’y présenter volontairement.",
  },
] as const;
export type ProfileRoom = (typeof PROFILE_ROOMS)[number]["id"];
export type ThemedRoom = Exclude<ProfileRoom, "general">;
export function isProfileRoom(value: unknown): value is ProfileRoom {
  return PROFILE_ROOMS.some((room) => room.id === value);
}
export function isThemedRoom(value: unknown): value is ThemedRoom {
  return value === "trans-trav" || value === "pompeurs";
}
export const AFTER_LISTING_KINDS = [
  { id: "host", label: "J’organise une soirée" },
  { id: "looking", label: "Je cherche une soirée" },
] as const;
export type AfterListingKind = (typeof AFTER_LISTING_KINDS)[number]["id"];
