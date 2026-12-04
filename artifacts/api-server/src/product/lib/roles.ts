export type Role = "member" | "moderator" | "admin";

export function isModerator(role: string | null | undefined): boolean {
  return role === "moderator" || role === "admin";
}

export function isAdmin(role: string | null | undefined): boolean {
  return role === "admin";
}

export function canModerate(role: string | null | undefined): boolean {
  return isModerator(role);
}

export function canAdministrate(role: string | null | undefined): boolean {
  return isAdmin(role);
}
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/lib/roles.ts"