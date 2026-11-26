export type UserRole = 'admin' | 'doctor' | 'receptionist' | 'patient';

export interface User {
  id: string;
  loginId?: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  specialty?: string;
  avatar?: string;
  phone?: string;
  bio?: string;
}

export interface Patient {
  id: string;
  patientId: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: { name: string; relation: string; phone: string };
  medicalHistory: string[];
  allergies: string[];
  currentMedications: string[];
  vitalSigns: {
    bloodPressure: string;
    heartRate: number;
    spO2: number;
    temperature: number;
    respiratoryRate: number;
    recordedAt: string;
  };
  assignedDoctorId?: string;
  ward?: string;
  bedNumber?: string;
  registrationDate: string;
  status: 'Inpatient' | 'Outpatient' | 'Discharged' | 'Emergency';
}

export interface Doctor {
  id: string;
  name: string;
  email: string;
  department: string;
  specialization: string;
  qualification: string;
  phone: string;
  availability: {
    days: string[];
    shift: string;
    room: string;
  };
  activePatients: number;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  date: string;
  timeSlot: string;
  reason: string;
  status: 'Scheduled' | 'In-Progress' | 'Completed' | 'Cancelled';
  notes?: string;
  bookingSource?: 'real-doctor-site' | 'hospital-internal' | 'seed';
  createdAt: string;
}

export interface Medicine {
  id: string;
  name: string;
  category: string;
  dosage: string;
  stock: number;
  minThreshold: number;
  unitPrice: number;
  expiryDate: string;
  batchNumber: string;
  manufacturer: string;
}

export interface BillItem {
  description: string;
  category: 'Consultation' | 'Pharmacy' | 'Laboratory' | 'Room';
  amount: number;
}

export interface Bill {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  date: string;
  items: BillItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  status: 'Paid' | 'Pending' | 'Partially Paid';
  paymentMethod?: string;
  paidAt?: string;
}

export interface DischargeMedication {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface DischargeSummary {
  id: string;
  summaryNumber: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  age: number;
  gender: string;
  bloodGroup: string;
  admissionDate: string;
  dischargeDate: string;
  attendingDoctorId: string;
  attendingDoctorName: string;
  department: string;
  wardBed: string;
  admissionDiagnosis: string;
  dischargeDiagnosis: string;
  secondaryDiagnoses: string[];
  clinicalCourse: string;
  diagnosticFindings: string;
  proceduresPerformed: string[];
  dischargeCondition: 'Stable & Ambulatory' | 'Improved with Assistance' | 'Transferred for Specialized Care' | 'Critical / Palliative';
  dischargeMedications: DischargeMedication[];
  dietaryRestrictions: string;
  activityRestrictions: string;
  warningSigns: string[];
  followUpPlan: string;
  physicianAttestation: string;
  signedAt?: string;
  status: 'Draft' | 'Finalized' | 'Physician-Signed' | 'Delivered to Patient';
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  diagnosis: string;
  symptoms: string[];
  soapNotes?: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
  };
  icdCodes: { code: string; description: string }[];
  prescriptions: { medicine: string; dosage: string; frequency: string; duration: string }[];
  labReports: { testName: string; result: string; normalRange: string; status: 'Normal' | 'Abnormal' | 'Pending' }[];
  doctorObservations: string;
  dischargeSummary?: DischargeSummary;
}

export interface Bed {
  id: string;
  ward: string;
  bedNumber: string;
  type: 'ICU' | 'General' | 'Cardiac Stepdown' | 'Pediatric' | 'Emergency';
  status: 'Occupied' | 'Available' | 'Maintenance' | 'Reserved';
  patientId?: string;
  patientName?: string;
  admittedAt?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: string;
  action: string;
  module: string;
  details: string;
}

export interface Department {
  name: string;
  head: string;
  doctorsCount: number;
  bedsTotal: number;
  bedsOccupied: number;
  icon: string;
}

export interface HandoverPatientSBAR {
  patientId: string;
  mrn: string;
  name: string;
  age: number;
  gender: string;
  roomBed: string;
  ward: string;
  codeStatus: 'FULL CODE' | 'DNR' | 'DNI' | 'COMFORT MEASURES';
  illnessSeverity: 'Unstable / Resuscitation' | 'Watcher / Acute' | 'Stable / Improving';
  attendingDoctor: string;
  situation: string;
  background: string;
  assessment: {
    vitalsSummary: string;
    news2Score?: number;
    clinicalImpression: string;
  };
  recommendations: string[];
  contingencies: string;
  criticalAlerts?: string[];
}

export interface HandoverPendingLab {
  id: string;
  testName: string;
  patientName: string;
  patientMrn: string;
  roomBed: string;
  orderedAt: string;
  priority: 'STAT' | 'Urgent' | 'Routine';
  expectedTurnaround: string;
  actionOnResult: string;
}

export interface HandoverTriageAlert {
  id: string;
  patientName: string;
  age: number;
  esiLevel: number;
  urgency: string;
  chiefComplaint: string;
  abnormalVitals: string[];
  bedAssigned?: string;
  waitTime: string;
  escalationStatus: string;
}

export interface ShiftHandoverReport {
  id: string;
  reportNumber: string;
  shiftType: 'Day Shift (07:00 - 15:30)' | 'Evening Shift (15:00 - 23:30)' | 'Night Shift (23:00 - 07:30)';
  department: string;
  generatedAt: string;
  outgoingDoctor: string;
  incomingDoctor: string;
  summaryExecutive: string;
  safetyBriefing: {
    totalInpatients: number;
    criticalWatchersCount: number;
    pendingStatLabsCount: number;
    activeTriageAlertsCount: number;
    icuOccupancyPercent: number;
    isolationRoomsInUse: number;
  };
  patients: HandoverPatientSBAR[];
  pendingLabs: HandoverPendingLab[];
  activeTriageAlerts: HandoverTriageAlert[];
  operationalNotes: string[];
  signatureVerification: {
    outgoingSigned: boolean;
    outgoingSignTime: string;
    incomingAcknowledged: boolean;
    incomingAckTime?: string;
    cryptographicHash: string;
  };
}

export type LocationCategory =
  | 'Hospital Campus'
  | 'Diagnostic Center'
  | 'Pharmacy Hub'
  | 'Outpatient Clinic'
  | 'Research Wing'
  | 'Custom Pin';

export interface SavedLocation {
  id: string;
  name: string;
  category: LocationCategory;
  address: string;
  lat: number;
  lng: number;
  altitude: number;
  heading: number;
  tilt: number;
  range: number;
  placeId?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface OnlineConsultMessage {
  id: string;
  sender: 'patient' | 'doctor' | 'system';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface OnlineConsultPrescription {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  notes?: string;
}

export interface OnlineConsultation {
  id: string;
  consultCode: string;
  patientName: string;
  patientAge: number;
  patientGender: 'Male' | 'Female' | 'Other';
  patientId?: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  qualification: string;
  mode: 'Video Call' | 'Live Chat';
  slot: string;
  issueSummary: string;
  consultationFee: number;
  status: 'Scheduled' | 'In Consultation' | 'Completed' | 'Cancelled';
  messages: OnlineConsultMessage[];
  prescription: OnlineConsultPrescription[];
  doctorAdvice?: string;
  createdAt: string;
}

