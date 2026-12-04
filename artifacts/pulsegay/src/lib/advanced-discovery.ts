export type SearchProfile = {
  gender?: string;
  mobility?: string;
  oralRole?: string;
  keywords?: string[];
};

export type AdvancedDiscoveryCriteria = {
  pseudo: string;
  city: string;
  keyword: string;
  gender: string;
  mobility: string;
  oralRole: string;
  minAge: string;
  maxAge: string;
};

export const emptyAdvancedDiscovery: AdvancedDiscoveryCriteria = {
  pseudo: "", city: "", keyword: "", gender: "", mobility: "", oralRole: "", minAge: "", maxAge: "",
};

const fold = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/\p{Mark}/gu, "").trim().toLocaleLowerCase("fr");

type SearchableMember = {
  pseudo: string;
  city: string | null;
  bio: string | null;
  searchProfile?: SearchProfile;
};

export function matchesAdvancedDiscovery(
  member: SearchableMember,
  criteria: AdvancedDiscoveryCriteria,
  includeOralRole: boolean,
): boolean {
  const { searchProfile } = member;
  if (criteria.pseudo && !fold(member.pseudo).includes(fold(criteria.pseudo))) return false;
  if (criteria.city && !fold(member.city).includes(fold(criteria.city))) return false;
  if (criteria.gender && criteria.gender !== searchProfile?.gender) return false;
  if (criteria.mobility && criteria.mobility !== searchProfile?.mobility) return false;
  if (includeOralRole && criteria.oralRole && criteria.oralRole !== searchProfile?.oralRole) return false;
  const words = fold(criteria.keyword).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const publicCopy = fold([member.bio, ...(searchProfile?.keywords ?? [])].join(" "));
  return words.every((word) => publicCopy.includes(word));
}

export function advancedAgeRange(minimum: string, maximum: string) {
  const parse = (value: string, fallback: number) => value === "" ? fallback : /^\d{2,3}$/.test(value) ? Number(value) : NaN;
  const min = parse(minimum, 18), max = parse(maximum, 120);
  return min >= 18 && max <= 120 && min <= max ? { min, max } : null;
}
