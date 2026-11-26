import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import type {
  User,
  Patient,
  Doctor,
  Appointment,
  Medicine,
  Bill,
  MedicalRecord,
  DischargeSummary,
  AuditLog,
  Bed,
  Department,
  ShiftHandoverReport,
  SavedLocation,
  OnlineConsultation,
  UserRole
} from '../types';
import { ROLE_CREDENTIALS } from '../utils/consultLogic';

export interface UploadedFileRecord {
  id: string;
  name: string;
  size: string;
  type: string;
  uploadedAt: string;
  recordCount?: number;
  description?: string;
  url?: string;
  uploadedBy?: string;
}

export interface DatabaseTableStat {
  table: string;
  label: string;
  count: number;
}

export interface DatabaseStats {
  engine: string;
  dbFile: string;
  fileSizeBytes: number;
  journalMode: string;
  foreignKeys: boolean;
  tables: DatabaseTableStat[];
  totalRecords: number;
}

export function getInitialSeedData() {
  const users: (User & { password?: string })[] = [
    {
      id: 'USR-001',
      loginId: ROLE_CREDENTIALS.admin.loginId,
      name: ROLE_CREDENTIALS.admin.displayName,
      email: ROLE_CREDENTIALS.admin.email,
      password: ROLE_CREDENTIALS.admin.password,
      role: 'admin',
      department: ROLE_CREDENTIALS.admin.department,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      phone: '+1 (555) 019-2831'
    },
    {
      id: 'USR-002',
      loginId: ROLE_CREDENTIALS.doctor.loginId,
      name: ROLE_CREDENTIALS.doctor.displayName,
      email: ROLE_CREDENTIALS.doctor.email,
      password: ROLE_CREDENTIALS.doctor.password,
      role: 'doctor',
      department: 'Cardiology',
      specialty: 'Interventional Cardiology',
      avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150',
      phone: '+1 (555) 014-9922'
    },
    {
      id: 'USR-003',
      loginId: ROLE_CREDENTIALS.receptionist.loginId,
      name: ROLE_CREDENTIALS.receptionist.displayName,
      email: ROLE_CREDENTIALS.receptionist.email,
      password: ROLE_CREDENTIALS.receptionist.password,
      role: 'receptionist',
      department: 'Front Desk & Patient Admissions',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      phone: '+1 (555) 018-4411'
    },
    {
      id: 'USR-004',
      loginId: ROLE_CREDENTIALS.patient.loginId,
      name: ROLE_CREDENTIALS.patient.displayName,
      email: ROLE_CREDENTIALS.patient.email,
      password: ROLE_CREDENTIALS.patient.password,
      role: 'patient',
      department: 'Patient Care Portal',
      phone: '+1 (555) 234-5678'
    }
  ];

  const doctors: Doctor[] = [
    {
      id: 'DOC-001',
      name: 'Dr. Sarah Smith',
      email: 'doctor.smith@aihms.org',
      department: 'Cardiology',
      specialization: 'Interventional Cardiology & Heart Failure',
      qualification: 'MD, FACC, Harvard Medical School',
      phone: '+1 (555) 014-9922',
      availability: {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        shift: '08:00 AM - 04:00 PM',
        room: 'Cardio Suite 302'
      },
      activePatients: 14
    },
    {
      id: 'DOC-002',
      name: 'Dr. Marcus Vance',
      email: 'marcus.vance@aihms.org',
      department: 'Neurology',
      specialization: 'Stroke & Neurocritical Care',
      qualification: 'MD, PhD, Johns Hopkins Medicine',
      phone: '+1 (555) 015-8833',
      availability: {
        days: ['Monday', 'Wednesday', 'Friday'],
        shift: '09:00 AM - 05:00 PM',
        room: 'Neuro Lab 410'
      },
      activePatients: 11
    },
    {
      id: 'DOC-003',
      name: 'Dr. Elena Rostova',
      email: 'elena.rostova@aihms.org',
      department: 'Pulmonology',
      specialization: 'Critical Care & Respiratory Failure',
      qualification: 'MD, FCCP, Oxford University',
      phone: '+1 (555) 016-7744',
      availability: {
        days: ['Tuesday', 'Thursday', 'Saturday'],
        shift: '08:30 AM - 04:30 PM',
        room: 'Pulmonary Clinic 205'
      },
      activePatients: 16
    },
    {
      id: 'DOC-004',
      name: 'Dr. James Wilson',
      email: 'james.wilson@aihms.org',
      department: 'Orthopedics',
      specialization: 'Trauma & Joint Reconstruction',
      qualification: 'MS (Ortho), Stanford University',
      phone: '+1 (555) 017-6655',
      availability: {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Friday'],
        shift: '09:00 AM - 03:00 PM',
        room: 'Surgical Wing B1'
      },
      activePatients: 9
    },
    {
      id: 'DOC-005',
      name: 'Dr. Priya Nair',
      email: 'priya.nair@aihms.org',
      department: 'Pediatrics',
      specialization: 'Pediatric Pulmonology & Neonatology',
      qualification: 'MD (Peds), FAAP, Columbia University',
      phone: '+1 (555) 018-5566',
      availability: {
        days: ['Monday', 'Tuesday', 'Thursday', 'Friday'],
        shift: '09:30 AM - 05:30 PM',
        room: 'Pediatric Care 108'
      },
      activePatients: 12
    }
  ];

  const departments: Department[] = [
    { name: 'Cardiology', head: 'Dr. Sarah Smith', doctorsCount: 4, bedsTotal: 20, bedsOccupied: 16, icon: 'HeartPulse' },
    { name: 'Neurology', head: 'Dr. Marcus Vance', doctorsCount: 3, bedsTotal: 15, bedsOccupied: 11, icon: 'Brain' },
    { name: 'Pulmonology & ICU', head: 'Dr. Elena Rostova', doctorsCount: 5, bedsTotal: 25, bedsOccupied: 21, icon: 'Lungs' },
    { name: 'Orthopedics', head: 'Dr. James Wilson', doctorsCount: 3, bedsTotal: 18, bedsOccupied: 12, icon: 'Bone' },
    { name: 'Pediatrics', head: 'Dr. Priya Nair', doctorsCount: 4, bedsTotal: 16, bedsOccupied: 9, icon: 'Baby' },
    { name: 'Emergency Medicine', head: 'Aaditya Sahay', doctorsCount: 8, bedsTotal: 30, bedsOccupied: 26, icon: 'Activity' }
  ];

  const patients: Patient[] = [
    {
      id: 'PAT-001',
      patientId: 'PAT-2024-001',
      name: 'Eleanor Vance',
      age: 62,
      gender: 'Female',
      bloodGroup: 'A+',
      phone: '+1 (555) 234-5678',
      email: 'eleanor.vance@example.com',
      address: '742 Evergreen Terrace, Sector 4',
      emergencyContact: { name: 'David Vance', relation: 'Spouse', phone: '+1 (555) 234-5679' },
      medicalHistory: ['Hypertension (10 yrs)', 'Type 2 Diabetes', 'Coronary Artery Disease'],
      allergies: ['Penicillin', 'Sulfa Drugs'],
      currentMedications: ['Metformin 500mg', 'Lisinopril 10mg', 'Atorvastatin 20mg'],
      vitalSigns: {
        bloodPressure: '142/88',
        heartRate: 82,
        spO2: 96,
        temperature: 37.1,
        respiratoryRate: 18,
        recordedAt: '2026-11-05 08:30'
      },
      assignedDoctorId: 'DOC-001',
      ward: 'Cardiac Stepdown',
      bedNumber: 'CSD-04',
      registrationDate: '2026-10-12',
      status: 'Inpatient'
    },
    {
      id: 'PAT-002',
      patientId: 'PAT-2024-002',
      name: 'Robert Martinez',
      age: 48,
      gender: 'Male',
      bloodGroup: 'O+',
      phone: '+1 (555) 876-5432',
      email: 'robert.m@example.com',
      address: '108 West Oak St, Suite 2B',
      emergencyContact: { name: 'Maria Martinez', relation: 'Wife', phone: '+1 (555) 876-5433' },
      medicalHistory: ['Asthma (Mild persistent)', 'Hyperlipidemia'],
      allergies: ['Aspirin', 'Ibuprofen (NSAIDs)'],
      currentMedications: ['Albuterol Inhaler', 'Rosuvastatin 10mg'],
      vitalSigns: {
        bloodPressure: '128/78',
        heartRate: 74,
        spO2: 98,
        temperature: 36.8,
        respiratoryRate: 16,
        recordedAt: '2026-11-05 09:15'
      },
      assignedDoctorId: 'DOC-003',
      ward: 'General Ward A',
      bedNumber: 'GWA-02',
      registrationDate: '2026-10-28',
      status: 'Inpatient'
    },
    {
      id: 'PAT-003',
      patientId: 'PAT-2024-003',
      name: 'Sophia Chen',
      age: 29,
      gender: 'Female',
      bloodGroup: 'B+',
      phone: '+1 (555) 345-6789',
      email: 'sophia.chen@example.com',
      address: '45 Lotus Blossom Way',
      emergencyContact: { name: 'Kenneth Chen', relation: 'Brother', phone: '+1 (555) 345-6780' },
      medicalHistory: ['Migraine with aura', 'Hypothyroidism'],
      allergies: ['Latex'],
      currentMedications: ['Levothyroxine 75mcg', 'Sumatriptan 50mg PRN'],
      vitalSigns: {
        bloodPressure: '118/72',
        heartRate: 68,
        spO2: 99,
        temperature: 36.6,
        respiratoryRate: 14,
        recordedAt: '2026-11-04 14:00'
      },
      assignedDoctorId: 'DOC-002',
      registrationDate: '2026-11-01',
      status: 'Outpatient'
    },
    {
      id: 'PAT-004',
      patientId: 'PAT-2024-004',
      name: 'Thomas Jenkins',
      age: 74,
      gender: 'Male',
      bloodGroup: 'AB+',
      phone: '+1 (555) 901-2345',
      email: 'thomas.j74@example.com',
      address: '502 Pine Grove Lane',
      emergencyContact: { name: 'Sarah Jenkins', relation: 'Daughter', phone: '+1 (555) 901-2346' },
      medicalHistory: ['COPD Stage II', 'Congestive Heart Failure', 'Atrial Fibrillation'],
      allergies: ['Ciprofloxacin', 'Codeine'],
      currentMedications: ['Furosemide 40mg', 'Apixaban 5mg', 'Tiotropium 18mcg'],
      vitalSigns: {
        bloodPressure: '108/64',
        heartRate: 98,
        spO2: 92,
        temperature: 38.4,
        respiratoryRate: 24,
        recordedAt: '2026-11-05 10:45'
      },
      assignedDoctorId: 'DOC-003',
      ward: 'ICU',
      bedNumber: 'ICU-03',
      registrationDate: '2026-11-03',
      status: 'Emergency'
    },
    {
      id: 'PAT-005',
      patientId: 'PAT-2024-005',
      name: 'Liam Alexander',
      age: 8,
      gender: 'Male',
      bloodGroup: 'O-',
      phone: '+1 (555) 678-1234',
      email: 'alexander.family@example.com',
      address: '12 Maple Leaf Court',
      emergencyContact: { name: 'Rachel Alexander', relation: 'Mother', phone: '+1 (555) 678-1234' },
      medicalHistory: ['Febrile seizures (past)', 'Seasonal allergic rhinitis'],
      allergies: ['Amoxicillin', 'Peanuts'],
      currentMedications: ['Cetirizine 5mg syrup'],
      vitalSigns: {
        bloodPressure: '98/62',
        heartRate: 104,
        spO2: 99,
        temperature: 38.2,
        respiratoryRate: 22,
        recordedAt: '2026-11-05 11:20'
      },
      assignedDoctorId: 'DOC-005',
      ward: 'Pediatric',
      bedNumber: 'PED-01',
      registrationDate: '2026-11-04',
      status: 'Inpatient'
    }
  ];

  // Do not pre-seed mock appointments — appointments are created only when booked by users on this site.
  const appointments: Appointment[] = [];

  const medicines: Medicine[] = [
    {
      id: 'MED-001',
      name: 'Amoxicillin & Clavulanate (Augmentin)',
      category: 'Antibiotics',
      dosage: '625 mg Oral Tablet',
      stock: 140,
      minThreshold: 40,
      unitPrice: 18.5,
      expiryDate: '2027-08-15',
      batchNumber: 'AUG-9921',
      manufacturer: 'GlaxoSmithKline'
    },
    {
      id: 'MED-002',
      name: 'Atorvastatin Calcium (Lipitor)',
      category: 'Cardiovascular / Statins',
      dosage: '20 mg Oral Tablet',
      stock: 220,
      minThreshold: 50,
      unitPrice: 12.0,
      expiryDate: '2028-02-10',
      batchNumber: 'LIP-4412',
      manufacturer: 'Pfizer'
    },
    {
      id: 'MED-003',
      name: 'Metformin Hydrochloride (Glucophage)',
      category: 'Antidiabetic',
      dosage: '500 mg Extended Release',
      stock: 310,
      minThreshold: 60,
      unitPrice: 6.5,
      expiryDate: '2027-11-20',
      batchNumber: 'MET-8831',
      manufacturer: 'Merck Healthcare'
    },
    {
      id: 'MED-004',
      name: 'Furosemide (Lasix)',
      category: 'Diuretics',
      dosage: '40 mg Oral / IV Ampoule',
      stock: 18,
      minThreshold: 35,
      unitPrice: 8.75,
      expiryDate: '2026-12-30',
      batchNumber: 'LAS-1120',
      manufacturer: 'Sanofi'
    },
    {
      id: 'MED-005',
      name: 'Warfarin Sodium (Coumadin)',
      category: 'Anticoagulant',
      dosage: '5 mg Oral Tablet',
      stock: 12,
      minThreshold: 30,
      unitPrice: 14.2,
      expiryDate: '2027-04-18',
      batchNumber: 'WAR-7734',
      manufacturer: 'Bristol Myers Squibb'
    },
    {
      id: 'MED-006',
      name: 'Salbutamol / Albuterol Inhaler',
      category: 'Respiratory / Bronchodilator',
      dosage: '100 mcg / dose (200 actuations)',
      stock: 65,
      minThreshold: 20,
      unitPrice: 24.0,
      expiryDate: '2027-10-01',
      batchNumber: 'ALB-3390',
      manufacturer: 'Cipla Respiratory'
    },
    {
      id: 'MED-007',
      name: 'Ceftriaxone Sodium IV',
      category: 'Antibiotics / 3rd Gen Cephalosporin',
      dosage: '1g IV/IM Vial',
      stock: 8,
      minThreshold: 25,
      unitPrice: 32.0,
      expiryDate: '2027-05-14',
      batchNumber: 'CEF-0092',
      manufacturer: 'Roche Diagnostics'
    },
    {
      id: 'MED-008',
      name: 'Levothyroxine Sodium (Synthroid)',
      category: 'Endocrinology / Thyroid Hormone',
      dosage: '75 mcg Tablet',
      stock: 180,
      minThreshold: 45,
      unitPrice: 9.5,
      expiryDate: '2028-01-30',
      batchNumber: 'SYN-6621',
      manufacturer: 'AbbVie'
    }
  ];

  const bills: Bill[] = [
    {
      id: 'INV-2024-001',
      invoiceNumber: 'INV-2024-001',
      patientId: 'PAT-001',
      patientName: 'Eleanor Vance',
      date: '2026-11-04',
      items: [
        { description: 'Cardiology Specialist Consultation', category: 'Consultation', amount: 180 },
        { description: '12-Lead Electrocardiogram (ECG)', category: 'Laboratory', amount: 95 },
        { description: 'Atorvastatin 20mg & Lisinopril 10mg (30-day supply)', category: 'Pharmacy', amount: 48 },
        { description: 'Cardiac Stepdown Monitoring Ward (2 Nights)', category: 'Room', amount: 700 }
      ],
      subtotal: 1023,
      tax: 51.15,
      discount: 50.0,
      total: 1024.15,
      status: 'Paid',
      paymentMethod: 'Medical Insurance (Aetna Health)',
      paidAt: '2026-11-04 16:30'
    },
    {
      id: 'INV-2024-002',
      invoiceNumber: 'INV-2024-002',
      patientId: 'PAT-004',
      patientName: 'Thomas Jenkins',
      date: '2026-11-05',
      items: [
        { description: 'Emergency Room Resuscitation Fee', category: 'Consultation', amount: 450 },
        { description: 'Arterial Blood Gas & Sepsis Panel', category: 'Laboratory', amount: 280 },
        { description: 'IV Ceftriaxone & IV Furosemide', category: 'Pharmacy', amount: 165 },
        { description: 'ICU High Dependency Bed (1 Night)', category: 'Room', amount: 950 }
      ],
      subtotal: 1845,
      tax: 92.25,
      discount: 0,
      total: 1937.25,
      status: 'Pending'
    },
    {
      id: 'INV-2024-003',
      invoiceNumber: 'INV-2024-003',
      patientId: 'PAT-003',
      patientName: 'Sophia Chen',
      date: '2026-11-05',
      items: [
        { description: 'Neurology Outpatient Consultation', category: 'Consultation', amount: 160 },
        { description: 'Electroencephalogram (EEG) 30-min', category: 'Laboratory', amount: 240 }
      ],
      subtotal: 400,
      tax: 20.0,
      discount: 20.0,
      total: 400.0,
      status: 'Partially Paid',
      paymentMethod: 'Credit Card',
      paidAt: '2026-11-05 12:10'
    }
  ];

  const medicalRecords: MedicalRecord[] = [
    {
      id: 'REC-001',
      patientId: 'PAT-001',
      patientName: 'Eleanor Vance',
      doctorId: 'DOC-001',
      doctorName: 'Dr. Sarah Smith',
      date: '2026-11-04',
      diagnosis: 'Hypertensive Heart Disease with resolving mild cardiac failure',
      symptoms: ['Mild exertional dyspnea', 'Ankle swelling (grade 1)', 'Fatigue'],
      soapNotes: {
        subjective: 'Patient reports improved breathing when climbing stairs. Denies chest pain, orthopnea, or nocturnal awakening.',
        objective: 'BP 138/84, HR 78 bpm, SpO2 97% on room air. S1/S2 regular, no S3 gallop. Trace bilateral pedal edema.',
        assessment: 'NYHA Class II Heart Failure, clinically compensating well on oral neurohormonal blockade.',
        plan: '1. Continue Atorvastatin 20mg and Lisinopril 10mg daily. 2. Low-sodium diet (<2g/day). 3. Repeat BNP in 4 weeks.'
      },
      icdCodes: [
        { code: 'I11.0', description: 'Hypertensive heart disease with heart failure' },
        { code: 'I50.22', description: 'Chronic systolic (congestive) heart failure' }
      ],
      prescriptions: [
        { medicine: 'Lisinopril', dosage: '10 mg', frequency: 'Once daily in the morning', duration: '30 days' },
        { medicine: 'Atorvastatin', dosage: '20 mg', frequency: 'At bedtime', duration: '30 days' }
      ],
      labReports: [
        { testName: 'Serum Creatinine', result: '1.05 mg/dL', normalRange: '0.6 - 1.2 mg/dL', status: 'Normal' },
        { testName: 'eGFR', result: '72 mL/min/1.73m2', normalRange: '> 60 mL/min', status: 'Normal' },
        { testName: 'NT-proBNP', result: '340 pg/mL', normalRange: '< 450 pg/mL', status: 'Normal' }
      ],
      doctorObservations: 'Patient is cooperative and compliant with dietary salt restrictions.'
    }
  ];

  const beds: Bed[] = [
    { id: 'BED-1', ward: 'ICU', bedNumber: 'ICU-01', type: 'ICU', status: 'Available' },
    { id: 'BED-2', ward: 'ICU', bedNumber: 'ICU-02', type: 'ICU', status: 'Available' },
    { id: 'BED-3', ward: 'ICU', bedNumber: 'ICU-03', type: 'ICU', status: 'Occupied', patientId: 'PAT-004', patientName: 'Thomas Jenkins', admittedAt: '2026-11-03' },
    { id: 'BED-4', ward: 'ICU', bedNumber: 'ICU-04', type: 'ICU', status: 'Maintenance' },
    { id: 'BED-5', ward: 'Cardiac Stepdown', bedNumber: 'CSD-01', type: 'Cardiac Stepdown', status: 'Available' },
    { id: 'BED-6', ward: 'Cardiac Stepdown', bedNumber: 'CSD-02', type: 'Cardiac Stepdown', status: 'Available' },
    { id: 'BED-7', ward: 'Cardiac Stepdown', bedNumber: 'CSD-03', type: 'Cardiac Stepdown', status: 'Reserved' },
    { id: 'BED-8', ward: 'Cardiac Stepdown', bedNumber: 'CSD-04', type: 'Cardiac Stepdown', status: 'Occupied', patientId: 'PAT-001', patientName: 'Eleanor Vance', admittedAt: '2026-10-12' },
    { id: 'BED-9', ward: 'General Ward A', bedNumber: 'GWA-01', type: 'General', status: 'Available' },
    { id: 'BED-10', ward: 'General Ward A', bedNumber: 'GWA-02', type: 'General', status: 'Occupied', patientId: 'PAT-002', patientName: 'Robert Martinez', admittedAt: '2026-10-28' },
    { id: 'BED-11', ward: 'General Ward A', bedNumber: 'GWA-03', type: 'General', status: 'Available' },
    { id: 'BED-12', ward: 'General Ward A', bedNumber: 'GWA-04', type: 'General', status: 'Available' },
    { id: 'BED-13', ward: 'Pediatric', bedNumber: 'PED-01', type: 'Pediatric', status: 'Occupied', patientId: 'PAT-005', patientName: 'Liam Alexander', admittedAt: '2026-11-04' },
    { id: 'BED-14', ward: 'Pediatric', bedNumber: 'PED-02', type: 'Pediatric', status: 'Available' },
    { id: 'BED-15', ward: 'Emergency', bedNumber: 'ER-BAY-1', type: 'Emergency', status: 'Available' },
    { id: 'BED-16', ward: 'Emergency', bedNumber: 'ER-BAY-2', type: 'Emergency', status: 'Available' }
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'LOG-001',
      timestamp: '2026-11-05 08:30:15',
      userId: 'USR-001',
      userName: 'Aaditya Sahay',
      userRole: 'admin',
      action: 'SYSTEM_BOOT',
      module: 'Core System',
      details: 'AI-HMS Core Services & SQLite Relational Database initialized in verified state.'
    },
    {
      id: 'LOG-002',
      timestamp: '2026-11-05 09:12:44',
      userId: 'USR-003',
      userName: 'Chloe Lin',
      userRole: 'receptionist',
      action: 'APPOINTMENT_SCHEDULED',
      module: 'Appointments',
      details: 'Scheduled appointment APP-103 for patient Robert Martinez with Dr. Elena Rostova.'
    },
    {
      id: 'LOG-003',
      timestamp: '2026-11-05 09:45:10',
      userId: 'USR-002',
      userName: 'Dr. Sarah Smith',
      userRole: 'doctor',
      action: 'CLINICAL_SCRIBE_SAVED',
      module: 'AI Clinical Scribe',
      details: 'Approved SOAP note for patient Eleanor Vance (PAT-001).'
    },
    {
      id: 'LOG-004',
      timestamp: '2026-11-05 10:15:33',
      userId: 'USR-001',
      userName: 'Aaditya Sahay',
      userRole: 'admin',
      action: 'PHARMACY_STOCK_ALERT',
      module: 'Pharmacy',
      details: 'Low stock notification generated for Ceftriaxone Sodium IV (8 units remaining).'
    }
  ];

  const dischargeSummaries: DischargeSummary[] = [
    {
      id: 'DS-2024-001',
      summaryNumber: 'DS-2024-001',
      patientId: 'PAT-001',
      patientName: 'Eleanor Vance',
      patientMrn: 'PAT-2024-001',
      age: 62,
      gender: 'Female',
      bloodGroup: 'A+',
      admissionDate: '2026-10-12',
      dischargeDate: '2026-11-05',
      attendingDoctorId: 'DOC-001',
      attendingDoctorName: 'Dr. Sarah Smith',
      department: 'Cardiology',
      wardBed: 'Cardiac Stepdown (CSD-04)',
      admissionDiagnosis: 'Acute Decompensated Congestive Heart Failure, NYHA Class III',
      dischargeDiagnosis: 'Hypertensive Cardiomyopathy with Compensated Systolic Heart Failure (NYHA Class II); Type 2 Diabetes Mellitus',
      secondaryDiagnoses: ['Essential Primary Hypertension', 'Coronary Artery Disease', 'Dyslipidemia'],
      clinicalCourse: 'Patient admitted on 2026-10-12 presenting with progressive exertional dyspnea, 2-pillow orthopnea, and bilateral lower extremity edema (Grade 2). Inpatient bedside echocardiography and serial cardiorespiratory telemetry initiated. Patient received IV loop diuresis resulting in net negative 4.2 liters fluid loss. Serial daily examinations demonstrated resolution of lung crackles, softening of heart sounds without gallop, and reduction in ankle edema. Patient ambulates room corridors without exertional desaturation (SpO2 96-98% room air). Baseline serum creatinine maintained stable at 1.05 mg/dL. Discharged in stable, clinically compensated condition.',
      diagnosticFindings: '12-lead ECG: Normal sinus rhythm, rate 74 bpm, left ventricular hypertrophy voltage criteria. Transthoracic Echo: LVEF 48%, mild mitral regurgitation. NT-proBNP: Decreased from 1,420 pg/mL on admission to 340 pg/mL pre-discharge. Creatinine: 1.05 mg/dL; eGFR: 72 mL/min; K+: 4.3 mEq/L.',
      proceduresPerformed: [
        'Continuous Cardiorespiratory Telemetry Monitoring',
        'Serial 12-Lead Electrocardiography (ECG)',
        'Bedside Transthoracic Echocardiographic Evaluation',
        'Controlled Intravenous Diuretic Protocol & Electrolyte Titration'
      ],
      dischargeCondition: 'Stable & Ambulatory',
      dischargeMedications: [
        {
          medicine: 'Lisinopril',
          dosage: '10 mg',
          frequency: 'Once daily in the morning',
          duration: '30 days (Refills x 3)',
          instructions: 'Take with or without food. Monitor home blood pressure weekly.'
        },
        {
          medicine: 'Atorvastatin Calcium',
          dosage: '20 mg',
          frequency: 'Once daily at bedtime',
          duration: '30 days (Refills x 5)',
          instructions: 'Lipid stabilization. Report unexplained muscle soreness.'
        },
        {
          medicine: 'Metformin Hydrochloride',
          dosage: '500 mg Extended Release',
          frequency: 'Once daily with evening meal',
          duration: '30 days',
          instructions: 'Glycemic control. Hold if undergoing contrast imaging or acute illness.'
        }
      ],
      dietaryRestrictions: 'Strict cardiac low-sodium diet (< 2,000 mg sodium per day). Fluid intake moderate (~1.5 to 2.0 L/day). Daily morning weight log; contact clinic if weight increases by > 3 lbs in 24 hours.',
      activityRestrictions: 'Light progressive walking permitted. Avoid strenuous aerobic strain, heavy lifting (> 15 lbs), or extreme temperature exposure for 14 days.',
      warningSigns: [
        'Sudden recurrence or worsening of shortness of breath (especially when lying flat)',
        'Precordial chest tightness, heaviness, or rapid irregular palpitations',
        'Rapid sudden weight gain (> 3 lbs in 1 day or > 5 lbs in 1 week)',
        'Persistent lightheadedness, dizziness, or near-fainting sensations'
      ],
      followUpPlan: 'Post-discharge Cardiology clinic appointment with Dr. Sarah Smith on 2026-11-12 at 10:00 AM (Suite 302). Pre-visit basic metabolic panel (BMP) scheduled 48 hours prior.',
      physicianAttestation: 'I, Dr. Sarah Smith, MD, FACC, certify that I have reviewed the inpatient clinical course, laboratory panels, diagnostic studies, and medication orders. The patient meets objective medical criteria for safe discharge to home with outpatient transitional nursing follow-up.',
      signedAt: '2026-11-05 11:30',
      status: 'Finalized'
    }
  ];

  const uploadedFiles: UploadedFileRecord[] = [
    {
      id: 'DATASET-001',
      name: 'patients_1573db4e.csv',
      size: '64 KB',
      type: 'csv',
      uploadedAt: '2026-11-05 08:00',
      recordCount: 1000,
      description: 'Attached 1,000 Patient Records Dataset (Surgery, Emergency, ICU, General Medicine).',
      url: '/assets/aistudio/patients_1573db4e.csv',
      uploadedBy: 'Aaditya Sahay (Lead Architect)'
    },
    {
      id: 'DATASET-002',
      name: 'Adobe_Scan_12_Jul_2026_bedcae73.pdf',
      size: '4.3 MB',
      type: 'pdf',
      uploadedAt: '2026-11-05 08:30',
      description: 'Attached Multi-Page Scanned Clinical Dossier & Diagnostic Laboratory Reports.',
      url: '/assets/aistudio/Adobe_Scan_12_Jul_2026_bedcae73.pdf',
      uploadedBy: 'Aaditya Sahay (Lead Architect)'
    },
    {
      id: 'DATASET-003',
      name: 'AarogyaNex_AI_Project_Synopsis_36f96813.pdf',
      size: '138 KB',
      type: 'pdf',
      uploadedAt: '2026-11-05 09:00',
      description: 'AarogyaNex AI Official Project Synopsis & Architectural Specification.',
      url: '/assets/aistudio/AarogyaNex_AI_Project_Synopsis_36f96813.pdf',
      uploadedBy: 'Aaditya Sahay (Team Leader)'
    }
  ];

  return {
    users,
    doctors,
    departments,
    patients,
    appointments,
    medicines,
    bills,
    medicalRecords,
    beds,
    auditLogs,
    dischargeSummaries,
    uploadedFiles
  };
}

export class HospitalDatabase {
  public readonly sqlite: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string = path.resolve(process.cwd(), 'aihms.db'), legacyJsonPath?: string) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }

    this.sqlite = new DatabaseSync(dbPath);
    this.sqlite.exec('PRAGMA journal_mode = WAL;');
    this.sqlite.exec('PRAGMA foreign_keys = ON;');
    this.createSchema();
    this.seedOrMigrateIfEmpty(legacyJsonPath);
    this.ensureDistinctRoleAccounts();
  }

  private createSchema() {
    this.sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT DEFAULT 'adi17',
        role TEXT NOT NULL,
        department TEXT,
        specialty TEXT,
        avatar TEXT,
        avatar_blob BLOB,
        avatar_mime TEXT,
        phone TEXT,
        bio TEXT
      );

      CREATE TABLE IF NOT EXISTS doctors (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        department TEXT NOT NULL,
        specialization TEXT NOT NULL,
        qualification TEXT NOT NULL,
        phone TEXT NOT NULL,
        availability_json TEXT NOT NULL,
        active_patients INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS departments (
        name TEXT PRIMARY KEY,
        head TEXT NOT NULL,
        doctors_count INTEGER NOT NULL DEFAULT 0,
        beds_total INTEGER NOT NULL DEFAULT 0,
        beds_occupied INTEGER NOT NULL DEFAULT 0,
        icon TEXT NOT NULL DEFAULT 'Activity'
      );

      CREATE TABLE IF NOT EXISTS patients (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        age INTEGER NOT NULL,
        gender TEXT NOT NULL,
        blood_group TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        address TEXT NOT NULL,
        emergency_contact_json TEXT NOT NULL,
        medical_history_json TEXT NOT NULL,
        allergies_json TEXT NOT NULL,
        current_medications_json TEXT NOT NULL,
        vital_signs_json TEXT NOT NULL,
        assigned_doctor_id TEXT,
        ward TEXT,
        bed_number TEXT,
        registration_date TEXT NOT NULL,
        status TEXT NOT NULL,
        created_seq INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS appointments (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        doctor_id TEXT NOT NULL,
        doctor_name TEXT NOT NULL,
        department TEXT NOT NULL,
        date TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL,
        notes TEXT,
        booking_source TEXT NOT NULL DEFAULT 'hospital-internal',
        created_at TEXT NOT NULL,
        created_seq INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS medicines (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        dosage TEXT NOT NULL,
        stock INTEGER NOT NULL,
        min_threshold INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        expiry_date TEXT NOT NULL,
        batch_number TEXT NOT NULL,
        manufacturer TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bills (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL UNIQUE,
        patient_id TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        date TEXT NOT NULL,
        items_json TEXT NOT NULL,
        subtotal REAL NOT NULL,
        tax REAL NOT NULL,
        discount REAL NOT NULL,
        total REAL NOT NULL,
        status TEXT NOT NULL,
        payment_method TEXT,
        paid_at TEXT,
        created_seq INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS medical_records (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        doctor_id TEXT NOT NULL,
        doctor_name TEXT NOT NULL,
        date TEXT NOT NULL,
        diagnosis TEXT NOT NULL,
        symptoms_json TEXT NOT NULL,
        soap_notes_json TEXT,
        icd_codes_json TEXT NOT NULL,
        prescriptions_json TEXT NOT NULL,
        lab_reports_json TEXT NOT NULL,
        doctor_observations TEXT NOT NULL,
        discharge_summary_json TEXT,
        created_seq INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS discharge_summaries (
        id TEXT PRIMARY KEY,
        summary_number TEXT NOT NULL UNIQUE,
        patient_id TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        patient_mrn TEXT NOT NULL,
        age INTEGER NOT NULL,
        gender TEXT NOT NULL,
        blood_group TEXT NOT NULL,
        admission_date TEXT NOT NULL,
        discharge_date TEXT NOT NULL,
        attending_doctor_id TEXT NOT NULL,
        attending_doctor_name TEXT NOT NULL,
        department TEXT NOT NULL,
        ward_bed TEXT NOT NULL,
        admission_diagnosis TEXT NOT NULL,
        discharge_diagnosis TEXT NOT NULL,
        secondary_diagnoses_json TEXT NOT NULL,
        clinical_course TEXT NOT NULL,
        diagnostic_findings TEXT NOT NULL,
        procedures_performed_json TEXT NOT NULL,
        discharge_condition TEXT NOT NULL,
        discharge_medications_json TEXT NOT NULL,
        dietary_restrictions TEXT NOT NULL,
        activity_restrictions TEXT NOT NULL,
        warning_signs_json TEXT NOT NULL,
        follow_up_plan TEXT NOT NULL,
        physician_attestation TEXT NOT NULL,
        signed_at TEXT,
        status TEXT NOT NULL,
        created_seq INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS beds (
        id TEXT PRIMARY KEY,
        ward TEXT NOT NULL,
        bed_number TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        patient_id TEXT,
        patient_name TEXT,
        admitted_at TEXT
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        user_role TEXT NOT NULL,
        action TEXT NOT NULL,
        module TEXT NOT NULL,
        details TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS shift_handovers (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        report_number TEXT NOT NULL,
        shift_type TEXT NOT NULL,
        department TEXT NOT NULL,
        generated_at TEXT NOT NULL,
        outgoing_doctor TEXT NOT NULL,
        incoming_doctor TEXT NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS uploaded_files (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        size TEXT NOT NULL,
        type TEXT NOT NULL,
        uploaded_at TEXT NOT NULL,
        record_count INTEGER,
        description TEXT,
        url TEXT,
        uploaded_by TEXT
      );

      CREATE TABLE IF NOT EXISTS saved_locations (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        address TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        altitude REAL NOT NULL DEFAULT 120,
        heading REAL NOT NULL DEFAULT 0,
        tilt REAL NOT NULL DEFAULT 60,
        range_meters REAL NOT NULL DEFAULT 850,
        place_id TEXT,
        notes TEXT,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS online_consultations (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        consult_code TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        patient_age INTEGER NOT NULL,
        patient_gender TEXT NOT NULL,
        patient_id TEXT,
        doctor_id TEXT NOT NULL,
        doctor_name TEXT NOT NULL,
        specialty TEXT NOT NULL,
        qualification TEXT NOT NULL,
        mode TEXT NOT NULL,
        slot TEXT NOT NULL,
        issue_summary TEXT NOT NULL,
        consultation_fee REAL NOT NULL DEFAULT 599,
        status TEXT NOT NULL DEFAULT 'Scheduled',
        messages_json TEXT NOT NULL,
        prescription_json TEXT NOT NULL,
        doctor_advice TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_patients_status ON patients(status);
      CREATE INDEX IF NOT EXISTS idx_patients_doctor ON patients(assigned_doctor_id);
      CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(doctor_id, date);
      CREATE INDEX IF NOT EXISTS idx_records_patient ON medical_records(patient_id);
      CREATE INDEX IF NOT EXISTS idx_summaries_patient ON discharge_summaries(patient_id);
      CREATE INDEX IF NOT EXISTS idx_saved_locations_category ON saved_locations(category);
      CREATE INDEX IF NOT EXISTS idx_online_consults_status ON online_consultations(status);
    `);

    // Safe additive column migrations for existing aihms.db files
    const userCols = this.sqlite.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
    if (!userCols.some(c => c.name === 'bio')) {
      this.sqlite.exec('ALTER TABLE users ADD COLUMN bio TEXT');
    }
    if (!userCols.some(c => c.name === 'avatar_blob')) {
      this.sqlite.exec('ALTER TABLE users ADD COLUMN avatar_blob BLOB');
    }
    if (!userCols.some(c => c.name === 'avatar_mime')) {
      this.sqlite.exec('ALTER TABLE users ADD COLUMN avatar_mime TEXT');
    }

    const apptCols = this.sqlite.prepare('PRAGMA table_info(appointments)').all() as Array<{ name: string }>;
    if (!apptCols.some(c => c.name === 'booking_source')) {
      this.sqlite.exec("ALTER TABLE appointments ADD COLUMN booking_source TEXT NOT NULL DEFAULT 'hospital-internal'");
    }
    // Remove legacy pre-seeded mock appointments from existing databases
    this.sqlite.exec("DELETE FROM appointments WHERE id IN ('APP-101', 'APP-102', 'APP-103', 'APP-104', 'APP-105')");
  }

  private ensureDistinctRoleAccounts() {
    // Guarantee every role has its own distinct ID and password even on pre-existing aihms.db files
    const roleSpecs: Array<{
      id: string;
      role: UserRole;
      name: string;
      email: string;
      password: string;
      department: string;
      specialty?: string;
      phone?: string;
    }> = [
      {
        id: 'USR-001',
        role: 'admin',
        name: ROLE_CREDENTIALS.admin.displayName,
        email: ROLE_CREDENTIALS.admin.email,
        password: ROLE_CREDENTIALS.admin.password,
        department: ROLE_CREDENTIALS.admin.department,
        phone: '+1 (555) 019-2831'
      },
      {
        id: 'USR-002',
        role: 'doctor',
        name: ROLE_CREDENTIALS.doctor.displayName,
        email: ROLE_CREDENTIALS.doctor.email,
        password: ROLE_CREDENTIALS.doctor.password,
        department: 'Cardiology',
        specialty: 'Interventional Cardiology',
        phone: '+1 (555) 014-9922'
      },
      {
        id: 'USR-003',
        role: 'receptionist',
        name: ROLE_CREDENTIALS.receptionist.displayName,
        email: ROLE_CREDENTIALS.receptionist.email,
        password: ROLE_CREDENTIALS.receptionist.password,
        department: 'Front Desk & Patient Admissions',
        phone: '+1 (555) 018-4411'
      },
      {
        id: 'USR-004',
        role: 'patient',
        name: ROLE_CREDENTIALS.patient.displayName,
        email: ROLE_CREDENTIALS.patient.email,
        password: ROLE_CREDENTIALS.patient.password,
        department: 'Patient Care Portal',
        phone: '+1 (555) 234-5678'
      }
    ];

    for (const spec of roleSpecs) {
      const existing = this.sqlite
        .prepare('SELECT id, password FROM users WHERE role = ? LIMIT 1')
        .get(spec.role) as { id: string; password?: string } | undefined;
      if (existing) {
        // Preserve user-edited profile fields (name, email, department, specialty, phone, avatar, bio).
        // Only ensure each role has its distinct password if unset or still using legacy default.
        if (!existing.password || (spec.role !== 'admin' && existing.password === 'adi17')) {
          this.sqlite
            .prepare('UPDATE users SET password = ? WHERE id = ?')
            .run(spec.password, existing.id);
        }
      } else {
        this.insertUserInternal({
          id: spec.id,
          loginId: ROLE_CREDENTIALS[spec.role].loginId,
          name: spec.name,
          email: spec.email,
          password: spec.password,
          role: spec.role,
          department: spec.department,
          specialty: spec.specialty,
          phone: spec.phone
        });
      }
    }
  }

  private seedOrMigrateIfEmpty(legacyJsonPath?: string) {
    const userCountRow = this.sqlite.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
    const seed = getInitialSeedData();

    let sourceData: any = null;
    if (userCountRow.cnt === 0) {
      if (legacyJsonPath && fs.existsSync(legacyJsonPath)) {
        try {
          sourceData = JSON.parse(fs.readFileSync(legacyJsonPath, 'utf-8'));
        } catch {
          sourceData = null;
        }
      }
      const dataToInsert = sourceData || seed;

      this.sqlite.exec('BEGIN');
      try {
        // Users
        const usersList = dataToInsert.users?.length ? dataToInsert.users : seed.users;
        for (const u of usersList) {
          this.insertUserInternal({
            ...u,
            name: u.role === 'admin' ? 'Aaditya Sahay' : u.name,
            password: u.password || 'adi17'
          });
        }

        // Doctors
        const doctorsList = dataToInsert.doctors?.length ? dataToInsert.doctors : seed.doctors;
        for (const d of doctorsList) {
          this.insertDoctorInternal(d);
        }

        // Departments
        for (const dept of seed.departments) {
          this.insertDepartmentInternal(dept);
        }

        // Patients
        const patientsList = dataToInsert.patients?.length ? dataToInsert.patients : seed.patients;
        let seq = patientsList.length;
        for (const p of patientsList) {
          this.insertPatientInternal(p, seq--);
        }

        // Appointments
        const apptList = dataToInsert.appointments?.length ? dataToInsert.appointments : seed.appointments;
        let aSeq = apptList.length;
        for (const a of apptList) {
          this.insertAppointmentInternal(a, aSeq--);
        }

        // Medicines
        const medsList = dataToInsert.medicines?.length ? dataToInsert.medicines : seed.medicines;
        for (const m of medsList) {
          this.insertMedicineInternal(m);
        }

        // Bills
        const billsList = dataToInsert.bills?.length ? dataToInsert.bills : seed.bills;
        let bSeq = billsList.length;
        for (const b of billsList) {
          this.insertBillInternal(b, bSeq--);
        }

        // Medical Records
        const recList = dataToInsert.medicalRecords?.length ? dataToInsert.medicalRecords : seed.medicalRecords;
        let rSeq = recList.length;
        for (const r of recList) {
          this.insertMedicalRecordInternal(r, rSeq--);
        }

        // Discharge Summaries
        const dsList = dataToInsert.dischargeSummaries?.length ? dataToInsert.dischargeSummaries : seed.dischargeSummaries;
        let dsSeq = dsList.length;
        for (const ds of dsList) {
          this.insertDischargeSummaryInternal(ds, dsSeq--);
        }

        // Beds
        const bedsList = dataToInsert.beds?.length ? dataToInsert.beds : seed.beds;
        for (const b of bedsList) {
          this.insertBedInternal(b);
        }

        // Audit Logs (insert in reverse so most recent has highest seq)
        const logsList = dataToInsert.auditLogs?.length ? dataToInsert.auditLogs : seed.auditLogs;
        for (let i = logsList.length - 1; i >= 0; i--) {
          const l = logsList[i];
          this.insertAuditLogInternal({
            ...l,
            userName: l.userId === 'USR-001' ? 'Aaditya Sahay' : l.userName
          });
        }

        // Uploaded Files
        for (const f of seed.uploadedFiles) {
          this.insertUploadedFileInternal(f);
        }

        this.sqlite.exec('COMMIT');
      } catch (err) {
        this.sqlite.exec('ROLLBACK');
        throw err;
      }
    } else {
      // Ensure departments & uploadedFiles exist if upgrading existing DB
      const deptCount = (this.sqlite.prepare('SELECT COUNT(*) as cnt FROM departments').get() as { cnt: number }).cnt;
      if (deptCount === 0) {
        for (const dept of seed.departments) {
          this.insertDepartmentInternal(dept);
        }
      }
      const filesCount = (this.sqlite.prepare('SELECT COUNT(*) as cnt FROM uploaded_files').get() as { cnt: number }).cnt;
      if (filesCount === 0) {
        for (const f of seed.uploadedFiles) {
          this.insertUploadedFileInternal(f);
        }
      }
    }
  }

  // ---------------- INTERNAL INSERT HELPERS ----------------
  private insertUserInternal(u: User & { password?: string }) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO users (id, name, email, password, role, department, specialty, avatar, phone, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        u.id || `USR-${Date.now()}`,
        u.name || 'Staff User',
        u.email || `user-${Date.now()}@aihms.org`,
        u.password || 'adi17',
        u.role || 'doctor',
        u.department || null,
        u.specialty || null,
        u.avatar || null,
        u.phone || null,
        u.bio || null
      );
  }

  private insertDoctorInternal(d: Doctor) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO doctors (id, name, email, department, specialization, qualification, phone, availability_json, active_patients)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.id || `DOC-${Date.now()}`,
        d.name || 'Attending Physician',
        d.email || '',
        d.department || 'General Medicine',
        d.specialization || 'Internal Medicine',
        d.qualification || 'MD',
        d.phone || '',
        JSON.stringify(d.availability || { days: ['Monday'], shift: '09:00 AM - 05:00 PM', room: 'Room 101' }),
        Number(d.activePatients || 0)
      );
  }

  private insertDepartmentInternal(dept: Department) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO departments (name, head, doctors_count, beds_total, beds_occupied, icon)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        dept.name || 'Department',
        dept.head || 'Medical Lead',
        Number(dept.doctorsCount || 0),
        Number(dept.bedsTotal || 0),
        Number(dept.bedsOccupied || 0),
        dept.icon || 'Activity'
      );
  }

  private insertPatientInternal(p: Patient, createdSeq: number) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO patients (
          id, patient_id, name, age, gender, blood_group, phone, email, address,
          emergency_contact_json, medical_history_json, allergies_json, current_medications_json,
          vital_signs_json, assigned_doctor_id, ward, bed_number, registration_date, status, created_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        p.id,
        p.patientId || p.id,
        p.name || 'Unnamed Patient',
        Number(p.age || 0),
        p.gender || 'Other',
        p.bloodGroup || 'O+',
        p.phone || '',
        p.email || '',
        p.address || '',
        JSON.stringify(p.emergencyContact || {}),
        JSON.stringify(p.medicalHistory || []),
        JSON.stringify(p.allergies || []),
        JSON.stringify(p.currentMedications || []),
        JSON.stringify(p.vitalSigns || {}),
        p.assignedDoctorId || null,
        p.ward || null,
        p.bedNumber || null,
        p.registrationDate || new Date().toISOString().substring(0, 10),
        p.status || 'Outpatient',
        createdSeq
      );
  }

  private insertAppointmentInternal(a: Appointment, createdSeq: number) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO appointments (
          id, patient_id, patient_name, doctor_id, doctor_name, department, date, time_slot, reason, status, notes, booking_source, created_at, created_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        a.id,
        a.patientId || '',
        a.patientName || 'Patient',
        a.doctorId || '',
        a.doctorName || 'Physician',
        a.department || 'General Medicine',
        a.date || new Date().toISOString().substring(0, 10),
        a.timeSlot || '09:00 AM',
        a.reason || 'Consultation',
        a.status || 'Scheduled',
        a.notes || null,
        a.bookingSource || 'hospital-internal',
        a.createdAt || new Date().toISOString().substring(0, 10),
        createdSeq
      );
  }

  private insertMedicineInternal(m: Medicine) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO medicines (id, name, category, dosage, stock, min_threshold, unit_price, expiry_date, batch_number, manufacturer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        m.id,
        m.name || 'Medication',
        m.category || 'General',
        m.dosage || 'Standard',
        Number(m.stock || 0),
        Number(m.minThreshold || 10),
        Number(m.unitPrice || 0),
        m.expiryDate || '2027-12-31',
        m.batchNumber || '',
        m.manufacturer || ''
      );
  }

  private insertBillInternal(b: Bill, createdSeq: number) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO bills (id, invoice_number, patient_id, patient_name, date, items_json, subtotal, tax, discount, total, status, payment_method, paid_at, created_seq)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.id,
        b.invoiceNumber || b.id,
        b.patientId || '',
        b.patientName || 'Patient',
        b.date || new Date().toISOString().substring(0, 10),
        JSON.stringify(b.items || []),
        Number(b.subtotal || 0),
        Number(b.tax || 0),
        Number(b.discount || 0),
        Number(b.total || 0),
        b.status || 'Pending',
        b.paymentMethod || null,
        b.paidAt || null,
        createdSeq
      );
  }

  private insertMedicalRecordInternal(r: MedicalRecord, createdSeq: number) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO medical_records (
          id, patient_id, patient_name, doctor_id, doctor_name, date, diagnosis, symptoms_json,
          soap_notes_json, icd_codes_json, prescriptions_json, lab_reports_json, doctor_observations, discharge_summary_json, created_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        r.id,
        r.patientId || '',
        r.patientName || 'Patient',
        r.doctorId || 'DOC-001',
        r.doctorName || 'Physician',
        r.date || new Date().toISOString().substring(0, 10),
        r.diagnosis || '',
        JSON.stringify(r.symptoms || []),
        r.soapNotes ? JSON.stringify(r.soapNotes) : null,
        JSON.stringify(r.icdCodes || []),
        JSON.stringify(r.prescriptions || []),
        JSON.stringify(r.labReports || []),
        r.doctorObservations || '',
        r.dischargeSummary ? JSON.stringify(r.dischargeSummary) : null,
        createdSeq
      );
  }

  private insertDischargeSummaryInternal(ds: DischargeSummary, createdSeq: number) {
    const id = ds.id || ds.summaryNumber || `DS-${Date.now()}-${createdSeq}`;
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO discharge_summaries (
          id, summary_number, patient_id, patient_name, patient_mrn, age, gender, blood_group,
          admission_date, discharge_date, attending_doctor_id, attending_doctor_name, department, ward_bed,
          admission_diagnosis, discharge_diagnosis, secondary_diagnoses_json, clinical_course, diagnostic_findings,
          procedures_performed_json, discharge_condition, discharge_medications_json, dietary_restrictions,
          activity_restrictions, warning_signs_json, follow_up_plan, physician_attestation, signed_at, status, created_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        ds.summaryNumber || id,
        ds.patientId || '',
        ds.patientName || 'Patient',
        ds.patientMrn || ds.patientId || '',
        Number(ds.age || 0),
        ds.gender || 'Other',
        ds.bloodGroup || 'O+',
        ds.admissionDate || new Date().toISOString().substring(0, 10),
        ds.dischargeDate || new Date().toISOString().substring(0, 10),
        ds.attendingDoctorId || 'DOC-001',
        ds.attendingDoctorName || 'Attending Physician',
        ds.department || 'Internal Medicine',
        ds.wardBed || 'General Ward',
        ds.admissionDiagnosis || '',
        ds.dischargeDiagnosis || '',
        JSON.stringify(ds.secondaryDiagnoses || []),
        ds.clinicalCourse || '',
        ds.diagnosticFindings || '',
        JSON.stringify(ds.proceduresPerformed || []),
        ds.dischargeCondition || 'Stable & Ambulatory',
        JSON.stringify(ds.dischargeMedications || []),
        ds.dietaryRestrictions || '',
        ds.activityRestrictions || '',
        JSON.stringify(ds.warningSigns || []),
        ds.followUpPlan || '',
        ds.physicianAttestation || '',
        ds.signedAt || null,
        ds.status || 'Finalized',
        createdSeq
      );
  }

  private insertBedInternal(b: Bed) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO beds (id, ward, bed_number, type, status, patient_id, patient_name, admitted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.id,
        b.ward || 'General',
        b.bedNumber || b.id,
        b.type || 'General',
        b.status || 'Available',
        b.patientId || null,
        b.patientName || null,
        b.admittedAt || null
      );
  }

  private insertAuditLogInternal(l: AuditLog) {
    this.sqlite
      .prepare(
        `INSERT INTO audit_logs (id, timestamp, user_id, user_name, user_role, action, module, details)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        l.id || `LOG-${Date.now()}`,
        l.timestamp || new Date().toISOString().replace('T', ' ').substring(0, 19),
        l.userId || 'USR-001',
        l.userName || 'System',
        l.userRole || 'admin',
        l.action || 'EVENT',
        l.module || 'Core System',
        l.details || ''
      );
  }

  private insertUploadedFileInternal(f: UploadedFileRecord) {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO uploaded_files (id, name, size, type, uploaded_at, record_count, description, url, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        f.id,
        f.name,
        f.size,
        f.type,
        f.uploadedAt,
        f.recordCount ?? null,
        f.description || null,
        f.url || null,
        f.uploadedBy || 'Aaditya Sahay (Lead Architect)'
      );
  }

  // ---------------- MAPPERS ----------------
  private mapUser(row: any): User {
    const role = row.role as UserRole;
    return {
      id: row.id,
      loginId: ROLE_CREDENTIALS[role]?.loginId || row.id,
      name: row.name,
      email: row.email,
      role,
      department: row.department || undefined,
      specialty: row.specialty || undefined,
      avatar: row.avatar || undefined,
      phone: row.phone || undefined,
      bio: row.bio || undefined
    };
  }

  private mapPatient(row: any): Patient {
    return {
      id: row.id,
      patientId: row.patient_id,
      name: row.name,
      age: Number(row.age),
      gender: row.gender,
      bloodGroup: row.blood_group,
      phone: row.phone,
      email: row.email,
      address: row.address,
      emergencyContact: JSON.parse(row.emergency_contact_json),
      medicalHistory: JSON.parse(row.medical_history_json),
      allergies: JSON.parse(row.allergies_json),
      currentMedications: JSON.parse(row.current_medications_json),
      vitalSigns: JSON.parse(row.vital_signs_json),
      assignedDoctorId: row.assigned_doctor_id || undefined,
      ward: row.ward || undefined,
      bedNumber: row.bed_number || undefined,
      registrationDate: row.registration_date,
      status: row.status
    };
  }

  private mapDoctor(row: any): Doctor {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      department: row.department,
      specialization: row.specialization,
      qualification: row.qualification,
      phone: row.phone,
      availability: JSON.parse(row.availability_json),
      activePatients: Number(row.active_patients)
    };
  }

  private mapAppointment(row: any): Appointment {
    return {
      id: row.id,
      patientId: row.patient_id,
      patientName: row.patient_name,
      doctorId: row.doctor_id,
      doctorName: row.doctor_name,
      department: row.department,
      date: row.date,
      timeSlot: row.time_slot,
      reason: row.reason,
      status: row.status,
      notes: row.notes || undefined,
      bookingSource: row.booking_source || 'hospital-internal',
      createdAt: row.created_at
    };
  }

  private mapMedicine(row: any): Medicine {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      dosage: row.dosage,
      stock: Number(row.stock),
      minThreshold: Number(row.min_threshold),
      unitPrice: Number(row.unit_price),
      expiryDate: row.expiry_date,
      batchNumber: row.batch_number,
      manufacturer: row.manufacturer
    };
  }

  private mapBill(row: any): Bill {
    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      patientId: row.patient_id,
      patientName: row.patient_name,
      date: row.date,
      items: JSON.parse(row.items_json),
      subtotal: Number(row.subtotal),
      tax: Number(row.tax),
      discount: Number(row.discount),
      total: Number(row.total),
      status: row.status,
      paymentMethod: row.payment_method || undefined,
      paidAt: row.paid_at || undefined
    };
  }

  private mapMedicalRecord(row: any): MedicalRecord {
    return {
      id: row.id,
      patientId: row.patient_id,
      patientName: row.patient_name,
      doctorId: row.doctor_id,
      doctorName: row.doctor_name,
      date: row.date,
      diagnosis: row.diagnosis,
      symptoms: JSON.parse(row.symptoms_json),
      soapNotes: row.soap_notes_json ? JSON.parse(row.soap_notes_json) : undefined,
      icdCodes: JSON.parse(row.icd_codes_json),
      prescriptions: JSON.parse(row.prescriptions_json),
      labReports: JSON.parse(row.lab_reports_json),
      doctorObservations: row.doctor_observations,
      dischargeSummary: row.discharge_summary_json ? JSON.parse(row.discharge_summary_json) : undefined
    };
  }

  private mapDischargeSummary(row: any): DischargeSummary {
    return {
      id: row.id,
      summaryNumber: row.summary_number,
      patientId: row.patient_id,
      patientName: row.patient_name,
      patientMrn: row.patient_mrn,
      age: Number(row.age),
      gender: row.gender,
      bloodGroup: row.blood_group,
      admissionDate: row.admission_date,
      dischargeDate: row.discharge_date,
      attendingDoctorId: row.attending_doctor_id,
      attendingDoctorName: row.attending_doctor_name,
      department: row.department,
      wardBed: row.ward_bed,
      admissionDiagnosis: row.admission_diagnosis,
      dischargeDiagnosis: row.discharge_diagnosis,
      secondaryDiagnoses: JSON.parse(row.secondary_diagnoses_json),
      clinicalCourse: row.clinical_course,
      diagnosticFindings: row.diagnostic_findings,
      proceduresPerformed: JSON.parse(row.procedures_performed_json),
      dischargeCondition: row.discharge_condition,
      dischargeMedications: JSON.parse(row.discharge_medications_json),
      dietaryRestrictions: row.dietary_restrictions,
      activityRestrictions: row.activity_restrictions,
      warningSigns: JSON.parse(row.warning_signs_json),
      followUpPlan: row.follow_up_plan,
      physicianAttestation: row.physician_attestation,
      signedAt: row.signed_at || undefined,
      status: row.status
    };
  }

  private mapBed(row: any): Bed {
    return {
      id: row.id,
      ward: row.ward,
      bedNumber: row.bed_number,
      type: row.type,
      status: row.status,
      patientId: row.patient_id || undefined,
      patientName: row.patient_name || undefined,
      admittedAt: row.admitted_at || undefined
    };
  }

  private mapAuditLog(row: any): AuditLog {
    return {
      id: row.id,
      timestamp: row.timestamp,
      userId: row.user_id,
      userName: row.user_name,
      userRole: row.user_role,
      action: row.action,
      module: row.module,
      details: row.details
    };
  }

  private mapUploadedFile(row: any): UploadedFileRecord {
    return {
      id: row.id,
      name: row.name,
      size: row.size,
      type: row.type,
      uploadedAt: row.uploaded_at,
      recordCount: row.record_count !== null && row.record_count !== undefined ? Number(row.record_count) : undefined,
      description: row.description || undefined,
      url: row.url || undefined,
      uploadedBy: row.uploaded_by || undefined
    };
  }

  private mapSavedLocation(row: any): SavedLocation {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      address: row.address,
      lat: Number(row.lat),
      lng: Number(row.lng),
      altitude: Number(row.altitude ?? 120),
      heading: Number(row.heading ?? 0),
      tilt: Number(row.tilt ?? 60),
      range: Number(row.range_meters ?? 850),
      placeId: row.place_id || undefined,
      notes: row.notes || undefined,
      createdBy: row.created_by,
      createdAt: row.created_at
    };
  }

  // ---------------- REPOSITORY METHODS ----------------

  // Users & Auth
  getUsers(): User[] {
    const rows = this.sqlite.prepare('SELECT * FROM users').all();
    return rows.map(r => this.mapUser(r));
  }

  getUserById(id: string): User | undefined {
    const row = this.sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return row ? this.mapUser(row) : undefined;
  }

  getUserAvatarBlob(id: string): { data: Buffer; mimeType: string } | undefined {
    const row = this.sqlite
      .prepare('SELECT avatar_blob, avatar_mime FROM users WHERE id = ?')
      .get(id) as { avatar_blob?: Uint8Array | Buffer | null; avatar_mime?: string | null } | undefined;
    if (!row || !row.avatar_blob || !row.avatar_mime) return undefined;
    return {
      data: Buffer.isBuffer(row.avatar_blob) ? row.avatar_blob : Buffer.from(row.avatar_blob),
      mimeType: row.avatar_mime
    };
  }

  updateUserProfile(
    id: string,
    updates: {
      name: string;
      email: string;
      phone?: string;
      department?: string;
      specialty?: string;
      bio?: string;
      avatar?: string | null;
      avatarBlob?: Buffer | null;
      avatarMime?: string | null;
    }
  ): User | undefined {
    const existing = this.sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    if (!existing) return undefined;

    const emailConflict = this.sqlite
      .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ? LIMIT 1')
      .get(updates.email, id);
    if (emailConflict) {
      throw new Error('EMAIL_IN_USE');
    }

    const nextAvatar = updates.avatar !== undefined ? (updates.avatar || null) : existing.avatar || null;
    const nextAvatarBlob =
      updates.avatarBlob !== undefined
        ? updates.avatarBlob
        : updates.avatar !== undefined
        ? null
        : existing.avatar_blob || null;
    const nextAvatarMime =
      updates.avatarMime !== undefined
        ? updates.avatarMime
        : updates.avatar !== undefined
        ? null
        : existing.avatar_mime || null;

    this.sqlite
      .prepare(
        `UPDATE users
         SET name = ?, email = ?, phone = ?, department = ?, specialty = ?, bio = ?, avatar = ?, avatar_blob = ?, avatar_mime = ?
         WHERE id = ?`
      )
      .run(
        updates.name,
        updates.email,
        updates.phone || null,
        updates.department || null,
        updates.specialty || null,
        updates.bio || null,
        nextAvatar,
        nextAvatarBlob,
        nextAvatarMime,
        id
      );

    return this.getUserById(id);
  }

  findUserByIdentifier(identifier: string, requiredRole?: UserRole): (User & { password?: string }) | undefined {
    const clean = identifier.trim().toLowerCase();
    const rows = this.sqlite.prepare('SELECT * FROM users').all() as any[];
    const match = rows.find(r => {
      if (requiredRole && r.role !== requiredRole) return false;
      const roleSpec = ROLE_CREDENTIALS[r.role as UserRole];
      const roleLoginId = roleSpec?.loginId?.toLowerCase() || '';
      const roleDefaultName = roleSpec?.displayName?.toLowerCase() || '';
      const roleDefaultEmail = roleSpec?.email?.toLowerCase() || '';
      return (
        r.id.toLowerCase() === clean ||
        roleLoginId === clean ||
        r.email.toLowerCase() === clean ||
        roleDefaultEmail === clean ||
        r.name.toLowerCase() === clean ||
        r.name.toLowerCase().includes(clean) ||
        (roleDefaultName.length > 0 && roleDefaultName === clean) ||
        (r.role === 'admin' && (clean === 'admin' || clean === 'aaditya'))
      );
    });
    if (!match) return undefined;
    return { ...this.mapUser(match), password: match.password };
  }

  private mapOnlineConsultation(row: any): OnlineConsultation {
    return {
      id: row.id,
      consultCode: row.consult_code,
      patientName: row.patient_name,
      patientAge: Number(row.patient_age),
      patientGender: row.patient_gender,
      patientId: row.patient_id || undefined,
      doctorId: row.doctor_id,
      doctorName: row.doctor_name,
      specialty: row.specialty,
      qualification: row.qualification,
      mode: row.mode,
      slot: row.slot,
      issueSummary: row.issue_summary,
      consultationFee: Number(row.consultation_fee ?? 599),
      status: row.status,
      messages: JSON.parse(row.messages_json || '[]'),
      prescription: JSON.parse(row.prescription_json || '[]'),
      doctorAdvice: row.doctor_advice || undefined,
      createdAt: row.created_at
    };
  }

  findAdminUser(): User | undefined {
    const row = this.sqlite.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
    return row ? this.mapUser(row) : undefined;
  }

  upsertUser(u: User & { password?: string }): User {
    this.insertUserInternal(u);
    return u;
  }

  // Audit Logs
  addAudit(userId: string, userName: string, userRole: string, action: string, module: string, details: string): AuditLog {
    const log: AuditLog = {
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      userId,
      userName,
      userRole,
      action,
      module,
      details
    };
    this.insertAuditLogInternal(log);
    // Keep latest 500 logs
    this.sqlite
      .prepare('DELETE FROM audit_logs WHERE seq NOT IN (SELECT seq FROM audit_logs ORDER BY seq DESC LIMIT 500)')
      .run();
    return log;
  }

  getAuditLogs(limit: number = 200): AuditLog[] {
    const rows = this.sqlite.prepare('SELECT * FROM audit_logs ORDER BY seq DESC LIMIT ?').all(limit);
    return rows.map(r => this.mapAuditLog(r));
  }

  // Patients
  getPatients(filters?: { search?: string; status?: string; doctorId?: string }): Patient[] {
    let sql = 'SELECT * FROM patients WHERE 1=1';
    const params: any[] = [];

    if (filters?.status) {
      sql += ' AND LOWER(status) = LOWER(?)';
      params.push(filters.status);
    }
    if (filters?.doctorId) {
      sql += ' AND assigned_doctor_id = ?';
      params.push(filters.doctorId);
    }
    if (filters?.search) {
      sql += ' AND (LOWER(name) LIKE ? OR LOWER(patient_id) LIKE ? OR phone LIKE ?)';
      const like = `%${filters.search.toLowerCase()}%`;
      params.push(like, like, `%${filters.search}%`);
    }

    sql += ' ORDER BY created_seq DESC, rowid DESC';
    const rows = this.sqlite.prepare(sql).all(...params);
    return rows.map(r => this.mapPatient(r));
  }

  getPatientCount(): number {
    return (this.sqlite.prepare('SELECT COUNT(*) as cnt FROM patients').get() as { cnt: number }).cnt;
  }

  getPatientById(idOrPatientId: string): Patient | undefined {
    const row = this.sqlite
      .prepare('SELECT * FROM patients WHERE id = ? OR patient_id = ? LIMIT 1')
      .get(idOrPatientId, idOrPatientId);
    return row ? this.mapPatient(row) : undefined;
  }

  createPatient(p: Patient): Patient {
    const maxSeqRow = this.sqlite.prepare('SELECT COALESCE(MAX(created_seq), 0) as maxSeq FROM patients').get() as { maxSeq: number };
    this.insertPatientInternal(p, maxSeqRow.maxSeq + 1);
    return p;
  }

  batchImportPatients(patientsToImport: Patient[]): number {
    const maxSeqRow = this.sqlite.prepare('SELECT COALESCE(MAX(created_seq), 0) as maxSeq FROM patients').get() as { maxSeq: number };
    let nextSeq = maxSeqRow.maxSeq + 1;
    let added = 0;

    this.sqlite.exec('BEGIN');
    try {
      const stmt = this.sqlite.prepare(
        `INSERT OR IGNORE INTO patients (
          id, patient_id, name, age, gender, blood_group, phone, email, address,
          emergency_contact_json, medical_history_json, allergies_json, current_medications_json,
          vital_signs_json, assigned_doctor_id, ward, bed_number, registration_date, status, created_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const p of patientsToImport) {
        const res = stmt.run(
          p.id,
          p.patientId,
          p.name,
          p.age,
          p.gender,
          p.bloodGroup,
          p.phone,
          p.email,
          p.address,
          JSON.stringify(p.emergencyContact || {}),
          JSON.stringify(p.medicalHistory || []),
          JSON.stringify(p.allergies || []),
          JSON.stringify(p.currentMedications || []),
          JSON.stringify(p.vitalSigns || {}),
          p.assignedDoctorId || null,
          p.ward || null,
          p.bedNumber || null,
          p.registrationDate,
          p.status,
          nextSeq++
        );
        if (res.changes > 0) added++;
      }

      this.sqlite.exec('COMMIT');
      return added;
    } catch (err) {
      this.sqlite.exec('ROLLBACK');
      throw err;
    }
  }

  updatePatient(idOrPatientId: string, patch: Partial<Patient>): Patient | undefined {
    const existing = this.getPatientById(idOrPatientId);
    if (!existing) return undefined;
    const updated: Patient = { ...existing, ...patch };
    const seqRow = this.sqlite
      .prepare('SELECT created_seq FROM patients WHERE id = ?')
      .get(existing.id) as { created_seq: number } | undefined;
    this.insertPatientInternal(updated, seqRow?.created_seq ?? 0);
    return updated;
  }

  deletePatient(idOrPatientId: string): Patient | undefined {
    const existing = this.getPatientById(idOrPatientId);
    if (!existing) return undefined;
    this.sqlite.prepare('DELETE FROM patients WHERE id = ?').run(existing.id);
    return existing;
  }

  // Doctors
  getDoctors(): Doctor[] {
    return this.sqlite.prepare('SELECT * FROM doctors').all().map(r => this.mapDoctor(r));
  }

  getDoctorById(id: string): Doctor | undefined {
    const row = this.sqlite.prepare('SELECT * FROM doctors WHERE id = ?').get(id);
    return row ? this.mapDoctor(row) : undefined;
  }

  createDoctor(d: Doctor): Doctor {
    this.insertDoctorInternal(d);
    return d;
  }

  // Departments
  getDepartments(): Department[] {
    const rows = this.sqlite.prepare('SELECT * FROM departments').all() as any[];
    return rows.map(r => ({
      name: r.name,
      head: r.head,
      doctorsCount: Number(r.doctors_count),
      bedsTotal: Number(r.beds_total),
      bedsOccupied: Number(r.beds_occupied),
      icon: r.icon
    }));
  }

  // Appointments
  getAppointments(filters?: { doctorId?: string; date?: string; status?: string }): Appointment[] {
    let sql = 'SELECT * FROM appointments WHERE 1=1';
    const params: any[] = [];
    if (filters?.doctorId) {
      sql += ' AND doctor_id = ?';
      params.push(filters.doctorId);
    }
    if (filters?.date) {
      sql += ' AND date = ?';
      params.push(filters.date);
    }
    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }
    sql += ' ORDER BY created_seq DESC, rowid DESC';
    return this.sqlite.prepare(sql).all(...params).map(r => this.mapAppointment(r));
  }

  findConflictingAppointment(doctorId: string, date: string, timeSlot: string): Appointment | undefined {
    const row = this.sqlite
      .prepare(
        "SELECT * FROM appointments WHERE doctor_id = ? AND date = ? AND time_slot = ? AND status != 'Cancelled' LIMIT 1"
      )
      .get(doctorId, date, timeSlot);
    return row ? this.mapAppointment(row) : undefined;
  }

  createAppointment(a: Appointment): Appointment {
    const maxSeqRow = this.sqlite.prepare('SELECT COALESCE(MAX(created_seq), 0) as maxSeq FROM appointments').get() as { maxSeq: number };
    this.insertAppointmentInternal(a, maxSeqRow.maxSeq + 1);
    return a;
  }

  updateAppointmentStatus(id: string, status?: Appointment['status'], notes?: string): Appointment | undefined {
    const row = this.sqlite.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    if (!row) return undefined;
    const appt = this.mapAppointment(row);
    if (status) appt.status = status;
    if (notes !== undefined) appt.notes = notes;
    this.sqlite
      .prepare('UPDATE appointments SET status = ?, notes = ? WHERE id = ?')
      .run(appt.status, appt.notes || null, id);
    return appt;
  }

  deleteAppointment(id: string): boolean {
    const info = this.sqlite.prepare('DELETE FROM appointments WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  // Pharmacy
  getMedicines(): Medicine[] {
    return this.sqlite.prepare('SELECT * FROM medicines').all().map(r => this.mapMedicine(r));
  }

  createMedicine(m: Medicine): Medicine {
    this.insertMedicineInternal(m);
    return m;
  }

  dispenseMedicine(medicineId: string, quantity: number): { medicine: Medicine } {
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      const row = this.sqlite.prepare('SELECT * FROM medicines WHERE id = ?').get(medicineId);
      if (!row) {
        throw new Error('NOT_FOUND');
      }
      const med = this.mapMedicine(row);
      if (med.stock < quantity) {
        throw new Error(`INSUFFICIENT_STOCK:${med.stock}`);
      }
      med.stock -= quantity;
      this.sqlite.prepare('UPDATE medicines SET stock = ? WHERE id = ?').run(med.stock, medicineId);
      this.sqlite.exec('COMMIT');
      return { medicine: med };
    } catch (err) {
      this.sqlite.exec('ROLLBACK');
      throw err;
    }
  }

  // Billing
  getBills(): Bill[] {
    return this.sqlite
      .prepare('SELECT * FROM bills ORDER BY created_seq DESC, rowid DESC')
      .all()
      .map(r => this.mapBill(r));
  }

  getBillCount(): number {
    return (this.sqlite.prepare('SELECT COUNT(*) as cnt FROM bills').get() as { cnt: number }).cnt;
  }

  createBill(b: Bill): Bill {
    const maxSeqRow = this.sqlite.prepare('SELECT COALESCE(MAX(created_seq), 0) as maxSeq FROM bills').get() as { maxSeq: number };
    this.insertBillInternal(b, maxSeqRow.maxSeq + 1);
    return b;
  }

  payBill(idOrInvoice: string, paymentMethod: string): Bill | undefined {
    const row = this.sqlite
      .prepare('SELECT * FROM bills WHERE id = ? OR invoice_number = ? LIMIT 1')
      .get(idOrInvoice, idOrInvoice);
    if (!row) return undefined;
    const bill = this.mapBill(row);
    bill.status = 'Paid';
    bill.paymentMethod = paymentMethod || 'Online Payment Gateway';
    bill.paidAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
    this.sqlite
      .prepare('UPDATE bills SET status = ?, payment_method = ?, paid_at = ? WHERE id = ?')
      .run(bill.status, bill.paymentMethod, bill.paidAt, bill.id);
    return bill;
  }

  // Medical Records
  getMedicalRecords(patientId?: string): MedicalRecord[] {
    if (patientId) {
      return this.sqlite
        .prepare('SELECT * FROM medical_records WHERE patient_id = ? ORDER BY created_seq DESC, rowid DESC')
        .all(patientId)
        .map(r => this.mapMedicalRecord(r));
    }
    return this.sqlite
      .prepare('SELECT * FROM medical_records ORDER BY created_seq DESC, rowid DESC')
      .all()
      .map(r => this.mapMedicalRecord(r));
  }

  createMedicalRecord(r: MedicalRecord): MedicalRecord {
    const maxSeqRow = this.sqlite.prepare('SELECT COALESCE(MAX(created_seq), 0) as maxSeq FROM medical_records').get() as { maxSeq: number };
    this.insertMedicalRecordInternal(r, maxSeqRow.maxSeq + 1);
    return r;
  }

  // Discharge Summaries
  getDischargeSummaries(patientId?: string): DischargeSummary[] {
    if (patientId) {
      return this.sqlite
        .prepare('SELECT * FROM discharge_summaries WHERE patient_id = ? ORDER BY created_seq DESC, rowid DESC')
        .all(patientId)
        .map(r => this.mapDischargeSummary(r));
    }
    return this.sqlite
      .prepare('SELECT * FROM discharge_summaries ORDER BY created_seq DESC, rowid DESC')
      .all()
      .map(r => this.mapDischargeSummary(r));
  }

  getDischargeSummaryCount(): number {
    return (this.sqlite.prepare('SELECT COUNT(*) as cnt FROM discharge_summaries').get() as { cnt: number }).cnt;
  }

  saveDischargeSummary(summaryData: DischargeSummary): DischargeSummary {
    const existingRow = this.sqlite
      .prepare('SELECT * FROM discharge_summaries WHERE id = ? OR summary_number = ? LIMIT 1')
      .get(summaryData.id || '', summaryData.summaryNumber || '') as any;

    const total = this.getDischargeSummaryCount();
    const finalizedSummary: DischargeSummary = {
      ...summaryData,
      id: summaryData.id || `DS-2024-${String(total + 1).padStart(3, '0')}`,
      summaryNumber: summaryData.summaryNumber || `DS-2024-${String(total + 1).padStart(3, '0')}`,
      signedAt:
        summaryData.status === 'Physician-Signed' || summaryData.status === 'Finalized'
          ? summaryData.signedAt || new Date().toISOString().replace('T', ' ').substring(0, 16)
          : undefined
    };

    const maxSeqRow = this.sqlite.prepare('SELECT COALESCE(MAX(created_seq), 0) as maxSeq FROM discharge_summaries').get() as { maxSeq: number };
    const seqToUse = existingRow ? existingRow.created_seq : maxSeqRow.maxSeq + 1;

    this.sqlite.exec('BEGIN');
    try {
      this.insertDischargeSummaryInternal(finalizedSummary, seqToUse);

      // Attach to matching medical records for this patient
      this.sqlite
        .prepare('UPDATE medical_records SET discharge_summary_json = ? WHERE patient_id = ?')
        .run(JSON.stringify(finalizedSummary), finalizedSummary.patientId);

      // If finalized/signed, update patient status and release bed
      if (finalizedSummary.status === 'Physician-Signed' || finalizedSummary.status === 'Finalized') {
        this.sqlite
          .prepare("UPDATE patients SET status = 'Discharged' WHERE id = ? OR patient_id = ?")
          .run(finalizedSummary.patientId, finalizedSummary.patientId);

        this.sqlite
          .prepare(
            "UPDATE beds SET status = 'Available', patient_id = NULL, patient_name = NULL, admitted_at = NULL WHERE patient_id = ?"
          )
          .run(finalizedSummary.patientId);

        this.addAudit(
          finalizedSummary.attendingDoctorId || 'DOC-001',
          finalizedSummary.attendingDoctorName || 'Attending Physician',
          'doctor',
          'DISCHARGE_SUMMARY_FINALIZED',
          'Medical Records',
          `Finalized & digitally signed discharge summary ${finalizedSummary.summaryNumber} for patient ${finalizedSummary.patientName}. Bed released, patient discharged.`
        );
      }

      this.sqlite.exec('COMMIT');
      return finalizedSummary;
    } catch (err) {
      this.sqlite.exec('ROLLBACK');
      throw err;
    }
  }

  // Beds
  getBeds(): Bed[] {
    return this.sqlite.prepare('SELECT * FROM beds').all().map(r => this.mapBed(r));
  }

  // Shift Handovers
  saveShiftHandover(report: ShiftHandoverReport): ShiftHandoverReport {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO shift_handovers (id, report_number, shift_type, department, generated_at, outgoing_doctor, incoming_doctor, data_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        report.id,
        report.reportNumber,
        report.shiftType,
        report.department,
        report.generatedAt,
        report.outgoingDoctor,
        report.incomingDoctor,
        JSON.stringify(report)
      );
    return report;
  }

  getLatestShiftHandover(): ShiftHandoverReport | null {
    const row = this.sqlite.prepare('SELECT data_json FROM shift_handovers ORDER BY seq DESC LIMIT 1').get() as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  acknowledgeShiftHandover(reportId: string, incomingDoctorName: string): ShiftHandoverReport | null {
    const row = (this.sqlite.prepare('SELECT data_json FROM shift_handovers WHERE id = ?').get(reportId) ||
      this.sqlite.prepare('SELECT data_json FROM shift_handovers ORDER BY seq DESC LIMIT 1').get()) as
      | { data_json: string }
      | undefined;
    if (!row) return null;

    const report: ShiftHandoverReport = JSON.parse(row.data_json);
    report.signatureVerification.incomingAcknowledged = true;
    report.signatureVerification.incomingAckTime = new Date().toISOString().replace('T', ' ').substring(0, 19);
    report.incomingDoctor = incomingDoctorName;

    this.sqlite
      .prepare('UPDATE shift_handovers SET incoming_doctor = ?, data_json = ? WHERE id = ?')
      .run(incomingDoctorName, JSON.stringify(report), report.id);

    this.addAudit(
      'USR-001',
      incomingDoctorName,
      'doctor',
      'AI_SHIFT_HANDOVER_ACKNOWLEDGED',
      'AI Clinical Handover',
      `Incoming physician ${incomingDoctorName} formally acknowledged and accepted clinical care transfer for handover ${report.reportNumber}.`
    );

    return report;
  }

  // Uploaded Files & Datasets
  getUploadedFiles(): UploadedFileRecord[] {
    const rows = this.sqlite.prepare('SELECT * FROM uploaded_files ORDER BY seq DESC').all();
    return rows.map(r => this.mapUploadedFile(r));
  }

  addUploadedFile(file: UploadedFileRecord): UploadedFileRecord {
    this.insertUploadedFileInternal(file);
    return file;
  }

  deleteUploadedFile(id: string): boolean {
    const res = this.sqlite.prepare('DELETE FROM uploaded_files WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // Saved Locations & Google Earth Pins
  getSavedLocations(): SavedLocation[] {
    const rows = this.sqlite.prepare('SELECT * FROM saved_locations ORDER BY seq DESC').all();
    return rows.map(r => this.mapSavedLocation(r));
  }

  addSavedLocation(loc: SavedLocation): SavedLocation {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO saved_locations (
          id, name, category, address, lat, lng, altitude, heading, tilt, range_meters, place_id, notes, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        loc.id,
        loc.name || 'Pinned Location',
        loc.category || 'Hospital Campus',
        loc.address || '',
        Number(loc.lat),
        Number(loc.lng),
        Number(loc.altitude ?? 120),
        Number(loc.heading ?? 0),
        Number(loc.tilt ?? 60),
        Number(loc.range ?? 850),
        loc.placeId || null,
        loc.notes || null,
        loc.createdBy || 'Aaditya Sahay',
        loc.createdAt || new Date().toISOString().replace('T', ' ').substring(0, 19)
      );
    return loc;
  }

  deleteSavedLocation(id: string): boolean {
    const res = this.sqlite.prepare('DELETE FROM saved_locations WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // Online Doctor Consultations (Practo-Style Telemedicine)
  getOnlineConsultations(): OnlineConsultation[] {
    const rows = this.sqlite.prepare('SELECT * FROM online_consultations ORDER BY seq DESC').all();
    return rows.map(r => this.mapOnlineConsultation(r));
  }

  getOnlineConsultationById(id: string): OnlineConsultation | undefined {
    const row = this.sqlite.prepare('SELECT * FROM online_consultations WHERE id = ?').get(id);
    return row ? this.mapOnlineConsultation(row) : undefined;
  }

  createOnlineConsultation(consult: OnlineConsultation): OnlineConsultation {
    this.sqlite
      .prepare(
        `INSERT OR REPLACE INTO online_consultations (
          id, consult_code, patient_name, patient_age, patient_gender, patient_id,
          doctor_id, doctor_name, specialty, qualification, mode, slot,
          issue_summary, consultation_fee, status, messages_json, prescription_json,
          doctor_advice, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        consult.id,
        consult.consultCode,
        consult.patientName,
        Number(consult.patientAge),
        consult.patientGender,
        consult.patientId || null,
        consult.doctorId,
        consult.doctorName,
        consult.specialty,
        consult.qualification,
        consult.mode,
        consult.slot,
        consult.issueSummary,
        Number(consult.consultationFee ?? 599),
        consult.status,
        JSON.stringify(consult.messages || []),
        JSON.stringify(consult.prescription || []),
        consult.doctorAdvice || null,
        consult.createdAt
      );
    return consult;
  }

  updateOnlineConsultation(id: string, updates: Partial<OnlineConsultation>): OnlineConsultation | undefined {
    const existing = this.getOnlineConsultationById(id);
    if (!existing) return undefined;
    const merged: OnlineConsultation = {
      ...existing,
      ...updates,
      id: existing.id,
      consultCode: existing.consultCode
    };
    this.sqlite
      .prepare(
        `UPDATE online_consultations
         SET status = ?, messages_json = ?, prescription_json = ?, doctor_advice = ?, slot = ?, mode = ?
         WHERE id = ?`
      )
      .run(
        merged.status,
        JSON.stringify(merged.messages || []),
        JSON.stringify(merged.prescription || []),
        merged.doctorAdvice || null,
        merged.slot,
        merged.mode,
        merged.id
      );
    return merged;
  }

  // Database Diagnostics & Export
  getStats(): DatabaseStats {
    const tablesMeta = [
      { table: 'patients', label: 'Patients Registry' },
      { table: 'doctors', label: 'Medical Staff & Doctors' },
      { table: 'departments', label: 'Hospital Departments' },
      { table: 'appointments', label: 'Appointments Schedule' },
      { table: 'medical_records', label: 'Clinical EHR & SOAP Notes' },
      { table: 'discharge_summaries', label: 'Discharge Summaries' },
      { table: 'medicines', label: 'Pharmacy Inventory' },
      { table: 'online_consultations', label: 'Online Doctor Consultations' },
      { table: 'beds', label: 'Ward & ICU Beds' },
      { table: 'shift_handovers', label: 'AI Shift Handovers' },
      { table: 'uploaded_files', label: 'Files & Datasets Vault' },
      { table: 'saved_locations', label: 'Locations & Earth Pins' },
      { table: 'users', label: 'Security User Accounts' },
      { table: 'audit_logs', label: 'Immutable Audit Trail' }
    ];

    const tables: DatabaseTableStat[] = tablesMeta.map(m => {
      const row = this.sqlite.prepare(`SELECT COUNT(*) as cnt FROM ${m.table}`).get() as { cnt: number };
      return { table: m.table, label: m.label, count: Number(row.cnt) };
    });

    const totalRecords = tables.reduce((acc, t) => acc + t.count, 0);
    let fileSizeBytes = 0;
    if (this.dbPath !== ':memory:' && fs.existsSync(this.dbPath)) {
      fileSizeBytes = fs.statSync(this.dbPath).size;
    }

    const journalRow = this.sqlite.prepare('PRAGMA journal_mode').get() as { journal_mode: string };
    const fkRow = this.sqlite.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };

    return {
      engine: 'SQLite 3 (Node.js node:sqlite)',
      dbFile: path.basename(this.dbPath),
      fileSizeBytes,
      journalMode: (journalRow?.journal_mode || 'wal').toUpperCase(),
      foreignKeys: Boolean(fkRow?.foreign_keys),
      tables,
      totalRecords
    };
  }

  exportSnapshot() {
    return {
      exportedAt: new Date().toISOString(),
      engine: 'SQLite 3 (aihms.db)',
      users: this.getUsers(),
      doctors: this.getDoctors(),
      departments: this.getDepartments(),
      patients: this.getPatients(),
      appointments: this.getAppointments(),
      medicines: this.getMedicines(),
      medicalRecords: this.getMedicalRecords(),
      dischargeSummaries: this.getDischargeSummaries(),
      beds: this.getBeds(),
      uploadedFiles: this.getUploadedFiles(),
      savedLocations: this.getSavedLocations(),
      onlineConsultations: this.getOnlineConsultations(),
      auditLogs: this.getAuditLogs()
    };
  }

  close() {
    this.sqlite.close();
  }
}
