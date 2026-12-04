import { ABOUT_CHOICES, publicProfileDetails, readProfileDetails } from "./profile-about.ts";
import { GENDER_OPTIONS, parseProfileDetails } from "./profile-options.ts";

export function discoverySearchProfile(row: Record<string, unknown>, includeRoomRole: boolean) {
  // Start with the same opt-in projection that the member's public card uses.
  // Never send the raw profile record, private fields, or location coordinates.
  const about = publicProfileDetails(readProfileDetails(row));
  const { gender } = parseProfileDetails(row.details);
  const publicGender = GENDER_OPTIONS.find(({ value }) => value === gender && value !== "prive")?.value;
  const mobility = ABOUT_CHOICES.mobility.find(([value]) => value === about.mobility)?.[0];
  const oralRole = includeRoomRole ? ABOUT_CHOICES.oralRole.find(([value]) => value === about.oralRole)?.[0] : undefined;
  const keywords = [about.tagline, about.languages, about.interests, about.seeking]
    .filter((value): value is string => Boolean(value));
  return {
    ...(publicGender ? { gender: publicGender } : {}),
    ...(mobility ? { mobility } : {}),
    ...(oralRole ? { oralRole } : {}),
    ...(keywords.length ? { keywords } : {}),
  };
}
