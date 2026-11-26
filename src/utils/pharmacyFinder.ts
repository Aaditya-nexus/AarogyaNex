import type { Medicine } from '../types';
import { calculateDistanceKm } from './googleEarth';
import {
  computeSmoothProximityScore,
  estimateTravelDriveMinutes,
  getCompassDirection,
  type CompassDirection
} from './radialSearch';

export type PharmacyStoreType = 'jan-aushadhi' | 'chain' | 'hospital' | 'local';

export type PharmacyStockStatus = 'In Stock' | 'Limited Stock' | 'On Order';

export interface RetailMedicineSpec {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  packSize: string;
  category: string;
  mrpInr: number;
  janAushadhiInr: number;
  prescriptionRequired: boolean;
  commonEssential: boolean;
}

export interface PharmacyMedicineItem {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  packSize: string;
  category: string;
  priceInr: number;
  standardMrpInr: number;
  savingsPercent: number;
  availability: PharmacyStockStatus;
  estimatedUnits: number;
  prescriptionRequired: boolean;
}

export interface NearbyPharmacyCandidate {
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
  isOpenNow?: boolean | null;
}

export interface RankedPharmacy extends NearbyPharmacyCandidate {
  storeType: PharmacyStoreType;
  storeTypeLabel: string;
  distanceKm: number;
  direction: CompassDirection;
  estimatedDriveMinutes: number;
  estimatedWalkMinutes: number;
  medicines: PharmacyMedicineItem[];
  matchingMedicines: PharmacyMedicineItem[];
  inStockCount: number;
  lowestMatchPriceInr: number | null;
  matchScore: number;
}

export const PHARMACY_CATEGORIES = [
  'All',
  'Fever & Pain',
  'Antibiotics',
  'Cardiac & BP',
  'Diabetes',
  'Gastric & ORS',
  'Allergy & Asthma',
  'Vitamins & Thyroid',
  'First Aid'
] as const;

export const RETAIL_MEDICINE_CATALOG: RetailMedicineSpec[] = [
  {
    id: 'med-dolo-650',
    brandName: 'Dolo 650',
    genericName: 'Paracetamol',
    strength: '650 mg',
    packSize: 'Strip of 15 tablets',
    category: 'Fever & Pain',
    mrpInr: 34,
    janAushadhiInr: 14,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-crocin-500',
    brandName: 'Crocin Advance 500',
    genericName: 'Paracetamol',
    strength: '500 mg',
    packSize: 'Strip of 20 tablets',
    category: 'Fever & Pain',
    mrpInr: 24,
    janAushadhiInr: 11,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-combiflam',
    brandName: 'Combiflam',
    genericName: 'Ibuprofen + Paracetamol',
    strength: '400 mg / 325 mg',
    packSize: 'Strip of 20 tablets',
    category: 'Fever & Pain',
    mrpInr: 46,
    janAushadhiInr: 20,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-augmentin-625',
    brandName: 'Augmentin 625 Duo',
    genericName: 'Amoxicillin + Clavulanic Acid',
    strength: '500 mg / 125 mg',
    packSize: 'Strip of 10 tablets',
    category: 'Antibiotics',
    mrpInr: 223,
    janAushadhiInr: 68,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-azithral-500',
    brandName: 'Azithral 500',
    genericName: 'Azithromycin',
    strength: '500 mg',
    packSize: 'Strip of 5 tablets',
    category: 'Antibiotics',
    mrpInr: 132,
    janAushadhiInr: 48,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-taxim-o-200',
    brandName: 'Taxim-O 200',
    genericName: 'Cefixime',
    strength: '200 mg',
    packSize: 'Strip of 10 tablets',
    category: 'Antibiotics',
    mrpInr: 119,
    janAushadhiInr: 42,
    prescriptionRequired: true,
    commonEssential: false
  },
  {
    id: 'med-telma-40',
    brandName: 'Telma 40',
    genericName: 'Telmisartan',
    strength: '40 mg',
    packSize: 'Strip of 30 tablets',
    category: 'Cardiac & BP',
    mrpInr: 238,
    janAushadhiInr: 44,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-amlokind-5',
    brandName: 'Amlokind 5',
    genericName: 'Amlodipine',
    strength: '5 mg',
    packSize: 'Strip of 15 tablets',
    category: 'Cardiac & BP',
    mrpInr: 32,
    janAushadhiInr: 10,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-ecosprin-75',
    brandName: 'Ecosprin 75',
    genericName: 'Aspirin (Low Dose)',
    strength: '75 mg',
    packSize: 'Strip of 14 tablets',
    category: 'Cardiac & BP',
    mrpInr: 6,
    janAushadhiInr: 4,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-atorva-10',
    brandName: 'Atorva 10',
    genericName: 'Atorvastatin',
    strength: '10 mg',
    packSize: 'Strip of 15 tablets',
    category: 'Cardiac & BP',
    mrpInr: 106,
    janAushadhiInr: 22,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-glycomet-gp1',
    brandName: 'Glycomet-GP 1',
    genericName: 'Glimepiride + Metformin SR',
    strength: '1 mg / 500 mg',
    packSize: 'Strip of 15 tablets',
    category: 'Diabetes',
    mrpInr: 145,
    janAushadhiInr: 34,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-glycomet-500',
    brandName: 'Glycomet 500 SR',
    genericName: 'Metformin Hydrochloride',
    strength: '500 mg',
    packSize: 'Strip of 20 tablets',
    category: 'Diabetes',
    mrpInr: 48,
    janAushadhiInr: 15,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-lantus-pen',
    brandName: 'Lantus SoloStar Pen',
    genericName: 'Insulin Glargine',
    strength: '100 IU/mL',
    packSize: '1 Pre-filled Pen (3 mL)',
    category: 'Diabetes',
    mrpInr: 642,
    janAushadhiInr: 365,
    prescriptionRequired: true,
    commonEssential: false
  },
  {
    id: 'med-pan-d',
    brandName: 'Pan-D',
    genericName: 'Pantoprazole + Domperidone',
    strength: '40 mg / 30 mg',
    packSize: 'Strip of 15 capsules',
    category: 'Gastric & ORS',
    mrpInr: 199,
    janAushadhiInr: 42,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-pan-40',
    brandName: 'Pan 40',
    genericName: 'Pantoprazole',
    strength: '40 mg',
    packSize: 'Strip of 15 tablets',
    category: 'Gastric & ORS',
    mrpInr: 155,
    janAushadhiInr: 24,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-electral-ors',
    brandName: 'Electral ORS',
    genericName: 'WHO Oral Rehydration Salts',
    strength: '21.8 g',
    packSize: '1 Sachet',
    category: 'Gastric & ORS',
    mrpInr: 22,
    janAushadhiInr: 12,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-allegra-120',
    brandName: 'Allegra 120',
    genericName: 'Fexofenadine',
    strength: '120 mg',
    packSize: 'Strip of 10 tablets',
    category: 'Allergy & Asthma',
    mrpInr: 214,
    janAushadhiInr: 58,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-montair-lc',
    brandName: 'Montair-LC',
    genericName: 'Montelukast + Levocetirizine',
    strength: '10 mg / 5 mg',
    packSize: 'Strip of 15 tablets',
    category: 'Allergy & Asthma',
    mrpInr: 312,
    janAushadhiInr: 52,
    prescriptionRequired: true,
    commonEssential: true
  },
  {
    id: 'med-asthalin',
    brandName: 'Asthalin Inhaler',
    genericName: 'Salbutamol',
    strength: '100 mcg/puff',
    packSize: '200 Metered Doses',
    category: 'Allergy & Asthma',
    mrpInr: 162,
    janAushadhiInr: 96,
    prescriptionRequired: true,
    commonEssential: false
  },
  {
    id: 'med-shelcal-500',
    brandName: 'Shelcal 500',
    genericName: 'Calcium + Vitamin D3',
    strength: '500 mg / 250 IU',
    packSize: 'Strip of 15 tablets',
    category: 'Vitamins & Thyroid',
    mrpInr: 138,
    janAushadhiInr: 35,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-becosules',
    brandName: 'Becosules Capsules',
    genericName: 'Vitamin B-Complex + Vitamin C',
    strength: 'Forte',
    packSize: 'Strip of 20 capsules',
    category: 'Vitamins & Thyroid',
    mrpInr: 54,
    janAushadhiInr: 24,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-thyronorm-50',
    brandName: 'Thyronorm 50mcg',
    genericName: 'Levothyroxine Sodium',
    strength: '50 mcg',
    packSize: 'Bottle of 120 tablets',
    category: 'Vitamins & Thyroid',
    mrpInr: 204,
    janAushadhiInr: 68,
    prescriptionRequired: true,
    commonEssential: false
  },
  {
    id: 'med-betadine',
    brandName: 'Betadine Ointment',
    genericName: 'Povidone-Iodine 5% w/w',
    strength: '5% w/w',
    packSize: 'Tube of 20 g',
    category: 'First Aid',
    mrpInr: 128,
    janAushadhiInr: 45,
    prescriptionRequired: false,
    commonEssential: true
  },
  {
    id: 'med-volini-gel',
    brandName: 'Volini Pain Relief Gel',
    genericName: 'Diclofenac Diethylamine',
    strength: '1.16% w/w',
    packSize: 'Tube of 30 g',
    category: 'First Aid',
    mrpInr: 145,
    janAushadhiInr: 52,
    prescriptionRequired: false,
    commonEssential: true
  }
];

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

export function classifyPharmacyStoreType(storeName: string): {
  type: PharmacyStoreType;
  label: string;
} {
  const name = (storeName || '').toLowerCase();
  if (
    name.includes('jan aushadhi') ||
    name.includes('janaushadhi') ||
    name.includes('pmbjp') ||
    name.includes('generic')
  ) {
    return { type: 'jan-aushadhi', label: 'Jan Aushadhi Generic' };
  }
  if (
    name.includes('apollo') ||
    name.includes('medplus') ||
    name.includes('wellness forever') ||
    name.includes('1mg') ||
    name.includes('netmeds') ||
    name.includes('pharmeasy') ||
    name.includes('frank ross') ||
    name.includes('dava india') ||
    name.includes('davaindia') ||
    name.includes('guardian') ||
    name.includes('noble plus')
  ) {
    return { type: 'chain', label: 'Chain Pharmacy' };
  }
  if (
    name.includes('hospital') ||
    name.includes('clinic') ||
    name.includes('medical centre') ||
    name.includes('medical center') ||
    name.includes('aiims') ||
    name.includes('nursing home')
  ) {
    return { type: 'hospital', label: 'Hospital Pharmacy' };
  }
  return { type: 'local', label: 'Local Chemist' };
}

function mapHospitalCategory(rawCategory: string): string {
  const c = (rawCategory || '').toLowerCase();
  if (c.includes('antibiotic')) return 'Antibiotics';
  if (c.includes('cardio') || c.includes('bp') || c.includes('heart')) return 'Cardiac & BP';
  if (c.includes('diabet') || c.includes('insulin')) return 'Diabetes';
  if (c.includes('gastro') || c.includes('acid') || c.includes('ors')) return 'Gastric & ORS';
  if (c.includes('resp') || c.includes('asthma') || c.includes('allerg')) return 'Allergy & Asthma';
  if (c.includes('vitamin') || c.includes('thyroid')) return 'Vitamins & Thyroid';
  if (c.includes('pain') || c.includes('analgesic') || c.includes('fever')) return 'Fever & Pain';
  return 'First Aid';
}

function mergeCatalogWithHospitalMedicines(hospitalMedicines?: Medicine[]): RetailMedicineSpec[] {
  if (!hospitalMedicines || hospitalMedicines.length === 0) {
    return RETAIL_MEDICINE_CATALOG;
  }

  const seen = new Set(
    RETAIL_MEDICINE_CATALOG.flatMap(item => [
      item.brandName.toLowerCase(),
      item.genericName.toLowerCase()
    ])
  );

  const extras: RetailMedicineSpec[] = [];
  for (const med of hospitalMedicines) {
    const cleanName = (med.name || '').trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    // Convert USD hospital formulary unit price into indicative INR retail strip MRP
    const indicativeMrp = Math.max(25, Math.round(Number(med.unitPrice || 2) * 38));
    extras.push({
      id: `hosp-${med.id}`,
      brandName: cleanName,
      genericName: med.category ? `${cleanName} (${med.category})` : cleanName,
      strength: med.dosage || 'Standard',
      packSize: 'Strip of 10 tablets / 1 unit',
      category: mapHospitalCategory(med.category || ''),
      mrpInr: indicativeMrp,
      janAushadhiInr: Math.max(12, Math.round(indicativeMrp * 0.42)),
      prescriptionRequired: true,
      commonEssential: false
    });
  }

  return [...RETAIL_MEDICINE_CATALOG, ...extras];
}

export function buildPharmacyMedicineCatalog(
  placeId: string,
  storeName: string,
  hospitalMedicines?: Medicine[]
): PharmacyMedicineItem[] {
  const { type } = classifyPharmacyStoreType(storeName);
  const fullCatalog = mergeCatalogWithHospitalMedicines(hospitalMedicines);

  return fullCatalog.map(spec => {
    const seed = deterministicHash(`${placeId}::${spec.id}`);
    const bucket = seed % 100;

    let availability: PharmacyStockStatus;
    if (type === 'chain' || type === 'hospital') {
      availability = spec.commonEssential
        ? bucket < 92
          ? 'In Stock'
          : 'Limited Stock'
        : bucket < 76
        ? 'In Stock'
        : bucket < 94
        ? 'Limited Stock'
        : 'On Order';
    } else if (type === 'jan-aushadhi') {
      availability = spec.commonEssential
        ? bucket < 88
          ? 'In Stock'
          : 'Limited Stock'
        : bucket < 62
        ? 'In Stock'
        : bucket < 85
        ? 'Limited Stock'
        : 'On Order';
    } else {
      availability = spec.commonEssential
        ? bucket < 84
          ? 'In Stock'
          : bucket < 96
          ? 'Limited Stock'
          : 'On Order'
        : bucket < 52
        ? 'In Stock'
        : bucket < 78
        ? 'Limited Stock'
        : 'On Order';
    }

    let priceInr: number;
    if (type === 'jan-aushadhi') {
      const jitter = (seed % 5) - 2; // -2 to +2 INR
      priceInr = Math.max(4, Math.round(spec.janAushadhiInr + jitter));
    } else if (type === 'chain') {
      // Chain pharmacies typically offer 8-12% retail discount off MRP
      const discountFactor = 0.88 + (seed % 5) * 0.01;
      priceInr = Math.max(5, Math.round(spec.mrpInr * discountFactor));
    } else if (type === 'hospital') {
      // Hospital pharmacies usually sell at MRP or slight 3% discount
      const discountFactor = 0.96 + (seed % 5) * 0.01;
      priceInr = Math.max(5, Math.round(spec.mrpInr * Math.min(1, discountFactor)));
    } else {
      // Local chemists usually offer 0-8% discount off MRP
      const discountFactor = 0.92 + (seed % 9) * 0.01;
      priceInr = Math.max(5, Math.round(spec.mrpInr * Math.min(1, discountFactor)));
    }

    const savingsPercent =
      spec.mrpInr > priceInr ? Math.round(((spec.mrpInr - priceInr) / spec.mrpInr) * 100) : 0;

    const estimatedUnits =
      availability === 'In Stock'
        ? 12 + (seed % 48)
        : availability === 'Limited Stock'
        ? 2 + (seed % 5)
        : 0;

    return {
      id: spec.id,
      brandName: spec.brandName,
      genericName: spec.genericName,
      strength: spec.strength,
      packSize: spec.packSize,
      category: spec.category,
      priceInr,
      standardMrpInr: spec.mrpInr,
      savingsPercent,
      availability,
      estimatedUnits,
      prescriptionRequired: spec.prescriptionRequired
    };
  });
}

export function filterPharmacyMedicines(
  items: PharmacyMedicineItem[],
  query: string,
  category: string = 'All'
): PharmacyMedicineItem[] {
  const q = (query || '').trim().toLowerCase();
  const cat = (category || 'All').trim();

  return items.filter(item => {
    if (cat !== 'All' && item.category !== cat) return false;
    if (!q) return true;
    return (
      item.brandName.toLowerCase().includes(q) ||
      item.genericName.toLowerCase().includes(q) ||
      item.strength.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });
}

function normalizeSearchTokens(raw: string): string[] {
  return (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2);
}

/**
 * Builds a clean Google Places API (New) textQuery for searching real pharmacies
 * by pharmacy name, city/area name, or both without duplicating "pharmacy".
 */
export function buildPharmacyPlacesSearchQuery(
  pharmacyName: string = '',
  cityName: string = ''
): string {
  const cleanName = (pharmacyName || '').trim().replace(/\s+/g, ' ');
  const cleanCity = (cityName || '').trim().replace(/\s+/g, ' ');

  if (!cleanName && !cleanCity) {
    return 'pharmacy medical store chemist Jan Aushadhi';
  }

  const nameLower = cleanName.toLowerCase();
  const hasPharmacyKeyword =
    nameLower.includes('pharmacy') ||
    nameLower.includes('chemist') ||
    nameLower.includes('medical') ||
    nameLower.includes('drug') ||
    nameLower.includes('aushadhi') ||
    nameLower.includes('medplus') ||
    nameLower.includes('1mg');

  const corePart = cleanName
    ? hasPharmacyKeyword
      ? cleanName
      : `${cleanName} pharmacy medical store`
    : 'pharmacy medical store chemist';

  return cleanCity ? `${corePart} in ${cleanCity}` : corePart;
}

/**
 * Scores how closely a pharmacy candidate matches an explicit pharmacy name and/or city query.
 */
export function scorePharmacyNameAndCityMatch(
  candidate: Pick<NearbyPharmacyCandidate, 'name' | 'address'>,
  pharmacyNameQuery: string = '',
  cityQuery: string = ''
): { nameScore: number; cityMatch: boolean; hasNameMatch: boolean } {
  const nameLower = (candidate.name || '').toLowerCase();
  const addressLower = (candidate.address || '').toLowerCase();
  const combined = `${nameLower} ${addressLower}`;

  const qName = (pharmacyNameQuery || '').trim().toLowerCase();
  const nameTokens = normalizeSearchTokens(qName);
  let nameScore = 0;

  if (qName) {
    if (nameLower === qName) {
      nameScore = 100;
    } else if (nameLower.startsWith(qName)) {
      nameScore = 85;
    } else if (nameLower.includes(qName)) {
      nameScore = 70;
    } else if (nameTokens.length > 0) {
      const matchedTokens = nameTokens.filter(tok => combined.includes(tok));
      if (matchedTokens.length === nameTokens.length) {
        nameScore = 55;
      } else if (matchedTokens.length > 0) {
        nameScore = Math.round((matchedTokens.length / nameTokens.length) * 40);
      }
    }
  }

  const qCity = (cityQuery || '').trim().toLowerCase();
  const cityTokens = normalizeSearchTokens(qCity);
  const cityMatch = !qCity
    ? true
    : addressLower.includes(qCity) ||
      nameLower.includes(qCity) ||
      (cityTokens.length > 0 && cityTokens.every(tok => combined.includes(tok)));

  return {
    nameScore,
    cityMatch,
    hasNameMatch: !qName || nameScore > 0
  };
}

export function rankNearbyPharmacies(
  candidates: NearbyPharmacyCandidate[],
  origin: { lat: number; lng: number },
  medicineQuery: string = '',
  category: string = 'All',
  hospitalMedicines?: Medicine[],
  maxRadiusKm?: number,
  pharmacyNameQuery: string = '',
  cityQuery: string = ''
): RankedPharmacy[] {
  const deduped: NearbyPharmacyCandidate[] = [];
  const seenIds = new Set<string>();

  for (const c of candidates) {
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
    if (c.businessStatus === 'CLOSED_PERMANENTLY') continue;
    if (seenIds.has(c.id)) continue;

    const normName = (c.name || '').trim().toLowerCase();
    const isDuplicateNearby = deduped.some(existing => {
      const sameName = existing.name.trim().toLowerCase() === normName;
      const dist = calculateDistanceKm(
        { lat: existing.lat, lng: existing.lng },
        { lat: c.lat, lng: c.lng }
      );
      return sameName && dist < 0.12;
    });
    if (isDuplicateNearby) continue;

    seenIds.add(c.id);
    deduped.push(c);
  }

  const hasMedicineFilter = Boolean(medicineQuery.trim()) || (category && category !== 'All');
  const hasNameQuery = Boolean((pharmacyNameQuery || '').trim());
  const hasCityQuery = Boolean((cityQuery || '').trim());
  // When searching explicitly by city, never drop city pharmacies because of the GPS origin radius
  const effectiveMaxKm =
    !hasCityQuery &&
    typeof maxRadiusKm === 'number' &&
    Number.isFinite(maxRadiusKm) &&
    maxRadiusKm > 0
      ? maxRadiusKm
      : null;

  const enriched = deduped
    .map(c => {
      const distanceKm = calculateDistanceKm(origin, { lat: c.lat, lng: c.lng });
      const direction = getCompassDirection(origin, { lat: c.lat, lng: c.lng });
      const estimatedDriveMinutes = estimateTravelDriveMinutes(distanceKm);
      const estimatedWalkMinutes = Math.max(3, Math.round((distanceKm / 4.8) * 60));
      const { type, label } = classifyPharmacyStoreType(c.name);
      const medicines = buildPharmacyMedicineCatalog(c.id, c.name, hospitalMedicines);
      const matchingMedicines = filterPharmacyMedicines(medicines, medicineQuery, category);
      const availableMatches = matchingMedicines.filter(m => m.availability !== 'On Order');
      const inStockCount = availableMatches.length;

      const lowestMatchPriceInr =
        availableMatches.length > 0
          ? Math.min(...availableMatches.map(m => m.priceInr))
          : matchingMedicines.length > 0
          ? Math.min(...matchingMedicines.map(m => m.priceInr))
          : null;

      const { nameScore, cityMatch } = scorePharmacyNameAndCityMatch(
        c,
        pharmacyNameQuery,
        cityQuery
      );

      // Score balances proximity (primary), matching medicine availability, name/city relevance, and rating
      const proximityScore = computeSmoothProximityScore(distanceKm, 65);
      const availabilityBonus = hasMedicineFilter
        ? availableMatches.length > 0
          ? 28
          : -15
        : Math.min(18, inStockCount * 0.8);
      const ratingBonus = typeof c.rating === 'number' ? c.rating * 2.5 : 8;
      const nameBonus = hasNameQuery ? nameScore : 0;
      const cityBonus = hasCityQuery && cityMatch ? 30 : 0;
      const matchScore = Math.round(
        proximityScore + availabilityBonus + ratingBonus + nameBonus + cityBonus
      );

      return {
        ranked: {
          ...c,
          storeType: type,
          storeTypeLabel: label,
          distanceKm,
          direction,
          estimatedDriveMinutes,
          estimatedWalkMinutes,
          medicines,
          matchingMedicines,
          inStockCount,
          lowestMatchPriceInr,
          matchScore
        },
        nameScore,
        cityMatch
      };
    })
    .filter(entry => (effectiveMaxKm === null ? true : entry.ranked.distanceKm <= effectiveMaxKm));

  // If user searched by pharmacy name and at least one candidate matches the name tokens, filter out unrelated noise
  const filteredByName =
    hasNameQuery && enriched.some(e => e.nameScore > 0)
      ? enriched.filter(e => e.nameScore > 0)
      : enriched;

  return filteredByName
    .sort((a, b) => {
      if (hasNameQuery && a.nameScore !== b.nameScore) {
        return b.nameScore - a.nameScore;
      }
      if (hasCityQuery && a.cityMatch !== b.cityMatch) {
        return a.cityMatch ? -1 : 1;
      }
      // If user explicitly searched for a medicine, prefer stores that actually have it in stock
      if (hasMedicineFilter) {
        const aHasStock = a.ranked.inStockCount > 0 ? 1 : 0;
        const bHasStock = b.ranked.inStockCount > 0 ? 1 : 0;
        if (aHasStock !== bHasStock) return bHasStock - aHasStock;
      }
      if (hasCityQuery) {
        // In cross-city search, prefer higher-rated / more relevant city matches first, then closer
        const aRating = a.ranked.rating ?? 0;
        const bRating = b.ranked.rating ?? 0;
        if (Math.abs(aRating - bRating) >= 0.3) return bRating - aRating;
        return a.ranked.distanceKm - b.ranked.distanceKm;
      }
      if (Math.abs(a.ranked.distanceKm - b.ranked.distanceKm) > 0.35) {
        return a.ranked.distanceKm - b.ranked.distanceKm;
      }
      return b.ranked.matchScore - a.ranked.matchScore;
    })
    .map(entry => entry.ranked);
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return Number.isInteger(safe) ? `₹${safe}` : `₹${safe.toFixed(2)}`;
}
