import { calculateDistanceKm } from './googleEarth';
import {
  computeSmoothProximityScore,
  estimateTravelDriveMinutes,
  getCompassDirection,
  type CompassDirection
} from './radialSearch';
import {
  buildPractoDoctorLookupUrl,
  inferDoctorSpecialty,
  isIndividualDoctorListing,
  type NearbyDoctorCandidate
} from './doctorFinder';

export interface IllnessPreset {
  id: string;
  label: string;
  sampleIllness: string;
  specialty: string;
  department: string;
}

export const ILLNESS_PRESETS: IllnessPreset[] = [
  {
    id: 'fever-cold',
    label: 'Fever, Cold & Viral',
    sampleIllness: 'High fever, body ache, and viral cold',
    specialty: 'General Physician',
    department: 'General Medicine'
  },
  {
    id: 'toothache',
    label: 'Toothache & Dental',
    sampleIllness: 'Toothache and gum swelling',
    specialty: 'Dentist',
    department: 'Dental & Oral Care'
  },
  {
    id: 'chest-bp',
    label: 'Chest Pain / High BP',
    sampleIllness: 'Chest tightness, palpitations, and high BP',
    specialty: 'Cardiologist',
    department: 'Cardiology'
  },
  {
    id: 'skin-allergy',
    label: 'Skin Rash & Allergy',
    sampleIllness: 'Skin rash, itching, and allergic spots',
    specialty: 'Dermatologist',
    department: 'Dermatology'
  },
  {
    id: 'joint-back',
    label: 'Joint / Back / Knee Pain',
    sampleIllness: 'Lower back pain and knee joint stiffness',
    specialty: 'Orthopedic',
    department: 'Orthopedics'
  },
  {
    id: 'child-care',
    label: 'Child Fever & Pediatrics',
    sampleIllness: 'Child fever, cough, and pediatric checkup',
    specialty: 'Pediatrician',
    department: 'Pediatrics'
  },
  {
    id: 'migraine',
    label: 'Migraine & Headache',
    sampleIllness: 'Recurring migraine headache and dizziness',
    specialty: 'Neurologist',
    department: 'Neurology'
  },
  {
    id: 'eye-ent',
    label: 'Eye, Ear & Throat (ENT)',
    sampleIllness: 'Ear pain, sore throat, or blurred vision',
    specialty: 'Eye / ENT',
    department: 'ENT & Ophthalmology'
  },
  {
    id: 'stomach-acidity',
    label: 'Stomach Pain & Acidity',
    sampleIllness: 'Severe acidity, gas, and abdominal pain',
    specialty: 'Gastroenterologist',
    department: 'Gastroenterology'
  },
  {
    id: 'womens-care',
    label: 'Women Health & Pregnancy',
    sampleIllness: 'Pregnancy care or gynecology consultation',
    specialty: 'Gynecologist',
    department: 'Obstetrics & Gynecology'
  },
  {
    id: 'diabetes-thyroid',
    label: 'Diabetes & Thyroid',
    sampleIllness: 'High blood sugar, diabetes, or thyroid check',
    specialty: 'Diabetologist',
    department: 'Endocrinology & Diabetes'
  },
  {
    id: 'asthma-cough',
    label: 'Asthma & Breathing Issue',
    sampleIllness: 'Persistent cough, wheezing, and asthma',
    specialty: 'Pulmonologist',
    department: 'Pulmonology'
  }
];

export interface IllnessSpecialtyMatch {
  illnessInput: string;
  specialty: string;
  department: string;
  placesTextQuery: string;
  nearbyTypes: string[];
  urgencyNote: string | null;
  typicalFeeRange: { min: number; max: number };
}

interface IllnessRule {
  keywords: string[];
  specialty: string;
  department: string;
  placesTextQuery: string;
  nearbyTypes: string[];
  urgencyNote: string | null;
  typicalFeeRange: { min: number; max: number };
}

const ILLNESS_RULES: IllnessRule[] = [
  {
    keywords: [
      'chest pain',
      'chest tightness',
      'heart',
      'palpitation',
      'hypertension',
      'high bp',
      'blood pressure',
      'ecg',
      'cardiac',
      'cardio',
      'angina'
    ],
    specialty: 'Cardiologist',
    department: 'Cardiology',
    placesTextQuery: 'Dr. Cardiologist heart specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote:
      'For sudden severe chest pain, sweating, or shortness of breath, visit the nearest emergency room immediately.',
    typicalFeeRange: { min: 600, max: 1200 }
  },
  {
    keywords: [
      'tooth',
      'teeth',
      'toothache',
      'dental',
      'gum',
      'cavity',
      'root canal',
      'jaw pain',
      'wisdom tooth',
      'dant'
    ],
    specialty: 'Dentist',
    department: 'Dental & Oral Care',
    placesTextQuery: 'Dr. Dentist dental clinic',
    nearbyTypes: ['dentist', 'doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 300, max: 600 }
  },
  {
    keywords: [
      'skin',
      'rash',
      'acne',
      'pimple',
      'itch',
      'eczema',
      'psoriasis',
      'fungal',
      'hair fall',
      'alopecia',
      'allergy',
      'derma',
      'hives',
      'dandruff'
    ],
    specialty: 'Dermatologist',
    department: 'Dermatology',
    placesTextQuery: 'Dr. Dermatologist skin specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 450, max: 850 }
  },
  {
    keywords: [
      'joint',
      'knee',
      'back pain',
      'fracture',
      'bone',
      'sprain',
      'arthritis',
      'shoulder pain',
      'neck pain',
      'spine',
      'ortho',
      'ligament',
      'slip disc'
    ],
    specialty: 'Orthopedic',
    department: 'Orthopedics',
    placesTextQuery: 'Dr. Orthopedic bone and joint specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 500, max: 900 }
  },
  {
    keywords: [
      'child',
      'baby',
      'infant',
      'toddler',
      'kid',
      'pediatric',
      'paediatric',
      'vaccination',
      'newborn',
      'son fever',
      'daughter fever'
    ],
    specialty: 'Pediatrician',
    department: 'Pediatrics',
    placesTextQuery: 'Dr. Pediatrician child specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 400, max: 800 }
  },
  {
    keywords: [
      'migraine',
      'headache',
      'seizure',
      'epilepsy',
      'nerve',
      'numbness',
      'vertigo',
      'dizziness',
      'stroke',
      'paralysis',
      'neuro',
      'tremor'
    ],
    specialty: 'Neurologist',
    department: 'Neurology',
    placesTextQuery: 'Dr. Neurologist brain and nerve specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote:
      'Seek emergency care right away if headache or dizziness is accompanied by sudden weakness, slurred speech, or vision loss.',
    typicalFeeRange: { min: 600, max: 1100 }
  },
  {
    keywords: [
      'eye',
      'vision',
      'cataract',
      'blur',
      'ear',
      'hearing',
      'sinus',
      'tonsil',
      'throat',
      'nosebleed',
      'ent',
      'ophthalm',
      'conjunctivitis'
    ],
    specialty: 'Eye / ENT',
    department: 'ENT & Ophthalmology',
    placesTextQuery: 'Dr. ENT eye specialist ophthalmologist clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 400, max: 750 }
  },
  {
    keywords: [
      'stomach',
      'acidity',
      'gastric',
      'gas',
      'ulcer',
      'liver',
      'jaundice',
      'constipation',
      'diarrhea',
      'diarrhoea',
      'abdomen',
      'abdominal',
      'indigestion',
      'gastro',
      'pet dard',
      'vomiting'
    ],
    specialty: 'Gastroenterologist',
    department: 'Gastroenterology',
    placesTextQuery: 'Dr. Gastroenterologist stomach and liver specialist clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 500, max: 950 }
  },
  {
    keywords: [
      'pregnan',
      'gynec',
      'gynaec',
      'period',
      'pcos',
      'pcod',
      'maternity',
      'women',
      'ivf',
      'obstet',
      'menstru'
    ],
    specialty: 'Gynecologist',
    department: 'Obstetrics & Gynecology',
    placesTextQuery: 'Dr. Gynecologist obstetrics women specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 500, max: 900 }
  },
  {
    keywords: [
      'diabetes',
      'sugar',
      'thyroid',
      'insulin',
      'hormone',
      'endocrin',
      'hba1c'
    ],
    specialty: 'Diabetologist',
    department: 'Endocrinology & Diabetes',
    placesTextQuery: 'Dr. Diabetologist endocrinologist thyroid specialist clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 500, max: 900 }
  },
  {
    keywords: [
      'asthma',
      'breath',
      'wheez',
      'lung',
      'bronchitis',
      'pneumonia',
      'tb',
      'tuberculosis',
      'pulmo',
      'copd',
      'chronic cough'
    ],
    specialty: 'Pulmonologist',
    department: 'Pulmonology',
    placesTextQuery: 'Dr. Pulmonologist chest and lung specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote:
      'If breathing difficulty is severe or oxygen saturation drops below 92%, seek immediate emergency care.',
    typicalFeeRange: { min: 500, max: 950 }
  },
  {
    keywords: [
      'kidney',
      'urine',
      'uti',
      'stone',
      'prostate',
      'urolog',
      'nephro'
    ],
    specialty: 'Urologist / Nephrologist',
    department: 'Urology & Nephrology',
    placesTextQuery: 'Dr. Urologist kidney specialist doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 550, max: 1000 }
  },
  {
    keywords: [
      'anxiety',
      'depress',
      'stress',
      'insomnia',
      'sleep',
      'panic',
      'mental',
      'psychiat'
    ],
    specialty: 'Psychiatrist',
    department: 'Psychiatry & Mental Health',
    placesTextQuery: 'Dr. Psychiatrist mental health specialist clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 600, max: 1200 }
  }
];

/**
 * Maps any free-text illness or symptom description to the right medical specialist
 * and targeted Google Places search query.
 */
export function matchIllnessToSpecialty(illnessText: string): IllnessSpecialtyMatch {
  const cleaned = (illnessText || '').trim();
  const lower = cleaned.toLowerCase();

  if (lower) {
    for (const rule of ILLNESS_RULES) {
      if (rule.keywords.some(kw => lower.includes(kw))) {
        return {
          illnessInput: cleaned,
          specialty: rule.specialty,
          department: rule.department,
          placesTextQuery: rule.placesTextQuery,
          nearbyTypes: rule.nearbyTypes,
          urgencyNote: rule.urgencyNote,
          typicalFeeRange: rule.typicalFeeRange
        };
      }
    }
  }

  return {
    illnessInput: cleaned || 'General consultation & fever checkup',
    specialty: 'General Physician',
    department: 'General Medicine',
    placesTextQuery: cleaned
      ? `Dr. General Physician medicine doctor clinic`
      : 'Dr. General Physician doctor clinic',
    nearbyTypes: ['doctor'],
    urgencyNote: null,
    typicalFeeRange: { min: 300, max: 600 }
  };
}

export interface DoctorTimingInfo {
  todaySummary: string;
  isLiveHours: boolean;
  isOpenNow: boolean | null;
  weeklySchedule: string[];
  suggestedSlots: string[];
  sourceNote: string;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const;

const DEFAULT_SLOTS = [
  '09:30 AM',
  '11:00 AM',
  '12:30 PM',
  '04:30 PM',
  '06:00 PM',
  '07:30 PM'
];

function extractSlotsFromHoursText(hoursText: string): string[] {
  const lower = hoursText.toLowerCase();
  if (lower.includes('open 24 hours')) {
    return ['09:00 AM', '11:00 AM', '02:00 PM', '05:00 PM', '08:00 PM', '10:00 PM'];
  }
  if (lower.includes('closed')) {
    return ['10:00 AM', '11:30 AM', '05:00 PM', '06:30 PM'];
  }

  const slots: string[] = [];
  const hasMorning = /([789]|10|11)(:\d{2})?\s*am/i.test(hoursText);
  const hasAfternoon = /(12|1|2|3|4)(:\d{2})?\s*pm/i.test(hoursText);
  const hasEvening = /(5|6|7|8|9)(:\d{2})?\s*pm/i.test(hoursText);

  if (hasMorning) {
    slots.push('09:30 AM', '11:00 AM');
  }
  if (hasAfternoon) {
    slots.push('12:30 PM', '02:30 PM');
  }
  if (hasEvening) {
    slots.push('05:30 PM', '07:00 PM');
  }

  return slots.length >= 2 ? slots : DEFAULT_SLOTS;
}

/**
 * Formats live Google Places opening hours (`regularOpeningHours.weekdayDescriptions`)
 * or provides clearly labeled typical OPD hours when Google Places omits schedule data.
 */
export function parseDoctorTimings(
  weekdayDescriptions?: string[] | null,
  specialty: string = 'General Physician',
  businessStatus?: string | null,
  isOpenNowFlag?: boolean | null,
  referenceDate: Date = new Date()
): DoctorTimingInfo {
  const todayName = WEEKDAY_NAMES[referenceDate.getDay()];
  const cleanedLines = Array.isArray(weekdayDescriptions)
    ? weekdayDescriptions.map(line => String(line || '').trim()).filter(Boolean)
    : [];

  if (cleanedLines.length > 0) {
    const todayLine =
      cleanedLines.find(line => line.toLowerCase().startsWith(todayName.toLowerCase())) ||
      cleanedLines[0];
    const colonIdx = todayLine.indexOf(':');
    const todayHoursOnly = colonIdx >= 0 ? todayLine.slice(colonIdx + 1).trim() : todayLine;

    let inferredOpen: boolean | null = typeof isOpenNowFlag === 'boolean' ? isOpenNowFlag : null;
    if (inferredOpen === null) {
      if (todayHoursOnly.toLowerCase().includes('open 24 hours')) inferredOpen = true;
      else if (todayHoursOnly.toLowerCase().includes('closed')) inferredOpen = false;
    }

    return {
      todaySummary: `${todayName}: ${todayHoursOnly}`,
      isLiveHours: true,
      isOpenNow: inferredOpen,
      weeklySchedule: cleanedLines,
      suggestedSlots: extractSlotsFromHoursText(todayHoursOnly),
      sourceNote: 'Live clinic hours from Google Maps listing'
    };
  }

  const isDentistOrSkin =
    specialty === 'Dentist' || specialty === 'Dermatologist' || specialty === 'Eye / ENT';
  const weekdayHours = isDentistOrSkin
    ? '10:00 AM – 2:00 PM, 5:00 PM – 8:30 PM'
    : '09:30 AM – 1:30 PM, 5:00 PM – 8:00 PM';
  const sundayHours =
    specialty === 'General Physician' || specialty === 'Pediatrician'
      ? '10:00 AM – 1:00 PM (Morning OPD)'
      : 'Closed / By Prior Appointment';

  const fallbackSchedule = [
    `Monday: ${weekdayHours}`,
    `Tuesday: ${weekdayHours}`,
    `Wednesday: ${weekdayHours}`,
    `Thursday: ${weekdayHours}`,
    `Friday: ${weekdayHours}`,
    `Saturday: ${weekdayHours}`,
    `Sunday: ${sundayHours}`
  ];

  const todayFallback = todayName === 'Sunday' ? sundayHours : weekdayHours;

  return {
    todaySummary: `${todayName}: ${todayFallback}`,
    isLiveHours: false,
    isOpenNow: businessStatus === 'OPERATIONAL' ? null : false,
    weeklySchedule: fallbackSchedule,
    suggestedSlots: extractSlotsFromHoursText(todayFallback),
    sourceNote: 'Typical OPD hours (unlisted on Google Maps — confirm via phone)'
  };
}

export interface DoctorFeeEstimate {
  consultationFee: number;
  followUpFee: number;
  displayRange: string;
  isIndicative: true;
  label: string;
}

const SPECIALTY_BASE_FEES: Record<string, { base: number; min: number; max: number }> = {
  'General Physician': { base: 400, min: 300, max: 600 },
  Dentist: { base: 350, min: 300, max: 600 },
  Pediatrician: { base: 500, min: 400, max: 800 },
  Dermatologist: { base: 550, min: 450, max: 850 },
  'Eye / ENT': { base: 450, min: 400, max: 750 },
  Orthopedic: { base: 600, min: 500, max: 900 },
  Gynecologist: { base: 550, min: 500, max: 900 },
  Gastroenterologist: { base: 650, min: 500, max: 950 },
  Pulmonologist: { base: 600, min: 500, max: 950 },
  Diabetologist: { base: 550, min: 500, max: 900 },
  'Urologist / Nephrologist': { base: 700, min: 550, max: 1000 },
  Cardiologist: { base: 800, min: 600, max: 1200 },
  Neurologist: { base: 800, min: 600, max: 1100 },
  Psychiatrist: { base: 800, min: 600, max: 1200 }
};

function stableNameHash(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 1000;
  }
  return hash;
}

/**
 * Produces a deterministic, clearly labeled indicative OPD consultation fee (INR)
 * calibrated by specialty and clinic profile so patients have transparent fee expectations.
 */
export function estimateConsultationFee(
  specialty: string,
  rating?: number | null,
  name: string = ''
): DoctorFeeEstimate {
  const tier = SPECIALTY_BASE_FEES[specialty] || SPECIALTY_BASE_FEES['General Physician'];
  const hashStep = (stableNameHash(name || specialty) % 3) * 50; // 0, 50, or 100
  const ratingAdjustment = typeof rating === 'number' && rating >= 4.6 ? 50 : 0;
  const rawFee = Math.min(tier.max, Math.max(tier.min, tier.base + hashStep + ratingAdjustment));
  const consultationFee = Math.round(rawFee / 50) * 50;
  const followUpFee = Math.max(200, Math.round((consultationFee * 0.6) / 50) * 50);

  return {
    consultationFee,
    followUpFee,
    displayRange: `₹${tier.min}–₹${tier.max}`,
    isIndicative: true,
    label: `₹${consultationFee} (Indicative OPD Fee)`
  };
}

export function sanitizePhoneForTelHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^+\d]/g, '');
  return cleaned.length >= 6 ? `tel:${cleaned}` : null;
}

export interface AppointmentDoctorCandidate extends NearbyDoctorCandidate {
  weekdayDescriptions?: string[] | null;
  isOpenNow?: boolean | null;
}

export interface AppointmentNearbyDoctor extends AppointmentDoctorCandidate {
  specialty: string;
  isNamedDoctor: boolean;
  distanceKm: number;
  direction: CompassDirection;
  estimatedDriveMinutes: number;
  estimatedWalkMinutes: number;
  matchScore: number;
  practoSearchUrl: string;
  timings: DoctorTimingInfo;
  fee: DoctorFeeEstimate;
  matchedSpecialtyForIllness: boolean;
}

function normalizeDoctorNameTokens(raw: string): string[] {
  return (raw || '')
    .toLowerCase()
    .replace(/^(prof\.?\s*)?dr\.?\s*/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2);
}

/**
 * Builds a clean Google Places API (New) textQuery for finding a real doctor by name
 * without duplicating "Dr." or "doctor".
 */
export function buildDoctorNamePlacesQuery(doctorName: string): string {
  const cleaned = (doctorName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Dr. doctor clinic';

  const hasDrPrefix = /^(prof\.?\s*)?dr\.?\s+/i.test(cleaned);
  const lower = cleaned.toLowerCase();
  const hasClinicContext =
    lower.includes('doctor') ||
    lower.includes('clinic') ||
    lower.includes('hospital') ||
    lower.includes('dentist');

  const prefixed = hasDrPrefix ? cleaned : `Dr. ${cleaned}`;
  return hasClinicContext ? prefixed : `${prefixed} doctor clinic`;
}

/**
 * Scores how closely a Google Places doctor listing matches a searched doctor name.
 */
export function scoreDoctorNameMatch(candidateName: string, query: string): number {
  const cleanQuery = (query || '').trim().toLowerCase();
  if (!cleanQuery) return 0;

  const cleanCandidate = (candidateName || '').trim().toLowerCase();
  if (!cleanCandidate) return 0;

  const strippedCandidate = cleanCandidate.replace(/^(prof\.?\s*)?dr\.?\s*/i, '').trim();
  const strippedQuery = cleanQuery.replace(/^(prof\.?\s*)?dr\.?\s*/i, '').trim();

  if (cleanCandidate === cleanQuery || (strippedQuery && strippedCandidate === strippedQuery)) {
    return 100;
  }
  if (
    cleanCandidate.startsWith(cleanQuery) ||
    (strippedQuery && strippedCandidate.startsWith(strippedQuery))
  ) {
    return 85;
  }
  if (
    cleanCandidate.includes(cleanQuery) ||
    (strippedQuery && strippedCandidate.includes(strippedQuery))
  ) {
    return 70;
  }

  const queryTokens = normalizeDoctorNameTokens(cleanQuery);
  if (queryTokens.length === 0) return 0;

  const matchedTokens = queryTokens.filter(tok => strippedCandidate.includes(tok));
  if (matchedTokens.length === queryTokens.length) return 60;
  if (matchedTokens.length > 0) {
    return Math.round((matchedTokens.length / queryTokens.length) * 45);
  }
  return 0;
}

/**
 * Deduplicates, enriches (timings, indicative fee, specialty fit), and ranks
 * real nearby doctors for the user's specific illness or searched doctor name.
 */
export function rankAppointmentDoctors(
  candidates: AppointmentDoctorCandidate[],
  origin: { lat: number; lng: number },
  illnessMatch: IllnessSpecialtyMatch,
  nameFilter: string = '',
  referenceDate: Date = new Date(),
  maxRadiusKm?: number,
  activeDoctorNameSearch: string = ''
): AppointmentNearbyDoctor[] {
  const deduped: AppointmentDoctorCandidate[] = [];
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

  const targetSpecLower = illnessMatch.specialty.toLowerCase();
  const filterLower = (nameFilter || '').trim().toLowerCase();
  const cleanActiveDoctorSearch = (activeDoctorNameSearch || '').trim();
  const isDoctorNameSearchMode = Boolean(cleanActiveDoctorSearch);
  const effectiveMaxKm =
    typeof maxRadiusKm === 'number' && Number.isFinite(maxRadiusKm) && maxRadiusKm > 0
      ? maxRadiusKm
      : null;

  const enriched = deduped
    .map(c => {
      const distanceKm = calculateDistanceKm(origin, { lat: c.lat, lng: c.lng });
      const direction = getCompassDirection(origin, { lat: c.lat, lng: c.lng });
      const estimatedDriveMinutes = estimateTravelDriveMinutes(distanceKm);
      const estimatedWalkMinutes = Math.max(3, Math.round((distanceKm / 4.8) * 60));
      const isNamedDoctor = isIndividualDoctorListing(c.name);
      const inferred = inferDoctorSpecialty(c.name, c.primaryTypeDisplayName, c.types);

      // If Google Places returned a doctor for our targeted specialty query and name doesn't contradict it,
      // recognize the specialty relevance.
      const haystack = `${inferred} ${c.name} ${c.primaryTypeDisplayName || ''}`.toLowerCase();
      const targetTokens =
        targetSpecLower === 'eye / ent'
          ? ['eye', 'ent', 'ophthalm']
          : [targetSpecLower.split(' ')[0]];
      const directSpecialtyMatch = targetTokens.some(tok => haystack.includes(tok));
      const displaySpecialty =
        inferred !== 'General Physician'
          ? inferred
          : directSpecialtyMatch && !isDoctorNameSearchMode
          ? illnessMatch.specialty
          : inferred;

      const timings = parseDoctorTimings(
        c.weekdayDescriptions,
        displaySpecialty,
        c.businessStatus,
        c.isOpenNow,
        referenceDate
      );
      const fee = estimateConsultationFee(displaySpecialty, c.rating, c.name);
      const nameSearchScore = isDoctorNameSearchMode
        ? scoreDoctorNameMatch(c.name, cleanActiveDoctorSearch)
        : 0;

      const proximityScore = computeSmoothProximityScore(distanceKm, 55);
      const namedBonus = isNamedDoctor ? 20 : 0;
      const specialtyBonus = !isDoctorNameSearchMode && directSpecialtyMatch ? 24 : 0;
      const contactBonus = c.phone ? 8 : 0;
      const liveHoursBonus = timings.isLiveHours ? 6 : 0;
      const ratingBonus = typeof c.rating === 'number' ? c.rating * 2.5 : 7;

      const matchScore = Math.round(
        proximityScore +
          namedBonus +
          specialtyBonus +
          contactBonus +
          liveHoursBonus +
          ratingBonus +
          nameSearchScore
      );

      return {
        doc: {
          ...c,
          specialty: displaySpecialty,
          isNamedDoctor,
          distanceKm,
          direction,
          estimatedDriveMinutes,
          estimatedWalkMinutes,
          matchScore,
          practoSearchUrl: buildPractoDoctorLookupUrl(c.name, c.address),
          timings,
          fee,
          matchedSpecialtyForIllness: isDoctorNameSearchMode
            ? nameSearchScore > 0
            : directSpecialtyMatch || illnessMatch.specialty === 'General Physician'
        },
        nameSearchScore
      };
    })
    .filter(({ doc }) => {
      if (effectiveMaxKm !== null && doc.distanceKm > effectiveMaxKm) return false;
      if (!filterLower) return true;
      const text = `${doc.name} ${doc.specialty} ${doc.address} ${doc.phone || ''}`.toLowerCase();
      return text.includes(filterLower);
    });

  return enriched
    .sort((a, b) => {
      if (isDoctorNameSearchMode && a.nameSearchScore !== b.nameSearchScore) {
        return b.nameSearchScore - a.nameSearchScore;
      }
      if (
        !isDoctorNameSearchMode &&
        a.doc.matchedSpecialtyForIllness !== b.doc.matchedSpecialtyForIllness
      ) {
        return a.doc.matchedSpecialtyForIllness ? -1 : 1;
      }
      if (
        a.doc.isNamedDoctor !== b.doc.isNamedDoctor &&
        Math.abs(a.doc.distanceKm - b.doc.distanceKm) < 2.5
      ) {
        return a.doc.isNamedDoctor ? -1 : 1;
      }
      if (Math.abs(a.doc.distanceKm - b.doc.distanceKm) > 0.7) {
        return a.doc.distanceKm - b.doc.distanceKm;
      }
      return b.doc.matchScore - a.doc.matchScore;
    })
    .map(entry => entry.doc);
}

const STATIC_MOCK_DOCTOR_ID_PATTERN = /^DOC-00[1-5]$/i;

/**
 * Returns true only if the appointment was booked through this site to a real doctor
 * (explicitly excludes pre-seeded demo appointments and static mock hospital doctors).
 */
export function isRealDoctorSiteBooking(appt: {
  doctorId?: string | null;
  bookingSource?: string | null;
}): boolean {
  if (!appt || appt.bookingSource !== 'real-doctor-site') {
    return false;
  }
  const doctorId = String(appt.doctorId || '').trim();
  if (!doctorId || STATIC_MOCK_DOCTOR_ID_PATTERN.test(doctorId)) {
    return false;
  }
  return true;
}

/**
 * Filters an appointments list to keep ONLY records booked through this site to real doctors.
 */
export function filterRealDoctorSiteAppointments<
  T extends { doctorId?: string | null; bookingSource?: string | null }
>(appointments: T[]): T[] {
  return (appointments || []).filter(isRealDoctorSiteBooking);
}
