/**
 * Unlimited AI Doctor & Disease-Reason Clinical Agent Logic
 * Pure, deterministic clinical reasoning + verified Practo doctor & Tata 1mg medicine matching.
 * Guarantees 100% unlimited access even if external LLM quota or network is unavailable,
 * and seamlessly merges live Gemini 4 Hydrogen insights when available.
 */

import { PRACTO_VERIFIED_DOCTORS, type TelemedicineDoctorProfile } from './consultLogic';
import {
  TATA_1MG_MEDICINES,
  TATA_1MG_REDIRECT_URL,
  findMatchingTata1mgMedicines,
  type Tata1mgMedicine
} from './tata1mgCatalog';

export type UrgencyLevel = 'Routine' | 'Prompt Care' | 'Emergency';

export interface SuggestedDoctorMatch {
  id: string;
  name: string;
  department: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  city: string;
  clinicName: string;
  practoProfileUrl: string;
}

export interface SuggestedMedicineMatch {
  id: string;
  name: string;
  composition: string;
  manufacturer: string;
  packSize: string;
  indicativeMrpInr: number;
  requiresPrescription: boolean;
  usageGuidance: string;
  safetyNote: string;
  redirectUrl: string;
}

export interface AiDoctorAssessment {
  id: string;
  patientStatement: string;
  conditionTitle: string;
  clinicalSummary: string;
  diseaseReasons: string[];
  triggersAndRiskFactors: string[];
  urgencyLevel: UrgencyLevel;
  redFlags: string[];
  recommendedSpecialty: string;
  recommendedDepartment: string;
  doctorSelectionReason: string;
  recommendedDoctors: SuggestedDoctorMatch[];
  suggestedMedicines: SuggestedMedicineMatch[];
  homeCareTips: string[];
  followUpQuestions: string[];
  disclaimer: string;
  engineSource: 'Gemini 4 Hydrogen + Clinical Engine' | 'Unlimited Clinical Engine';
  createdAt: string;
}

interface SymptomClusterRule {
  id: string;
  keywords: string[];
  conditionTitle: string;
  clinicalSummary: string;
  diseaseReasons: string[];
  triggersAndRiskFactors: string[];
  urgencyLevel: UrgencyLevel;
  redFlags: string[];
  recommendedSpecialty: string;
  recommendedDepartment: string;
  doctorSelectionReason: string;
  medicineIds: string[];
  medicineGuidanceById?: Record<string, string>;
  homeCareTips: string[];
  followUpQuestions: string[];
}

const SYMPTOM_CLUSTER_RULES: SymptomClusterRule[] = [
  {
    id: 'cardiac-emergency',
    keywords: [
      'chest pain',
      'chest tightness',
      'left arm pain',
      'jaw pain',
      'heart attack',
      'palpitation',
      'racing heart',
      'high bp',
      'blood pressure',
      'hypertension',
      'shortness of breath with chest'
    ],
    conditionTitle: 'Cardiac Strain / Chest Pain or Blood Pressure Evaluation',
    clinicalSummary:
      'Chest discomfort, pressure, palpitations, or elevated blood pressure require prompt cardiac evaluation to rule out coronary artery narrowing, angina, arrhythmia, or hypertensive crisis.',
    diseaseReasons: [
      'Reduced blood flow or oxygen delivery to heart muscle (myocardial ischemia / angina) caused by narrowed coronary vessels.',
      'Elevated systemic blood pressure placing excess mechanical strain on arterial walls and the left ventricle.',
      'Non-cardiac mimics such as severe acid reflux, chest wall muscle strain, or acute anxiety can also trigger chest tightness, but cardiac causes must always be ruled out first.'
    ],
    triggersAndRiskFactors: [
      'High blood pressure, elevated LDL cholesterol, or diabetes',
      'Sudden physical exertion, emotional stress, or high sodium intake',
      'Smoking, sedentary lifestyle, or family history of heart disease'
    ],
    urgencyLevel: 'Emergency',
    redFlags: [
      'Crushing or squeezing chest pressure lasting more than 5 minutes',
      'Pain radiating to the left arm, neck, jaw, or upper back',
      'Cold sweats, severe breathlessness, dizziness, or fainting — call emergency services (108 / 112) immediately'
    ],
    recommendedSpecialty: 'Cardiologist',
    recommendedDepartment: 'Cardiology',
    doctorSelectionReason:
      'A Senior Cardiologist performs immediate ECG, Troponin testing, Echocardiography, and blood pressure stabilization.',
    medicineIds: ['1mg-ecosprin-75', '1mg-telma-40', '1mg-atorva-10'],
    medicineGuidanceById: {
      '1mg-ecosprin-75': 'Cardiologist-prescribed antiplatelet support — do not self-initiate without medical confirmation.',
      '1mg-telma-40': 'Doctor-prescribed blood pressure management for confirmed hypertension.',
      '1mg-atorva-10': 'Doctor-prescribed lipid-lowering support if cholesterol is elevated.'
    },
    homeCareTips: [
      'Sit upright and rest immediately; do not drive yourself if experiencing active chest pain.',
      'Check blood pressure and pulse oximetry if a monitor is nearby and note exact symptom onset time.',
      'Seek nearest Emergency Hospital immediately if chest pressure, sweating, or shortness of breath is present.'
    ],
    followUpQuestions: [
      'Does the chest discomfort spread to your arm, neck, or jaw?',
      'Are you experiencing sweating, nausea, or shortness of breath right now?'
    ]
  },
  {
    id: 'migraine-neuro',
    keywords: [
      'migraine',
      'throbbing headache',
      'one side headache',
      'headache',
      'light sensitivity',
      'aura',
      'dizziness',
      'vertigo',
      'seizure',
      'numbness',
      'tingling'
    ],
    conditionTitle: 'Migraine / Tension Headache or Neurological Evaluation',
    clinicalSummary:
      'Recurrent or throbbing headaches—especially accompanied by nausea, light sensitivity, or dizziness—commonly stem from neurovascular migraine pathways or cervical tension.',
    diseaseReasons: [
      'Activation of trigeminal nerve pain pathways releasing inflammatory neuropeptides (such as CGRP) around cranial blood vessels.',
      'Sustained scalp and neck muscle contraction from prolonged screen posture, dehydration, or sleep deprivation.',
      'Inner ear balance dysfunction or transient blood pressure dips when dizziness/vertigo accompanies the headache.'
    ],
    triggersAndRiskFactors: [
      'Skipping meals, dehydration, or irregular sleep cycles',
      'Prolonged bright screen exposure, loud noise, or emotional stress',
      'Caffeine withdrawal, hormonal fluctuations, or sinus pressure'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'Sudden "thunderclap" worst headache of your life',
      'Headache with high fever, stiff neck, confusion, or slurred speech',
      'Sudden weakness or numbness on one side of the face or body'
    ],
    recommendedSpecialty: 'Neurologist',
    recommendedDepartment: 'Neurology',
    doctorSelectionReason:
      'A Neurologist accurately differentiates migraine, tension headache, cluster headache, and neuro-vascular causes to set up safe preventive therapy.',
    medicineIds: ['1mg-dolo-650', '1mg-saridon', '1mg-vasograin', '1mg-neurobion-forte'],
    medicineGuidanceById: {
      '1mg-dolo-650': 'First-line OTC relief for mild-to-moderate headache; stay hydrated.',
      '1mg-saridon': 'Short-term occasional OTC option for acute tension headache.',
      '1mg-vasograin': 'Prescription migraine relief — consult a neurologist before use, especially if hypertensive.',
      '1mg-neurobion-forte': 'B-vitamin nerve support if numbness/tingling or fatigue is present.'
    },
    homeCareTips: [
      'Rest in a dark, quiet room with a cool compress on your forehead for 20 minutes.',
      'Drink 1–2 glasses of plain water or oral electrolytes right away.',
      'Keep a brief headache trigger log (sleep hours, meals, screen time) for your neurologist.'
    ],
    followUpQuestions: [
      'How many hours has the headache lasted and is it pulsating on one side?',
      'Do you notice sensitivity to bright light, nausea, or visual zig-zag lines?'
    ]
  },
  {
    id: 'fever-viral-flu',
    keywords: [
      'fever',
      'high temperature',
      'chills',
      'body ache',
      'viral',
      'flu',
      'malaria',
      'dengue',
      'typhoid',
      'shivering',
      'weakness with fever'
    ],
    conditionTitle: 'Acute Febrile Illness (Viral Fever / Seasonal Flu)',
    clinicalSummary:
      'Fever with body ache and chills typically indicates the immune system actively fighting a viral or bacterial infection such as seasonal influenza, upper respiratory virus, or vector-borne fever.',
    diseaseReasons: [
      'Immune cells release pyrogens (cytokines) when encountering viral or bacterial pathogens, resetting the hypothalamus temperature setpoint higher to slow pathogen replication.',
      'Inflammatory mediators circulate through muscle and joint tissues, causing generalized body aches, chills, and fatigue.',
      'If fever persists beyond 3 days or includes severe retro-orbital pain or rashes, dengue, typhoid, or malaria blood screening is essential.'
    ],
    triggersAndRiskFactors: [
      'Seasonal airborne respiratory virus exposure or sudden weather shifts',
      'Contaminated food/water (typhoid) or mosquito exposure (dengue/malaria)',
      'Dehydration, physical exhaustion, or weakened immunity'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'Fever above 103°F (39.4°C) not responding to Paracetamol',
      'Persistent vomiting, severe abdominal pain, bleeding gums, or skin rash (possible Dengue warning signs)',
      'Confusion, extreme drowsiness, or difficulty breathing'
    ],
    recommendedSpecialty: 'General Physician',
    recommendedDepartment: 'General Medicine',
    doctorSelectionReason:
      'A General Physician evaluates viral vs. bacterial causes and orders CBC, Dengue NS1, Malaria, or Typhoid diagnostics if fever exceeds 48–72 hours.',
    medicineIds: ['1mg-dolo-650', '1mg-electral-ors', '1mg-limcee-500', '1mg-zincovit'],
    medicineGuidanceById: {
      '1mg-dolo-650': 'Preferred safe OTC antipyretic for fever & body ache (avoid Ibuprofen/NSAIDs until Dengue is ruled out).',
      '1mg-electral-ors': 'Replenishes fluids and electrolytes lost through sweating and fever.',
      '1mg-limcee-500': 'Vitamin C antioxidant support during viral recovery.',
      '1mg-zincovit': 'Post-fever multivitamin recovery support.'
    },
    homeCareTips: [
      'Track temperature every 4–6 hours and apply lukewarm water sponging on forehead/neck if >101°F.',
      'Sip ORS, coconut water, warm soups, and water frequently to stay well hydrated.',
      'Avoid NSAID painkillers like ibuprofen/aspirin until Dengue is ruled out by a physician.'
    ],
    followUpQuestions: [
      'How many days have you had the fever and what is the highest recorded temperature?',
      'Are there accompanying symptoms like cough, stomach upset, or skin rash?'
    ]
  },
  {
    id: 'respiratory-cough-asthma',
    keywords: [
      'cough',
      'asthma',
      'wheezing',
      'breathless',
      'shortness of breath',
      'bronchitis',
      'phlegm',
      'mucus',
      'chest congestion',
      'breathing problem',
      'lungs'
    ],
    conditionTitle: 'Respiratory Tract Infection / Asthma or Bronchial Congestion',
    clinicalSummary:
      'Persistent coughing, chest tightness, mucus production, or wheezing arises from airway inflammation, viral/bacterial bronchitis, or reactive asthma narrowing.',
    diseaseReasons: [
      'Inflammation and excess mucus secretion along the bronchial airways triggered by viruses, allergens, or particulate air pollution.',
      'Smooth-muscle constriction around small airways (bronchospasm) causing audible wheezing and labored breathing in asthma or COPD.',
      'Post-nasal drip from upper sinus congestion irritating throat cough receptors, especially at night.'
    ],
    triggersAndRiskFactors: [
      'Dust mites, pollen, cold air, or high urban AQI/smoke exposure',
      'Recent viral upper respiratory infection',
      'History of childhood asthma or allergic rhinitis'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'Oxygen saturation (SpO2) dropping below 94% or bluish lips/fingertips',
      'Inability to speak full sentences due to breathlessness',
      'High fever with chest pain when inhaling or coughing up blood'
    ],
    recommendedSpecialty: 'Pulmonologist',
    recommendedDepartment: 'Pulmonology',
    doctorSelectionReason:
      'A Pulmonologist listens to lung fields, evaluates SpO2 and spirometry, and prescribes targeted inhalers or bronchodilators.',
    medicineIds: ['1mg-ascoril-ls', '1mg-benadryl-syrup', '1mg-montair-lc', '1mg-asthalin-inhaler'],
    medicineGuidanceById: {
      '1mg-benadryl-syrup': 'OTC relief for allergic or irritating cough.',
      '1mg-ascoril-ls': 'Doctor-advised mucolytic & bronchodilator syrup for productive wet cough.',
      '1mg-montair-lc': 'Prescription nighttime airway allergy & wheeze control.',
      '1mg-asthalin-inhaler': 'Prescription rescue inhaler for acute asthma wheezing.'
    },
    homeCareTips: [
      'Inhale warm steam 2 times a day and drink warm ginger/honey water (adults only).',
      'Avoid cold beverages, smoke, incense, and dusty rooms.',
      'Sleep with your head slightly elevated to ease nighttime coughing.'
    ],
    followUpQuestions: [
      'Is your cough dry or producing yellow/green phlegm?',
      'Do you hear a whistling sound (wheeze) when breathing out?'
    ]
  },
  {
    id: 'stomach-acidity-gi',
    keywords: [
      'acidity',
      'gas',
      'heartburn',
      'gerd',
      'stomach pain',
      'gastritis',
      'bloating',
      'indigestion',
      'vomiting',
      'diarrhea',
      'loose motion',
      'nausea',
      'abdominal',
      'reflux'
    ],
    conditionTitle: 'Acid Reflux (GERD) / Acute Gastritis or Gastroenteritis',
    clinicalSummary:
      'Burning upper abdominal discomfort, bloating, sour belching, nausea, or loose stools typically point to excess gastric acid irritation or acute stomach infection.',
    diseaseReasons: [
      'Weakening or transient relaxation of the lower esophageal sphincter allowing stomach acid to irritate the food pipe lining (acid reflux / GERD).',
      'Inflammation of the stomach mucosa (gastritis) triggered by spicy/oily meals, painkillers, caffeine, or H. pylori infection.',
      'Viral or bacterial food/water contamination accelerating intestinal motility and fluid loss when diarrhea or vomiting is present.'
    ],
    triggersAndRiskFactors: [
      'Late-night heavy, spicy, fried, or caffeinated meals',
      'Long gaps between meals or high daily stress',
      'Frequent NSAID painkiller usage or outside contaminated food/water'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Severe sharp right-lower abdominal pain or rigid abdomen',
      'Vomiting blood, black tarry stools, or inability to keep fluids down for 12+ hours',
      'Severe dehydration (dry mouth, very little urine, dizziness)'
    ],
    recommendedSpecialty: 'Gastroenterologist',
    recommendedDepartment: 'Gastroenterology',
    doctorSelectionReason:
      'A Gastroenterologist or General Physician treats persistent reflux, rules out ulcers/H. pylori, and manages acute dehydration safely.',
    medicineIds: ['1mg-digene-gel', '1mg-pan-d', '1mg-electral-ors', '1mg-econorm-sachet'],
    medicineGuidanceById: {
      '1mg-digene-gel': 'Fast OTC antacid for immediate heartburn, acidity, and gas relief.',
      '1mg-pan-d': 'Doctor-prescribed proton-pump inhibitor + prokinetic capsule taken before breakfast for GERD.',
      '1mg-electral-ors': 'Essential rehydration if nausea, vomiting, or loose motions occur.',
      '1mg-econorm-sachet': 'OTC probiotic support to restore healthy gut flora in loose stools.'
    },
    homeCareTips: [
      'Eat small, light, bland meals (khichdi, bananas, toast, curd) and avoid spicy/oily foods.',
      'Stay upright for at least 2–3 hours after dinner before lying down.',
      'Sip ORS or lukewarm water slowly if experiencing vomiting or diarrhea.'
    ],
    followUpQuestions: [
      'Does the burning worsen after meals or when lying flat at night?',
      'Are you also having loose motions or vomiting?'
    ]
  },
  {
    id: 'cold-sinus-ent',
    keywords: [
      'cold',
      'runny nose',
      'blocked nose',
      'sinus',
      'sneezing',
      'sore throat',
      'throat pain',
      'tonsils',
      'ear pain',
      'nasal'
    ],
    conditionTitle: 'Upper Respiratory Cold / Allergic Sinusitis or Pharyngitis',
    clinicalSummary:
      'Nasal blockage, sneezing, facial sinus pressure, or sore throat is most commonly caused by viral rhinoviruses, seasonal allergens, or mild bacterial tonsillitis.',
    diseaseReasons: [
      'Viral invasion of the nasal and throat lining causing mucosal swelling, excess mucus discharge, and scratchy throat pain.',
      'Blocked sinus drainage channels creating pressure headaches around the forehead, cheeks, and eyes.',
      'Allergic histamine release triggered by dust, pollen, or sudden temperature changes.'
    ],
    triggersAndRiskFactors: [
      'Seasonal changes, dust exposure, and indoor allergens',
      'Close contact with individuals having a viral cold',
      'Dry air-conditioned environments irritating nasal passages'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Severe difficulty swallowing or drooling with high fever',
      'Intense ear pain with fluid discharge or facial swelling around the eyes',
      'Symptoms worsening sharply after 7–10 days'
    ],
    recommendedSpecialty: 'ENT Specialist',
    recommendedDepartment: 'ENT',
    doctorSelectionReason:
      'An ENT Specialist examines nasal sinuses, tonsils, and eardrums to distinguish viral cold from bacterial sinusitis or otitis.',
    medicineIds: ['1mg-sinarest-new', '1mg-okacet-placeholder', '1mg-cetirizine-okacet', '1mg-otrivin-oxy', '1mg-betadine-gargle'],
    medicineGuidanceById: {
      '1mg-sinarest-new': 'OTC multi-symptom cold, fever, and blocked-nose relief.',
      '1mg-cetirizine-okacet': 'OTC antihistamine for sneezing and watery runny nose.',
      '1mg-otrivin-oxy': 'Short-term OTC nasal decongestant spray (max 3–5 days).',
      '1mg-betadine-gargle': 'Antiseptic gargle for sore throat and tonsil discomfort.'
    },
    homeCareTips: [
      'Gargle with warm salt water 3 times daily to soothe throat inflammation.',
      'Use steam inhalation or saline nasal drops to clear sinus congestion naturally.',
      'Rest adequately and drink warm fluids like herbal tea or soup.'
    ],
    followUpQuestions: [
      'Do you have facial pressure around your eyes/cheeks or mainly a sore throat?',
      'Have you noticed a fever or swollen glands in your neck?'
    ]
  },
  {
    id: 'skin-dermatology',
    keywords: [
      'skin',
      'rash',
      'itching',
      'eczema',
      'acne',
      'pimples',
      'fungal',
      'ringworm',
      'hives',
      'red spots',
      'hair fall',
      'dandruff',
      'allergy skin'
    ],
    conditionTitle: 'Dermatological Reaction / Fungal Infection or Allergic Dermatitis',
    clinicalSummary:
      'Itchy red patches, hives, rashes, or persistent skin irritation usually result from contact allergy, superficial fungal growth in humid folds, or eczema inflammation.',
    diseaseReasons: [
      'Immune mast cells release histamine in the skin after contact with allergens, fabrics, soaps, or foods, producing itchy red hives or contact dermatitis.',
      'Warmth and moisture allow superficial dermatophyte fungi to grow on the outer skin layer, causing circular scaly itchy rings.',
      'Disrupted skin moisture barrier causing dryness, cracking, and chronic eczema flare-ups.'
    ],
    triggersAndRiskFactors: [
      'Hot humid weather, tight synthetic clothing, or sweating',
      'New cosmetics, harsh detergents, or food/drug allergies',
      'Scratching which introduces secondary bacterial skin infection'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Sudden swelling of lips, eyelids, or tongue with difficulty breathing (anaphylaxis emergency)',
      'Rapidly spreading painful red skin with pus, warmth, or high fever',
      'Painful fluid-filled blisters across one side of the torso or near the eyes'
    ],
    recommendedSpecialty: 'Dermatologist',
    recommendedDepartment: 'Dermatology',
    doctorSelectionReason:
      'A Dermatologist visually differentiates fungal, allergic, autoimmune, and bacterial skin conditions so steroid creams are never misused.',
    medicineIds: ['1mg-allegra-120', '1mg-lacto-calamine', '1mg-candid-b-cream', '1mg-tbact-ointment'],
    medicineGuidanceById: {
      '1mg-allegra-120': 'Non-drowsy OTC antihistamine to calm itching and allergic hives.',
      '1mg-lacto-calamine': 'Gentle OTC soothing lotion for mild redness and prickly heat.',
      '1mg-candid-b-cream': 'Doctor-advised antifungal + soothing cream for itchy fungal rashes.',
      '1mg-tbact-ointment': 'Prescription topical antibiotic ointment if minor skin cuts look infected.'
    },
    homeCareTips: [
      'Keep affected skin clean, dry, and wear loose breathable cotton clothes.',
      'Avoid scratching to prevent secondary bacterial infection and scarring.',
      'Do not apply unprescribed strong steroid creams on undiagnosed rashes.'
    ],
    followUpQuestions: [
      'Where on your body is the rash located and is it circular, scaly, or raised?',
      'Did it start after trying a new skincare product, food, or medication?'
    ]
  },
  {
    id: 'ortho-joint-back',
    keywords: [
      'back pain',
      'joint pain',
      'knee pain',
      'neck pain',
      'shoulder pain',
      'sprain',
      'fracture',
      'arthritis',
      'muscle pain',
      'stiff back',
      'slip disc',
      'sciatica'
    ],
    conditionTitle: 'Musculoskeletal Strain / Joint Inflammation or Spinal Mechanical Pain',
    clinicalSummary:
      'Localized back, neck, knee, or shoulder pain typically stems from muscle/ligament strain, poor ergonomic posture, cartilage wear (osteoarthritis), or Vitamin D/calcium deficiency.',
    diseaseReasons: [
      'Micro-tears or spasm in paraspinal or joint-supporting muscles from sudden lifting, twisting, or prolonged sitting.',
      'Inflammation within the joint capsule or cartilage thinning causing stiffness and weight-bearing pain.',
      'Low Vitamin D3 and calcium levels weakening bone density and contributing to diffuse musculoskeletal aches.'
    ],
    triggersAndRiskFactors: [
      'Prolonged desk posture without lumbar support',
      'Heavy lifting, sudden sports impact, or lack of warm-up stretching',
      'Age-related joint wear or Vitamin D deficiency'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Visible joint deformity, inability to bear weight, or suspected fracture after a fall',
      'Back pain shooting down the leg with leg weakness, numbness, or loss of bladder/bowel control',
      'Hot, severely swollen single joint accompanied by high fever'
    ],
    recommendedSpecialty: 'Orthopedic Specialist',
    recommendedDepartment: 'Orthopedics',
    doctorSelectionReason:
      'An Orthopedic Specialist evaluates ligaments, disc compression, and joint alignment via physical exam and X-ray/MRI if needed.',
    medicineIds: ['1mg-volini-gel', '1mg-moov-spray', '1mg-shelcal-500', '1mg-zerodol-sp'],
    medicineGuidanceById: {
      '1mg-volini-gel': 'Targeted OTC diclofenac gel for localized joint, knee, or back pain.',
      '1mg-moov-spray': 'Quick OTC topical spray for muscle and lower-back stiffness.',
      '1mg-shelcal-500': 'OTC calcium + Vitamin D3 supplement for ongoing bone/joint support.',
      '1mg-zerodol-sp': 'Doctor-prescribed anti-inflammatory option for acute joint swelling.'
    },
    homeCareTips: [
      'Apply an ice pack (15 min) for fresh sprains/swelling, or warm compress for chronic muscle stiffness.',
      'Avoid heavy bending or twisting while gently maintaining light walking movement.',
      'Check desk ergonomics and consider Vitamin D3 testing if aches are chronic.'
    ],
    followUpQuestions: [
      'Did the pain begin after an injury/lifting, or did it build gradually over weeks?',
      'Does the pain radiate down your leg or arm with tingling?'
    ]
  },
  {
    id: 'dental-oral',
    keywords: [
      'toothache',
      'tooth pain',
      'dental',
      'gum pain',
      'swollen gum',
      'cavity',
      'wisdom tooth',
      'mouth ulcer',
      'jaw swelling'
    ],
    conditionTitle: 'Dental Caries / Gum Inflammation or Mouth Ulcer',
    clinicalSummary:
      'Toothache, sensitivity to hot/cold, swollen gums, or painful mouth sores generally result from enamel decay reaching the tooth nerve, gum infection (gingivitis/abscess), or aphthous ulcers.',
    diseaseReasons: [
      'Oral bacteria metabolizing sugars produce acid that erodes enamel and irritates the inner dental pulp nerve.',
      'Plaque buildup along the gum line causing localized gum inflammation, bleeding, or pocket infection.',
      'Localized mucosal irritation, B-vitamin deficiency, or stress triggering painful aphthous mouth ulcers.'
    ],
    triggersAndRiskFactors: [
      'Sugary snacks, acidic drinks, or incomplete interdental brushing',
      'Impacted wisdom tooth trapping food debris',
      'Stress, accidental cheek biting, or nutritional deficiency (mouth ulcers)'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'Rapidly spreading cheek, jaw, or neck swelling with fever',
      'Difficulty opening the mouth or swallowing',
      'Severe throbbing tooth pain keeping you awake all night'
    ],
    recommendedSpecialty: 'Dentist',
    recommendedDepartment: 'Dental',
    doctorSelectionReason:
      'A Dentist diagnoses cavities, wisdom tooth impaction, or root infection with a quick exam and dental X-ray.',
    medicineIds: ['1mg-combiflam', '1mg-dologel-ct', '1mg-betadine-gargle', '1mg-augmentin-625'],
    medicineGuidanceById: {
      '1mg-combiflam': 'Short-term OTC pain relief after meals while awaiting dental visit.',
      '1mg-dologel-ct': 'OTC numbing oral gel for mouth ulcers and tender gums.',
      '1mg-betadine-gargle': 'Antiseptic mouth rinse to lower oral bacterial load.',
      '1mg-augmentin-625': 'Dentist-prescribed antibiotic ONLY if a bacterial dental abscess is confirmed.'
    },
    homeCareTips: [
      'Rinse gently with warm salt water after meals to soothe gums and clear debris.',
      'Avoid extremely hot, ice-cold, or sugary foods on the sensitive side.',
      'Apply a cold pack externally on the cheek if mild swelling is present.'
    ],
    followUpQuestions: [
      'Is the pain sharp with hot/cold drinks, or a constant throbbing ache?',
      'Do you see any visible swelling in your gums or cheek?'
    ]
  },
  {
    id: 'diabetes-thyroid-endo',
    keywords: [
      'diabetes',
      'high sugar',
      'blood sugar',
      'thyroid',
      'hypothyroid',
      'excessive thirst',
      'frequent urination',
      'weight gain',
      'hba1c',
      'insulin'
    ],
    conditionTitle: 'Metabolic / Endocrine Evaluation (Blood Glucose or Thyroid)',
    clinicalSummary:
      'Symptoms such as increased thirst, frequent urination, unexplained fatigue, or steady weight changes point toward glycemic imbalance (diabetes) or thyroid hormone irregularity.',
    diseaseReasons: [
      'Insulin resistance or reduced pancreatic insulin output causing glucose to accumulate in the bloodstream rather than entering cells for energy.',
      'Underactive thyroid gland (hypothyroidism) producing insufficient T3/T4 hormones, slowing overall metabolic rate and causing fatigue or weight gain.',
      'Dietary carbohydrate spikes combined with reduced physical activity exacerbating insulin resistance.'
    ],
    triggersAndRiskFactors: [
      'Family history of Type 2 diabetes or thyroid disorders',
      'Sedentary habits, refined carbohydrate diet, or high chronic stress',
      'Autoimmune thyroiditis or irregular medication timing'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'Blood sugar above 300 mg/dL with nausea, fruity breath, or rapid breathing',
      'Blood sugar below 70 mg/dL with shakiness, sweating, or confusion (consume fast sugar immediately)',
      'Extreme fatigue with facial puffiness or very slow pulse'
    ],
    recommendedSpecialty: 'Endocrinologist',
    recommendedDepartment: 'Endocrinology',
    doctorSelectionReason:
      'An Endocrinologist or Diabetologist reviews Fasting/PP Glucose, HbA1c, and TSH/T3/T4 panels to calibrate safe, individualized doses.',
    medicineIds: ['1mg-gluco-accu-check', '1mg-glycomet-500', '1mg-thyronorm-50', '1mg-neurobion-forte'],
    medicineGuidanceById: {
      '1mg-gluco-accu-check': 'Home blood glucose strips to track fasting and post-meal levels.',
      '1mg-glycomet-500': 'Doctor-prescribed first-line oral diabetes therapy — never self-adjust.',
      '1mg-thyronorm-50': 'Doctor-prescribed thyroid hormone replacement taken empty stomach.',
      '1mg-neurobion-forte': 'B-complex nerve health support often recommended alongside long-term Metformin.'
    },
    homeCareTips: [
      'Order a Fasting Blood Sugar, HbA1c, and Thyroid Profile (TSH) lab panel before your consult.',
      'Include a 20–30 minute brisk walk after meals and prioritize high-fiber whole foods.',
      'Keep hydration steady and avoid sugary beverages.'
    ],
    followUpQuestions: [
      'Have you checked your recent Fasting Blood Sugar, HbA1c, or TSH levels?',
      'Are you currently taking any diabetes or thyroid medications?'
    ]
  },
  {
    id: 'uti-kidney',
    keywords: [
      'uti',
      'burning urine',
      'burning urination',
      'urine infection',
      'kidney stone',
      'flank pain',
      'bladder',
      'painful urination'
    ],
    conditionTitle: 'Urinary Tract Infection (UTI) or Kidney Stone Evaluation',
    clinicalSummary:
      'Burning sensation while urinating, urgency, cloudy urine, or lower back/flank pain commonly reflects a urinary tract bacterial infection or urinary crystal/stone irritation.',
    diseaseReasons: [
      'Bacteria (most frequently E. coli) ascending into the urethra and bladder lining, triggering painful mucosal inflammation.',
      'Concentrated urine from inadequate hydration allowing calcium oxalate or uric acid crystals to aggregate into painful kidney stones.',
      'Delayed urination or underlying high blood sugar increasing urinary bacterial growth.'
    ],
    triggersAndRiskFactors: [
      'Low daily water intake especially in warm weather',
      'Holding urine for prolonged hours',
      'Diabetes or prior history of UTIs/kidney stones'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'High fever with chills and severe side/back flank pain (possible kidney infection)',
      'Visible blood in urine or complete inability to pass urine',
      'Severe wave-like pain radiating from back to groin with vomiting'
    ],
    recommendedSpecialty: 'Urologist / General Physician',
    recommendedDepartment: 'General Medicine',
    doctorSelectionReason:
      'A Physician or Urologist orders a Urine Routine & Culture test so the exact targeted antibiotic is prescribed.',
    medicineIds: ['1mg-citralka-liquid', '1mg-dolo-650', '1mg-electral-ors'],
    medicineGuidanceById: {
      '1mg-citralka-liquid': 'OTC urinary alkalizer (diluted in water) to soothe burning discomfort.',
      '1mg-dolo-650': 'OTC relief for mild fever or pelvic discomfort.',
      '1mg-electral-ors': 'Supports hydration when accompanied by low fluid intake.'
    },
    homeCareTips: [
      'Drink 2.5–3 litres of plain water daily to help flush bacteria and dilute urine.',
      'Do not hold urine and avoid spicy food, excess caffeine, or sugary drinks.',
      'Complete a Urine Routine & Culture lab test before starting any doctor-prescribed antibiotic.'
    ],
    followUpQuestions: [
      'Do you also have fever, chills, or pain in your lower back/sides?',
      'How many days have you noticed burning or frequent urination?'
    ]
  },
  {
    id: 'eye-ophthalmology',
    keywords: [
      'eye pain',
      'red eyes',
      'dry eyes',
      'eye strain',
      'blurry vision',
      'conjunctivitis',
      'itchy eyes',
      'watery eyes',
      'burning eyes'
    ],
    conditionTitle: 'Eye Strain / Dry Eye Syndrome or Conjunctivitis',
    clinicalSummary:
      'Redness, grittiness, burning, or watery eyes commonly result from digital screen tear-film evaporation, allergic irritation, or viral/bacterial conjunctivitis.',
    diseaseReasons: [
      'Reduced blink rate during continuous phone/computer viewing causing the protective tear film to evaporate rapidly.',
      'Airborne pollen, dust, or viral particles inflaming the thin conjunctival membrane covering the white of the eye.',
      'Uncorrected refractive power forcing eye focusing muscles into fatigue.'
    ],
    triggersAndRiskFactors: [
      'Extended screen hours without breaks or dry AC airflow',
      'Rubbing eyes with unwashed hands or prolonged contact lens wear',
      'Seasonal allergies or smoke exposure'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Sudden vision loss, severe deep eye pain, or halos around lights',
      'Chemical splash or physical eye trauma (rinse immediately with clean water and visit ER)',
      'Thick yellow/green discharge sealing eyelids shut with intense light sensitivity'
    ],
    recommendedSpecialty: 'Ophthalmologist',
    recommendedDepartment: 'Ophthalmology',
    doctorSelectionReason:
      'An Ophthalmologist examines the cornea and retina under a slit lamp and prescribes safe eye drops without steroid risks.',
    medicineIds: ['1mg-refresh-tears', '1mg-allegra-120'],
    medicineGuidanceById: {
      '1mg-refresh-tears': 'Gentle OTC lubricating tear drops for dryness, burning, and screen strain.',
      '1mg-allegra-120': 'OTC non-drowsy antihistamine if itchy/watery eyes are allergy-driven.'
    },
    homeCareTips: [
      'Follow the 20-20-20 rule: every 20 minutes look 20 feet away for 20 seconds.',
      'Avoid rubbing your eyes and pause contact lenses until redness completely clears.',
      'Wash hands frequently and avoid sharing towels if eyes are red or discharging.'
    ],
    followUpQuestions: [
      'Is your vision blurry or painful, or mainly dry and gritty?',
      'Are one or both eyes red with any sticky discharge?'
    ]
  },
  {
    id: 'pediatrics-child',
    keywords: [
      'child fever',
      'baby fever',
      'kid cough',
      'pediatric',
      'my son',
      'my daughter',
      'infant',
      'toddler'
    ],
    conditionTitle: 'Pediatric Viral Illness / Childhood Fever Evaluation',
    clinicalSummary:
      'Fevers, colds, or stomach upsets in infants and children are most frequently viral, but dosing must always be strictly calculated by body weight by a Pediatrician.',
    diseaseReasons: [
      'Developing childhood immune systems encounter common school/nursery respiratory and gastrointestinal viruses frequently.',
      'Children dehydrate faster than adults during fever, vomiting, or loose stools.',
      'Ear infections (otitis media) and throat infections often accompany pediatric colds.'
    ],
    triggersAndRiskFactors: [
      'Daycare or school seasonal virus spread',
      'Inadequate fluid intake during febrile episodes',
      'Weather transitions and airborne allergens'
    ],
    urgencyLevel: 'Prompt Care',
    redFlags: [
      'Any fever in a baby younger than 3 months — seek urgent pediatric evaluation immediately',
      'Fast breathing, chest indrawing, persistent drowsiness, or febrile seizure',
      'Refusal to drink fluids or fewer than 3–4 wet diapers/urinations in 24 hours'
    ],
    recommendedSpecialty: 'Pediatrician',
    recommendedDepartment: 'Pediatrics',
    doctorSelectionReason:
      'A Pediatrician determines exact weight-based medication doses and checks ears, chest, and hydration safely.',
    medicineIds: ['1mg-calpol-500', '1mg-electral-ors'],
    medicineGuidanceById: {
      '1mg-calpol-500': 'Reference paracetamol — for young children, always confirm exact pediatric syrup dose by weight with your Pediatrician.',
      '1mg-electral-ors': 'Safe WHO oral rehydration in frequent small sips to prevent dehydration.'
    },
    homeCareTips: [
      'Dress the child in one light cotton layer and offer frequent small sips of water/ORS.',
      'Never give adult aspirin or unprescribed combination cold syrups to young children.',
      'Keep a record of temperature timings and urine output for the Pediatrician.'
    ],
    followUpQuestions: [
      'What is the child’s exact age and approximate weight?',
      'Is the child drinking fluids well and staying alert between fever spikes?'
    ]
  },
  {
    id: 'womens-gynecology',
    keywords: [
      'period pain',
      'menstrual',
      'pcos',
      'pcod',
      'irregular periods',
      'pregnancy',
      'pregnant',
      'cramps period',
      'gynecology'
    ],
    conditionTitle: 'Women’s Health / Menstrual or Hormonal Evaluation',
    clinicalSummary:
      'Painful menstrual cramps, irregular cycles, or hormonal symptoms commonly arise from prostaglandin-driven uterine contractions, PCOS insulin resistance, or thyroid/iron imbalance.',
    diseaseReasons: [
      'Elevated uterine prostaglandins causing stronger smooth-muscle contractions and temporary reduced blood flow (primary dysmenorrhea).',
      'Hormonal axis imbalance (LH/FSH, insulin resistance, or thyroid levels) disrupting regular ovulation in PCOS/PCOD.',
      'Iron deficiency anemia from heavy cycles causing accompanying fatigue and dizziness.'
    ],
    triggersAndRiskFactors: [
      'High stress, irregular sleep, or nutritional iron/Vitamin D deficiency',
      'Metabolic insulin resistance or family history of PCOS',
      'Pelvic conditions such as endometriosis or fibroids if pain is progressively severe'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Severe one-sided lower abdominal pain with missed period or dizziness (rule out ectopic pregnancy urgently)',
      'Soaking through more than one pad per hour continuously',
      'Fever with foul-smelling discharge or severe pelvic pain'
    ],
    recommendedSpecialty: 'Gynecologist',
    recommendedDepartment: 'Gynecology',
    doctorSelectionReason:
      'A Gynecologist evaluates hormonal panels, pelvic ultrasound, and hemoglobin levels to provide tailored, safe care.',
    medicineIds: ['1mg-meftal-spas', '1mg-shelcal-500', '1mg-zincovit'],
    medicineGuidanceById: {
      '1mg-meftal-spas': 'Doctor-advised antispasmodic relief for acute menstrual cramps (take after food).',
      '1mg-shelcal-500': 'Calcium & Vitamin D3 support for women’s bone and hormonal wellness.',
      '1mg-zincovit': 'General nutritional & micronutrient recovery support.'
    },
    homeCareTips: [
      'Apply a warm heating pad to the lower abdomen for 15–20 minutes to relax uterine muscles.',
      'Include iron-rich foods, hydration, and gentle stretching.',
      'Track cycle length, pain intensity, and flow days to share with your Gynecologist.'
    ],
    followUpQuestions: [
      'Are your cycles regular, and is there any possibility of pregnancy?',
      'Has the pain recently become stronger than your usual cycles?'
    ]
  },
  {
    id: 'fatigue-stress-general',
    keywords: [
      'fatigue',
      'tired',
      'weakness',
      'stress',
      'anxiety',
      'insomnia',
      'cannot sleep',
      'sleep problem',
      'low energy',
      'vitamin deficiency'
    ],
    conditionTitle: 'Chronic Fatigue / Nutritional Deficiency or Stress-Related Exhaustion',
    clinicalSummary:
      'Persistent low energy, poor sleep, or general weakness frequently traces back to Vitamin D3/B12 deficiency, iron anemia, thyroid slowdown, dehydration, or high nervous-system stress.',
    diseaseReasons: [
      'Insufficient Vitamin B12, Vitamin D3, or hemoglobin reduces cellular oxygen transport and neuromuscular energy metabolism.',
      'Elevated evening cortisol from chronic work/academic stress disrupts deep restorative sleep cycles.',
      'Subtle dehydration, erratic meals, or undetected thyroid/blood sugar imbalance.'
    ],
    triggersAndRiskFactors: [
      'Less than 7 hours of sleep or late-night blue light screen exposure',
      'Limited morning sunlight (Vitamin D) or vegetarian diet without B12 supplementation',
      'High caffeine intake late in the day'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Unexplained rapid weight loss, persistent low-grade fever, or night sweats',
      'Fainting spells, chest tightness, or severe shortness of breath on light exertion',
      'Persistent hopelessness or panic attacks interfering with daily safety'
    ],
    recommendedSpecialty: 'General Physician',
    recommendedDepartment: 'General Medicine',
    doctorSelectionReason:
      'A General Physician screens CBC (Hemoglobin), Vitamin B12, Vitamin D3, TSH, and Fasting Sugar to pinpoint the exact reversible cause.',
    medicineIds: ['1mg-neurobion-forte', '1mg-uprise-d3-60k', '1mg-zincovit', '1mg-electral-ors'],
    medicineGuidanceById: {
      '1mg-neurobion-forte': 'OTC B-complex vitamins supporting nerve function and daily energy.',
      '1mg-uprise-d3-60k': 'OTC weekly Vitamin D3 support (confirm level with lab test).',
      '1mg-zincovit': 'Daily multivitamin & mineral nutritional support.',
      '1mg-electral-ors': 'Quick electrolyte hydration if weakness follows heat or exertion.'
    },
    homeCareTips: [
      'Get 15–20 minutes of morning sunlight and maintain a consistent bedtime routine without screens 45 minutes before sleep.',
      'Hydrate with 2.5L water daily and eat balanced protein-rich meals.',
      'Consider a baseline wellness blood panel (CBC, Vitamin B12, Vitamin D3, TSH).'
    ],
    followUpQuestions: [
      'How many weeks have you felt unusually tired, and how is your sleep quality?',
      'Have you recently checked your hemoglobin, Vitamin B12, or Vitamin D levels?'
    ]
  }
];

function matchPractoDoctorsForDepartment(
  department: string,
  specialty: string,
  limit = 3
): SuggestedDoctorMatch[] {
  const depLower = department.toLowerCase();
  const specLower = specialty.toLowerCase();

  const exactMatches = PRACTO_VERIFIED_DOCTORS.filter(doc => {
    const docDep = doc.department.toLowerCase();
    const docSpec = doc.specialization.toLowerCase();
    return (
      docDep.includes(depLower) ||
      depLower.includes(docDep) ||
      docSpec.includes(specLower) ||
      specLower.split(/\s+/).some(w => w.length > 4 && (docDep.includes(w) || docSpec.includes(w)))
    );
  });

  const fallbackPool: TelemedicineDoctorProfile[] =
    exactMatches.length > 0
      ? exactMatches
      : PRACTO_VERIFIED_DOCTORS.filter(
          d =>
            d.department.toLowerCase().includes('general') ||
            d.department.toLowerCase().includes('internal') ||
            d.department.toLowerCase().includes('medicine')
        );

  const chosen = (fallbackPool.length > 0 ? fallbackPool : PRACTO_VERIFIED_DOCTORS).slice(0, limit);

  return chosen.map(doc => ({
    id: doc.id,
    name: doc.name,
    department: doc.department,
    specialization: doc.specialization,
    qualification: doc.qualification,
    experienceYears: doc.experienceYears,
    consultationFee: doc.consultationFee,
    city: doc.city || 'India',
    clinicName: doc.clinicName || doc.availability.room,
    practoProfileUrl: doc.practoProfileUrl || 'https://www.practo.com/consult'
  }));
}

function buildSuggestedMedicines(
  rule: SymptomClusterRule | null,
  patientStatement: string
): SuggestedMedicineMatch[] {
  const matched: Tata1mgMedicine[] = [];
  const seen = new Set<string>();

  if (rule) {
    for (const id of rule.medicineIds) {
      const med = TATA_1MG_MEDICINES.find(m => m.id === id);
      if (med && !seen.has(med.id)) {
        seen.add(med.id);
        matched.push(med);
      }
    }
  }

  if (matched.length < 3) {
    for (const extra of findMatchingTata1mgMedicines(patientStatement, 4)) {
      if (!seen.has(extra.id) && matched.length < 4) {
        seen.add(extra.id);
        matched.push(extra);
      }
    }
  }

  return matched.slice(0, 4).map(med => ({
    id: med.id,
    name: med.name,
    composition: med.composition,
    manufacturer: med.manufacturer,
    packSize: med.packSize,
    indicativeMrpInr: med.indicativeMrpInr,
    requiresPrescription: med.requiresPrescription,
    usageGuidance:
      rule?.medicineGuidanceById?.[med.id] ||
      `Commonly used for ${med.primaryUses.join(', ').toLowerCase()}. ${
        med.requiresPrescription
          ? 'Requires a valid doctor prescription before use.'
          : 'OTC symptomatic option — follow pack instructions.'
      }`,
    safetyNote: med.safetyNote,
    redirectUrl: med.redirectUrl
  }));
}

/**
 * Pure deterministic unlimited clinical analyzer.
 * Runs instantly with zero external dependencies and zero usage limits.
 */
export function analyzePatientSymptomsUnlimited(
  patientStatement: string,
  options?: { age?: number; gender?: string }
): AiDoctorAssessment {
  const cleaned = (patientStatement || '').trim();
  const lower = cleaned.toLowerCase();

  let bestRule: SymptomClusterRule | null = null;
  let bestScore = 0;

  for (const rule of SYMPTOM_CLUSTER_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (lower.includes(kw)) {
        score += kw.includes(' ') ? 10 : 5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  const ageNote =
    typeof options?.age === 'number' && Number.isFinite(options.age) && options.age > 0
      ? ` (Patient Age: ${options.age} yrs${options.gender ? `, ${options.gender}` : ''})`
      : '';

  if (bestRule) {
    return {
      id: `AIA-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      patientStatement: cleaned,
      conditionTitle: bestRule.conditionTitle,
      clinicalSummary: `${bestRule.clinicalSummary}${ageNote}`,
      diseaseReasons: bestRule.diseaseReasons,
      triggersAndRiskFactors: bestRule.triggersAndRiskFactors,
      urgencyLevel: bestRule.urgencyLevel,
      redFlags: bestRule.redFlags,
      recommendedSpecialty: bestRule.recommendedSpecialty,
      recommendedDepartment: bestRule.recommendedDepartment,
      doctorSelectionReason: bestRule.doctorSelectionReason,
      recommendedDoctors: matchPractoDoctorsForDepartment(
        bestRule.recommendedDepartment,
        bestRule.recommendedSpecialty,
        3
      ),
      suggestedMedicines: buildSuggestedMedicines(bestRule, cleaned),
      homeCareTips: bestRule.homeCareTips,
      followUpQuestions: bestRule.followUpQuestions,
      disclaimer:
        'Educational AI clinical guidance only — not a formal medical diagnosis. Always consult a licensed physician before starting or changing prescription (Rx) medicines, and visit emergency care immediately for severe or worsening symptoms.',
      engineSource: 'Unlimited Clinical Engine',
      createdAt: new Date().toISOString()
    };
  }

  // General fallback for any custom/unusual patient statement
  return {
    id: `AIA-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    patientStatement: cleaned,
    conditionTitle: 'General Clinical Symptom Assessment',
    clinicalSummary: `Based on your description ("${cleaned}"), an initial evaluation by a General Physician is recommended to identify the exact underlying cause, rule out infection or metabolic imbalance, and personalize treatment.${ageNote}`,
    diseaseReasons: [
      'Early-stage viral or bacterial inflammation can produce non-specific discomfort before localized signs emerge.',
      'Lifestyle factors such as dehydration, nutritional vitamin deficiencies, sleep debt, or acute stress commonly contribute to generalized symptoms.',
      'Targeted physical examination and basic screening labs (CBC, Blood Sugar, Liver/Kidney profile) help confirm the exact root cause quickly.'
    ],
    triggersAndRiskFactors: [
      'Dehydration, erratic sleep, or skipped meals',
      'Recent seasonal infections or environmental allergens',
      'Underlying blood pressure, glucose, or vitamin imbalances'
    ],
    urgencyLevel: 'Routine',
    redFlags: [
      'Sudden chest pain, difficulty breathing, or fainting',
      'High persistent fever (>103°F), severe unmanageable pain, or sudden confusion',
      'Symptoms rapidly worsening over 24–48 hours'
    ],
    recommendedSpecialty: 'General Physician',
    recommendedDepartment: 'General Medicine',
    doctorSelectionReason:
      'A General Physician serves as the best first point of contact to examine broad symptoms and coordinate any specialist referral if needed.',
    recommendedDoctors: matchPractoDoctorsForDepartment('General Medicine', 'General Physician', 3),
    suggestedMedicines: buildSuggestedMedicines(null, cleaned),
    homeCareTips: [
      'Rest well, maintain steady water/electrolyte intake, and eat light home-cooked meals.',
      'Note when symptoms started, what makes them better or worse, and any current medications before seeing your doctor.',
      'Avoid taking leftover antibiotics or unprescribed prescription drugs.'
    ],
    followUpQuestions: [
      'How long have you been experiencing these symptoms?',
      'Do you have any fever, pain, or existing health conditions like BP or diabetes?'
    ],
    disclaimer:
      'Educational AI clinical guidance only — not a formal medical diagnosis. Always consult a licensed physician before starting or changing prescription (Rx) medicines, and visit emergency care immediately for severe or worsening symptoms.',
    engineSource: 'Unlimited Clinical Engine',
    createdAt: new Date().toISOString()
  };
}

export interface GeminiDoctorEnrichmentPayload {
  conditionTitle?: string;
  clinicalSummary?: string;
  diseaseReasons?: string[];
  triggersAndRiskFactors?: string[];
  urgencyLevel?: UrgencyLevel;
  redFlags?: string[];
  recommendedSpecialty?: string;
  recommendedDepartment?: string;
  doctorSelectionReason?: string;
  homeCareTips?: string[];
  followUpQuestions?: string[];
}

/**
 * Safely merges live Gemini 4 Hydrogen structured reasoning on top of the verified
 * deterministic assessment while preserving verified Practo doctors and Tata 1mg medicines.
 */
export function mergeGeminiAiDoctorEnrichment(
  base: AiDoctorAssessment,
  enrichment: GeminiDoctorEnrichmentPayload | null | undefined
): AiDoctorAssessment {
  if (!enrichment || typeof enrichment !== 'object') {
    return base;
  }

  const validUrgency: UrgencyLevel =
    enrichment.urgencyLevel === 'Emergency' ||
    enrichment.urgencyLevel === 'Prompt Care' ||
    enrichment.urgencyLevel === 'Routine'
      ? enrichment.urgencyLevel
      : base.urgencyLevel;

  const cleanList = (arr: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(arr)) return fallback;
    const filtered = arr
      .map(item => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
    return filtered.length > 0 ? filtered.slice(0, 5) : fallback;
  };

  const nextDepartment =
    typeof enrichment.recommendedDepartment === 'string' && enrichment.recommendedDepartment.trim()
      ? enrichment.recommendedDepartment.trim()
      : base.recommendedDepartment;

  const nextSpecialty =
    typeof enrichment.recommendedSpecialty === 'string' && enrichment.recommendedSpecialty.trim()
      ? enrichment.recommendedSpecialty.trim()
      : base.recommendedSpecialty;

  const matchedDoctors = matchPractoDoctorsForDepartment(nextDepartment, nextSpecialty, 3);

  return {
    ...base,
    conditionTitle:
      typeof enrichment.conditionTitle === 'string' && enrichment.conditionTitle.trim()
        ? enrichment.conditionTitle.trim()
        : base.conditionTitle,
    clinicalSummary:
      typeof enrichment.clinicalSummary === 'string' && enrichment.clinicalSummary.trim()
        ? enrichment.clinicalSummary.trim()
        : base.clinicalSummary,
    diseaseReasons: cleanList(enrichment.diseaseReasons, base.diseaseReasons),
    triggersAndRiskFactors: cleanList(enrichment.triggersAndRiskFactors, base.triggersAndRiskFactors),
    urgencyLevel: validUrgency,
    redFlags: cleanList(enrichment.redFlags, base.redFlags),
    recommendedSpecialty: nextSpecialty,
    recommendedDepartment: nextDepartment,
    doctorSelectionReason:
      typeof enrichment.doctorSelectionReason === 'string' && enrichment.doctorSelectionReason.trim()
        ? enrichment.doctorSelectionReason.trim()
        : base.doctorSelectionReason,
    recommendedDoctors: matchedDoctors.length > 0 ? matchedDoctors : base.recommendedDoctors,
    homeCareTips: cleanList(enrichment.homeCareTips, base.homeCareTips),
    followUpQuestions: cleanList(enrichment.followUpQuestions, base.followUpQuestions),
    engineSource: 'Gemini 4 Hydrogen + Clinical Engine'
  };
}
