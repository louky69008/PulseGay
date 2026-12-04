import type { ProfileDetails } from "./profile-options.ts";

export const MUTUAL_LIKE_BONUS = 30;

export type TasteOptions = {
  /** Like réciproque viewer ↔ cible. */
  mutualLike?: boolean;
  /** Offre de l'utilisateur (boost affiché dans Découvrir). */
  tier?: string;
  /** Tags du viewer (lignes members), pixels hors details. */
  viewerTags?: string[];
  /** Tags du profil cible. */
  targetTags?: string[];
};

function common(a: readonly string[], b: readonly string[], cap: number): number {
  const set = new Set(a.filter((item) => b.includes(item)));
  return Math.min(set.size, cap);
}

/**
 * Score de goût utilisé par Découvrir pour ordonner les profils (likes réciproques
 * exceptés, qui sont appliqués en dehors, via l'appel).
 * Séquences plaquées : tribus communes (+3), tribus inverses (+2), intérêts communs
 * (+2), lieux communs (+2), compatibilité sexuelle (+15), chatOrder (+5), tags (+1),
 * like réciproque (+30). Boosts offres : Essentiel x1.1, Libre x1.3.
 */
export function tasteScore(
  viewer: ProfileDetails | null,
  target: ProfileDetails | null,
  { mutualLike = false, tier = "", viewerTags = [], targetTags = [] }: TasteOptions = {},
): number {
  let score = 0;
  if (viewer && target) {
    score += common(viewer.interestedTribes, target.tribes, 9) * 3;
    score += common(viewer.tribes, target.interestedTribes, 4) * 2;
    score += common(viewer.lookingFor, target.lookingFor, 7) * 2;
    score += common(viewer.meetingPlaces, target.meetingPlaces, 7) * 2;
    if (
      viewer.gender &&
      (viewer.gender === target.gender ||
        target.genderMore.includes(viewer.gender) ||
        viewer.genderMore.includes(target.gender))
    )
      score += 15;
    if (viewer.chatOrder && viewer.chatOrder === target.chatOrder) score += 5;
    score += common(viewerTags, targetTags, 2);
  }
  if (mutualLike) score += MUTUAL_LIKE_BONUS;
  return Math.round(score * (tier === "gold" ? 1.3 : tier === "plus" ? 1.1 : 1));
}
