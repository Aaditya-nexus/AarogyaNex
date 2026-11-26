import { calculateDistanceKm } from './googleEarth';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type CompassDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export const COMPASS_DIRECTIONS: readonly CompassDirection[] = [
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SW',
  'W',
  'NW'
] as const;

export const COMPASS_DIRECTION_LABELS: Record<CompassDirection, string> = {
  N: 'North',
  NE: 'North-East',
  E: 'East',
  SE: 'South-East',
  S: 'South',
  SW: 'South-West',
  W: 'West',
  NW: 'North-West'
};

/**
 * Google Places API (New) strictly enforces a maximum circle radius of 50,000 meters (50 km)
 * per individual searchNearby / searchByText circle request.
 */
export const GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS = 50000;

/** Maximum search radius for Nearby Pharmacies (1000 km in all directions). */
export const MAX_PHARMACY_RADIUS_KM = 1000;

/** Maximum search radius for all other location-based sections (Hospitals, Appointments: 500 km). */
export const MAX_GLOBAL_LOCATION_RADIUS_KM = 500;

export interface RadiusOption {
  meters: number;
  km: number;
  label: string;
}

export const PHARMACY_RADIUS_OPTIONS: readonly RadiusOption[] = [
  { meters: 5000, km: 5, label: 'Within 5 km' },
  { meters: 15000, km: 15, label: 'Within 15 km' },
  { meters: 50000, km: 50, label: 'Within 50 km' },
  { meters: 100000, km: 100, label: 'Within 100 km (All Directions)' },
  { meters: 250000, km: 250, label: 'Within 250 km (All Directions)' },
  { meters: 500000, km: 500, label: 'Within 500 km (All Directions)' },
  { meters: 1000000, km: 1000, label: 'Within 1000 km (All Directions)' }
] as const;

export const LOCATION_RADIUS_OPTIONS: readonly RadiusOption[] = [
  { meters: 5000, km: 5, label: 'Within 5 km' },
  { meters: 15000, km: 15, label: 'Within 15 km' },
  { meters: 50000, km: 50, label: 'Within 50 km' },
  { meters: 100000, km: 100, label: 'Within 100 km' },
  { meters: 250000, km: 250, label: 'Within 250 km' },
  { meters: 500000, km: 500, label: 'Within 500 km' }
] as const;

export interface DirectionalSearchZone {
  center: LatLngPoint;
  radiusMeters: number;
  direction: CompassDirection | 'CENTER';
  ringDistanceKm: number;
}

const EARTH_RADIUS_KM = 6371;

const ALL_EIGHT_BEARINGS: ReadonlyArray<{ direction: CompassDirection; bearingDeg: number }> = [
  { direction: 'N', bearingDeg: 0 },
  { direction: 'NE', bearingDeg: 45 },
  { direction: 'E', bearingDeg: 90 },
  { direction: 'SE', bearingDeg: 135 },
  { direction: 'S', bearingDeg: 180 },
  { direction: 'SW', bearingDeg: 225 },
  { direction: 'W', bearingDeg: 270 },
  { direction: 'NW', bearingDeg: 315 }
];

const CARDINAL_BEARINGS: ReadonlyArray<{ direction: CompassDirection; bearingDeg: number }> = [
  { direction: 'N', bearingDeg: 0 },
  { direction: 'E', bearingDeg: 90 },
  { direction: 'S', bearingDeg: 180 },
  { direction: 'W', bearingDeg: 270 }
];

const INTERCARDINAL_BEARINGS: ReadonlyArray<{ direction: CompassDirection; bearingDeg: number }> = [
  { direction: 'NE', bearingDeg: 45 },
  { direction: 'SE', bearingDeg: 135 },
  { direction: 'SW', bearingDeg: 225 },
  { direction: 'NW', bearingDeg: 315 }
];

/**
 * Computes destination latitude/longitude from an origin point given distance (km)
 * and forward bearing (degrees clockwise from true North) on a spherical Earth.
 */
export function destinationPoint(
  origin: LatLngPoint,
  distanceKm: number,
  bearingDeg: number
): LatLngPoint {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return { lat: origin.lat, lng: origin.lng };
  }

  const angularDist = distanceKm / EARTH_RADIUS_KM;
  const bearingRad = (bearingDeg * Math.PI) / 180;
  const lat1 = (origin.lat * Math.PI) / 180;
  const lng1 = (origin.lng * Math.PI) / 180;

  const sinLat2 =
    Math.sin(lat1) * Math.cos(angularDist) +
    Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearingRad);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));

  const y = Math.sin(bearingRad) * Math.sin(angularDist) * Math.cos(lat1);
  const x = Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2);
  let lng2 = lng1 + Math.atan2(y, x);

  // Normalize longitude to [-180, 180]
  lng2 = ((lng2 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

  const latDeg = Math.max(-85, Math.min(85, (lat2 * 180) / Math.PI));
  const lngDeg = (lng2 * 180) / Math.PI;

  return {
    lat: Number(latDeg.toFixed(6)),
    lng: Number(lngDeg.toFixed(6))
  };
}

/**
 * Computes the 8-point compass direction from origin to target.
 */
export function getCompassDirection(origin: LatLngPoint, target: LatLngPoint): CompassDirection {
  const lat1 = (origin.lat * Math.PI) / 180;
  const lat2 = (target.lat * Math.PI) / 180;
  const dLng = ((target.lng - origin.lng) * Math.PI) / 180;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const octantIndex = Math.round(bearing / 45) % 8;
  return COMPASS_DIRECTIONS[octantIndex];
}

/**
 * Builds API-safe Places (New) search zones covering up to 500 km or 1000 km in ALL 8 directions.
 * Every individual zone circle is strictly clamped to <= 50,000 meters so Google Places API (New)
 * never fails with INVALID_REQUEST on wide-range queries.
 */
export function buildDirectionalSearchZones(
  origin: LatLngPoint,
  radiusMeters: number,
  maxRadiusKm: number = MAX_PHARMACY_RADIUS_KM
): DirectionalSearchZone[] {
  const safeMeters = Math.max(
    500,
    Math.min(maxRadiusKm * 1000, Number.isFinite(radiusMeters) ? radiusMeters : 5000)
  );
  const radiusKm = safeMeters / 1000;

  if (radiusKm <= 50) {
    return [
      {
        center: { lat: origin.lat, lng: origin.lng },
        radiusMeters: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, safeMeters),
        direction: 'CENTER',
        ringDistanceKm: 0
      }
    ];
  }

  const zones: DirectionalSearchZone[] = [
    {
      center: { lat: origin.lat, lng: origin.lng },
      radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
      direction: 'CENTER',
      ringDistanceKm: 0
    }
  ];

  if (radiusKm <= 250) {
    const ringDist = Math.round(radiusKm * 0.62);
    for (const { direction, bearingDeg } of ALL_EIGHT_BEARINGS) {
      zones.push({
        center: destinationPoint(origin, ringDist, bearingDeg),
        radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
        direction,
        ringDistanceKm: ringDist
      });
    }
    return zones;
  }

  if (radiusKm <= 500) {
    const innerDist = Math.round(radiusKm * 0.38);
    const outerDist = Math.round(radiusKm * 0.78);
    for (const { direction, bearingDeg } of CARDINAL_BEARINGS) {
      zones.push({
        center: destinationPoint(origin, innerDist, bearingDeg),
        radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
        direction,
        ringDistanceKm: innerDist
      });
    }
    for (const { direction, bearingDeg } of ALL_EIGHT_BEARINGS) {
      zones.push({
        center: destinationPoint(origin, outerDist, bearingDeg),
        radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
        direction,
        ringDistanceKm: outerDist
      });
    }
    return zones;
  }

  // Wide continental radius (501 km – 1000 km): 3 radial rings covering all 8 compass directions
  const ring1Dist = Math.round(radiusKm * 0.32);
  const ring2Dist = Math.round(radiusKm * 0.58);
  const ring3Dist = Math.round(radiusKm * 0.85);

  for (const { direction, bearingDeg } of CARDINAL_BEARINGS) {
    zones.push({
      center: destinationPoint(origin, ring1Dist, bearingDeg),
      radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
      direction,
      ringDistanceKm: ring1Dist
    });
  }
  for (const { direction, bearingDeg } of INTERCARDINAL_BEARINGS) {
    zones.push({
      center: destinationPoint(origin, ring2Dist, bearingDeg),
      radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
      direction,
      ringDistanceKm: ring2Dist
    });
  }
  for (const { direction, bearingDeg } of ALL_EIGHT_BEARINGS) {
    zones.push({
      center: destinationPoint(origin, ring3Dist, bearingDeg),
      radiusMeters: GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
      direction,
      ringDistanceKm: ring3Dist
    });
  }

  return zones;
}

/**
 * Estimates road drive duration in minutes using speed scaling appropriate for both
 * urban short trips (< 25 km) and regional/interstate travel (up to 1000 km).
 */
export function estimateTravelDriveMinutes(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 2;
  const avgSpeedKmh = distanceKm <= 20 ? 25 : distanceKm <= 80 ? 45 : 62;
  return Math.max(2, Math.round((distanceKm / avgSpeedKmh) * 60 + 2));
}

/**
 * Formats drive duration cleanly for both local ("~18 min") and long-range ("~6h 40m") travel.
 */
export function formatDriveDuration(minutes: number): string {
  const safe = Math.max(1, Math.round(Number.isFinite(minutes) ? minutes : 1));
  if (safe < 60) {
    return `${safe} min`;
  }
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

/**
 * Computes a smooth, distance-aware proximity score (0–65) that remains well-ordered
 * across local (1 km), regional (500 km), and continental (1000 km) searches.
 */
export function computeSmoothProximityScore(distanceKm: number, maxScore = 65): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return maxScore;
  return maxScore / (1 + distanceKm / 25);
}

/**
 * Checks whether a candidate coordinate lies within the requested maximum radius (km).
 */
export function isWithinRadiusKm(
  origin: LatLngPoint,
  target: LatLngPoint,
  maxRadiusKm?: number
): boolean {
  if (!maxRadiusKm || !Number.isFinite(maxRadiusKm) || maxRadiusKm <= 0) {
    return true;
  }
  return calculateDistanceKm(origin, target) <= maxRadiusKm;
}
