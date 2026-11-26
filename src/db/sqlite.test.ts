import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { HospitalDatabase } from './sqlite';

function createTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'aihms-sqlite-test-'));
}

test('creates 14 SQLite tables, enables WAL & foreign keys, and seeds initial data including Aaditya Sahay', () => {
  const tmpDir = createTempDir();
  const dbPath = path.join(tmpDir, 'test_aihms.db');
  const db = new HospitalDatabase(dbPath);

  try {
    const stats = db.getStats();
    assert.equal(stats.tables.length, 14);
    assert.equal(stats.journalMode, 'WAL');
    assert.equal(stats.foreignKeys, true);
    assert.ok(stats.totalRecords > 0);

    const admin = db.findAdminUser();
    assert.ok(admin);
    assert.equal(admin.name, 'Aaditya Sahay');
    assert.equal(admin.email, 'admin@aihms.org');

    const adminAuth = db.findUserByIdentifier('Aaditya Sahay', 'admin');
    assert.ok(adminAuth);
    assert.equal(adminAuth.password, 'adi17');

    const doctorAuth = db.findUserByIdentifier('DOC-001', 'doctor');
    assert.ok(doctorAuth);
    assert.equal(doctorAuth.password, 'doc@2026');

    const recAuth = db.findUserByIdentifier('REC-001', 'receptionist');
    assert.ok(recAuth);
    assert.equal(recAuth.password, 'rec@2026');

    const patAuth = db.findUserByIdentifier('PAT-001', 'patient');
    assert.ok(patAuth);
    assert.equal(patAuth.password, '');

    assert.equal(db.getPatients().length, 5);
    assert.equal(db.getDoctors().length, 5);
    assert.equal(db.getDepartments().length, 6);
    assert.equal(db.getBeds().length, 16);
    assert.equal(db.getUploadedFiles().length, 3);

    // Online Consultation persistence check
    db.createOnlineConsultation({
      id: 'CON-TEST-1',
      consultCode: 'PRACTO-1001',
      patientName: 'Eleanor Vance',
      patientAge: 62,
      patientGender: 'Female',
      doctorId: 'DOC-001',
      doctorName: 'Dr. Sarah Smith',
      specialty: 'Cardiology',
      qualification: 'MD, FACC',
      mode: 'Video Call',
      slot: 'Instant (5 mins)',
      issueSummary: 'Mild chest tightness',
      consultationFee: 799,
      status: 'In Consultation',
      messages: [],
      prescription: [],
      createdAt: '2026-11-20 08:00:00'
    });
    assert.equal(db.getOnlineConsultations().length, 1);
    assert.equal(db.getOnlineConsultations()[0].consultCode, 'PRACTO-1001');
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('persists patients, appointments, medical records, shift handovers, and uploaded files across DB reopen', () => {
  const tmpDir = createTempDir();
  const dbPath = path.join(tmpDir, 'persist_aihms.db');

  let db = new HospitalDatabase(dbPath);
  db.createPatient({
    id: 'PAT-9001',
    patientId: 'PAT-2026-901',
    name: 'Test Persistent Patient',
    age: 41,
    gender: 'Female',
    bloodGroup: 'A+',
    phone: '+1 555-901-0001',
    email: 'persist.patient@example.com',
    address: '100 Persistence Blvd',
    emergencyContact: { name: 'Alex Test', relation: 'Spouse', phone: '+1 555-901-0002' },
    medicalHistory: ['Mild Hypertension'],
    allergies: ['Latex'],
    currentMedications: ['Amlodipine 5mg'],
    vitalSigns: {
      bloodPressure: '124/80',
      heartRate: 72,
      spO2: 99,
      temperature: 36.7,
      respiratoryRate: 16,
      recordedAt: '2026-11-06 09:00'
    },
    assignedDoctorId: 'DOC-001',
    registrationDate: '2026-11-06',
    status: 'Outpatient'
  });

  db.createAppointment({
    id: 'APP-9001',
    patientId: 'PAT-9001',
    patientName: 'Test Persistent Patient',
    doctorId: 'DOC-001',
    doctorName: 'Dr. Sarah Smith',
    department: 'Cardiology',
    date: '2026-11-10',
    timeSlot: '11:00 AM',
    reason: 'Cardiac evaluation',
    status: 'Scheduled',
    createdAt: '2026-11-06'
  });

  db.addUploadedFile({
    id: 'FILE-TEST-1',
    name: 'lab_panel_test.csv',
    size: '4.2 KB',
    type: 'csv',
    uploadedAt: '2026-11-06 10:00',
    recordCount: 12,
    description: 'Unit test dataset upload',
    url: '/uploads/lab_panel_test.csv',
    uploadedBy: 'Aaditya Sahay'
  });

  db.saveShiftHandover({
    id: 'SHO-TEST-1',
    reportNumber: 'HANDOVER-TEST-01',
    shiftType: 'Night Shift (23:00 - 07:30)',
    department: 'ICU',
    generatedAt: '2026-11-06 23:00:00',
    outgoingDoctor: 'Dr. Sarah Smith',
    incomingDoctor: 'Dr. Marcus Vance',
    summaryExecutive: 'Night shift handover summary',
    safetyBriefing: {
      totalInpatients: 4,
      criticalWatchersCount: 1,
      pendingStatLabsCount: 1,
      activeTriageAlertsCount: 1,
      icuOccupancyPercent: 50,
      isolationRoomsInUse: 0
    },
    patients: [],
    pendingLabs: [],
    activeTriageAlerts: [],
    operationalNotes: ['All systems nominal'],
    signatureVerification: {
      outgoingSigned: true,
      outgoingSignTime: '2026-11-06 23:00:00',
      incomingAcknowledged: false,
      cryptographicHash: 'SHA256-TEST'
    }
  });
  db.close();

  // Reopen database from disk
  db = new HospitalDatabase(dbPath);
  try {
    const fetchedPatient = db.getPatientById('PAT-9001');
    assert.ok(fetchedPatient);
    assert.equal(fetchedPatient.name, 'Test Persistent Patient');
    assert.deepEqual(fetchedPatient.allergies, ['Latex']);

    const conflict = db.findConflictingAppointment('DOC-001', '2026-11-10', '11:00 AM');
    assert.ok(conflict);
    assert.equal(conflict.id, 'APP-9001');

    const files = db.getUploadedFiles();
    assert.ok(files.some(f => f.id === 'FILE-TEST-1' && f.recordCount === 12));

    const ack = db.acknowledgeShiftHandover('SHO-TEST-1', 'Dr. Elena Rostova');
    assert.ok(ack);
    assert.equal(ack.signatureVerification.incomingAcknowledged, true);
    assert.equal(db.getLatestShiftHandover()?.incomingDoctor, 'Dr. Elena Rostova');

    assert.equal(db.deleteUploadedFile('FILE-TEST-1'), true);
    assert.equal(db.getUploadedFiles().some(f => f.id === 'FILE-TEST-1'), false);

    // Saved Locations & Google Earth Pins persistence
    db.addSavedLocation({
      id: 'LOC-TEST-1',
      name: 'Main Hospital Wing',
      category: 'Hospital Campus',
      address: 'Sector 1 Medical Plaza',
      lat: 28.6139,
      lng: 77.209,
      altitude: 150,
      heading: 30,
      tilt: 60,
      range: 900,
      notes: 'Primary campus pin',
      createdBy: 'Aaditya Sahay',
      createdAt: '2026-11-19 10:00:00'
    });
    assert.ok(db.getSavedLocations().some(l => l.id === 'LOC-TEST-1' && l.lat === 28.6139));
    assert.equal(db.deleteSavedLocation('LOC-TEST-1'), true);
    assert.equal(db.getSavedLocations().some(l => l.id === 'LOC-TEST-1'), false);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('enforces atomic pharmacy stock decrement and discharge summary bed release', () => {
  const tmpDir = createTempDir();
  const dbPath = path.join(tmpDir, 'atomic_aihms.db');
  const db = new HospitalDatabase(dbPath);

  try {
    const res = db.dispenseMedicine('MED-004', 5);
    assert.equal(res.medicine.stock, 13);

    assert.throws(() => db.dispenseMedicine('MED-004', 999), /INSUFFICIENT_STOCK:13/);

    // Verify stock unchanged after failed dispense
    const medAfter = db.getMedicines().find(m => m.id === 'MED-004');
    assert.equal(medAfter?.stock, 13);

    // Finalize discharge for Thomas Jenkins (PAT-004, occupies ICU-03 / BED-3)
    const savedSummary = db.saveDischargeSummary({
      id: 'DS-TEST-004',
      summaryNumber: 'DS-TEST-004',
      patientId: 'PAT-004',
      patientName: 'Thomas Jenkins',
      patientMrn: 'PAT-2024-004',
      age: 74,
      gender: 'Male',
      bloodGroup: 'AB+',
      admissionDate: '2026-11-03',
      dischargeDate: '2026-11-06',
      attendingDoctorId: 'DOC-003',
      attendingDoctorName: 'Dr. Elena Rostova',
      department: 'Pulmonology',
      wardBed: 'ICU (ICU-03)',
      admissionDiagnosis: 'COPD Exacerbation',
      dischargeDiagnosis: 'COPD Stabilized',
      secondaryDiagnoses: ['CHF'],
      clinicalCourse: 'Stabilized on IV steroids and diuretics.',
      diagnosticFindings: 'SpO2 96% on room air',
      proceduresPerformed: ['Telemetry'],
      dischargeCondition: 'Stable & Ambulatory',
      dischargeMedications: [],
      dietaryRestrictions: 'Low sodium',
      activityRestrictions: 'Light walking',
      warningSigns: ['Dyspnea'],
      followUpPlan: '7 days',
      physicianAttestation: 'Signed by Dr. Rostova',
      status: 'Finalized'
    });

    assert.equal(savedSummary.status, 'Finalized');
    assert.ok(savedSummary.signedAt);

    const dischargedPatient = db.getPatientById('PAT-004');
    assert.equal(dischargedPatient?.status, 'Discharged');

    const bed3 = db.getBeds().find(b => b.id === 'BED-3');
    assert.equal(bed3?.status, 'Available');
    assert.equal(bed3?.patientId, undefined);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('migrates existing hospital_db.json data on first SQLite boot and deduplicates batch imports', () => {
  const tmpDir = createTempDir();
  const dbPath = path.join(tmpDir, 'migrated_aihms.db');
  const legacyPath = path.join(tmpDir, 'hospital_db.json');

  const legacyData = {
    users: [
      { id: 'USR-001', name: 'Old Admin', email: 'admin@aihms.org', role: 'admin' }
    ],
    doctors: [
      {
        id: 'DOC-099',
        name: 'Dr. Migrated',
        email: 'migrated@aihms.org',
        department: 'Surgery',
        specialization: 'General Surgery',
        qualification: 'MD',
        phone: '555-0099',
        availability: { days: ['Monday'], shift: '09-17', room: 'S1' },
        activePatients: 1
      }
    ],
    patients: [
      {
        id: 'PAT-LEGACY-1',
        patientId: 'PAT-LEG-001',
        name: 'Legacy Migrated Patient',
        age: 55,
        gender: 'Male',
        bloodGroup: 'O+',
        phone: '555-1234',
        email: 'legacy@example.com',
        address: 'Old St',
        emergencyContact: { name: 'Kin', relation: 'Sibling', phone: '555-0000' },
        medicalHistory: [],
        allergies: [],
        currentMedications: [],
        vitalSigns: { bloodPressure: '120/80', heartRate: 70, spO2: 98, temperature: 36.6, respiratoryRate: 16, recordedAt: '2026-10-01' },
        registrationDate: '2026-10-01',
        status: 'Outpatient'
      }
    ],
    appointments: [],
    medicines: [],
    bills: [],
    medicalRecords: [],
    dischargeSummaries: [],
    beds: [],
    auditLogs: []
  };

  fs.writeFileSync(legacyPath, JSON.stringify(legacyData, null, 2));
  const db = new HospitalDatabase(dbPath, legacyPath);

  try {
    assert.equal(db.findAdminUser()?.name, 'Aaditya Sahay');
    assert.ok(db.getPatientById('PAT-LEGACY-1'));
    assert.ok(db.getDoctors().some(d => d.id === 'DOC-099'));

    const batch: any[] = [
      {
        id: 'PAT-BATCH-1',
        patientId: 'PAT-B-001',
        name: 'Batch One',
        age: 30,
        gender: 'Female',
        bloodGroup: 'B+',
        phone: '555-1111',
        email: 'b1@example.com',
        address: 'Ward',
        emergencyContact: { name: 'E', relation: 'R', phone: '1' },
        medicalHistory: [],
        allergies: [],
        currentMedications: [],
        vitalSigns: { bloodPressure: '120/80', heartRate: 72, spO2: 99, temperature: 36.8, respiratoryRate: 16, recordedAt: '2026-11-06' },
        registrationDate: '2026-11-06',
        status: 'Inpatient'
      }
    ];
    assert.equal(db.batchImportPatients(batch), 1);
    assert.equal(db.batchImportPatients(batch), 0); // Deduplicated by primary/unique key
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('persists edited user profile fields and avatars across DB reopen for all role logins', () => {
  const tmpDir = createTempDir();
  const dbPath = path.join(tmpDir, 'profile_persist_aihms.db');

  let db = new HospitalDatabase(dbPath);
  const adminBefore = db.findUserByIdentifier('ADM-001', 'admin');
  const patientBefore = db.findUserByIdentifier('PAT-001', 'patient');
  assert.ok(adminBefore);
  assert.ok(patientBefore);

  const updatedAdmin = db.updateUserProfile(adminBefore.id, {
    name: 'Aaditya Sahay (Director)',
    email: 'admin@aihms.org',
    phone: '+91 98765 00001',
    department: 'Chief Medical & AI Architecture',
    specialty: 'Clinical Systems Lead',
    bio: 'Managing AarogyaNex AI hospital operations.',
    avatar: '/uploads/avatars/admin-custom.png'
  });
  assert.equal(updatedAdmin?.name, 'Aaditya Sahay (Director)');
  assert.equal(updatedAdmin?.avatar, '/uploads/avatars/admin-custom.png');

  const updatedPatient = db.updateUserProfile(patientBefore.id, {
    name: 'Eleanor Vance-Smith',
    email: 'eleanor.updated@example.com',
    phone: '+91 98765 00004',
    department: 'Patient Care Portal',
    specialty: 'Outpatient Member',
    bio: 'Prefer morning teleconsult slots.',
    avatar: '/uploads/avatars/patient-custom.jpg'
  });
  assert.equal(updatedPatient?.name, 'Eleanor Vance-Smith');
  assert.equal(updatedPatient?.avatar, '/uploads/avatars/patient-custom.jpg');

  // Duplicate email across different users must be rejected
  assert.throws(() => {
    db.updateUserProfile(patientBefore.id, {
      name: 'Eleanor Vance-Smith',
      email: 'admin@aihms.org'
    });
  }, /EMAIL_IN_USE/);

  db.close();

  // Reopen SQLite DB and verify ensureDistinctRoleAccounts did NOT clobber profile edits
  db = new HospitalDatabase(dbPath);
  try {
    const adminAfter = db.findUserByIdentifier('Aaditya Sahay', 'admin');
    assert.ok(adminAfter);
    assert.equal(adminAfter.name, 'Aaditya Sahay (Director)');
    assert.equal(adminAfter.department, 'Chief Medical & AI Architecture');
    assert.equal(adminAfter.bio, 'Managing AarogyaNex AI hospital operations.');
    assert.equal(adminAfter.avatar, '/uploads/avatars/admin-custom.png');
    assert.equal(adminAfter.password, 'adi17');

    const patientAfter = db.findUserByIdentifier('PAT-001', 'patient');
    assert.ok(patientAfter);
    assert.equal(patientAfter.name, 'Eleanor Vance-Smith');
    assert.equal(patientAfter.email, 'eleanor.updated@example.com');
    assert.equal(patientAfter.avatar, '/uploads/avatars/patient-custom.jpg');
    assert.equal(patientAfter.password, '');

    // Binary avatar_blob saved in SQLite stays intact across subsequent text-only profile edits & DB reopens
    const samplePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    db.updateUserProfile(adminAfter.id, {
      name: adminAfter.name,
      email: adminAfter.email,
      avatar: `/api/v1/users/${adminAfter.id}/avatar?v=1001`,
      avatarBlob: samplePng,
      avatarMime: 'image/png'
    });

    // Subsequent text-only edit without avatar must preserve avatar_blob
    db.updateUserProfile(adminAfter.id, {
      name: 'Aaditya Sahay',
      email: adminAfter.email,
      bio: 'Updated bio without changing photo'
    });

    const blobBeforeClose = db.getUserAvatarBlob(adminAfter.id);
    assert.ok(blobBeforeClose);
    assert.equal(blobBeforeClose.mimeType, 'image/png');
    assert.deepEqual(blobBeforeClose.data, samplePng);
    assert.equal(db.getUserById(adminAfter.id)?.avatar, `/api/v1/users/${adminAfter.id}/avatar?v=1001`);
  } finally {
    db.close();
  }

  // Reopen again and confirm binary avatar_blob is still saved until explicitly removed
  db = new HospitalDatabase(dbPath);
  try {
    const adminReopened = db.findUserByIdentifier('ADM-001', 'admin');
    assert.ok(adminReopened);
    assert.equal(adminReopened.avatar, `/api/v1/users/${adminReopened.id}/avatar?v=1001`);
    const blobAfterReopen = db.getUserAvatarBlob(adminReopened.id);
    assert.ok(blobAfterReopen);
    assert.equal(blobAfterReopen.mimeType, 'image/png');
    assert.equal(blobAfterReopen.data.length, 12);

    // Explicit removal clears both avatar URL and stored blob
    db.updateUserProfile(adminReopened.id, {
      name: adminReopened.name,
      email: adminReopened.email,
      avatar: null
    });
    assert.equal(db.getUserById(adminReopened.id)?.avatar, undefined);
    assert.equal(db.getUserAvatarBlob(adminReopened.id), undefined);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


