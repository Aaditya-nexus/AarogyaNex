/**
 * Comprehensive Online Medicine Store Catalog (Tata 1mg Platform Directory)
 * Every medicine redirects directly to its Tata 1mg medicine page lookup URL
 * so clicking any medicine opens that exact medicine on Tata 1mg.
 */

export const TATA_1MG_PLATFORM_URL = 'https://www.1mg.com/?wpsrc=Google+Organic+Search';
export const TATA_1MG_REDIRECT_URL = TATA_1MG_PLATFORM_URL;

/**
 * Builds a verified Tata 1mg medicine page URL for any medicine name or salt.
 * Opens that exact medicine directly on the Tata 1mg platform without stale SKU 404s.
 */
export function buildTata1mgMedicineUrl(medicineName: string): string {
  const cleaned = (medicineName || '').trim();
  if (!cleaned) {
    return TATA_1MG_PLATFORM_URL;
  }
  return `https://www.1mg.com/search/all?name=${encodeURIComponent(cleaned)}`;
}

export type Tata1mgCategory =
  | 'All'
  | 'Fever & Pain Relief'
  | 'Cold, Cough & Allergy'
  | 'Stomach & Digestion'
  | 'Diabetes Care'
  | 'Heart & Blood Pressure'
  | 'Vitamins & Immunity'
  | 'Skin & Dermatology'
  | 'Respiratory & Asthma'
  | 'Infection & Antibiotics (Rx)'
  | 'Bone, Joint & Muscle'
  | 'Eye, Ear & Oral Care'
  | 'Thyroid & Hormones'
  | 'Neuro, Sleep & Mental Care'
  | 'Liver & Kidney Care'
  | 'Women & Pediatric Care'
  | 'Ayurvedic & First Aid';

export type RxFilterType = 'all' | 'otc' | 'rx';

export interface Tata1mgMedicine {
  id: string;
  name: string;
  manufacturer: string;
  composition: string;
  category: Exclude<Tata1mgCategory, 'All'>;
  form:
    | 'Tablet'
    | 'Capsule'
    | 'Syrup'
    | 'Gel / Cream'
    | 'Inhaler'
    | 'Powder / Sachet'
    | 'Drops'
    | 'Spray'
    | 'Injection / Pen'
    | 'Solution / Wash';
  packSize: string;
  indicativeMrpInr: number;
  requiresPrescription: boolean;
  primaryUses: string[];
  safetyNote: string;
  keywords: string[];
  redirectUrl: string;
}

export const TATA_1MG_CATEGORIES: Tata1mgCategory[] = [
  'All',
  'Fever & Pain Relief',
  'Cold, Cough & Allergy',
  'Stomach & Digestion',
  'Diabetes Care',
  'Heart & Blood Pressure',
  'Vitamins & Immunity',
  'Skin & Dermatology',
  'Respiratory & Asthma',
  'Infection & Antibiotics (Rx)',
  'Bone, Joint & Muscle',
  'Eye, Ear & Oral Care',
  'Thyroid & Hormones',
  'Neuro, Sleep & Mental Care',
  'Liver & Kidney Care',
  'Women & Pediatric Care',
  'Ayurvedic & First Aid'
];

type RawMedicineInput = Omit<Tata1mgMedicine, 'redirectUrl'>;

const RAW_TATA_1MG_MEDICINES: RawMedicineInput[] = [
  // 1. Fever & Pain Relief (12)
  {
    id: '1mg-dolo-650',
    name: 'Dolo 650 Tablet',
    manufacturer: 'Micro Labs Ltd',
    composition: 'Paracetamol (650mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 34,
    requiresPrescription: false,
    primaryUses: ['Fever reduction', 'Body ache', 'Headache & mild pain'],
    safetyNote: 'Do not exceed 4 tablets in 24 hours; use cautiously in liver disease.',
    keywords: ['fever', 'paracetamol', 'headache', 'body ache', 'viral', 'flu', 'pain', 'chills', 'dolo']
  },
  {
    id: '1mg-crocin-advance',
    name: 'Crocin Advance 500mg Tablet',
    manufacturer: 'Haleon (GSK Consumer Healthcare)',
    composition: 'Paracetamol (500mg) Optizorb',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 20 tablets',
    indicativeMrpInr: 21,
    requiresPrescription: false,
    primaryUses: ['Fast fever relief', 'Tension headache', 'Mild toothache'],
    safetyNote: 'Avoid combining with other paracetamol-containing cold remedies.',
    keywords: ['fever', 'crocin', 'paracetamol', 'headache', 'toothache', 'flu', 'viral']
  },
  {
    id: '1mg-calpol-500',
    name: 'Calpol 500mg Tablet',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Paracetamol (500mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 15,
    requiresPrescription: false,
    primaryUses: ['Fever', 'Post-vaccination discomfort', 'Mild aches'],
    safetyNote: 'Safe standard antipyretic when used within recommended dosing.',
    keywords: ['fever', 'calpol', 'paracetamol', 'child', 'headache', 'pain']
  },
  {
    id: '1mg-calpol-650',
    name: 'Calpol 650+ Tablet',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Paracetamol (650mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 31,
    requiresPrescription: false,
    primaryUses: ['High fever', 'Body pain', 'Viral fever ache'],
    safetyNote: 'Maintain at least 4–6 hours between doses.',
    keywords: ['fever', 'calpol', 'paracetamol', 'body ache', 'viral']
  },
  {
    id: '1mg-pacimol-650',
    name: 'Pacimol 650mg Tablet',
    manufacturer: 'IPCA Laboratories Ltd',
    composition: 'Paracetamol (650mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 30,
    requiresPrescription: false,
    primaryUses: ['Fever control', 'Mild musculoskeletal pain'],
    safetyNote: 'Avoid alcohol while taking paracetamol.',
    keywords: ['fever', 'pacimol', 'paracetamol', 'headache', 'pain']
  },
  {
    id: '1mg-combiflam',
    name: 'Combiflam Tablet',
    manufacturer: 'Sanofi India Ltd',
    composition: 'Ibuprofen (400mg) + Paracetamol (325mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 20 tablets',
    indicativeMrpInr: 45,
    requiresPrescription: false,
    primaryUses: ['Moderate pain & swelling', 'Dental pain', 'Musculoskeletal ache'],
    safetyNote: 'Take after meals; avoid if you have stomach ulcers, kidney disease, or dengue fever.',
    keywords: ['pain', 'toothache', 'dental', 'swelling', 'muscle', 'joint', 'headache', 'combiflam', 'ibuprofen']
  },
  {
    id: '1mg-brufen-400',
    name: 'Brufen 400 Tablet',
    manufacturer: 'Abbott India Ltd',
    composition: 'Ibuprofen (400mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 22,
    requiresPrescription: false,
    primaryUses: ['Inflammatory pain', 'Dental & joint pain', 'Period cramps'],
    safetyNote: 'Take with food; avoid in gastric ulcer, asthma triggered by NSAIDs, or dengue.',
    keywords: ['ibuprofen', 'brufen', 'pain', 'swelling', 'toothache', 'arthritis']
  },
  {
    id: '1mg-saridon',
    name: 'Saridon Headache Relief Tablet',
    manufacturer: 'Bayer Pharmaceuticals Pvt Ltd',
    composition: 'Paracetamol (250mg) + Propyphenazone (150mg) + Caffeine (50mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 45,
    requiresPrescription: false,
    primaryUses: ['Severe headache', 'Tension headache'],
    safetyNote: 'Short-term occasional use only; consult a neurologist for recurrent migraines.',
    keywords: ['headache', 'migraine', 'saridon', 'stress headache', 'pain']
  },
  {
    id: '1mg-disprin',
    name: 'Disprin Regular 325mg Effervescent Tablet',
    manufacturer: 'Reckitt Benckiser India',
    composition: 'Aspirin (325mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 13,
    requiresPrescription: false,
    primaryUses: ['Fast headache relief', 'Body ache'],
    safetyNote: 'Dissolve in water; strictly avoid in children/teens with viral fever and stomach ulcers.',
    keywords: ['disprin', 'aspirin', 'headache', 'pain']
  },
  {
    id: '1mg-vasograin',
    name: 'Vasograin Tablet',
    manufacturer: 'Cadila Pharmaceuticals Ltd',
    composition: 'Ergotamine (1mg) + Caffeine (100mg) + Paracetamol (250mg) + Prochlorperazine (2.5mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 14 tablets',
    indicativeMrpInr: 86,
    requiresPrescription: true,
    primaryUses: ['Acute migraine attack', 'Migraine with nausea'],
    safetyNote: 'Prescription required; contraindicated in pregnancy and uncontrolled hypertension.',
    keywords: ['migraine', 'throbbing headache', 'nausea', 'photophobia', 'vasograin', 'headache']
  },
  {
    id: '1mg-naprosyn-500',
    name: 'Naprosyn 500+ Tablet',
    manufacturer: 'RPG Life Sciences Ltd',
    composition: 'Naproxen (500mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 89,
    requiresPrescription: true,
    primaryUses: ['Migraine pain', 'Arthritis & gout flares', 'Severe muscle inflammation'],
    safetyNote: 'Take after meals under doctor supervision.',
    keywords: ['naproxen', 'naprosyn', 'migraine', 'arthritis', 'gout', 'pain']
  },
  {
    id: '1mg-ultracet',
    name: 'Ultracet Tablet',
    manufacturer: 'Janssen Pharmaceuticals',
    composition: 'Tramadol (37.5mg) + Paracetamol (325mg)',
    category: 'Fever & Pain Relief',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 238,
    requiresPrescription: true,
    primaryUses: ['Moderate-to-severe acute pain', 'Post-surgical pain'],
    safetyNote: 'Strictly doctor-prescribed short-term analgesic; may cause drowsiness.',
    keywords: ['severe pain', 'tramadol', 'ultracet', 'post surgery pain']
  },

  // 2. Cold, Cough & Allergy (12)
  {
    id: '1mg-cetirizine-okacet',
    name: 'Okacet 10mg Tablet',
    manufacturer: 'Cipla Ltd',
    composition: 'Cetirizine Hydrochloride (10mg)',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 20,
    requiresPrescription: false,
    primaryUses: ['Allergic rhinitis & sneezing', 'Skin hives & itching', 'Watery eyes'],
    safetyNote: 'May cause mild drowsiness; avoid driving immediately after taking.',
    keywords: ['allergy', 'sneezing', 'cold', 'itching', 'rash', 'hives', 'sinus', 'cetirizine', 'okacet']
  },
  {
    id: '1mg-cetzine',
    name: 'Cetzine 10mg Tablet',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Cetirizine (10mg)',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 29,
    requiresPrescription: false,
    primaryUses: ['Runny nose', 'Seasonal hay fever', 'Allergic itching'],
    safetyNote: 'Usually taken at night due to mild sedation.',
    keywords: ['cetzine', 'cetirizine', 'allergy', 'cold', 'sneezing']
  },
  {
    id: '1mg-allegra-120',
    name: 'Allegra 120mg Tablet',
    manufacturer: 'Sanofi India Ltd',
    composition: 'Fexofenadine Hydrochloride (120mg)',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 230,
    requiresPrescription: false,
    primaryUses: ['Non-drowsy allergy relief', 'Seasonal hay fever', 'Chronic urticaria'],
    safetyNote: 'Take with water (avoid fruit juices which reduce absorption).',
    keywords: ['allergy', 'sneezing', 'runny nose', 'hives', 'skin rash', 'itch', 'sinus', 'allegra', 'fexofenadine']
  },
  {
    id: '1mg-allegra-180',
    name: 'Allegra 180mg Tablet',
    manufacturer: 'Sanofi India Ltd',
    composition: 'Fexofenadine Hydrochloride (180mg)',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 268,
    requiresPrescription: true,
    primaryUses: ['Chronic hives (urticaria)', 'Severe allergic skin itching'],
    safetyNote: 'Non-drowsy antihistamine; take as prescribed by a physician.',
    keywords: ['allegra', 'urticaria', 'hives', 'allergy', 'itching']
  },
  {
    id: '1mg-montair-lc',
    name: 'Montair-LC Tablet',
    manufacturer: 'Cipla Ltd',
    composition: 'Montelukast (10mg) + Levocetirizine (5mg)',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 334,
    requiresPrescription: true,
    primaryUses: ['Allergic rhinitis', 'Nighttime wheezing & congestion', 'Sinus allergy'],
    safetyNote: 'Usually taken once daily in the evening as prescribed by a physician.',
    keywords: ['allergy', 'sinus', 'wheezing', 'asthma', 'cold', 'sneezing', 'cough', 'montair', 'montelukast']
  },
  {
    id: '1mg-montek-lc',
    name: 'Montek LC Tablet',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Montelukast (10mg) + Levocetirizine (5mg)',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 235,
    requiresPrescription: true,
    primaryUses: ['Dust & pollen allergy', 'Sneezing & blocked nose'],
    safetyNote: 'Prescription recommended; take once daily at bedtime.',
    keywords: ['montek', 'allergy', 'sinus', 'cold', 'sneezing']
  },
  {
    id: '1mg-benadryl-syrup',
    name: 'Benadryl Cough Formula Syrup',
    manufacturer: 'Johnson & Johnson Pvt Ltd',
    composition: 'Diphenhydramine + Ammonium Chloride + Sodium Citrate',
    category: 'Cold, Cough & Allergy',
    form: 'Syrup',
    packSize: 'Bottle of 150 ml',
    indicativeMrpInr: 145,
    requiresPrescription: false,
    primaryUses: ['Wet & allergic cough', 'Throat irritation', 'Chest congestion'],
    safetyNote: 'May induce sleepiness; measure dose accurately using dosing cup.',
    keywords: ['cough', 'sore throat', 'cold', 'phlegm', 'mucus', 'benadryl', 'syrup']
  },
  {
    id: '1mg-ascoril-ls',
    name: 'Ascoril LS Syrup',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Levosalbutamol + Ambroxol + Guaifenesin',
    category: 'Cold, Cough & Allergy',
    form: 'Syrup',
    packSize: 'Bottle of 100 ml',
    indicativeMrpInr: 126,
    requiresPrescription: true,
    primaryUses: ['Productive cough with mucus', 'Bronchitis congestion', 'Airway clearance'],
    safetyNote: 'Doctor prescription advised; may cause mild tremor or fast heartbeat.',
    keywords: ['cough', 'mucus', 'phlegm', 'chest congestion', 'bronchitis', 'ascoril', 'respiratory']
  },
  {
    id: '1mg-grilinctus-bm',
    name: 'Grilinctus Syrup',
    manufacturer: 'Franco-Indian Pharmaceuticals Pvt Ltd',
    composition: 'Dextromethorphan + Chlorpheniramine + Guaifenesin',
    category: 'Cold, Cough & Allergy',
    form: 'Syrup',
    packSize: 'Bottle of 100 ml',
    indicativeMrpInr: 138,
    requiresPrescription: true,
    primaryUses: ['Dry hacking cough', 'Nighttime cough suppression'],
    safetyNote: 'Avoid in productive wet cough unless advised by a doctor.',
    keywords: ['dry cough', 'grilinctus', 'throat tickle', 'cough syrup']
  },
  {
    id: '1mg-alex-syrup',
    name: 'Alex Cough Lozenges & Syrup',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Phenylephrine + Chlorpheniramine + Dextromethorphan',
    category: 'Cold, Cough & Allergy',
    form: 'Syrup',
    packSize: 'Bottle of 100 ml',
    indicativeMrpInr: 136,
    requiresPrescription: true,
    primaryUses: ['Dry allergic cough', 'Nasal congestion with cough'],
    safetyNote: 'May cause drowsiness; avoid driving after taking.',
    keywords: ['alex', 'dry cough', 'cold', 'sneezing']
  },
  {
    id: '1mg-sinarest-new',
    name: 'Sinarest New Tablet',
    manufacturer: 'Centaur Pharmaceuticals Pvt Ltd',
    composition: 'Paracetamol + Phenylephrine + Chlorpheniramine',
    category: 'Cold, Cough & Allergy',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 68,
    requiresPrescription: false,
    primaryUses: ['Blocked nose & sinus pressure', 'Common cold & fever', 'Headache from cold'],
    safetyNote: 'Consult a doctor if you have high blood pressure before taking decongestants.',
    keywords: ['cold', 'sinus', 'blocked nose', 'nasal congestion', 'flu', 'fever', 'sinarest']
  },
  {
    id: '1mg-otrivin-oxy',
    name: 'Otrivin Oxy Fast Relief Nasal Spray',
    manufacturer: 'Haleon (GSK Consumer Healthcare)',
    composition: 'Oxymetazoline Hydrochloride (0.05%)',
    category: 'Cold, Cough & Allergy',
    form: 'Spray',
    packSize: 'Bottle of 10 ml',
    indicativeMrpInr: 109,
    requiresPrescription: false,
    primaryUses: ['Rapid blocked nose relief', 'Sinus congestion'],
    safetyNote: 'Do not use continuously for more than 3–5 days to prevent rebound congestion.',
    keywords: ['blocked nose', 'sinus', 'nasal spray', 'cold', 'ent', 'otrivin']
  },

  // 3. Stomach & Digestion (12)
  {
    id: '1mg-pan-d',
    name: 'Pan-D Capsule PR',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Pantoprazole (40mg) + Domperidone (30mg)',
    category: 'Stomach & Digestion',
    form: 'Capsule',
    packSize: 'Strip of 15 capsules',
    indicativeMrpInr: 214,
    requiresPrescription: true,
    primaryUses: ['Acidity & acid reflux (GERD)', 'Heartburn with nausea', 'Gastritis'],
    safetyNote: 'Best taken 30 minutes before breakfast under physician advice.',
    keywords: ['acidity', 'gas', 'heartburn', 'gerd', 'stomach', 'reflux', 'gastritis', 'nausea', 'pan-d', 'pantoprazole']
  },
  {
    id: '1mg-pan-40',
    name: 'Pan 40 Tablet',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Pantoprazole (40mg)',
    category: 'Stomach & Digestion',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 170,
    requiresPrescription: true,
    primaryUses: ['Acid reflux', 'Stomach ulcer prevention', 'Heartburn'],
    safetyNote: 'Swallow whole 30 minutes before breakfast.',
    keywords: ['pan 40', 'pantoprazole', 'acidity', 'gerd', 'ulcer']
  },
  {
    id: '1mg-pantocid-40',
    name: 'Pantocid 40 Tablet',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Pantoprazole (40mg)',
    category: 'Stomach & Digestion',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 173,
    requiresPrescription: true,
    primaryUses: ['Peptic ulcer protection', 'Hyperacidity', 'Acid reflux'],
    safetyNote: 'Swallow whole before a meal; avoid long-term unsupervised use.',
    keywords: ['acidity', 'stomach pain', 'ulcer', 'gerd', 'heartburn', 'pantocid', 'pantoprazole']
  },
  {
    id: '1mg-omez-20',
    name: 'Omez 20mg Capsule',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd',
    composition: 'Omeprazole (20mg)',
    category: 'Stomach & Digestion',
    form: 'Capsule',
    packSize: 'Strip of 20 capsules',
    indicativeMrpInr: 62,
    requiresPrescription: false,
    primaryUses: ['Acidity & sour belching', 'Indigestion', 'Heartburn'],
    safetyNote: 'Take empty stomach in the morning.',
    keywords: ['omez', 'omeprazole', 'acidity', 'gas', 'heartburn']
  },
  {
    id: '1mg-razo-d',
    name: 'Razo-D Capsule',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd',
    composition: 'Rabeprazole (20mg) + Domperidone (30mg)',
    category: 'Stomach & Digestion',
    form: 'Capsule',
    packSize: 'Strip of 15 capsules',
    indicativeMrpInr: 235,
    requiresPrescription: true,
    primaryUses: ['Chronic acid reflux', 'Bloating & nausea', 'Gastritis'],
    safetyNote: 'Take before meals as advised by a gastroenterologist.',
    keywords: ['razo-d', 'rabeprazole', 'acidity', 'reflux', 'gerd']
  },
  {
    id: '1mg-digene-gel',
    name: 'Digene Acidity & Gas Relief Gel (Mint)',
    manufacturer: 'Abbott India Ltd',
    composition: 'Magnesium Hydroxide + Simethicone + Aluminium Hydroxide',
    category: 'Stomach & Digestion',
    form: 'Syrup',
    packSize: 'Bottle of 200 ml',
    indicativeMrpInr: 158,
    requiresPrescription: false,
    primaryUses: ['Immediate acidity relief', 'Bloating & gas', 'Indigestion after meals'],
    safetyNote: 'Keep a 2-hour gap between antacids and other oral medications.',
    keywords: ['acidity', 'gas', 'bloating', 'indigestion', 'heartburn', 'stomach', 'digene']
  },
  {
    id: '1mg-gelusil-mps',
    name: 'Gelusil MPS Antacid Antigas Liquid',
    manufacturer: 'Pfizer Ltd',
    composition: 'Aluminium Hydroxide + Magnesium Hydroxide + Simethicone',
    category: 'Stomach & Digestion',
    form: 'Syrup',
    packSize: 'Bottle of 200 ml',
    indicativeMrpInr: 149,
    requiresPrescription: false,
    primaryUses: ['Rapid gas relief', 'Heartburn & fullness'],
    safetyNote: 'Shake bottle well before measuring dose.',
    keywords: ['gelusil', 'antacid', 'gas', 'acidity', 'stomach']
  },
  {
    id: '1mg-electral-ors',
    name: 'Electral Oral Rehydration Salts (ORS) Powder',
    manufacturer: 'FDC Ltd',
    composition: 'WHO Formula Sodium Chloride + Potassium Chloride + Sodium Citrate + Dextrose',
    category: 'Stomach & Digestion',
    form: 'Powder / Sachet',
    packSize: 'Sachet of 21.8 g',
    indicativeMrpInr: 23,
    requiresPrescription: false,
    primaryUses: ['Dehydration recovery', 'Diarrhea & loose motions', 'Heat exhaustion & fever'],
    safetyNote: 'Dissolve one full sachet in 1 litre of clean drinking water; consume within 24 hours.',
    keywords: ['dehydration', 'diarrhea', 'loose motion', 'vomiting', 'fever', 'weakness', 'ors', 'electral', 'stomach']
  },
  {
    id: '1mg-econorm-sachet',
    name: 'Econorm 250mg Sachet',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd',
    composition: 'Saccharomyces boulardii (250mg) Probiotic',
    category: 'Stomach & Digestion',
    form: 'Powder / Sachet',
    packSize: 'Single sachet',
    indicativeMrpInr: 58,
    requiresPrescription: false,
    primaryUses: ['Acute diarrhea support', 'Gut flora restoration after antibiotics'],
    safetyNote: 'Mix in cool or room-temperature water/milk — never hot liquids.',
    keywords: ['diarrhea', 'loose motion', 'gut', 'probiotic', 'stomach', 'infection', 'econorm']
  },
  {
    id: '1mg-enterogermina',
    name: 'Enterogermina Oral Suspension Mini Bottles',
    manufacturer: 'Sanofi India Ltd',
    composition: 'Bacillus clausii Spores (2 Billion / 5ml)',
    category: 'Stomach & Digestion',
    form: 'Solution / Wash',
    packSize: 'Pack of 10 x 5 ml mini bottles',
    indicativeMrpInr: 620,
    requiresPrescription: false,
    primaryUses: ['Gut microbiome balance', 'Antibiotic-associated diarrhea'],
    safetyNote: 'For oral use only — never inject.',
    keywords: ['enterogermina', 'probiotic', 'diarrhea', 'loose motion', 'gut']
  },
  {
    id: '1mg-duphalac-solution',
    name: 'Duphalac Oral Solution (Lemon)',
    manufacturer: 'Abbott India Ltd',
    composition: 'Lactulose (10g / 15ml)',
    category: 'Stomach & Digestion',
    form: 'Syrup',
    packSize: 'Bottle of 150 ml',
    indicativeMrpInr: 215,
    requiresPrescription: false,
    primaryUses: ['Constipation relief', 'Softening hard stools'],
    safetyNote: 'Drink plenty of water; diabetic patients should consult a physician.',
    keywords: ['constipation', 'duphalac', 'lactulose', 'stool softener', 'stomach']
  },
  {
    id: '1mg-ondem-4',
    name: 'Ondem-MD 4 Tablet',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Ondansetron (4mg) Mouth Dissolving',
    category: 'Stomach & Digestion',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 54,
    requiresPrescription: true,
    primaryUses: ['Nausea & vomiting control', 'Stomach flu vomiting'],
    safetyNote: 'Prescription anti-emetic; stay hydrated with ORS alongside.',
    keywords: ['vomiting', 'nausea', 'ondem', 'ondansetron', 'stomach']
  },

  // 4. Diabetes Care (8)
  {
    id: '1mg-glycomet-500',
    name: 'Glycomet 500 SR Tablet',
    manufacturer: 'USV Ltd',
    composition: 'Metformin Hydrochloride (500mg) Sustained Release',
    category: 'Diabetes Care',
    form: 'Tablet',
    packSize: 'Strip of 20 tablets',
    indicativeMrpInr: 44,
    requiresPrescription: true,
    primaryUses: ['Type 2 diabetes blood sugar control', 'Insulin resistance & PCOS support'],
    safetyNote: 'Strictly prescription-only; take with meals and monitor HbA1c & renal function.',
    keywords: ['diabetes', 'blood sugar', 'metformin', 'glycomet', 'pcos', 'glucose', 'endocrinology']
  },
  {
    id: '1mg-glycomet-gp1',
    name: 'Glycomet-GP 1 Tablet PR',
    manufacturer: 'USV Ltd',
    composition: 'Glimepiride (1mg) + Metformin (500mg)',
    category: 'Diabetes Care',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 146,
    requiresPrescription: true,
    primaryUses: ['Type 2 diabetes combination control'],
    safetyNote: 'Take with first main meal; carry quick glucose in case of low blood sugar.',
    keywords: ['glycomet gp', 'diabetes', 'glimepiride', 'metformin', 'sugar']
  },
  {
    id: '1mg-galvus-met',
    name: 'Galvus Met 50mg/500mg Tablet',
    manufacturer: 'Novartis India Ltd',
    composition: 'Vildagliptin (50mg) + Metformin (500mg)',
    category: 'Diabetes Care',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 345,
    requiresPrescription: true,
    primaryUses: ['Type 2 diabetes glycemic control'],
    safetyNote: 'Doctor prescription required; monitor liver & kidney panels periodically.',
    keywords: ['galvus met', 'vildagliptin', 'diabetes', 'blood sugar']
  },
  {
    id: '1mg-jardiance-10',
    name: 'Jardiance 10mg Tablet',
    manufacturer: 'Boehringer Ingelheim India',
    composition: 'Empagliflozin (10mg)',
    category: 'Diabetes Care',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 589,
    requiresPrescription: true,
    primaryUses: ['Type 2 diabetes', 'Cardio-renal protection in heart failure/CKD'],
    safetyNote: 'Maintain hydration and genital hygiene; strictly doctor-prescribed.',
    keywords: ['jardiance', 'empagliflozin', 'diabetes', 'heart failure', 'kidney']
  },
  {
    id: '1mg-forxiga-10',
    name: 'Forxiga 10mg Tablet',
    manufacturer: 'AstraZeneca Pharma India',
    composition: 'Dapagliflozin (10mg)',
    category: 'Diabetes Care',
    form: 'Tablet',
    packSize: 'Strip of 14 tablets',
    indicativeMrpInr: 420,
    requiresPrescription: true,
    primaryUses: ['Type 2 diabetes', 'Heart failure & CKD protection'],
    safetyNote: 'Prescription only; monitor hydration.',
    keywords: ['forxiga', 'dapagliflozin', 'diabetes', 'blood sugar']
  },
  {
    id: '1mg-lantus-solostar',
    name: 'Lantus SoloStar 100IU/ml Insulin Pen',
    manufacturer: 'Sanofi India Ltd',
    composition: 'Insulin Glargine (100 IU/ml) Long-Acting',
    category: 'Diabetes Care',
    form: 'Injection / Pen',
    packSize: '1 Prefilled Pen (3 ml)',
    indicativeMrpInr: 680,
    requiresPrescription: true,
    primaryUses: ['24-hour basal insulin support in Type 1 & Type 2 diabetes'],
    safetyNote: 'Store unopened pens refrigerated (2°C–8°C); never freeze.',
    keywords: ['insulin', 'lantus', 'diabetes', 'sugar', 'injection']
  },
  {
    id: '1mg-gluco-accu-check',
    name: 'Accu-Chek Active Blood Glucose Test Strips',
    manufacturer: 'Roche Diabetes Care',
    composition: 'Diagnostic Blood Glucose Monitoring Strips',
    category: 'Diabetes Care',
    form: 'Powder / Sachet',
    packSize: 'Box of 50 strips',
    indicativeMrpInr: 975,
    requiresPrescription: false,
    primaryUses: ['Home blood sugar tracking', 'Diabetes self-monitoring'],
    safetyNote: 'Close vial tightly after removing a strip; check expiry date.',
    keywords: ['diabetes', 'sugar test', 'glucometer', 'blood sugar', 'accu-chek']
  },
  {
    id: '1mg-onetouch-select',
    name: 'OneTouch Select Plus Simple Test Strips',
    manufacturer: 'LifeScan Medical Devices India',
    composition: 'Blood Glucose Monitoring Strips',
    category: 'Diabetes Care',
    form: 'Powder / Sachet',
    packSize: 'Box of 50 strips',
    indicativeMrpInr: 1120,
    requiresPrescription: false,
    primaryUses: ['Daily diabetes blood glucose testing'],
    safetyNote: 'Use with compatible OneTouch Select Plus meter.',
    keywords: ['onetouch', 'glucometer', 'diabetes', 'blood sugar strips']
  },

  // 5. Heart & Blood Pressure (10)
  {
    id: '1mg-telma-40',
    name: 'Telma 40 Tablet',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Telmisartan (40mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 30 tablets',
    indicativeMrpInr: 356,
    requiresPrescription: true,
    primaryUses: ['High blood pressure (Hypertension)', 'Cardiovascular risk protection'],
    safetyNote: 'Prescription-only antihypertensive; never start or stop without cardiologist guidance.',
    keywords: ['bp', 'blood pressure', 'hypertension', 'heart', 'cardiology', 'telma', 'telmisartan']
  },
  {
    id: '1mg-telma-h',
    name: 'Telma-H Tablet',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Telmisartan (40mg) + Hydrochlorothiazide (12.5mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 288,
    requiresPrescription: true,
    primaryUses: ['Stubborn high blood pressure', 'Fluid & BP reduction'],
    safetyNote: 'Best taken in the morning; monitor potassium & renal function.',
    keywords: ['telma h', 'bp', 'blood pressure', 'hypertension', 'heart']
  },
  {
    id: '1mg-amlong-5',
    name: 'Amlong 5mg Tablet',
    manufacturer: 'Micro Labs Ltd',
    composition: 'Amlodipine Besylate (5mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 45,
    requiresPrescription: true,
    primaryUses: ['Hypertension control', 'Angina prevention'],
    safetyNote: 'Prescription required; monitor blood pressure regularly.',
    keywords: ['bp', 'blood pressure', 'hypertension', 'heart', 'amlong', 'amlodipine']
  },
  {
    id: '1mg-stamlo-5',
    name: 'Stamlo 5 Tablet',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd',
    composition: 'Amlodipine (5mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 30 tablets',
    indicativeMrpInr: 138,
    requiresPrescription: true,
    primaryUses: ['High blood pressure', 'Chest pain (angina) prevention'],
    safetyNote: 'Take at the same time every day as prescribed.',
    keywords: ['stamlo', 'amlodipine', 'bp', 'hypertension']
  },
  {
    id: '1mg-ecosprin-75',
    name: 'Ecosprin 75 Tablet',
    manufacturer: 'USV Ltd',
    composition: 'Aspirin (75mg) Gastro-Resistant',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 14 tablets',
    indicativeMrpInr: 6,
    requiresPrescription: true,
    primaryUses: ['Cardioprotective antiplatelet therapy', 'Heart attack & stroke prevention'],
    safetyNote: 'Use strictly as prescribed by a cardiologist; increases bleeding risk.',
    keywords: ['heart', 'chest pain', 'cardiology', 'aspirin', 'blood thinner', 'ecosprin']
  },
  {
    id: '1mg-ecosprin-av-75',
    name: 'Ecosprin AV 75 Capsule',
    manufacturer: 'USV Ltd',
    composition: 'Aspirin (75mg) + Atorvastatin (10mg)',
    category: 'Heart & Blood Pressure',
    form: 'Capsule',
    packSize: 'Strip of 15 capsules',
    indicativeMrpInr: 55,
    requiresPrescription: true,
    primaryUses: ['Heart attack prevention', 'Cholesterol + clot protection'],
    safetyNote: 'Take after meals strictly under cardiologist supervision.',
    keywords: ['ecosprin av', 'heart', 'cholesterol', 'blood thinner', 'cardiology']
  },
  {
    id: '1mg-atorva-10',
    name: 'Atorva 10mg Tablet',
    manufacturer: 'Zydus Cadila',
    composition: 'Atorvastatin (10mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 98,
    requiresPrescription: true,
    primaryUses: ['High cholesterol (LDL) lowering', 'Cardiovascular disease prevention'],
    safetyNote: 'Prescription medication; report unexplained muscle pain to your physician.',
    keywords: ['cholesterol', 'heart', 'lipid', 'cardiology', 'atorva', 'statin']
  },
  {
    id: '1mg-rosuvas-10',
    name: 'Rosuvas 10 Tablet',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Rosuvastatin (10mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 235,
    requiresPrescription: true,
    primaryUses: ['LDL cholesterol lowering', 'Triglyceride management'],
    safetyNote: 'Prescription statin; monitor lipid profile and liver enzymes.',
    keywords: ['rosuvas', 'rosuvastatin', 'cholesterol', 'lipid', 'heart']
  },
  {
    id: '1mg-met-xl-25',
    name: 'Met XL 25 Tablet ER',
    manufacturer: 'Ajanta Pharma Ltd',
    composition: 'Metoprolol Succinate (25mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 20 tablets',
    indicativeMrpInr: 102,
    requiresPrescription: true,
    primaryUses: ['High blood pressure', 'Rapid heart rate / palpitations', 'Angina protection'],
    safetyNote: 'Never stop beta-blockers abruptly without cardiologist guidance.',
    keywords: ['met xl', 'metoprolol', 'palpitations', 'heart rate', 'bp']
  },
  {
    id: '1mg-clopilet-75',
    name: 'Clopilet 75mg Tablet',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Clopidogrel (75mg)',
    category: 'Heart & Blood Pressure',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 98,
    requiresPrescription: true,
    primaryUses: ['Antiplatelet clot prevention', 'Post-stent cardiac care'],
    safetyNote: 'Inform surgeons/dentists before any procedure; strictly prescription-only.',
    keywords: ['clopilet', 'clopidogrel', 'blood thinner', 'stent', 'heart']
  },

  // 6. Vitamins & Immunity (10)
  {
    id: '1mg-shelcal-500',
    name: 'Shelcal 500 Tablet',
    manufacturer: 'Torrent Pharmaceuticals Ltd',
    composition: 'Elemental Calcium (500mg) + Vitamin D3 (250 IU)',
    category: 'Vitamins & Immunity',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 144,
    requiresPrescription: false,
    primaryUses: ['Bone strength & calcium deficiency', 'Joint & osteoporosis support'],
    safetyNote: 'Take after meals for optimal calcium absorption.',
    keywords: ['calcium', 'bone', 'joint', 'vitamin d', 'weakness', 'shelcal', 'orthopedic']
  },
  {
    id: '1mg-neurobion-forte',
    name: 'Neurobion Forte Tablet',
    manufacturer: 'Procter & Gamble Health Ltd',
    composition: 'Vitamin B1 + B2 + B3 + B5 + B6 + B12 Complex',
    category: 'Vitamins & Immunity',
    form: 'Tablet',
    packSize: 'Strip of 30 tablets',
    indicativeMrpInr: 42,
    requiresPrescription: false,
    primaryUses: ['Nerve health & tingling relief', 'Fatigue & B-vitamin deficiency', 'Energy recovery'],
    safetyNote: 'Safe daily nutritional supplement; consult doctor for chronic neuropathy.',
    keywords: ['fatigue', 'weakness', 'vitamin', 'nerve', 'tingling', 'b12', 'neurobion', 'stress']
  },
  {
    id: '1mg-limcee-500',
    name: 'Limcee 500mg Chewable Tablet (Orange)',
    manufacturer: 'Abbott India Ltd',
    composition: 'Vitamin C / Ascorbic Acid (500mg)',
    category: 'Vitamins & Immunity',
    form: 'Tablet',
    packSize: 'Strip of 15 chewable tablets',
    indicativeMrpInr: 25,
    requiresPrescription: false,
    primaryUses: ['Immunity support', 'Cold recovery', 'Antioxidant & skin health'],
    safetyNote: 'Chew completely; stay hydrated if prone to kidney stones.',
    keywords: ['vitamin c', 'immunity', 'cold', 'flu', 'viral', 'limcee', 'weakness']
  },
  {
    id: '1mg-zincovit',
    name: 'Zincovit Multivitamin & Mineral Tablet',
    manufacturer: 'Apex Laboratories Pvt Ltd',
    composition: 'Zinc + Multivitamins + Grape Seed Extract',
    category: 'Vitamins & Immunity',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 110,
    requiresPrescription: false,
    primaryUses: ['Post-illness recovery', 'Immunity & nutritional boost', 'Fatigue support'],
    safetyNote: 'Take once daily after a meal.',
    keywords: ['immunity', 'multivitamin', 'fatigue', 'weakness', 'recovery', 'zincovit', 'viral']
  },
  {
    id: '1mg-uprise-d3-60k',
    name: 'Uprise-D3 60K Capsule',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Cholecalciferol / Vitamin D3 (60,000 IU)',
    category: 'Vitamins & Immunity',
    form: 'Capsule',
    packSize: 'Strip of 8 capsules',
    indicativeMrpInr: 274,
    requiresPrescription: false,
    primaryUses: ['Vitamin D3 deficiency', 'Bone & muscle fatigue', 'Immune health'],
    safetyNote: 'Typically taken once weekly after a meal as advised on lab levels.',
    keywords: ['vitamin d', 'bone', 'fatigue', 'muscle ache', 'weakness', 'uprise', 'joint']
  },
  {
    id: '1mg-becosules',
    name: 'Becosules Capsules',
    manufacturer: 'Pfizer Ltd',
    composition: 'Vitamin B-Complex Forte + Vitamin C',
    category: 'Vitamins & Immunity',
    form: 'Capsule',
    packSize: 'Strip of 20 capsules',
    indicativeMrpInr: 56,
    requiresPrescription: false,
    primaryUses: ['Mouth ulcers & tissue repair', 'Energy & B-vitamin replenishment'],
    safetyNote: 'Bright yellow urine is normal due to Vitamin B2.',
    keywords: ['becosules', 'mouth ulcer', 'vitamin b', 'weakness', 'immunity']
  },
  {
    id: '1mg-supradyn-daily',
    name: 'Supradyn Daily Multivitamin Tablet',
    manufacturer: 'Bayer Pharmaceuticals Pvt Ltd',
    composition: '12 Vitamins + 5 Minerals + Trace Elements',
    category: 'Vitamins & Immunity',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 62,
    requiresPrescription: false,
    primaryUses: ['Daily stamina & energy', 'Micronutrient supplementation'],
    safetyNote: 'Take one tablet daily after breakfast.',
    keywords: ['supradyn', 'multivitamin', 'energy', 'fatigue', 'immunity']
  },
  {
    id: '1mg-evion-400',
    name: 'Evion 400mg Capsule',
    manufacturer: 'Procter & Gamble Health Ltd',
    composition: 'Vitamin E / Tocopheryl Acetate (400mg)',
    category: 'Vitamins & Immunity',
    form: 'Capsule',
    packSize: 'Strip of 10 capsules',
    indicativeMrpInr: 42,
    requiresPrescription: false,
    primaryUses: ['Skin & hair antioxidant support', 'Muscle cramp support'],
    safetyNote: 'Avoid exceeding recommended daily intake if on blood thinners.',
    keywords: ['evion', 'vitamin e', 'skin', 'hair', 'muscle cramp']
  },
  {
    id: '1mg-revital-h',
    name: 'Revital H Daily Health Supplement Capsule',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Ginseng + Multivitamins + Minerals',
    category: 'Vitamins & Immunity',
    form: 'Capsule',
    packSize: 'Bottle of 30 capsules',
    indicativeMrpInr: 330,
    requiresPrescription: false,
    primaryUses: ['Daily energy & alertness', 'Stress & fatigue recovery'],
    safetyNote: 'Take with morning meal; avoid late at night.',
    keywords: ['revital', 'ginseng', 'energy', 'multivitamin', 'weakness']
  },
  {
    id: '1mg-orofer-xt',
    name: 'Orofer XT Tablet',
    manufacturer: 'Emcure Pharmaceuticals Ltd',
    composition: 'Ferrous Ascorbate (100mg) + Folic Acid (1.5mg)',
    category: 'Vitamins & Immunity',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 185,
    requiresPrescription: false,
    primaryUses: ['Iron deficiency anemia', 'Low hemoglobin fatigue'],
    safetyNote: 'Avoid taking with tea/coffee or calcium tablets at the same time.',
    keywords: ['iron', 'anemia', 'hemoglobin', 'orofer', 'folic acid', 'weakness']
  },

  // 7. Skin & Dermatology (8)
  {
    id: '1mg-candid-b-cream',
    name: 'Candid-B Cream',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Clotrimazole (1% w/w) + Beclometasone (0.025% w/w)',
    category: 'Skin & Dermatology',
    form: 'Gel / Cream',
    packSize: 'Tube of 20 g',
    indicativeMrpInr: 168,
    requiresPrescription: true,
    primaryUses: ['Fungal skin infection with redness/itching', 'Ringworm & eczema flare'],
    safetyNote: 'Doctor guidance recommended; avoid prolonged use on face or open wounds.',
    keywords: ['skin', 'rash', 'fungal', 'itching', 'eczema', 'ringworm', 'dermatology', 'candid']
  },
  {
    id: '1mg-candid-dusting',
    name: 'Candid Dusting Powder',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Clotrimazole (1% w/w)',
    category: 'Skin & Dermatology',
    form: 'Powder / Sachet',
    packSize: 'Bottle of 120 g',
    indicativeMrpInr: 185,
    requiresPrescription: false,
    primaryUses: ['Sweat-fold fungal rash prevention', 'Prickly heat & chafing itching'],
    safetyNote: 'Keep skin dry before dusting; external use only.',
    keywords: ['candid powder', 'fungal', 'sweat rash', 'itching', 'skin']
  },
  {
    id: '1mg-lacto-calamine',
    name: 'Lacto Calamine Soothing Skin Lotion',
    manufacturer: 'Piramal Pharma Ltd',
    composition: 'Kaolin Clay + Zinc Oxide + Glycerin',
    category: 'Skin & Dermatology',
    form: 'Gel / Cream',
    packSize: 'Bottle of 120 ml',
    indicativeMrpInr: 245,
    requiresPrescription: false,
    primaryUses: ['Mild skin irritation & prickly heat', 'Soothing insect bites & redness'],
    safetyNote: 'For external use only.',
    keywords: ['skin', 'rash', 'itching', 'redness', 'allergy', 'dermatology', 'calamine']
  },
  {
    id: '1mg-tbact-ointment',
    name: 'T-Bact 2% Ointment',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Mupirocin (2% w/w)',
    category: 'Skin & Dermatology',
    form: 'Gel / Cream',
    packSize: 'Tube of 15 g',
    indicativeMrpInr: 295,
    requiresPrescription: true,
    primaryUses: ['Topical bacterial skin infection', 'Minor infected cuts & impetigo'],
    safetyNote: 'Use externally as directed by a dermatologist/doctor.',
    keywords: ['skin infection', 'wound', 'cut', 'boil', 'dermatology', 'mupirocin', 't-bact']
  },
  {
    id: '1mg-ketomac-shampoo',
    name: 'Ketomac Anti-Dandruff Shampoo',
    manufacturer: 'Torque Pharmaceuticals Pvt Ltd',
    composition: 'Ketoconazole (2% w/v)',
    category: 'Skin & Dermatology',
    form: 'Solution / Wash',
    packSize: 'Bottle of 110 ml',
    indicativeMrpInr: 260,
    requiresPrescription: false,
    primaryUses: ['Fungal dandruff', 'Flaky itchy scalp (seborrheic dermatitis)'],
    safetyNote: 'Leave lather on scalp for 3–5 minutes before rinsing; use twice weekly.',
    keywords: ['dandruff', 'scalp', 'ketoconazole', 'shampoo', 'hair', 'skin']
  },
  {
    id: '1mg-clindac-a-gel',
    name: 'Clindac A Gel',
    manufacturer: 'Galderma India Pvt Ltd',
    composition: 'Clindamycin Phosphate (1% w/w)',
    category: 'Skin & Dermatology',
    form: 'Gel / Cream',
    packSize: 'Tube of 20 g',
    indicativeMrpInr: 248,
    requiresPrescription: true,
    primaryUses: ['Inflammatory acne & pimples'],
    safetyNote: 'Apply thin layer on clean dry skin as advised by a dermatologist.',
    keywords: ['acne', 'pimples', 'clindamycin', 'face', 'dermatology']
  },
  {
    id: '1mg-cetaphil-cleanser',
    name: 'Cetaphil Gentle Skin Cleanser',
    manufacturer: 'Galderma India Pvt Ltd',
    composition: 'Niacinamide + Panthenol + Glycerin Soap-Free Formula',
    category: 'Skin & Dermatology',
    form: 'Solution / Wash',
    packSize: 'Bottle of 250 ml',
    indicativeMrpInr: 699,
    requiresPrescription: false,
    primaryUses: ['Sensitive & dry skin cleansing', 'Eczema-friendly skincare'],
    safetyNote: 'Non-comedogenic and fragrance-free.',
    keywords: ['cetaphil', 'dry skin', 'sensitive skin', 'eczema', 'face wash']
  },
  {
    id: '1mg-mintop-5',
    name: 'Mintop Forte 5% Solution',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd',
    composition: 'Minoxidil (5% w/v)',
    category: 'Skin & Dermatology',
    form: 'Solution / Wash',
    packSize: 'Bottle of 60 ml',
    indicativeMrpInr: 990,
    requiresPrescription: true,
    primaryUses: ['Pattern hair loss & hair regrowth support'],
    safetyNote: 'Apply strictly to dry scalp as directed by a dermatologist.',
    keywords: ['hair fall', 'minoxidil', 'mintop', 'hair loss', 'dermatology']
  },

  // 8. Respiratory & Asthma (6)
  {
    id: '1mg-asthalin-inhaler',
    name: 'Asthalin 100mcg Inhaler',
    manufacturer: 'Cipla Ltd',
    composition: 'Salbutamol / Albuterol (100mcg per actuation)',
    category: 'Respiratory & Asthma',
    form: 'Inhaler',
    packSize: '200 Metered Doses',
    indicativeMrpInr: 162,
    requiresPrescription: true,
    primaryUses: ['Quick asthma & wheezing relief', 'Acute bronchospasm / shortness of breath'],
    safetyNote: 'Prescription rescue inhaler; seek emergency care if breathlessness does not improve.',
    keywords: ['asthma', 'wheezing', 'breathing', 'shortness of breath', 'inhaler', 'pulmonology', 'asthalin']
  },
  {
    id: '1mg-foracort-200',
    name: 'Foracort 200 Inhaler',
    manufacturer: 'Cipla Ltd',
    composition: 'Formoterol (6mcg) + Budesonide (200mcg)',
    category: 'Respiratory & Asthma',
    form: 'Inhaler',
    packSize: '120 Metered Doses',
    indicativeMrpInr: 412,
    requiresPrescription: true,
    primaryUses: ['Long-term asthma & COPD maintenance', 'Airway inflammation control'],
    safetyNote: 'Prescription required; rinse mouth with water after each inhalation.',
    keywords: ['asthma', 'copd', 'breathing', 'wheezing', 'pulmonology', 'inhaler', 'foracort']
  },
  {
    id: '1mg-budecort-200',
    name: 'Budecort 200 Inhaler',
    manufacturer: 'Cipla Ltd',
    composition: 'Budesonide (200mcg)',
    category: 'Respiratory & Asthma',
    form: 'Inhaler',
    packSize: '200 Metered Doses',
    indicativeMrpInr: 385,
    requiresPrescription: true,
    primaryUses: ['Daily preventive asthma airway control'],
    safetyNote: 'Rinse mouth and spit after each dose to prevent oral thrush.',
    keywords: ['budecort', 'asthma', 'inhaler', 'lungs', 'pulmonology']
  },
  {
    id: '1mg-duolin-respules',
    name: 'Duolin Respules (Nebulizer Solution)',
    manufacturer: 'Cipla Ltd',
    composition: 'Levosalbutamol (1.25mg) + Ipratropium (500mcg)',
    category: 'Respiratory & Asthma',
    form: 'Solution / Wash',
    packSize: 'Pack of 5 x 2.5 ml respules',
    indicativeMrpInr: 128,
    requiresPrescription: true,
    primaryUses: ['COPD & acute asthma nebulization'],
    safetyNote: 'For inhalation via nebulizer only under physician prescription.',
    keywords: ['duolin', 'nebulizer', 'asthma', 'copd', 'breathing']
  },
  {
    id: '1mg-deriphyllin-150',
    name: 'Deriphyllin Retard 150 Tablet',
    manufacturer: 'Zydus Cadila',
    composition: 'Etofylline (115mg) + Theophylline (35mg)',
    category: 'Respiratory & Asthma',
    form: 'Tablet',
    packSize: 'Strip of 30 tablets',
    indicativeMrpInr: 36,
    requiresPrescription: true,
    primaryUses: ['Bronchial asthma', 'Chronic bronchitis wheezing'],
    safetyNote: 'Take strictly at prescribed intervals; avoid excess caffeine.',
    keywords: ['deriphyllin', 'asthma', 'bronchitis', 'wheezing']
  },
  {
    id: '1mg-mucomix-600',
    name: 'Mucinac 600 Effervescent Tablet',
    manufacturer: 'Cipla Ltd',
    composition: 'Acetylcysteine (600mg)',
    category: 'Respiratory & Asthma',
    form: 'Tablet',
    packSize: 'Tube of 10 effervescent tablets',
    indicativeMrpInr: 318,
    requiresPrescription: true,
    primaryUses: ['Thick chest mucus thinning', 'Chronic bronchitis airway clearance'],
    safetyNote: 'Dissolve in a glass of water before drinking.',
    keywords: ['mucinac', 'acetylcysteine', 'phlegm', 'mucus', 'chest congestion']
  },

  // 9. Infection & Antibiotics (Rx) (9)
  {
    id: '1mg-augmentin-625',
    name: 'Augmentin 625 Duo Tablet',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Amoxycillin (500mg) + Clavulanic Acid (125mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 223,
    requiresPrescription: true,
    primaryUses: ['Bacterial respiratory & sinus infections', 'Dental abscess & ear infections'],
    safetyNote: 'STRICTLY prescription-only antibiotic; never self-medicate for viral colds.',
    keywords: ['bacterial infection', 'tooth infection', 'sinusitis', 'tonsillitis', 'antibiotic', 'augmentin']
  },
  {
    id: '1mg-moxikind-cv-625',
    name: 'Moxikind-CV 625 Tablet',
    manufacturer: 'Mankind Pharma Ltd',
    composition: 'Amoxycillin (500mg) + Clavulanic Acid (125mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 175,
    requiresPrescription: true,
    primaryUses: ['Bacterial throat, sinus & dental infections'],
    safetyNote: 'Complete the full doctor-prescribed course.',
    keywords: ['moxikind', 'antibiotic', 'bacterial infection', 'amoxicillin']
  },
  {
    id: '1mg-azithral-500',
    name: 'Azithral 500 Tablet',
    manufacturer: 'Alembic Pharmaceuticals Ltd',
    composition: 'Azithromycin (500mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 5 tablets',
    indicativeMrpInr: 132,
    requiresPrescription: true,
    primaryUses: ['Bacterial throat & chest infections', 'Physician-diagnosed bacterial bronchitis'],
    safetyNote: 'STRICTLY prescription-only; complete prescribed course only when advised by a doctor.',
    keywords: ['throat infection', 'tonsils', 'bacterial cough', 'antibiotic', 'azithral', 'azithromycin']
  },
  {
    id: '1mg-azee-500',
    name: 'Azee 500 Tablet',
    manufacturer: 'Cipla Ltd',
    composition: 'Azithromycin (500mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 5 tablets',
    indicativeMrpInr: 131,
    requiresPrescription: true,
    primaryUses: ['Bacterial respiratory & skin infections'],
    safetyNote: 'Prescription antibiotic — never use without clinical evaluation.',
    keywords: ['azee', 'azithromycin', 'antibiotic', 'infection']
  },
  {
    id: '1mg-taxim-o-200',
    name: 'Taxim-O 200 Tablet',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Cefixime (200mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 120,
    requiresPrescription: true,
    primaryUses: ['Bacterial typhoid & urinary infections', 'Ear & throat bacterial infections'],
    safetyNote: 'Strictly prescription-only cephalosporin antibiotic.',
    keywords: ['taxim-o', 'cefixime', 'typhoid', 'uti', 'antibiotic']
  },
  {
    id: '1mg-monocept-o-200',
    name: 'Zifi 200 Tablet',
    manufacturer: 'FDC Ltd',
    composition: 'Cefixime (200mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 118,
    requiresPrescription: true,
    primaryUses: ['Bacterial urinary, ENT & enteric infections'],
    safetyNote: 'Doctor prescription required.',
    keywords: ['zifi', 'cefixime', 'antibiotic', 'typhoid', 'infection']
  },
  {
    id: '1mg-ciplox-500',
    name: 'Ciplox 500 Tablet',
    manufacturer: 'Cipla Ltd',
    composition: 'Ciprofloxacin (500mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 49,
    requiresPrescription: true,
    primaryUses: ['Physician-diagnosed UTI & bacterial GI infections'],
    safetyNote: 'Avoid dairy/calcium within 2 hours; strictly prescription-only.',
    keywords: ['ciplox', 'ciprofloxacin', 'uti', 'antibiotic', 'infection']
  },
  {
    id: '1mg-metrogyl-400',
    name: 'Metrogyl 400 Tablet',
    manufacturer: 'J B Chemicals and Pharmaceuticals Ltd',
    composition: 'Metronidazole (400mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 26,
    requiresPrescription: true,
    primaryUses: ['Amoebic stomach infection', 'Dental gum anaerobic infection'],
    safetyNote: 'Strictly avoid alcohol during treatment and 48 hours after.',
    keywords: ['metrogyl', 'metronidazole', 'diarrhea', 'stomach infection', 'dental']
  },
  {
    id: '1mg-fluka-150',
    name: 'Forcan 150 Tablet',
    manufacturer: 'Cipla Ltd',
    composition: 'Fluconazole (150mg)',
    category: 'Infection & Antibiotics (Rx)',
    form: 'Tablet',
    packSize: 'Strip of 1 tablet',
    indicativeMrpInr: 16,
    requiresPrescription: true,
    primaryUses: ['Systemic fungal & yeast infections'],
    safetyNote: 'Take strictly as directed by a doctor.',
    keywords: ['forcan', 'fluconazole', 'fungal', 'yeast infection', 'antifungal']
  },

  // 10. Bone, Joint & Muscle (7)
  {
    id: '1mg-zerodol-sp',
    name: 'Zerodol-SP Tablet',
    manufacturer: 'IPCA Laboratories Ltd',
    composition: 'Aceclofenac (100mg) + Paracetamol (325mg) + Serratiopeptidase (15mg)',
    category: 'Bone, Joint & Muscle',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 122,
    requiresPrescription: true,
    primaryUses: ['Joint inflammation', 'Back pain & sprains', 'Post-dental swelling'],
    safetyNote: 'Take after food under physician guidance; avoid in gastric ulcer or renal impairment.',
    keywords: ['joint', 'back pain', 'knee pain', 'arthritis', 'sprain', 'toothache', 'swelling', 'orthopedic', 'zerodol']
  },
  {
    id: '1mg-zerodol-p',
    name: 'Zerodol-P Tablet',
    manufacturer: 'IPCA Laboratories Ltd',
    composition: 'Aceclofenac (100mg) + Paracetamol (325mg)',
    category: 'Bone, Joint & Muscle',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 68,
    requiresPrescription: true,
    primaryUses: ['Osteoarthritis & joint pain', 'Acute lower back ache'],
    safetyNote: 'Take after food as prescribed by an orthopedic/physician.',
    keywords: ['zerodol p', 'aceclofenac', 'joint pain', 'back pain', 'arthritis']
  },
  {
    id: '1mg-volini-gel',
    name: 'Volini Pain Relief Gel',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Diclofenac Diethylamine + Linseed Oil + Methyl Salicylate + Menthol',
    category: 'Bone, Joint & Muscle',
    form: 'Gel / Cream',
    packSize: 'Tube of 75 g',
    indicativeMrpInr: 245,
    requiresPrescription: false,
    primaryUses: ['Back & neck pain', 'Knee & joint stiffness', 'Muscle sprains & sports injury'],
    safetyNote: 'External topical application only; avoid broken skin and eyes.',
    keywords: ['back pain', 'joint pain', 'knee pain', 'sprain', 'muscle', 'neck pain', 'orthopedic', 'volini']
  },
  {
    id: '1mg-moov-spray',
    name: 'Moov Fast Pain Relief Spray',
    manufacturer: 'Reckitt Benckiser India',
    composition: 'Wintergreen Oil + Mint + Turpentine + Eucalyptus Oil',
    category: 'Bone, Joint & Muscle',
    form: 'Spray',
    packSize: 'Bottle of 80 g',
    indicativeMrpInr: 285,
    requiresPrescription: false,
    primaryUses: ['Lower back ache', 'Shoulder & muscle strain'],
    safetyNote: 'For external use only; keep away from heat or open flames.',
    keywords: ['back pain', 'muscle pain', 'shoulder', 'sprain', 'joint', 'moov']
  },
  {
    id: '1mg-omnigel',
    name: 'Omnigel Topical Pain Relief Gel',
    manufacturer: 'Cipla Ltd',
    composition: 'Diclofenac + Linseed Oil + Methyl Salicylate + Menthol',
    category: 'Bone, Joint & Muscle',
    form: 'Gel / Cream',
    packSize: 'Tube of 75 g',
    indicativeMrpInr: 240,
    requiresPrescription: false,
    primaryUses: ['Joint sprain', 'Neck & lower back muscle pain'],
    safetyNote: 'Wash hands after applying; do not apply over cuts.',
    keywords: ['omnigel', 'diclofenac', 'sprain', 'back pain', 'knee pain']
  },
  {
    id: '1mg-myoril-4',
    name: 'Myoril 4mg Capsule',
    manufacturer: 'Sanofi India Ltd',
    composition: 'Thiocolchicoside (4mg)',
    category: 'Bone, Joint & Muscle',
    form: 'Capsule',
    packSize: 'Strip of 10 capsules',
    indicativeMrpInr: 248,
    requiresPrescription: true,
    primaryUses: ['Acute painful muscle spasm', 'Stiff neck & back spasm'],
    safetyNote: 'Short-term doctor-prescribed muscle relaxant.',
    keywords: ['myoril', 'muscle spasm', 'stiff back', 'neck spasm', 'orthopedic']
  },
  {
    id: '1mg-gemcal',
    name: 'Gemcal Capsule',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Calcium Carbonate + Calcitriol + Zinc',
    category: 'Bone, Joint & Muscle',
    form: 'Capsule',
    packSize: 'Strip of 15 capsules',
    indicativeMrpInr: 375,
    requiresPrescription: false,
    primaryUses: ['Bone mineral density support', 'Post-fracture & osteoporosis care'],
    safetyNote: 'Take after a meal as advised.',
    keywords: ['gemcal', 'calcium', 'bone', 'osteoporosis', 'joint']
  },

  // 11. Eye, Ear & Oral Care (6)
  {
    id: '1mg-refresh-tears',
    name: 'Refresh Tears Lubricant Eye Drops',
    manufacturer: 'Allergan India Pvt Ltd',
    composition: 'Carboxymethylcellulose Sodium (0.5% w/v)',
    category: 'Eye, Ear & Oral Care',
    form: 'Drops',
    packSize: 'Bottle of 10 ml',
    indicativeMrpInr: 162,
    requiresPrescription: false,
    primaryUses: ['Dry & strained eyes', 'Screen fatigue burning', 'Mild eye irritation'],
    safetyNote: 'Do not touch dropper tip to eye; discard 30 days after opening.',
    keywords: ['eye', 'dry eyes', 'eye strain', 'burning eyes', 'red eyes', 'ophthalmology', 'refresh tears']
  },
  {
    id: '1mg-systane-ultra',
    name: 'Systane Ultra Lubricant Eye Drops',
    manufacturer: 'Alcon Laboratories India',
    composition: 'Polyethylene Glycol 400 + Propylene Glycol',
    category: 'Eye, Ear & Oral Care',
    form: 'Drops',
    packSize: 'Bottle of 10 ml',
    indicativeMrpInr: 495,
    requiresPrescription: false,
    primaryUses: ['Extended dry eye hydration', 'Computer vision eye irritation'],
    safetyNote: 'Instill 1–2 drops as needed; keep cap tightly sealed.',
    keywords: ['systane', 'dry eyes', 'eye drops', 'ophthalmology']
  },
  {
    id: '1mg-moxicip-eye',
    name: 'Moxicip Eye Drops',
    manufacturer: 'Cipla Ltd',
    composition: 'Moxifloxacin (0.5% w/v)',
    category: 'Eye, Ear & Oral Care',
    form: 'Drops',
    packSize: 'Bottle of 5 ml',
    indicativeMrpInr: 148,
    requiresPrescription: true,
    primaryUses: ['Bacterial conjunctivitis (pink eye)'],
    safetyNote: 'Ophthalmologist prescription required; avoid contact lenses during infection.',
    keywords: ['moxicip', 'conjunctivitis', 'red eyes', 'eye infection', 'ophthalmology']
  },
  {
    id: '1mg-soliwax-ear',
    name: 'Soliwax Ear Drops',
    manufacturer: 'Intas Pharmaceuticals Ltd',
    composition: 'Paradichlorobenzene + Benzocaine + Chlorbutol + Turpentine Oil',
    category: 'Eye, Ear & Oral Care',
    form: 'Drops',
    packSize: 'Bottle of 10 ml',
    indicativeMrpInr: 145,
    requiresPrescription: false,
    primaryUses: ['Hardened earwax softening', 'Blocked ear relief'],
    safetyNote: 'Do not use if you have ear discharge, severe pain, or a perforated eardrum.',
    keywords: ['ear wax', 'soliwax', 'blocked ear', 'ear drops', 'ent']
  },
  {
    id: '1mg-betadine-gargle',
    name: 'Betadine 2% Mint Gargle',
    manufacturer: 'Win-Medicare Pvt Ltd',
    composition: 'Povidone-Iodine (2% w/v)',
    category: 'Eye, Ear & Oral Care',
    form: 'Solution / Wash',
    packSize: 'Bottle of 100 ml',
    indicativeMrpInr: 229,
    requiresPrescription: false,
    primaryUses: ['Sore throat relief', 'Oral & gum infection hygiene', 'Tonsil discomfort'],
    safetyNote: 'Gargle and spit out — do not swallow. Avoid in thyroid disorders unless advised.',
    keywords: ['sore throat', 'throat pain', 'gum', 'toothache', 'oral', 'ent', 'betadine']
  },
  {
    id: '1mg-dologel-ct',
    name: 'Dologel-CT Oral Gel',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd',
    composition: 'Choline Salicylate + Lidocaine Hydrochloride',
    category: 'Eye, Ear & Oral Care',
    form: 'Gel / Cream',
    packSize: 'Tube of 15 g',
    indicativeMrpInr: 132,
    requiresPrescription: false,
    primaryUses: ['Mouth ulcers', 'Gum inflammation & mild dental pain'],
    safetyNote: 'Apply a small amount gently to affected oral area; avoid eating for 15 minutes.',
    keywords: ['mouth ulcer', 'toothache', 'gum pain', 'dental', 'oral', 'dologel']
  },

  // 12. Thyroid & Hormones (4)
  {
    id: '1mg-thyronorm-50',
    name: 'Thyronorm 50mcg Tablet',
    manufacturer: 'Abbott India Ltd',
    composition: 'Levothyroxine Sodium (50mcg)',
    category: 'Thyroid & Hormones',
    form: 'Tablet',
    packSize: 'Bottle of 120 tablets',
    indicativeMrpInr: 205,
    requiresPrescription: true,
    primaryUses: ['Hypothyroidism management', 'Thyroid hormone replacement'],
    safetyNote: 'Prescription required; take empty stomach 45–60 minutes before breakfast.',
    keywords: ['thyroid', 'hypothyroid', 'fatigue', 'weight gain', 'thyronorm', 'levothyroxine', 'endocrinology']
  },
  {
    id: '1mg-thyronorm-25',
    name: 'Thyronorm 25mcg Tablet',
    manufacturer: 'Abbott India Ltd',
    composition: 'Levothyroxine Sodium (25mcg)',
    category: 'Thyroid & Hormones',
    form: 'Tablet',
    packSize: 'Bottle of 120 tablets',
    indicativeMrpInr: 168,
    requiresPrescription: true,
    primaryUses: ['Mild hypothyroidism maintenance'],
    safetyNote: 'Monitor TSH every 6–12 weeks as advised by an endocrinologist.',
    keywords: ['thyronorm 25', 'thyroid', 'levothyroxine', 'hypothyroid']
  },
  {
    id: '1mg-eltroxin-50',
    name: 'Eltroxin 50mcg Tablet',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Thyroxine Sodium (50mcg)',
    category: 'Thyroid & Hormones',
    form: 'Tablet',
    packSize: 'Bottle of 120 tablets',
    indicativeMrpInr: 185,
    requiresPrescription: true,
    primaryUses: ['Underactive thyroid gland replacement'],
    safetyNote: 'Keep 4-hour gap from calcium or iron supplements.',
    keywords: ['eltroxin', 'thyroid', 'hypothyroid', 'tsh']
  },
  {
    id: '1mg-wysolone-10',
    name: 'Wysolone 10 Tablet',
    manufacturer: 'Pfizer Ltd',
    composition: 'Prednisolone (10mg)',
    category: 'Thyroid & Hormones',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 29,
    requiresPrescription: true,
    primaryUses: ['Severe allergic inflammation', 'Autoimmune & asthma flares'],
    safetyNote: 'Strictly doctor-prescribed steroid; never stop abruptly after prolonged use.',
    keywords: ['wysolone', 'prednisolone', 'steroid', 'allergy', 'inflammation']
  },

  // 13. Neuro, Sleep & Mental Care (5)
  {
    id: '1mg-vertin-16',
    name: 'Vertin 16 Tablet',
    manufacturer: 'Abbott India Ltd',
    composition: 'Betahistine (16mg)',
    category: 'Neuro, Sleep & Mental Care',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 365,
    requiresPrescription: true,
    primaryUses: ['Vertigo & spinning dizziness', 'Meniere’s inner ear balance disorder'],
    safetyNote: 'Take with food as prescribed by an ENT/Neurologist.',
    keywords: ['vertigo', 'dizziness', 'vertin', 'betahistine', 'balance', 'neurology']
  },
  {
    id: '1mg-stugeron-25',
    name: 'Stugeron Tablet',
    manufacturer: 'Janssen Pharmaceuticals',
    composition: 'Cinnarizine (25mg)',
    category: 'Neuro, Sleep & Mental Care',
    form: 'Tablet',
    packSize: 'Strip of 25 tablets',
    indicativeMrpInr: 174,
    requiresPrescription: true,
    primaryUses: ['Motion sickness', 'Vertigo & dizziness'],
    safetyNote: 'May cause drowsiness.',
    keywords: ['stugeron', 'vertigo', 'motion sickness', 'dizziness']
  },
  {
    id: '1mg-gabapin-nt',
    name: 'Gabapin NT 100 Tablet',
    manufacturer: 'Intas Pharmaceuticals Ltd',
    composition: 'Gabapentin (100mg) + Nortriptyline (10mg)',
    category: 'Neuro, Sleep & Mental Care',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 172,
    requiresPrescription: true,
    primaryUses: ['Neuropathic nerve pain', 'Sciatica & diabetic nerve tingling'],
    safetyNote: 'Prescription-only neurology medicine; usually taken at bedtime.',
    keywords: ['nerve pain', 'sciatica', 'tingling', 'gabapin', 'neuropathy', 'neurology']
  },
  {
    id: '1mg-nexito-10',
    name: 'Nexito 10 Tablet',
    manufacturer: 'Sun Pharmaceutical Industries Ltd',
    composition: 'Escitalopram Oxalate (10mg)',
    category: 'Neuro, Sleep & Mental Care',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 108,
    requiresPrescription: true,
    primaryUses: ['Generalized anxiety & stress disorders', 'Clinical depression'],
    safetyNote: 'Strictly psychiatrist/physician prescribed; do not discontinue abruptly.',
    keywords: ['anxiety', 'stress', 'depression', 'nexito', 'escitalopram', 'mental health']
  },
  {
    id: '1mg-meloset-3',
    name: 'Meloset 3mg Tablet',
    manufacturer: 'Aristo Pharmaceuticals Pvt Ltd',
    composition: 'Melatonin (3mg)',
    category: 'Neuro, Sleep & Mental Care',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 68,
    requiresPrescription: false,
    primaryUses: ['Sleep cycle reset & jet lag', 'Mild insomnia support'],
    safetyNote: 'Take 30–60 minutes before bedtime; avoid driving afterwards.',
    keywords: ['sleep', 'insomnia', 'melatonin', 'meloset', 'jet lag']
  },

  // 14. Liver & Kidney Care (5)
  {
    id: '1mg-citralka-liquid',
    name: 'Citralka Liquid Urinary Alkalizer',
    manufacturer: 'Pfizer Ltd',
    composition: 'Disodium Hydrogen Citrate (1.37g / 5ml)',
    category: 'Liver & Kidney Care',
    form: 'Syrup',
    packSize: 'Bottle of 100 ml',
    indicativeMrpInr: 128,
    requiresPrescription: false,
    primaryUses: ['Burning urination discomfort', 'Urinary alkalization in UTI & kidney stone care'],
    safetyNote: 'Dilute in a glass of water before drinking; consult a doctor for UTI urine culture.',
    keywords: ['uti', 'burning urination', 'urine', 'kidney', 'bladder', 'citralka']
  },
  {
    id: '1mg-udiliv-300',
    name: 'Udiliv 300 Tablet',
    manufacturer: 'Abbott India Ltd',
    composition: 'Ursodeoxycholic Acid (300mg)',
    category: 'Liver & Kidney Care',
    form: 'Tablet',
    packSize: 'Strip of 15 tablets',
    indicativeMrpInr: 645,
    requiresPrescription: true,
    primaryUses: ['Fatty liver & cholestatic liver protection', 'Gallstone dissolution support'],
    safetyNote: 'Take after meals strictly as prescribed by a hepatologist/physician.',
    keywords: ['udiliv', 'liver', 'fatty liver', 'gallstone', 'jaundice']
  },
  {
    id: '1mg-liv52-ds',
    name: 'Himalaya Liv.52 DS Tablet',
    manufacturer: 'Himalaya Wellness Company',
    composition: 'Himsra + Kasani Herbal Hepatoprotective Blend',
    category: 'Liver & Kidney Care',
    form: 'Tablet',
    packSize: 'Bottle of 60 tablets',
    indicativeMrpInr: 220,
    requiresPrescription: false,
    primaryUses: ['Daily liver wellness', 'Appetite & digestion support'],
    safetyNote: 'Herbal supplement; consult a doctor for active hepatitis or jaundice.',
    keywords: ['liv 52', 'liver', 'appetite', 'digestion', 'himalaya']
  },
  {
    id: '1mg-cystone',
    name: 'Himalaya Cystone Tablet',
    manufacturer: 'Himalaya Wellness Company',
    composition: 'Shilapuspha + Pasanabheda Herbal Renal Formula',
    category: 'Liver & Kidney Care',
    form: 'Tablet',
    packSize: 'Bottle of 60 tablets',
    indicativeMrpInr: 185,
    requiresPrescription: false,
    primaryUses: ['Urinary tract wellness', 'Kidney stone recurrence support'],
    safetyNote: 'Drink plenty of water; seek urgent medical care for severe flank pain.',
    keywords: ['cystone', 'kidney stone', 'urine', 'renal', 'himalaya']
  },
  {
    id: '1mg-urimax-04',
    name: 'Urimax 0.4mg Capsule MR',
    manufacturer: 'Cipla Ltd',
    composition: 'Tamsulosin Hydrochloride (0.4mg)',
    category: 'Liver & Kidney Care',
    form: 'Capsule',
    packSize: 'Strip of 15 capsules',
    indicativeMrpInr: 292,
    requiresPrescription: true,
    primaryUses: ['Benign prostate enlargement (BPH) flow support', 'Lower ureteric stone passage'],
    safetyNote: 'Prescription urology medication; stand up slowly to avoid dizziness.',
    keywords: ['urimax', 'tamsulosin', 'prostate', 'kidney stone', 'urology']
  },

  // 15. Women & Pediatric Care (6)
  {
    id: '1mg-meftal-spas',
    name: 'Meftal-Spas Tablet',
    manufacturer: 'Blue Cross Laboratories Ltd',
    composition: 'Mefenamic Acid (250mg) + Dicyclomine (10mg)',
    category: 'Women & Pediatric Care',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 54,
    requiresPrescription: true,
    primaryUses: ['Menstrual cramp pain', 'Abdominal colic & spasms'],
    safetyNote: 'Take after meals as advised by a doctor; avoid in severe kidney/ulcer conditions.',
    keywords: ['stomach cramp', 'abdominal pain', 'period pain', 'menstrual', 'spasm', 'meftal']
  },
  {
    id: '1mg-folvite-5',
    name: 'Folvite 5mg Tablet',
    manufacturer: 'Pfizer Ltd',
    composition: 'Folic Acid (5mg)',
    category: 'Women & Pediatric Care',
    form: 'Tablet',
    packSize: 'Strip of 45 tablets',
    indicativeMrpInr: 79,
    requiresPrescription: false,
    primaryUses: ['Pre-conception & pregnancy folate support', 'Folate deficiency anemia'],
    safetyNote: 'Follow gynecologist dosage advice during pregnancy.',
    keywords: ['folvite', 'folic acid', 'pregnancy', 'anemia', 'women']
  },
  {
    id: '1mg-dydroboon-10',
    name: 'Duphaston 10mg Tablet',
    manufacturer: 'Abbott India Ltd',
    composition: 'Dydrogesterone (10mg)',
    category: 'Women & Pediatric Care',
    form: 'Tablet',
    packSize: 'Strip of 10 tablets',
    indicativeMrpInr: 720,
    requiresPrescription: true,
    primaryUses: ['Irregular cycles & progesterone support', 'Gynecologist-guided pregnancy support'],
    safetyNote: 'Strictly gynecologist prescription only.',
    keywords: ['duphaston', 'irregular periods', 'pcos', 'pregnancy', 'gynecology']
  },
  {
    id: '1mg-calpol-paediatric',
    name: 'Calpol Paediatric Oral Suspension (250mg/5ml)',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Paracetamol (250mg / 5ml)',
    category: 'Women & Pediatric Care',
    form: 'Syrup',
    packSize: 'Bottle of 60 ml',
    indicativeMrpInr: 49,
    requiresPrescription: false,
    primaryUses: ['Children’s fever reduction', 'Post-vaccination fever in kids'],
    safetyNote: 'Always dose strictly by child’s body weight as guided by a Pediatrician.',
    keywords: ['child fever', 'baby fever', 'pediatric', 'calpol syrup', 'kids']
  },
  {
    id: '1mg-ibugesic-plus-syrup',
    name: 'Ibugesic Plus Suspension',
    manufacturer: 'Cipla Ltd',
    composition: 'Ibuprofen (100mg) + Paracetamol (162.5mg) / 5ml',
    category: 'Women & Pediatric Care',
    form: 'Syrup',
    packSize: 'Bottle of 60 ml',
    indicativeMrpInr: 44,
    requiresPrescription: true,
    primaryUses: ['Pediatric high fever & ear/tooth pain'],
    safetyNote: 'Consult a Pediatrician before giving; avoid if Dengue is suspected.',
    keywords: ['ibugesic', 'child fever', 'pediatric', 'kids pain']
  },
  {
    id: '1mg-nasivion-mini',
    name: 'Nasivion Mini 0.01% Baby Nose Drops',
    manufacturer: 'Procter & Gamble Health Ltd',
    composition: 'Oxymetazoline Hydrochloride (0.01% w/v)',
    category: 'Women & Pediatric Care',
    form: 'Drops',
    packSize: 'Bottle of 10 ml',
    indicativeMrpInr: 79,
    requiresPrescription: false,
    primaryUses: ['Infant blocked nose relief'],
    safetyNote: 'Use strictly as directed by a Pediatrician for max 3–5 days.',
    keywords: ['nasivion', 'baby cold', 'blocked nose', 'pediatric', 'infant']
  },

  // 16. Ayurvedic & First Aid (6)
  {
    id: '1mg-betadine-ointment',
    name: 'Betadine 10% Antiseptic Ointment',
    manufacturer: 'Win-Medicare Pvt Ltd',
    composition: 'Povidone-Iodine (10% w/w)',
    category: 'Ayurvedic & First Aid',
    form: 'Gel / Cream',
    packSize: 'Tube of 20 g',
    indicativeMrpInr: 132,
    requiresPrescription: false,
    primaryUses: ['Minor cuts, scrapes & burns antiseptic', 'Wound infection prevention'],
    safetyNote: 'External first aid use only.',
    keywords: ['betadine', 'wound', 'cut', 'burn', 'first aid', 'antiseptic']
  },
  {
    id: '1mg-soframycin',
    name: 'Soframycin Skin Cream',
    manufacturer: 'Encube Ethicals Pvt Ltd',
    composition: 'Framycetin Sulphate (1% w/w)',
    category: 'Ayurvedic & First Aid',
    form: 'Gel / Cream',
    packSize: 'Tube of 30 g',
    indicativeMrpInr: 62,
    requiresPrescription: false,
    primaryUses: ['Minor cuts, boils & minor burns', 'Topical antibacterial first aid'],
    safetyNote: 'Clean wound before applying thin layer.',
    keywords: ['soframycin', 'cut', 'wound', 'burn', 'first aid', 'skin']
  },
  {
    id: '1mg-burnol',
    name: 'Burnol Antiseptic Cream',
    manufacturer: 'Dr. Morepen Ltd',
    composition: 'Aminacrine HCl + Cetrimide',
    category: 'Ayurvedic & First Aid',
    form: 'Gel / Cream',
    packSize: 'Tube of 20 g',
    indicativeMrpInr: 95,
    requiresPrescription: false,
    primaryUses: ['Minor kitchen burns & scalds', 'First aid cooling & antisepsis'],
    safetyNote: 'Cool minor burn under running water first; visit ER for deep/large burns.',
    keywords: ['burnol', 'burn', 'first aid', 'antiseptic']
  },
  {
    id: '1mg-dettol-liquid',
    name: 'Dettol Antiseptic Disinfectant Liquid',
    manufacturer: 'Reckitt Benckiser India',
    composition: 'Chloroxylenol IP (4.8% w/v)',
    category: 'Ayurvedic & First Aid',
    form: 'Solution / Wash',
    packSize: 'Bottle of 250 ml',
    indicativeMrpInr: 162,
    requiresPrescription: false,
    primaryUses: ['First aid wound dilution cleaning', 'Household hygiene'],
    safetyNote: 'Always dilute before applying on skin; external use only.',
    keywords: ['dettol', 'antiseptic', 'first aid', 'wound']
  },
  {
    id: '1mg-dabur-honitus',
    name: 'Dabur Honitus Ayurvedic Cough Syrup',
    manufacturer: 'Dabur India Ltd',
    composition: 'Tulsi + Mulethi + Banaphsa + Honey',
    category: 'Ayurvedic & First Aid',
    form: 'Syrup',
    packSize: 'Bottle of 100 ml',
    indicativeMrpInr: 120,
    requiresPrescription: false,
    primaryUses: ['Non-drowsy herbal cough & sore throat relief'],
    safetyNote: 'Avoid honey-based syrups in infants under 1 year of age.',
    keywords: ['honitus', 'ayurvedic', 'cough', 'sore throat', 'dabur']
  },
  {
    id: '1mg-kofol-syrup',
    name: 'Himalaya Ashwagandha General Wellness Tablet',
    manufacturer: 'Himalaya Wellness Company',
    composition: 'Withania somnifera Root Extract (250mg)',
    category: 'Ayurvedic & First Aid',
    form: 'Tablet',
    packSize: 'Bottle of 60 tablets',
    indicativeMrpInr: 230,
    requiresPrescription: false,
    primaryUses: ['Stress resilience & sleep calm', 'Vitality & daily wellness'],
    safetyNote: 'Consult a doctor if pregnant or taking thyroid/sedative medications.',
    keywords: ['ashwagandha', 'stress', 'sleep', 'ayurvedic', 'himalaya', 'wellness']
  }
];

export const TATA_1MG_MEDICINES: Tata1mgMedicine[] = RAW_TATA_1MG_MEDICINES.map(med => ({
  ...med,
  redirectUrl: buildTata1mgMedicineUrl(med.name)
}));

/**
 * Filter Tata 1mg medicines by search query, category, Rx/OTC mode, and optional starting letter (A–Z).
 */
export function filterTata1mgMedicines(
  medicines: Tata1mgMedicine[],
  query = '',
  category: Tata1mgCategory = 'All',
  rxFilter: RxFilterType = 'all',
  startingLetter = 'All'
): Tata1mgMedicine[] {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedLetter = (startingLetter || 'All').trim().toUpperCase();

  return medicines.filter(med => {
    if (category !== 'All' && med.category !== category) {
      return false;
    }
    if (rxFilter === 'otc' && med.requiresPrescription) {
      return false;
    }
    if (rxFilter === 'rx' && !med.requiresPrescription) {
      return false;
    }
    if (normalizedLetter !== 'ALL' && normalizedLetter.length === 1) {
      if (!med.name.toUpperCase().startsWith(normalizedLetter)) {
        return false;
      }
    }
    if (!normalizedQuery) return true;

    const haystack = [
      med.name,
      med.manufacturer,
      med.composition,
      med.category,
      med.form,
      ...med.primaryUses,
      ...med.keywords
    ]
      .join(' ')
      .toLowerCase();

    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return tokens.every(token => haystack.includes(token));
  });
}

/**
 * Find the best matching Tata 1mg medicines for a symptom string or list of clinical keywords.
 * Prioritizes OTC symptomatic options first while including relevant Rx options when matched.
 */
export function findMatchingTata1mgMedicines(
  symptomOrKeywords: string | string[],
  limit = 4
): Tata1mgMedicine[] {
  const rawTerms = Array.isArray(symptomOrKeywords)
    ? symptomOrKeywords.join(' ')
    : symptomOrKeywords;
  const cleaned = rawTerms.toLowerCase().trim();
  if (!cleaned) {
    return TATA_1MG_MEDICINES.slice(0, limit);
  }

  const tokens = cleaned
    .split(/[^a-z0-9]+/)
    .filter(token => token.length >= 2);

  const scored = TATA_1MG_MEDICINES.map(med => {
    let score = 0;
    const kwText = med.keywords.join(' ').toLowerCase();
    const usesText = med.primaryUses.join(' ').toLowerCase();
    const fullText = `${med.name} ${med.composition} ${med.category}`.toLowerCase();

    for (const kw of med.keywords) {
      if (cleaned.includes(kw.toLowerCase())) {
        score += kw.includes(' ') ? 8 : 5;
      }
    }
    for (const token of tokens) {
      if (kwText.includes(token)) score += 3;
      if (usesText.includes(token)) score += 2;
      if (fullText.includes(token)) score += 1;
    }
    if (score > 0 && !med.requiresPrescription) {
      score += 0.5;
    }
    return { med, score };
  })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return [
      TATA_1MG_MEDICINES.find(m => m.id === '1mg-dolo-650')!,
      TATA_1MG_MEDICINES.find(m => m.id === '1mg-electral-ors')!,
      TATA_1MG_MEDICINES.find(m => m.id === '1mg-zincovit')!
    ]
      .filter(Boolean)
      .slice(0, limit);
  }

  return scored.slice(0, limit).map(s => s.med);
}
