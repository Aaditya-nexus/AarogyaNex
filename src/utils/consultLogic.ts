import type { Doctor, OnlineConsultPrescription, UserRole } from '../types';

export interface RoleCredentialSpec {
  role: UserRole;
  label: string;
  loginId: string;
  email: string;
  displayName: string;
  password: string;
  requiresPassword: boolean;
  department: string;
  summary: string;
}

/**
 * Active roles permitted to sign in through the Login Portal & Auth API.
 * Receptionist login is intentionally removed.
 */
export const ACTIVE_LOGIN_ROLES: UserRole[] = ['admin', 'doctor', 'patient'];

export function isRoleLoginEnabled(role?: string): boolean {
  if (!role) return false;
  return ACTIVE_LOGIN_ROLES.includes(role.toLowerCase() as UserRole);
}

export function doesRoleRequirePassword(role?: string): boolean {
  if (!role) return true;
  return role.toLowerCase() !== 'patient';
}

/**
 * Distinct per-role credentials enforced by both server authentication and login UI.
 * Admin password ("adi17") and username ("Aaditya Sahay") are strictly preserved.
 * Patient login does not require a password.
 */
export const ROLE_CREDENTIALS: Record<UserRole, RoleCredentialSpec> = {
  admin: {
    role: 'admin',
    label: 'Admin',
    loginId: 'ADM-001',
    email: 'admin@aihms.org',
    displayName: 'Aaditya Sahay',
    password: 'adi17',
    requiresPassword: true,
    department: 'Hospital Administration & Lead Architecture',
    summary: 'Full healthcare operations, AI Doctor Agent, SQLite vault & settings'
  },
  doctor: {
    role: 'doctor',
    label: 'Doctor',
    loginId: 'DOC-001',
    email: 'doctor.smith@aihms.org',
    displayName: 'Dr. Sarah Smith',
    password: 'doc@2026',
    requiresPassword: true,
    department: 'Cardiology',
    summary: 'Clinical EHR, Online Consultations, Hospital Finder & Pharmacy'
  },
  receptionist: {
    role: 'receptionist',
    label: 'Receptionist',
    loginId: 'REC-001',
    email: 'reception@aihms.org',
    displayName: 'Chloe Lin',
    password: 'rec@2026',
    requiresPassword: true,
    department: 'Front Desk & Patient Admissions',
    summary: 'Legacy disabled login role'
  },
  patient: {
    role: 'patient',
    label: 'Patient',
    loginId: 'PAT-001',
    email: 'eleanor.vance@example.com',
    displayName: 'Eleanor Vance',
    password: '',
    requiresPassword: false,
    department: 'Patient Care Portal',
    summary: 'Instant passwordless access to Online Medicines, AI Doctor & Hospitals'
  }
};

export const ACTIVE_LOGIN_CREDENTIALS: RoleCredentialSpec[] = ACTIVE_LOGIN_ROLES.map(
  role => ROLE_CREDENTIALS[role]
);

export interface TelemedicineDoctorProfile extends Doctor {
  experienceYears: number;
  consultationFee: number;
  satisfactionPercent: number;
  consultsCompleted: number;
  languages: string[];
  modes: ('Video Call' | 'Live Chat')[];
  availableNow: boolean;
  nextSlot: string;
  availableSlots: string[];
  city: string;
  clinicName: string;
  practoProfileUrl: string;
  isPractoVerified: boolean;
}

/**
 * Builds a valid Practo platform search URL for a doctor name, specialty, or city.
 */
export function buildPractoConsultUrl(params: {
  doctorName?: string;
  specialty?: string;
  city?: string;
}): string {
  const city = (params.city || 'Delhi').trim() || 'Delhi';
  if (params.doctorName && params.doctorName.trim()) {
    const queryPayload = JSON.stringify([
      {
        word: params.doctorName.trim(),
        autocompleted: true,
        category: 'doctor'
      }
    ]);
    return `https://www.practo.com/search/doctors?results_type=doctor&q=${encodeURIComponent(
      queryPayload
    )}&city=${encodeURIComponent(city)}`;
  }
  if (params.specialty && params.specialty.trim() && params.specialty.toLowerCase() !== 'all') {
    const queryPayload = JSON.stringify([
      {
        word: params.specialty.trim(),
        autocompleted: true,
        category: 'subspeciality'
      }
    ]);
    return `https://www.practo.com/search/doctors?results_type=doctor&q=${encodeURIComponent(
      queryPayload
    )}&city=${encodeURIComponent(city)}`;
  }
  return 'https://www.practo.com/consult';
}

/**
 * Real doctors listed on Practo with verified live https://www.practo.com/... profile URLs.
 * Clicking any doctor redirects directly to their real Practo platform profile.
 */
export const PRACTO_VERIFIED_DOCTORS: TelemedicineDoctorProfile[] = [
  {
    id: 'PRACTO-001',
    name: 'Dr. Ashok Seth',
    email: 'practo-profile@practo.com',
    department: 'Cardiology',
    specialization: 'Interventional Cardiology & Heart Care',
    qualification: 'MBBS, MD (Medicine), FRCP, FACC',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], shift: '10:00 AM - 05:00 PM', room: 'Fortis Escorts' },
    activePatients: 24,
    experienceYears: 40,
    consultationFee: 1800,
    satisfactionPercent: 98,
    consultsCompleted: 3200,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Book on Practo Today',
    availableSlots: ['Instant (10 mins)', '11:00 AM', '02:00 PM', '04:30 PM'],
    city: 'Delhi',
    clinicName: 'Fortis Escorts Heart Institute, Okhla',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-ashok-seth-cardiologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-002',
    name: 'Dr. Rajiv Krishna',
    email: 'practo-profile@practo.com',
    department: 'Cardiology',
    specialization: 'Clinical Cardiology & Hypertension',
    qualification: 'MBBS, MD, DM (Cardiology)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '09:30 AM - 06:00 PM', room: 'Heart Clinic' },
    activePatients: 18,
    experienceYears: 19,
    consultationFee: 500,
    satisfactionPercent: 96,
    consultsCompleted: 1450,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['Instant (5 mins)', '10:30 AM', '01:00 PM', '05:00 PM'],
    city: 'Patna',
    clinicName: 'Heart Clinic, Kankarbagh',
    practoProfileUrl: 'https://www.practo.com/patna/doctor/dr-rajiv-krishna-cardiologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-003',
    name: 'Dr. P. N. Renjen',
    email: 'practo-profile@practo.com',
    department: 'Neurology',
    specialization: 'Stroke, Epilepsy & Clinical Neurology',
    qualification: 'MBBS, DM (Neurology), FIAN',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], shift: '10:00 AM - 04:00 PM', room: 'Apollo Delhi' },
    activePatients: 16,
    experienceYears: 51,
    consultationFee: 2000,
    satisfactionPercent: 97,
    consultsCompleted: 2680,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['11:00 AM', '01:30 PM', '03:30 PM'],
    city: 'Delhi',
    clinicName: 'Indraprastha Apollo Hospitals, Sarita Vihar',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-p-n-renjen-neurologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-004',
    name: 'Dr. Khushbu Goel',
    email: 'practo-profile@practo.com',
    department: 'Neurology',
    specialization: 'Migraine, Headache & Neuro-Care',
    qualification: 'MBBS, MD (Medicine), DM (Neurology)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '10:00 AM - 06:00 PM', room: 'Neuro Clinic' },
    activePatients: 15,
    experienceYears: 22,
    consultationFee: 1500,
    satisfactionPercent: 97,
    consultsCompleted: 1840,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 10 mins',
    availableSlots: ['Instant (10 mins)', '12:00 PM', '03:00 PM', '05:30 PM'],
    city: 'Delhi',
    clinicName: 'Manipal / Senior Neurology Practice, Delhi',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-khushbu-goel-neurologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-005',
    name: 'Dr. Sandeep Nayar',
    email: 'practo-profile@practo.com',
    department: 'Pulmonology',
    specialization: 'Asthma, Allergy & Respiratory Medicine',
    qualification: 'MBBS, MD (Pulmonary Medicine), FCCP',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '09:30 AM - 05:30 PM', room: 'BLK-Max' },
    activePatients: 21,
    experienceYears: 28,
    consultationFee: 1500,
    satisfactionPercent: 98,
    consultsCompleted: 2310,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['Instant (5 mins)', '11:30 AM', '02:30 PM', '04:45 PM'],
    city: 'Delhi',
    clinicName: 'BLK-Max Super Speciality Hospital, Pusa Road',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-sandeep-nayar-pulmonologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-006',
    name: 'Dr. Ashish Jain',
    email: 'practo-profile@practo.com',
    department: 'Pulmonology',
    specialization: 'Pulmonology, COPD & Sleep Medicine',
    qualification: 'MBBS, MD (Respiratory Medicine)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], shift: '10:00 AM - 05:00 PM', room: 'Max Saket' },
    activePatients: 14,
    experienceYears: 18,
    consultationFee: 1200,
    satisfactionPercent: 96,
    consultsCompleted: 1520,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: false,
    nextSlot: 'Today, 03:00 PM',
    availableSlots: ['03:00 PM', '04:00 PM', '05:15 PM'],
    city: 'Delhi',
    clinicName: 'Max Smart Super Speciality Hospital, Saket',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-ashish-jain-pulmonologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-007',
    name: 'Dr. Rajeev Verma',
    email: 'practo-profile@practo.com',
    department: 'Orthopedics',
    specialization: 'Joint Replacement & Sports Orthopedics',
    qualification: 'MBBS, MS (Orthopaedics), MRCS',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '10:00 AM - 06:00 PM', room: 'Ortho Care' },
    activePatients: 19,
    experienceYears: 26,
    consultationFee: 1000,
    satisfactionPercent: 97,
    consultsCompleted: 2140,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['Instant (10 mins)', '11:30 AM', '03:00 PM', '05:00 PM'],
    city: 'Delhi',
    clinicName: 'Manipal Hospital, Dwarka',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-rajeev-verma-orthopedist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-008',
    name: 'Dr. Vimal Kumar Dakour',
    email: 'practo-profile@practo.com',
    department: 'Orthopedics',
    specialization: 'Orthopedic Trauma, Knee & Spine Care',
    qualification: 'MBBS, MS (Orthopaedics)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '09:30 AM - 06:30 PM', room: 'Ortho Centre' },
    activePatients: 13,
    experienceYears: 22,
    consultationFee: 1100,
    satisfactionPercent: 96,
    consultsCompleted: 1390,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: false,
    nextSlot: 'Today, 04:00 PM',
    availableSlots: ['04:00 PM', '05:00 PM', '06:00 PM'],
    city: 'Delhi',
    clinicName: 'Senior Orthopedics Clinic, Delhi',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-vimal-kumar-dakour-orthopedist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-009',
    name: 'Dr. Saroja Balan',
    email: 'practo-profile@practo.com',
    department: 'Pediatrics',
    specialization: 'Pediatrics & Newborn Neonatology',
    qualification: 'MBBS, MD (Pediatrics), DCH',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '09:00 AM - 05:00 PM', room: 'Apollo Delhi' },
    activePatients: 20,
    experienceYears: 34,
    consultationFee: 1500,
    satisfactionPercent: 98,
    consultsCompleted: 2780,
    languages: ['English', 'Hindi', 'Tamil'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 5 mins',
    availableSlots: ['Instant (5 mins)', '10:30 AM', '01:00 PM', '04:00 PM'],
    city: 'Delhi',
    clinicName: 'Indraprastha Apollo Hospitals, Sarita Vihar',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-saroja-balan-pediatrician',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-010',
    name: 'Dr. R. K. Alwadhi',
    email: 'practo-profile@practo.com',
    department: 'Pediatrics',
    specialization: 'Child Health, Vaccination & Fever Care',
    qualification: 'MBBS, MD (Pediatrics)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '10:00 AM - 06:00 PM', room: 'BLK-Max' },
    activePatients: 17,
    experienceYears: 30,
    consultationFee: 1200,
    satisfactionPercent: 97,
    consultsCompleted: 1960,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['Instant (10 mins)', '12:00 PM', '03:15 PM', '05:30 PM'],
    city: 'Delhi',
    clinicName: 'BLK-Max Super Speciality Hospital, Pusa Road',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-r-k-alwadhi-pediatrician',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-011',
    name: 'Dr. Pramod V. Satya',
    email: 'practo-profile@practo.com',
    department: 'General Medicine',
    specialization: 'Internal Medicine, Diabetes & Viral Fever',
    qualification: 'MBBS, MD (Internal Medicine)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '09:00 AM - 06:00 PM', room: 'Millers Rd' },
    activePatients: 22,
    experienceYears: 18,
    consultationFee: 800,
    satisfactionPercent: 97,
    consultsCompleted: 2240,
    languages: ['English', 'Hindi', 'Kannada'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 5 mins',
    availableSlots: ['Instant (5 mins)', '11:00 AM', '02:00 PM', '05:00 PM'],
    city: 'Bengaluru',
    clinicName: 'Vikram / Internal Medicine Clinic, Millers Road',
    practoProfileUrl: 'https://www.practo.com/bangalore/doctor/dr-pramod-v-satya-general-physician',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-012',
    name: 'Dr. Rohit Batra',
    email: 'practo-profile@practo.com',
    department: 'Dermatology',
    specialization: 'Clinical Dermatology, Skin & Hair Care',
    qualification: 'MBBS, MD (Dermatology, Venereology & Leprosy)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '10:30 AM - 07:00 PM', room: 'Dermaworld' },
    activePatients: 19,
    experienceYears: 22,
    consultationFee: 1000,
    satisfactionPercent: 97,
    consultsCompleted: 2510,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['Instant (10 mins)', '12:30 PM', '03:30 PM', '06:00 PM'],
    city: 'Delhi',
    clinicName: 'Dermaworld Skin & Hair Clinics, New Rajendra Nagar',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-rohit-batra-dermatologist-cosmetologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-013',
    name: 'Dr. Lipy Gupta',
    email: 'practo-profile@practo.com',
    department: 'Dermatology',
    specialization: 'Dermatology, Acne & Aesthetic Skin Care',
    qualification: 'MBBS, MD (Dermatology)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '10:30 AM - 06:30 PM', room: 'AKIRAA' },
    activePatients: 14,
    experienceYears: 21,
    consultationFee: 1500,
    satisfactionPercent: 98,
    consultsCompleted: 1890,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: false,
    nextSlot: 'Today, 02:30 PM',
    availableSlots: ['02:30 PM', '04:00 PM', '05:30 PM'],
    city: 'Delhi',
    clinicName: 'AKIRAA Derma, Lajpat Nagar',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-lipy-gupta-dermatologist-cosmetologist',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-014',
    name: 'Dr. Malvika Sabharwal',
    email: 'practo-profile@practo.com',
    department: 'Gynecology',
    specialization: 'Obstetrics, Gynecology & Women Health',
    qualification: 'MBBS, DGO (Obstetrics & Gynecology)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '10:00 AM - 05:00 PM', room: 'Jeewan Mala' },
    activePatients: 21,
    experienceYears: 45,
    consultationFee: 1500,
    satisfactionPercent: 97,
    consultsCompleted: 3120,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available Today on Practo',
    availableSlots: ['Instant (10 mins)', '11:30 AM', '02:30 PM', '04:30 PM'],
    city: 'Delhi',
    clinicName: 'Apollo Spectra / Senior OB-GYN Practice, Delhi',
    practoProfileUrl: 'https://www.practo.com/delhi/doctor/dr-malvika-sabharwal-gynecologist-obstetrician',
    isPractoVerified: true
  },
  {
    id: 'PRACTO-015',
    name: 'Dr. Shradha Chakhaiyar',
    email: 'practo-profile@practo.com',
    department: 'Gynecology',
    specialization: 'Maternity, Pregnancy & Fertility Care',
    qualification: 'MBBS, MS (Obstetrics & Gynecology)',
    phone: 'Book via Practo',
    availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift: '09:30 AM - 06:00 PM', room: 'Shradha IVF' },
    activePatients: 16,
    experienceYears: 16,
    consultationFee: 600,
    satisfactionPercent: 96,
    consultsCompleted: 1410,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 5 mins',
    availableSlots: ['Instant (5 mins)', '11:00 AM', '02:00 PM', '05:00 PM'],
    city: 'Patna',
    clinicName: 'Shradha IVF & Maternity, Bhikhana Pahari',
    practoProfileUrl: 'https://www.practo.com/patna/doctor/dr-shradha-chakhaiyar-gynecologist-obstetrician',
    isPractoVerified: true
  }
];

const TELEMED_METADATA_BY_ID: Record<
  string,
  Omit<TelemedicineDoctorProfile, keyof Doctor>
> = {
  'DOC-001': {
    experienceYears: 14,
    consultationFee: 799,
    satisfactionPercent: 98,
    consultsCompleted: 1420,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 5 mins',
    availableSlots: ['Instant (5 mins)', '10:30 AM', '12:00 PM', '03:15 PM', '05:30 PM'],
    city: 'Delhi',
    clinicName: 'AarogyaNex Heart Center',
    practoProfileUrl: buildPractoConsultUrl({ specialty: 'Cardiologist', city: 'Delhi' }),
    isPractoVerified: false
  },
  'DOC-002': {
    experienceYears: 12,
    consultationFee: 849,
    satisfactionPercent: 96,
    consultsCompleted: 980,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 10 mins',
    availableSlots: ['Instant (10 mins)', '11:00 AM', '02:00 PM', '04:30 PM', '06:00 PM'],
    city: 'Delhi',
    clinicName: 'AarogyaNex Neuro Center',
    practoProfileUrl: buildPractoConsultUrl({ specialty: 'Neurologist', city: 'Delhi' }),
    isPractoVerified: false
  },
  'DOC-003': {
    experienceYears: 11,
    consultationFee: 699,
    satisfactionPercent: 97,
    consultsCompleted: 1150,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 5 mins',
    availableSlots: ['Instant (5 mins)', '10:00 AM', '01:30 PM', '04:00 PM', '06:30 PM'],
    city: 'Delhi',
    clinicName: 'AarogyaNex Pulmonary Care',
    practoProfileUrl: buildPractoConsultUrl({ specialty: 'Pulmonologist', city: 'Delhi' }),
    isPractoVerified: false
  },
  'DOC-004': {
    experienceYears: 15,
    consultationFee: 749,
    satisfactionPercent: 95,
    consultsCompleted: 890,
    languages: ['English', 'Hindi'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: false,
    nextSlot: 'Today, 02:30 PM',
    availableSlots: ['02:30 PM', '03:30 PM', '05:00 PM', '06:15 PM'],
    city: 'Delhi',
    clinicName: 'AarogyaNex Ortho Care',
    practoProfileUrl: buildPractoConsultUrl({ specialty: 'Orthopedist', city: 'Delhi' }),
    isPractoVerified: false
  },
  'DOC-005': {
    experienceYears: 9,
    consultationFee: 599,
    satisfactionPercent: 99,
    consultsCompleted: 1640,
    languages: ['English', 'Hindi', 'Malayalam'],
    modes: ['Video Call', 'Live Chat'],
    availableNow: true,
    nextSlot: 'Available in 5 mins',
    availableSlots: ['Instant (5 mins)', '11:15 AM', '01:00 PM', '03:45 PM', '05:45 PM'],
    city: 'Delhi',
    clinicName: 'AarogyaNex Child Care',
    practoProfileUrl: buildPractoConsultUrl({ specialty: 'Pediatrician', city: 'Delhi' }),
    isPractoVerified: false
  }
};

export function enrichDoctorsForTelemedicine(doctors: Doctor[]): TelemedicineDoctorProfile[] {
  return doctors.map((doc, idx) => {
    const preset = TELEMED_METADATA_BY_ID[doc.id];
    if (preset) {
      return { ...doc, ...preset };
    }
    return {
      ...doc,
      experienceYears: 8 + (idx % 7),
      consultationFee: 599 + (idx % 4) * 50,
      satisfactionPercent: 95 + (idx % 4),
      consultsCompleted: 450 + idx * 120,
      languages: ['English', 'Hindi'],
      modes: ['Video Call', 'Live Chat'],
      availableNow: idx % 2 === 0,
      nextSlot: idx % 2 === 0 ? 'Available in 10 mins' : 'Today, 03:00 PM',
      availableSlots: ['Instant (10 mins)', '11:30 AM', '03:00 PM', '05:00 PM'],
      city: 'Delhi',
      clinicName: 'AarogyaNex Telemedicine Clinic',
      practoProfileUrl: buildPractoConsultUrl({ doctorName: doc.name, specialty: doc.department, city: 'Delhi' }),
      isPractoVerified: false
    };
  });
}

export function filterTelemedicineDoctors(
  doctors: TelemedicineDoctorProfile[],
  filters: {
    specialty?: string;
    city?: string;
    availableNowOnly?: boolean;
    query?: string;
  }
): TelemedicineDoctorProfile[] {
  const q = (filters.query || '').trim().toLowerCase();
  const spec = (filters.specialty || 'All').trim().toLowerCase();
  const city = (filters.city || 'All').trim().toLowerCase();

  return doctors.filter(doc => {
    if (filters.availableNowOnly && !doc.availableNow) {
      return false;
    }
    if (city && city !== 'all') {
      if ((doc.city || '').toLowerCase() !== city) return false;
    }
    if (spec && spec !== 'all') {
      const deptMatch = doc.department.toLowerCase().includes(spec) || doc.specialization.toLowerCase().includes(spec);
      if (!deptMatch) return false;
    }
    if (q) {
      const haystack = `${doc.name} ${doc.department} ${doc.specialization} ${doc.qualification} ${doc.city || ''} ${doc.clinicName || ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function generateDoctorConsultReply(params: {
  doctorName: string;
  specialty: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  message: string;
}): {
  replyText: string;
  suggestedPrescription: OnlineConsultPrescription[];
  advice: string;
} {
  const msgLower = params.message.toLowerCase();
  const specLower = params.specialty.toLowerCase();

  if (specLower.includes('cardio') || msgLower.includes('chest') || msgLower.includes('bp') || msgLower.includes('heart')) {
    return {
      replyText: `Thank you, ${params.patientName}. Based on your age (${params.patientAge}, ${params.patientGender}) and cardiac symptoms, please rest immediately and avoid exertion. If you have crushing chest pain, sweating, or radiating arm/jaw pain, proceed directly to the nearest emergency hospital using our Directions tool. Otherwise, monitor your blood pressure & pulse every 2 hours and share a resting 12-lead ECG at follow-up.`,
      suggestedPrescription: [
        {
          medicine: 'Resting 12-Lead ECG & Troponin Panel',
          dosage: 'Diagnostic Order',
          frequency: 'Once Today',
          duration: 'Immediate',
          notes: 'Complete at nearest diagnostic center or hospital ER'
        },
        {
          medicine: 'Home BP & SpO2 Log',
          dosage: 'Seated 5-min rest',
          frequency: 'Twice Daily',
          duration: '7 Days',
          notes: 'Bring readings to follow-up consult'
        }
      ],
      advice: 'Seek immediate in-person emergency care if chest pain worsens, lasts >10 minutes, or is accompanied by breathlessness.'
    };
  }

  if (specLower.includes('pulmo') || msgLower.includes('breath') || msgLower.includes('asthma') || msgLower.includes('cough')) {
    return {
      replyText: `Hello ${params.patientName}, I have reviewed your respiratory update (${params.patientAge} yrs). Please check your SpO2 level if a pulse oximeter is available. Stay upright, hydrate well with warm fluids, and avoid dust/smoke triggers. If SpO2 drops below 94% or breathing feels labored, use the Nearest Hospital Finder for urgent respiratory support.`,
      suggestedPrescription: [
        {
          medicine: 'Salbutamol / Levosalbutamol Inhaler (Rescue)',
          dosage: '2 puffs via spacer',
          frequency: 'SOS (if wheezing)',
          duration: '5 Days',
          notes: 'Only if previously prescribed and no contraindications'
        },
        {
          medicine: 'Steam Inhalation & Warm Saline Gargle',
          dosage: '10 mins',
          frequency: 'Twice Daily',
          duration: '5 Days',
          notes: 'Supportive airway hydration'
        }
      ],
      advice: 'Monitor oxygen saturation (target ≥95%). Visit urgent care immediately for persistent wheezing or SpO2 <94%.'
    };
  }

  if (specLower.includes('neuro') || msgLower.includes('headache') || msgLower.includes('migraine') || msgLower.includes('dizzy')) {
    return {
      replyText: `Thank you for sharing, ${params.patientName}. For headache/neurological symptoms at age ${params.patientAge}, rest in a quiet, dimly lit room and maintain hydration. Please confirm if you experience any sudden vision changes, limb weakness, or slurred speech—those require urgent in-person hospital evaluation.`,
      suggestedPrescription: [
        {
          medicine: 'Paracetamol 500mg (Symptom Relief)',
          dosage: '1 Tablet after food',
          frequency: 'SOS (Max 3/day)',
          duration: '3 Days',
          notes: 'Avoid if liver disease or allergy exists'
        },
        {
          medicine: 'Headache Trigger & Hydration Diary',
          dosage: 'Daily log',
          frequency: 'Once Daily',
          duration: '14 Days',
          notes: 'Track sleep hours, screen exposure, and onset timing'
        }
      ],
      advice: 'Seek urgent hospital care for sudden thunderclap headache, fever with neck stiffness, or focal neurological weakness.'
    };
  }

  if (specLower.includes('ortho') || msgLower.includes('fracture') || msgLower.includes('joint') || msgLower.includes('back')) {
    return {
      replyText: `Hello ${params.patientName}, I have noted your musculoskeletal concern. Apply RICE protocol (Rest, Ice pack wrapped in cloth for 15 minutes, gentle Compression, Elevation) and avoid weight-bearing on the injured area. If there is visible deformity, severe swelling, or inability to bear weight, an X-ray at the nearest orthopedic hospital is recommended.`,
      suggestedPrescription: [
        {
          medicine: 'Topical Diclofenac Gel 1%',
          dosage: 'Thin local layer',
          frequency: 'Twice Daily',
          duration: '5 Days',
          notes: 'Apply on intact skin only; avoid if NSAID allergy'
        },
        {
          medicine: 'Digital X-Ray of Affected Joint/Region',
          dosage: 'AP & Lateral View',
          frequency: 'Once',
          duration: 'Within 24 Hours',
          notes: 'Rule out hairline fracture or alignment shift'
        }
      ],
      advice: 'Immobilize the limb and visit the nearest Orthopedic/Trauma center if swelling rapidly increases or numbness appears.'
    };
  }

  if (specLower.includes('pediat') || params.patientAge <= 14) {
    return {
      replyText: `Hello, thank you for consulting for ${params.patientName} (${params.patientAge} yrs). Keep the child well-hydrated with ORS/clear fluids, dress in light cotton clothing, and record temperature every 4 hours. Avoid aspirin in children. Seek prompt pediatric hospital review if fever exceeds 102°F (38.9°C), lethargy occurs, or fluid intake drops.`,
      suggestedPrescription: [
        {
          medicine: 'Oral Rehydration Solution (WHO ORS)',
          dosage: 'Small frequent sips',
          frequency: 'Every 30-60 mins',
          duration: '3 Days',
          notes: 'Maintain hydration and electrolyte balance'
        },
        {
          medicine: 'Weight-Based Pediatric Antipyretic Review',
          dosage: 'Confirm dose by weight (kg)',
          frequency: 'Every 6 hrs SOS fever',
          duration: '3 Days',
          notes: 'Verify exact weight-adjusted syrup dose with pharmacist'
        }
      ],
      advice: 'Immediate pediatric emergency care if breathing becomes rapid, child is difficult to wake, or persistent vomiting occurs.'
    };
  }

  return {
    replyText: `Thank you for reaching out, ${params.patientName}. I have noted your symptoms (${params.patientAge} yrs, ${params.patientGender}). Please stay hydrated, monitor your temperature and vital signs, and let me know how long these symptoms have lasted plus any current medications so I can refine your care plan.`,
    suggestedPrescription: [
      {
        medicine: 'Hydration & Vital Signs Monitoring',
        dosage: 'Temp / Pulse / BP check',
        frequency: 'Twice Daily',
        duration: '5 Days',
        notes: 'Share updates in follow-up consultation'
      }
    ],
    advice: 'If symptoms escalate rapidly or red-flag signs develop, proceed to the nearest recommended hospital.'
  };
}
