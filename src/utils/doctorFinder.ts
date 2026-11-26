import { calculateDistanceKm } from './googleEarth';

export const DOCTOR_SPECIALTY_FILTERS = [
  'All',
  'General Physician',
  'Cardiologist',
  'Pediatrician',
  'Orthopedic',
  'Dermatologist',
  'Gynecologist',
  'Neurologist',
  'Dentist',
  'Eye / ENT'
] as const;

export type DoctorSpecialtyFilter = (typeof DOCTOR_SPECIALTY_FILTERS)[number];

export interface NearbyDoctorCandidate {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
  googleMapsUri: string | null;
  phone: string | null;
  websiteUri?: string | null;
  types?: string[];
  primaryTypeDisplayName?: string | null;
}

export interface RankedNearbyDoctor extends NearbyDoctorCandidate {
  specialty: string;
  isNamedDoctor: boolean;
  distanceKm: number;
  estimatedDriveMinutes: number;
  estimatedWalkMinutes: number;
  matchScore: number;
  practoSearchUrl: string;
}

/**
 * Detects whether a Google Places result represents an individual named doctor (e.g. "Dr. Rajesh Kumar").
 */
export function isIndividualDoctorListing(name: string): boolean {
  const n = (name || '').trim();
  if (!n) return false;
  return /^(dr\.?\s+|prof\.?\s*dr\.?\s+|doctor\s+)/i.test(n) || /\bdr\.?\s+[a-z]{2,}/i.test(n);
}

/**
 * Infers a clean clinical specialty label from the doctor's name, Google Places primary type, and address.
 */
export function inferDoctorSpecialty(
  name: string,
  primaryTypeDisplayName?: string | null,
  types?: string[]
): string {
  const text = `${name || ''} ${primaryTypeDisplayName || ''} ${(types || []).join(' ')}`.toLowerCase();

  if (text.includes('cardio') || text.includes('heart')) return 'Cardiologist';
  if (text.includes('neuro') || text.includes('brain') || text.includes('spine neuro')) return 'Neurologist';
  if (text.includes('pediat') || text.includes('paediat') || text.includes('child') || text.includes('neonat')) {
    return 'Pediatrician';
  }
  if (text.includes('ortho') || text.includes('bone') || text.includes('joint') || text.includes('fracture')) {
    return 'Orthopedic';
  }
  if (text.includes('derma') || text.includes('skin') || text.includes('hair') || text.includes('cosmeto')) {
    return 'Dermatologist';
  }
  if (
    text.includes('gynec') ||
    text.includes('gynaec') ||
    text.includes('obstet') ||
    text.includes('matern') ||
    text.includes('ivf') ||
    text.includes('women')
  ) {
    return 'Gynecologist';
  }
  if (text.includes('dent') || text.includes('orthodont') || text.includes('tooth') || text.includes('oral')) {
    return 'Dentist';
  }
  if (
    text.includes('ent ') ||
    text.includes(' ent') ||
    text.includes('eye') ||
    text.includes('ophthalm') ||
    text.includes('retina') ||
    text.includes('ear nose')
  ) {
    return 'Eye / ENT';
  }
  if (text.includes('pulmo') || text.includes('chest') || text.includes('lung') || text.includes('asthma')) {
    return 'Pulmonologist';
  }
  if (text.includes('gastro') || text.includes('liver') || text.includes('stomach')) {
    return 'Gastroenterologist';
  }
  if (text.includes('urolog') || text.includes('kidney') || text.includes('nephro')) {
    return 'Urologist / Nephrologist';
  }
  if (text.includes('psychiat') || text.includes('mental')) {
    return 'Psychiatrist';
  }
  if (text.includes('diabet') || text.includes('endocrin')) {
    return 'Diabetologist';
  }
  return 'General Physician';
}

/**
 * Builds targeted Google Places Text Search query biased towards real named doctors ("Dr.") near the user.
 */
export function buildDoctorSearchQuery(specialty: string, customQuery: string = ''): string {
  const cleanCustom = customQuery.trim();
  if (cleanCustom) {
    return cleanCustom.toLowerCase().includes('dr') || cleanCustom.toLowerCase().includes('doctor')
      ? cleanCustom
      : `Dr. ${cleanCustom} doctor clinic`;
  }

  const spec = (specialty || 'All').trim();
  if (!spec || spec === 'All') {
    return 'Dr. doctor physician specialist clinic';
  }
  if (spec === 'Eye / ENT') {
    return 'Dr. eye specialist ophthalmologist ENT doctor';
  }
  return `Dr. ${spec} doctor clinic`;
}

/**
 * Builds a Practo search URL for a real nearby doctor so users can also view reviews or book online.
 */
export function buildPractoDoctorLookupUrl(doctorName: string, address?: string): string {
  const cleanName = (doctorName || '')
    .replace(/\s*[-|–].*$/, '')
    .trim();

  // Extract a likely city token from Indian formatted addresses (e.g., "..., Patna, Bihar 800001, India")
  let city = 'India';
  if (address) {
    const parts = address
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);
    if (parts.length >= 3) {
      city = parts[parts.length - 3].replace(/\d+/g, '').trim() || 'India';
    } else if (parts.length >= 2) {
      city = parts[parts.length - 2].replace(/\d+/g, '').trim() || 'India';
    }
  }

  const payload = JSON.stringify([
    {
      word: cleanName || 'Doctor',
      autocompleted: true,
      category: 'doctor'
    }
  ]);

  return `https://www.practo.com/search/doctors?results_type=doctor&q=${encodeURIComponent(
    payload
  )}&city=${encodeURIComponent(city)}`;
}

/**
 * Deduplicates, filters, and ranks real nearby doctors from Google Places API (New).
 * Prioritizes real named individual doctors ("Dr. ...") closest to the user's active location.
 */
export function rankNearbyDoctors(
  candidates: NearbyDoctorCandidate[],
  origin: { lat: number; lng: number },
  specialtyFilter: string = 'All',
  searchQuery: string = ''
): RankedNearbyDoctor[] {
  const deduped: NearbyDoctorCandidate[] = [];
  const seenIds = new Set<string>();

  for (const c of candidates) {
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
    if (c.businessStatus === 'CLOSED_PERMANENTLY') continue;
    if (seenIds.has(c.id)) continue;

    const normName = (c.name || '').trim().toLowerCase();
    if (!normName) continue;

    const isDupNearby = deduped.some(existing => {
      const sameName = existing.name.trim().toLowerCase() === normName;
      const dist = calculateDistanceKm(
        { lat: existing.lat, lng: existing.lng },
        { lat: c.lat, lng: c.lng }
      );
      return sameName && dist < 0.12;
    });
    if (isDupNearby) continue;

    seenIds.add(c.id);
    deduped.push(c);
  }

  const specLower = (specialtyFilter || 'All').trim().toLowerCase();
  const queryLower = (searchQuery || '').trim().toLowerCase();

  return deduped
    .map(c => {
      const distanceKm = calculateDistanceKm(origin, { lat: c.lat, lng: c.lng });
      const estimatedDriveMinutes = Math.max(2, Math.round((distanceKm / 24) * 60 + 2));
      const estimatedWalkMinutes = Math.max(3, Math.round((distanceKm / 4.8) * 60));
      const isNamedDoctor = isIndividualDoctorListing(c.name);
      const specialty = inferDoctorSpecialty(c.name, c.primaryTypeDisplayName, c.types);

      const proximityScore = Math.max(0, 60 - distanceKm * 5.5);
      const namedDoctorBonus = isNamedDoctor ? 22 : 0;
      const ratingBonus = typeof c.rating === 'number' ? c.rating * 3 : 9;
      const specialtyBonus =
        specLower !== 'all' && specialty.toLowerCase().includes(specLower) ? 18 : 0;

      const matchScore = Math.round(proximityScore + namedDoctorBonus + ratingBonus + specialtyBonus);

      return {
        ...c,
        specialty,
        isNamedDoctor,
        distanceKm,
        estimatedDriveMinutes,
        estimatedWalkMinutes,
        matchScore,
        practoSearchUrl: buildPractoDoctorLookupUrl(c.name, c.address)
      };
    })
    .filter(doc => {
      if (specLower && specLower !== 'all') {
        const haystack = `${doc.specialty} ${doc.name} ${doc.primaryTypeDisplayName || ''}`.toLowerCase();
        const specKeyword = specLower === 'eye / ent' ? ['eye', 'ent', 'ophthalm'] : [specLower.split(' ')[0]];
        if (!specKeyword.some(k => haystack.includes(k))) {
          return false;
        }
      }
      if (queryLower) {
        const haystack = `${doc.name} ${doc.specialty} ${doc.address} ${doc.primaryTypeDisplayName || ''}`.toLowerCase();
        if (!haystack.includes(queryLower)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Strongly prefer named individual doctors when distance difference is reasonable (< 2.5 km)
      if (a.isNamedDoctor !== b.isNamedDoctor && Math.abs(a.distanceKm - b.distanceKm) < 2.5) {
        return a.isNamedDoctor ? -1 : 1;
      }
      if (Math.abs(a.distanceKm - b.distanceKm) > 0.5) {
        return a.distanceKm - b.distanceKm;
      }
      return b.matchScore - a.matchScore;
    });
}
