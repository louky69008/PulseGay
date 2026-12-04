const MICRODEGREES = 1_000_000;
const EARTH_RADIUS_KM = 6_371;
const APPROXIMATE_GRID = 20_000; // 0.02° per cell, as used when storing a shared location.

type ApproximateLocation = {
  mode: unknown;
  latitudeMicrodeg: unknown;
  longitudeMicrodeg: unknown;
};

function isCoordinate(value: unknown, maxDegrees: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && Math.abs(value) <= maxDegrees * MICRODEGREES;
}

function approximateRadians(value: number): number {
  const snapped = Math.round(value / APPROXIMATE_GRID) * APPROXIMATE_GRID;
  return (snapped / MICRODEGREES) * (Math.PI / 180);
}

function optedInCoordinates(location: ApproximateLocation | null | undefined) {
  if (location?.mode !== "approximate") return undefined;
  const { latitudeMicrodeg, longitudeMicrodeg } = location;
  if (!isCoordinate(latitudeMicrodeg, 90) || !isCoordinate(longitudeMicrodeg, 180)) return undefined;
  return {
    latitude: approximateRadians(latitudeMicrodeg),
    longitude: approximateRadians(longitudeMicrodeg),
  };
}

/** Caller separately enforces profile visibility. Return only coarse distance, never coordinates. */
export function approximateProfileDistanceKm(
  viewer: ApproximateLocation | null | undefined,
  target: ApproximateLocation | null | undefined,
): number | undefined {
  const from = optedInCoordinates(viewer);
  const to = optedInCoordinates(target);
  if (!from || !to) return undefined;

  const halfLatitude = (to.latitude - from.latitude) / 2;
  const halfLongitude = (to.longitude - from.longitude) / 2;
  const haversine = Math.sin(halfLatitude) ** 2 +
    Math.cos(from.latitude) * Math.cos(to.latitude) * Math.sin(halfLongitude) ** 2;
  // Avoid floating-point drift at antipodes and a misleading exact zero for a shared grid cell.
  const km = 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.max(0, Math.min(1, haversine))));
  return Math.max(1, Math.round(km));
}
