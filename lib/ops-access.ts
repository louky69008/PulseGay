import { canAccessModeration } from "./moderation.ts";
import { canAdministrate } from "./roles.ts";

export type OpsUser = {
  userId: string;
  email?: string;
  role?: string;
} | null | undefined;

export function canAccessOps(user: OpsUser, moderatorEmail?: string) {
  return canAccessModeration(user, moderatorEmail);
}

export function canAccessAdsAdmin(user: OpsUser) {
  return canAdministrate(user?.role);
}

export function canManageMembers(user: OpsUser, moderatorEmail?: string) {
  return canAdministrate(user?.role) || canAccessModeration(user, moderatorEmail);
}
