import type { SavedLocation } from '../types';

export interface EarthCameraParams {
  lat: number;
  lng: number;
  altitude?: number;
  range?: number;
  heading?: number;
  tilt?: number;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Builds a Google Earth Web deep link focused on exact lat/lng coordinates and 3D camera geometry.
 * Format: https://earth.google.com/web/@{lat},{lng},{altitude}a,{range}d,35y,{heading}h,{tilt}t,0r
 */
export function buildGoogleEarthUrl(params: EarthCameraParams): string {
  const lat = clampNumber(params.lat, -90, 90);
  const lng = clampNumber(params.lng, -180, 180);
  const altitude = clampNumber(params.altitude ?? 120, 0, 50000);
  const range = clampNumber(params.range ?? 850, 50, 20000000);
  const heading = ((Number.isFinite(params.heading) ? (params.heading as number) : 0) % 360 + 360) % 360;
  const tilt = clampNumber(params.tilt ?? 60, 0, 85);

  return `https://earth.google.com/web/@${lat.toFixed(6)},${lng.toFixed(6)},${Math.round(altitude)}a,${Math.round(range)}d,35y,${heading.toFixed(1)}h,${tilt.toFixed(1)}t,0r`;
}

/**
 * Parses coordinate strings like "28.6139, 77.2090" or "28.6139 77.2090" with strict range validation.
 */
export function parseCoordinatesInput(raw: string): { lat: number; lng: number } | null {
  if (!raw || typeof raw !== 'string') return null;
  const parts = raw
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (parts.length !== 2) return null;

  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

/**
 * Calculates great-circle distance between two coordinates in kilometers (Haversine formula).
 */
export function calculateDistanceKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
}

function escapeXml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an OGC KML 2.2 document compatible with Google Earth Web and Google Earth Pro.
 */
export function generateLocationsKml(
  locations: Pick<
    SavedLocation,
    'name' | 'category' | 'address' | 'lat' | 'lng' | 'altitude' | 'heading' | 'tilt' | 'range' | 'notes'
  >[],
  documentName = 'AarogyaNex AI — Facility Locations'
): string {
  const placemarks = locations
    .map(loc => {
      const lat = clampNumber(loc.lat, -90, 90);
      const lng = clampNumber(loc.lng, -180, 180);
      const altitude = clampNumber(loc.altitude ?? 100, 0, 50000);
      const heading = ((Number.isFinite(loc.heading) ? loc.heading : 0) % 360 + 360) % 360;
      const tilt = clampNumber(loc.tilt ?? 60, 0, 85);
      const range = clampNumber(loc.range ?? 850, 50, 20000000);
      const descParts = [
        `Category: ${loc.category}`,
        loc.address ? `Address: ${loc.address}` : '',
        loc.notes ? `Notes: ${loc.notes}` : ''
      ].filter(Boolean);

      return `    <Placemark>
      <name>${escapeXml(loc.name)}</name>
      <description>${escapeXml(descParts.join(' | '))}</description>
      <LookAt>
        <longitude>${lng.toFixed(6)}</longitude>
        <latitude>${lat.toFixed(6)}</latitude>
        <altitude>${Math.round(altitude)}</altitude>
        <heading>${heading.toFixed(1)}</heading>
        <tilt>${tilt.toFixed(1)}</tilt>
        <range>${Math.round(range)}</range>
        <altitudeMode>relativeToGround</altitudeMode>
      </LookAt>
      <Point>
        <altitudeMode>relativeToGround</altitudeMode>
        <coordinates>${lng.toFixed(6)},${lat.toFixed(6)},${Math.round(altitude)}</coordinates>
      </Point>
    </Placemark>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(documentName)}</name>
    <description>Exported from AarogyaNex AI (AI-HMS) for Google Earth Web &amp; Google Earth Pro</description>
${placemarks}
  </Document>
</kml>
`;
}
