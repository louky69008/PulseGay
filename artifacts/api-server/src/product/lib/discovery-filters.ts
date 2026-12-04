export type DiscoveryFilter = "all" | "active" | "online" | "recent" | "offline" | "nearby" | "new";
export type DiscoveryOptions = {
  filter: DiscoveryFilter;
  ageMin: number;
  ageMax: number;
  query: string;
  city: string;
};
export const DEFAULT_DISCOVERY_OPTIONS: DiscoveryOptions = { filter: "all", ageMin: 18, ageMax: 120, query: "", city: "" };
export const ONLINE_WINDOW_MS = 15 * 60_000;
export const RECENT_WINDOW_MS = 24 * 60 * 60_000;

export class DiscoveryFilterError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function activityPresence(lastSeen: unknown, hidden: boolean, now = Date.now()) {
  const timestamp = typeof lastSeen === "string" ? Date.parse(lastSeen) : NaN;
  const elapsed = now - timestamp;
  const visible = !hidden && Number.isFinite(timestamp) && elapsed >= 0;
  return { online: visible && elapsed < ONLINE_WINDOW_MS, recentlyActive: visible && elapsed < RECENT_WINDOW_MS };
}

export function publicActivityPresence(lastSeen: unknown, hidden: boolean, now = Date.now()) {
  return { ...activityPresence(lastSeen, hidden, now), presenceVisible: !hidden };
}

export function isPresenceFilter(filter: string): boolean {
  return filter === "online" || filter === "recent" || filter === "offline";
}

export function readDiscoveryOptions(params: URLSearchParams, advancedFilters: boolean): DiscoveryOptions {
  const selected = params.get("filter") ?? (params.get("online") === "1" ? "online" : params.get("recent") === "1" ? "recent" : "all");
  if (!["all", "active", "online", "recent", "offline", "nearby", "new"].includes(selected)) throw new DiscoveryFilterError(422, "Filtre de découverte invalide.");
  const ageMin = params.get("ageMin") ?? params.get("age_min");
  const ageMax = params.get("ageMax") ?? params.get("age_max");
  if (!advancedFilters && (isPresenceFilter(selected) || ageMin !== null || ageMax !== null || params.get("online") === "1" || params.get("recent") === "1")) {
    throw new DiscoveryFilterError(403, "Les filtres En ligne, Récents, Hors ligne et Âge nécessitent Essentiel ou Libre.");
  }
  const min = ageMin === null ? 18 : Number(ageMin), max = ageMax === null ? 120 : Number(ageMax);
  if ((ageMin !== null && !/^\d{2,3}$/.test(ageMin)) || (ageMax !== null && !/^\d{2,3}$/.test(ageMax)) ||
      !Number.isInteger(min) || !Number.isInteger(max) || min < 18 || max > 120 || min > max) {
    throw new DiscoveryFilterError(422, "La plage d’âge doit être comprise entre 18 et 120 ans.");
  }
  const query = (params.get("q") ?? "").trim(), city = (params.get("city") ?? "").trim();
  if (query.length > 100 || city.length > 60) throw new DiscoveryFilterError(422, "Recherche trop longue.");
  return { filter: selected as DiscoveryFilter, ageMin: min, ageMax: max, query, city };
}

type FilterableMember = {
  id: string | number | null; pseudo: string | number | null; city: string | number | null; age: number | null;
  bio?: string | number | null; online?: boolean; recentlyActive?: boolean; presenceVisible?: boolean; joined_at?: string | number | null;
};

// Les filtres s'appliquent au lot autorisé, pas à un moyen de dépasser le quota de profils.
export function filterDiscoveryMembers<T extends FilterableMember>(members: readonly T[], options: DiscoveryOptions,
  advancedFilters: boolean, ownCity: string | null, now = Date.now()): T[] {
  const mode = !advancedFilters && isPresenceFilter(options.filter) ? "all" : options.filter;
  const fold = (value: unknown) => String(value ?? "").trim().toLocaleLowerCase("fr");
  const shown = members.filter((member) => {
    if (mode === "active" && (member.presenceVisible === false || (!member.online && !member.recentlyActive))) return false;
    if (mode === "online" && !member.online) return false;
    if (mode === "recent" && !member.recentlyActive) return false;
    if (mode === "offline" && (member.presenceVisible !== true || member.online || member.recentlyActive)) return false;
    if (mode === "nearby" && (!ownCity || fold(member.city) !== fold(ownCity))) return false;
    if (mode === "new") {
      const joined = typeof member.joined_at === "string" ? Date.parse(member.joined_at) : NaN;
      if (!Number.isFinite(joined) || now - joined < 0 || now - joined > 30 * 86_400_000) return false;
    }
    // L'âge masqué ne doit pas pouvoir être deviné par exclusion de plages successives.
    if (advancedFilters && member.age !== null && (member.age < options.ageMin || member.age > options.ageMax)) return false;
    if (options.city && fold(member.city) !== fold(options.city)) return false;
    return !options.query.trim() || fold(`${member.pseudo} ${member.city ?? ""} ${member.bio ?? ""}`).includes(fold(options.query));
  });
  if (mode === "new") shown.sort((a, b) => Date.parse(String(b.joined_at)) - Date.parse(String(a.joined_at)));
  return shown;
}
