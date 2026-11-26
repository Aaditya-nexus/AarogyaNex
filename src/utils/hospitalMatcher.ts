import { calculateDistanceKm } from './googleEarth';
import {
  computeSmoothProximityScore,
  estimateTravelDriveMinutes,
  getCompassDirection,
  type CompassDirection
} from './radialSearch';

export interface PatientIntakeProfile {
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  issue: string;
  medicalHistory?: string[];
  allergies?: string[];
  bloodGroup?: string;
}

export type TriageUrgency = 'Emergency' | 'Urgent' | 'Routine';

export interface ClinicalTriageMatch {
  recommendedSpecialty: string;
  departmentTag: string;
  urgency: TriageUrgency;
  searchQuery: string;
  fallbackQuery: string;
  specialtyKeywords: string[];
  profileFactors: string[];
  careSummary: string;
  recommendedConsultSpecialty: string;
}

export interface NearbyHospitalCandidate {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number | null;
  userRatingCount?: number | null;
  businessStatus?: string | null;
  googleMapsUri?: string | null;
  phone?: string | null;
  isOpenNow?: boolean | null;
}

export interface RankedHospital extends NearbyHospitalCandidate {
  distanceKm: number;
  direction: CompassDirection;
  estimatedDriveMinutes: number;
  matchScore: number;
  specialtyMatched: boolean;
  matchReasons: string[];
}

interface SpecialtyRule {
  specialty: string;
  departmentTag: string;
  consultSpecialty: string;
  searchQuery: string;
  hospitalKeywords: string[];
  triggerKeywords: string[];
  urgency: TriageUrgency;
  careSummary: string;
}

const SPECIALTY_RULES: SpecialtyRule[] = [
  {
    specialty: 'Cardiology & Cardiac Emergency',
    departmentTag: 'Cardiology',
    consultSpecialty: 'Cardiology',
    searchQuery: 'cardiology heart emergency hospital',
    hospitalKeywords: ['heart', 'cardiac', 'cardiology', 'apollo', 'fortis', 'max', 'medanta', 'multi', 'super specialty', 'aiims', 'medical center'],
    triggerKeywords: [
      'chest pain',
      'chest tightness',
      'heart',
      'palpitation',
      'bp high',
      'blood pressure',
      'hypertension',
      'cardiac',
      'angina',
      'left arm pain',
      'shortness of breath'
    ],
    urgency: 'Emergency',
    careSummary: 'Prioritize a hospital with 24/7 Emergency, ECG, and Interventional Cardiology support.'
  },
  {
    specialty: 'Neurology & Stroke Care',
    departmentTag: 'Neurology',
    consultSpecialty: 'Neurology',
    searchQuery: 'neurology stroke emergency hospital',
    hospitalKeywords: ['neuro', 'brain', 'stroke', 'multi', 'super specialty', 'institute', 'aiims', 'medical'],
    triggerKeywords: [
      'stroke',
      'seizure',
      'migraine',
      'severe headache',
      'headache',
      'numbness',
      'slurred speech',
      'fainting',
      'dizziness',
      'vertigo',
      'paralysis',
      'neurology'
    ],
    urgency: 'Emergency',
    careSummary: 'Prioritize a center with CT/MRI neuroimaging and acute Neurology / Stroke coverage.'
  },
  {
    specialty: 'Pulmonology & Respiratory Care',
    departmentTag: 'Pulmonology',
    consultSpecialty: 'Pulmonology',
    searchQuery: 'pulmonology chest respiratory hospital',
    hospitalKeywords: ['chest', 'pulmonary', 'respiratory', 'lung', 'multi', 'super specialty', 'medical'],
    triggerKeywords: [
      'asthma',
      'breathing',
      'wheezing',
      'copd',
      'pneumonia',
      'oxygen',
      'spo2',
      'persistent cough',
      'cough',
      'lung',
      'bronchitis'
    ],
    urgency: 'Urgent',
    careSummary: 'Prioritize a hospital equipped with nebulization, oxygen therapy, and Pulmonology / ICU support.'
  },
  {
    specialty: 'Orthopedics & Trauma Care',
    departmentTag: 'Orthopedics',
    consultSpecialty: 'Orthopedics',
    searchQuery: 'orthopedic trauma fracture hospital',
    hospitalKeywords: ['ortho', 'trauma', 'bone', 'joint', 'spine', 'accident', 'multi', 'hospital'],
    triggerKeywords: [
      'fracture',
      'broken bone',
      'sprain',
      'joint pain',
      'knee pain',
      'back pain',
      'accident',
      'injury',
      'dislocation',
      'ortho',
      'spine',
      'ligament'
    ],
    urgency: 'Urgent',
    careSummary: 'Prioritize a facility with X-ray imaging, trauma stabilization, and Orthopedic Surgery.'
  },
  {
    specialty: 'Obstetrics, Gynecology & Maternity',
    departmentTag: 'OB-GYN & Maternity',
    consultSpecialty: 'General Medicine',
    searchQuery: 'maternity gynecology women hospital',
    hospitalKeywords: ['maternity', 'women', 'mother', 'gynec', 'obstetric', 'cloudnine', 'cradle', 'multi'],
    triggerKeywords: [
      'pregnant',
      'pregnancy',
      'maternity',
      'labor pain',
      'gynec',
      'period',
      'pcos',
      'pelvic pain',
      'prenatal',
      'obgyn'
    ],
    urgency: 'Urgent',
    careSummary: 'Prioritize a women & maternity hospital with 24/7 OB-GYN specialists and neonatal backup.'
  },
  {
    specialty: 'Pediatrics & Child Care',
    departmentTag: 'Pediatrics',
    consultSpecialty: 'Pediatrics',
    searchQuery: 'pediatric children hospital',
    hospitalKeywords: ['child', 'children', 'pediatric', 'paediatric', 'kids', 'rainbow', 'mother', 'multi'],
    triggerKeywords: [
      'child fever',
      'baby',
      'infant',
      'toddler',
      'pediatric',
      'vaccination',
      'ear infection',
      'child cough'
    ],
    urgency: 'Urgent',
    careSummary: 'Prioritize a dedicated Pediatric hospital or multi-specialty center with Pediatric emergency care.'
  },
  {
    specialty: 'Ophthalmology (Eye Care)',
    departmentTag: 'Ophthalmology',
    consultSpecialty: 'General Medicine',
    searchQuery: 'eye hospital ophthalmology',
    hospitalKeywords: ['eye', 'vision', 'ophthalm', 'netralaya', 'centre for sight', 'retina'],
    triggerKeywords: ['eye pain', 'blurred vision', 'vision loss', 'red eye', 'cataract', 'eye injury', 'conjunctivitis'],
    urgency: 'Urgent',
    careSummary: 'Prioritize an Ophthalmology center or hospital with slit-lamp evaluation and eye emergency care.'
  },
  {
    specialty: 'Dermatology & Allergy Care',
    departmentTag: 'Dermatology',
    consultSpecialty: 'General Medicine',
    searchQuery: 'dermatology skin allergy clinic hospital',
    hospitalKeywords: ['skin', 'derma', 'allergy', 'clinic', 'hospital', 'medical'],
    triggerKeywords: ['rash', 'skin', 'allergy', 'hives', 'itching', 'eczema', 'burn', 'acne'],
    urgency: 'Routine',
    careSummary: 'Recommended Dermatology consultation or outpatient hospital clinic (seek emergency care if throat swelling occurs).'
  }
];

const EMERGENCY_RED_FLAGS = [
  'chest pain',
  'unconscious',
  'severe bleeding',
  'bleeding',
  'stroke',
  'seizure',
  'cannot breathe',
  'difficulty breathing',
  'shortness of breath',
  'heart attack',
  'accident',
  'trauma',
  'poisoning',
  'anaphylaxis',
  'high fever'
];

export function analyzePatientIssueAndProfile(profile: PatientIntakeProfile): ClinicalTriageMatch {
  const issueLower = (profile.issue || '').trim().toLowerCase();
  const historyText = (profile.medicalHistory || []).join(' ').toLowerCase();
  const combined = `${issueLower} ${historyText}`;
  const age = Number.isFinite(profile.age) ? Math.max(0, Math.min(120, Math.round(profile.age))) : 35;

  const profileFactors: string[] = [];
  if (profile.name.trim()) {
    profileFactors.push(`Patient: ${profile.name.trim()} (${age} yrs, ${profile.gender})`);
  } else {
    profileFactors.push(`Profile: ${age} yrs, ${profile.gender}`);
  }

  let matchedRule: SpecialtyRule | null = null;
  let bestHitCount = 0;

  for (const rule of SPECIALTY_RULES) {
    // Skip OB-GYN rule if male unless explicitly asked
    if (rule.departmentTag === 'OB-GYN & Maternity' && profile.gender === 'Male') {
      continue;
    }
    let hits = 0;
    for (const kw of rule.triggerKeywords) {
      if (issueLower.includes(kw)) hits += 2;
      else if (historyText.includes(kw)) hits += 0.5;
    }
    if (hits > bestHitCount) {
      bestHitCount = hits;
      matchedRule = rule;
    }
  }

  // Pediatric profile override for children <= 14 when no acute cardiac/trauma override dominates
  if (age <= 14 && (!matchedRule || matchedRule.departmentTag === 'Dermatology' || bestHitCount < 2)) {
    const pedRule = SPECIALTY_RULES.find(r => r.departmentTag === 'Pediatrics')!;
    matchedRule = pedRule;
    profileFactors.push(`Pediatric age profile (${age} yrs) → prioritized Pediatric-equipped hospital`);
  } else if (age <= 14) {
    profileFactors.push(`Pediatric patient (${age} yrs) → prioritize hospital with Pediatric specialist backup`);
  }

  // Senior cardiac/comorbidity safety elevation
  let urgency: TriageUrgency = matchedRule ? matchedRule.urgency : 'Routine';
  const hasRedFlag = EMERGENCY_RED_FLAGS.some(flag => issueLower.includes(flag));

  if (hasRedFlag) {
    urgency = 'Emergency';
    profileFactors.push('Acute symptom keywords detected → elevated to Emergency priority');
  }

  if (age >= 60) {
    if (urgency === 'Routine' && (issueLower.includes('fever') || issueLower.includes('weak') || issueLower.includes('pain'))) {
      urgency = 'Urgent';
    }
    profileFactors.push(`Senior profile (${age} yrs) → prioritized full multi-specialty hospital with 24/7 emergency & ICU`);
  }

  if (profile.medicalHistory && profile.medicalHistory.length > 0) {
    const relevantHistory = profile.medicalHistory.slice(0, 3).join(', ');
    profileFactors.push(`Medical history factored: ${relevantHistory}`);
    if (
      (historyText.includes('coronary') || historyText.includes('hypertension') || historyText.includes('diabetes')) &&
      (issueLower.includes('chest') || issueLower.includes('breath') || issueLower.includes('dizzy') || issueLower.includes('fatigue'))
    ) {
      urgency = 'Emergency';
      matchedRule = SPECIALTY_RULES[0]; // Cardiology
    }
  }

  if (profile.allergies && profile.allergies.length > 0) {
    profileFactors.push(`Allergies flagged for intake: ${profile.allergies.join(', ')}`);
  }

  if (!matchedRule) {
    return {
      recommendedSpecialty: age <= 14 ? 'Pediatrics & General Care' : 'Multi-Specialty & Emergency Medicine',
      departmentTag: age <= 14 ? 'Pediatrics' : 'General Medicine',
      urgency,
      searchQuery: age <= 14 ? 'pediatric multi specialty hospital' : 'multi specialty hospital',
      fallbackQuery: 'hospital',
      specialtyKeywords: ['multi', 'super specialty', 'general', 'medical center', 'hospital'],
      profileFactors,
      careSummary:
        urgency === 'Emergency'
          ? 'Recommend immediate evaluation at the nearest 24/7 Multi-Specialty Emergency Hospital.'
          : 'Recommend visiting the nearest accredited Multi-Specialty Hospital or starting an instant online doctor consultation.',
      recommendedConsultSpecialty: age <= 14 ? 'Pediatrics' : 'Cardiology'
    };
  }

  // Combine age context into search query for children
  const refinedSearchQuery =
    age <= 14 && matchedRule.departmentTag !== 'Pediatrics'
      ? `pediatric ${matchedRule.searchQuery}`
      : matchedRule.searchQuery;

  return {
    recommendedSpecialty: matchedRule.specialty,
    departmentTag: matchedRule.departmentTag,
    urgency,
    searchQuery: refinedSearchQuery,
    fallbackQuery: 'hospital',
    specialtyKeywords: matchedRule.hospitalKeywords,
    profileFactors,
    careSummary: matchedRule.careSummary,
    recommendedConsultSpecialty: matchedRule.consultSpecialty
  };
}

export function rankNearbyHospitals(
  candidates: NearbyHospitalCandidate[],
  origin: { lat: number; lng: number },
  match: ClinicalTriageMatch,
  maxRadiusKm?: number
): RankedHospital[] {
  const seen = new Set<string>();
  const ranked: RankedHospital[] = [];
  const effectiveMaxKm =
    typeof maxRadiusKm === 'number' && Number.isFinite(maxRadiusKm) && maxRadiusKm > 0
      ? maxRadiusKm
      : null;

  for (const item of candidates) {
    if (!item || !item.name || !Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
    const dedupeKey = item.id || `${item.name.toLowerCase()}-${item.lat.toFixed(4)}-${item.lng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const distanceKm = calculateDistanceKm(origin, { lat: item.lat, lng: item.lng });
    if (effectiveMaxKm !== null && distanceKm > effectiveMaxKm) continue;

    const direction = getCompassDirection(origin, { lat: item.lat, lng: item.lng });
    const estimatedDriveMinutes = estimateTravelDriveMinutes(distanceKm);

    const nameLower = `${item.name} ${item.address}`.toLowerCase();
    const specialtyMatched = match.specialtyKeywords.some(kw => nameLower.includes(kw));

    // Proximity is primary weight (closer = higher score), boosted by specialty match and verified rating
    const proximityScore = computeSmoothProximityScore(distanceKm, 65);
    const specialtyBonus = specialtyMatched ? 20 : 0;
    const ratingBonus = typeof item.rating === 'number' && item.rating > 0 ? item.rating * 3 : 2;
    const reviewVolumeBonus =
      typeof item.userRatingCount === 'number' && item.userRatingCount >= 25
        ? 8
        : typeof item.userRatingCount === 'number' && item.userRatingCount >= 5
        ? 4
        : 0;
    const openBonus = item.isOpenNow === true ? 6 : item.businessStatus === 'OPERATIONAL' ? 3 : 0;
    const matchScore = Math.round(
      Math.min(99, Math.max(15, proximityScore + specialtyBonus + ratingBonus + reviewVolumeBonus + openBonus))
    );

    const matchReasons: string[] = [];
    if (distanceKm <= 2.5) {
      matchReasons.push(`Very close (${distanceKm.toFixed(1)} km ${direction})`);
    } else {
      matchReasons.push(`${distanceKm.toFixed(1)} km ${direction} from your location`);
    }
    if (specialtyMatched) {
      matchReasons.push(`Aligned with ${match.departmentTag}`);
    }
    if (typeof item.rating === 'number' && item.rating >= 4.0) {
      matchReasons.push(`Rated ${item.rating.toFixed(1)}★`);
    }
    if (item.isOpenNow === true) {
      matchReasons.push('Open now');
    }

    ranked.push({
      ...item,
      distanceKm,
      direction,
      estimatedDriveMinutes,
      matchScore,
      specialtyMatched,
      matchReasons
    });
  }

  // Sort primarily by combined matchScore descending, with tie-breaker strictly nearest distance
  return ranked.sort((a, b) => {
    if (Math.abs(b.matchScore - a.matchScore) > 4) {
      return b.matchScore - a.matchScore;
    }
    return a.distanceKm - b.distanceKm;
  });
}

export function buildGoogleMapsDirectionsUrl(
  origin: { lat: number; lng: number } | null,
  destination: { lat: number; lng: number; name?: string },
  travelMode: 'DRIVING' | 'WALKING' | 'TWO_WHEELER' | 'TRANSIT' = 'DRIVING'
): string {
  const modeMap: Record<string, string> = {
    DRIVING: 'driving',
    WALKING: 'walking',
    TWO_WHEELER: 'two_wheeler',
    TRANSIT: 'transit'
  };
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`,
    travelmode: modeMap[travelMode] || 'driving'
  });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    params.set('origin', `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
