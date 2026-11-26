import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_LOGIN_CREDENTIALS,
  ACTIVE_LOGIN_ROLES,
  PRACTO_VERIFIED_DOCTORS,
  ROLE_CREDENTIALS,
  buildPractoConsultUrl,
  doesRoleRequirePassword,
  enrichDoctorsForTelemedicine,
  filterTelemedicineDoctors,
  generateDoctorConsultReply,
  isRoleLoginEnabled
} from './consultLogic';
import type { Doctor } from '../types';

const SAMPLE_DOCTORS: Doctor[] = [
  {
    id: 'DOC-001',
    name: 'Dr. Sarah Smith',
    email: 'doctor.smith@aihms.org',
    department: 'Cardiology',
    specialization: 'Interventional Cardiology',
    qualification: 'MD, FACC',
    phone: '+1 555-0101',
    availability: { days: ['Monday'], shift: '08:00 AM - 04:00 PM', room: '302' },
    activePatients: 14
  },
  {
    id: 'DOC-004',
    name: 'Dr. James Wilson',
    email: 'james.wilson@aihms.org',
    department: 'Orthopedics',
    specialization: 'Trauma & Joint Reconstruction',
    qualification: 'MS (Ortho)',
    phone: '+1 555-0104',
    availability: { days: ['Tuesday'], shift: '09:00 AM - 03:00 PM', room: 'B1' },
    activePatients: 9
  }
];

test('ACTIVE_LOGIN_ROLES removes receptionist, enforces passwordless patient login, and preserves Admin adi17 & Doctor doc@2026', () => {
  assert.deepEqual(ACTIVE_LOGIN_ROLES, ['admin', 'doctor', 'patient']);
  assert.equal(ACTIVE_LOGIN_CREDENTIALS.length, 3);
  assert.equal(isRoleLoginEnabled('receptionist'), false);
  assert.equal(isRoleLoginEnabled('admin'), true);
  assert.equal(isRoleLoginEnabled('doctor'), true);
  assert.equal(isRoleLoginEnabled('patient'), true);

  assert.equal(doesRoleRequirePassword('patient'), false);
  assert.equal(ROLE_CREDENTIALS.patient.requiresPassword, false);
  assert.equal(doesRoleRequirePassword('admin'), true);
  assert.equal(doesRoleRequirePassword('doctor'), true);

  const uniqueIds = new Set(ACTIVE_LOGIN_CREDENTIALS.map(s => s.loginId));
  assert.equal(uniqueIds.size, 3, 'Every active role must have a unique loginId');

  assert.equal(ROLE_CREDENTIALS.admin.displayName, 'Aaditya Sahay');
  assert.equal(ROLE_CREDENTIALS.admin.password, 'adi17');
  assert.equal(ROLE_CREDENTIALS.doctor.password, 'doc@2026');
});

test('enrichDoctorsForTelemedicine and filterTelemedicineDoctors filter accurately by specialty and availability', () => {
  const enriched = enrichDoctorsForTelemedicine(SAMPLE_DOCTORS);
  assert.equal(enriched.length, 2);
  assert.equal(enriched[0].availableNow, true);
  assert.equal(enriched[1].availableNow, false);

  const onlyAvailable = filterTelemedicineDoctors(enriched, { availableNowOnly: true });
  assert.equal(onlyAvailable.length, 1);
  assert.equal(onlyAvailable[0].id, 'DOC-001');

  const orthoOnly = filterTelemedicineDoctors(enriched, { specialty: 'Orthopedics' });
  assert.equal(orthoOnly.length, 1);
  assert.equal(orthoOnly[0].id, 'DOC-004');
});

test('PRACTO_VERIFIED_DOCTORS provides real Practo doctors with valid https://www.practo.com profile URLs and city filtering', () => {
  assert.ok(PRACTO_VERIFIED_DOCTORS.length >= 15);
  for (const doc of PRACTO_VERIFIED_DOCTORS) {
    assert.equal(doc.isPractoVerified, true);
    assert.ok(
      doc.practoProfileUrl.startsWith('https://www.practo.com/'),
      `Invalid Practo URL for ${doc.name}: ${doc.practoProfileUrl}`
    );
    assert.ok(doc.clinicName.length > 3);
    assert.ok(doc.city.length > 2);
  }

  const patnaDoctors = filterTelemedicineDoctors(PRACTO_VERIFIED_DOCTORS, { city: 'Patna' });
  assert.ok(patnaDoctors.length >= 2);
  assert.ok(patnaDoctors.some(d => d.name === 'Dr. Rajiv Krishna'));

  const searchAshok = filterTelemedicineDoctors(PRACTO_VERIFIED_DOCTORS, { query: 'Ashok Seth' });
  assert.equal(searchAshok.length, 1);
  assert.equal(
    searchAshok[0].practoProfileUrl,
    'https://www.practo.com/delhi/doctor/dr-ashok-seth-cardiologist'
  );

  const searchUrl = buildPractoConsultUrl({ doctorName: 'Dr. Ashok Seth', city: 'Delhi' });
  assert.ok(searchUrl.startsWith('https://www.practo.com/search/doctors?'));
});

test('generateDoctorConsultReply produces specialty-tailored guidance and e-prescription suggestions', () => {
  const reply = generateDoctorConsultReply({
    doctorName: 'Dr. Sarah Smith',
    specialty: 'Cardiology',
    patientName: 'Eleanor Vance',
    patientAge: 62,
    patientGender: 'Female',
    message: 'I have mild chest discomfort and high BP'
  });

  assert.ok(reply.replyText.includes('Eleanor Vance'));
  assert.ok(reply.suggestedPrescription.length >= 1);
  assert.ok(reply.advice.length > 10);
});
