import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ILLNESS_PRESETS,
  buildDoctorNamePlacesQuery,
  estimateConsultationFee,
  filterRealDoctorSiteAppointments,
  isRealDoctorSiteBooking,
  matchIllnessToSpecialty,
  parseDoctorTimings,
  rankAppointmentDoctors,
  sanitizePhoneForTelHref,
  scoreDoctorNameMatch,
  type AppointmentDoctorCandidate
} from './appointmentDoctorMatcher';

test('matchIllnessToSpecialty maps specific illnesses to accurate specialists', () => {
  const dental = matchIllnessToSpecialty('Severe toothache and gum swelling');
  assert.equal(dental.specialty, 'Dentist');
  assert.ok(dental.nearbyTypes.includes('dentist'));
  assert.equal(dental.urgencyNote, null);

  const cardio = matchIllnessToSpecialty('Chest pain and high BP since morning');
  assert.equal(cardio.specialty, 'Cardiologist');
  assert.equal(cardio.department, 'Cardiology');
  assert.ok(cardio.urgencyNote && cardio.urgencyNote.includes('emergency'));

  const skin = matchIllnessToSpecialty('Skin rash and allergic itching');
  assert.equal(skin.specialty, 'Dermatologist');

  const neuro = matchIllnessToSpecialty('Recurring migraine headache with dizziness');
  assert.equal(neuro.specialty, 'Neurologist');

  const child = matchIllnessToSpecialty('Baby fever and pediatric vaccination');
  assert.equal(child.specialty, 'Pediatrician');

  const gastro = matchIllnessToSpecialty('Pet dard and severe acidity');
  assert.equal(gastro.specialty, 'Gastroenterologist');

  const general = matchIllnessToSpecialty('Mild fever and weakness');
  assert.equal(general.specialty, 'General Physician');
});

test('parseDoctorTimings uses live Google Places weekdayDescriptions when available', () => {
  const mondayDate = new Date('2026-11-23T10:00:00'); // Monday
  const timings = parseDoctorTimings(
    [
      'Monday: 9:00 AM – 1:00 PM, 5:00 PM – 8:00 PM',
      'Tuesday: 9:00 AM – 8:00 PM',
      'Wednesday: 9:00 AM – 8:00 PM',
      'Thursday: 9:00 AM – 8:00 PM',
      'Friday: 9:00 AM – 8:00 PM',
      'Saturday: 9:00 AM – 2:00 PM',
      'Sunday: Closed'
    ],
    'Cardiologist',
    'OPERATIONAL',
    true,
    mondayDate
  );

  assert.equal(timings.isLiveHours, true);
  assert.equal(timings.isOpenNow, true);
  assert.equal(timings.todaySummary, 'Monday: 9:00 AM – 1:00 PM, 5:00 PM – 8:00 PM');
  assert.equal(timings.weeklySchedule.length, 7);
  assert.ok(timings.suggestedSlots.includes('09:30 AM'));
  assert.ok(timings.suggestedSlots.includes('05:30 PM'));
});

test('parseDoctorTimings falls back gracefully to labeled typical OPD hours when unlisted', () => {
  const sundayDate = new Date('2026-11-22T10:00:00'); // Sunday
  const timings = parseDoctorTimings(undefined, 'Dentist', 'OPERATIONAL', null, sundayDate);

  assert.equal(timings.isLiveHours, false);
  assert.ok(timings.todaySummary.startsWith('Sunday:'));
  assert.equal(timings.weeklySchedule.length, 7);
  assert.ok(timings.sourceNote.toLowerCase().includes('confirm via phone'));
  assert.ok(timings.suggestedSlots.length >= 4);
});

test('estimateConsultationFee returns deterministic, specialty-calibrated INR fees', () => {
  const gpFee1 = estimateConsultationFee('General Physician', 4.3, 'Dr. Ananya Sharma');
  const gpFee2 = estimateConsultationFee('General Physician', 4.3, 'Dr. Ananya Sharma');
  const cardioFee = estimateConsultationFee('Cardiologist', 4.8, 'Dr. Rajesh Sinha');

  assert.equal(gpFee1.consultationFee, gpFee2.consultationFee);
  assert.equal(gpFee1.isIndicative, true);
  assert.ok(gpFee1.consultationFee >= 300 && gpFee1.consultationFee <= 600);
  assert.ok(cardioFee.consultationFee > gpFee1.consultationFee);
  assert.ok(cardioFee.followUpFee < cardioFee.consultationFee);
});

test('rankAppointmentDoctors prioritizes illness-matched named doctors, deduplicates, and filters closed', () => {
  const origin = { lat: 25.5941, lng: 85.1376 };
  const illness = matchIllnessToSpecialty('Severe toothache');

  const candidates: AppointmentDoctorCandidate[] = [
    {
      id: 'd1',
      name: 'Dr. Priya Verma Dental Clinic',
      address: 'Boring Road, Patna',
      lat: 25.605,
      lng: 85.125,
      rating: 4.8,
      userRatingCount: 120,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: 'https://maps.google.com/?cid=1',
      phone: '0612 254 1122',
      types: ['dentist', 'doctor'],
      weekdayDescriptions: ['Monday: 10:00 AM – 7:00 PM']
    },
    {
      id: 'd1-dup',
      name: 'Dr. Priya Verma Dental Clinic',
      address: 'Boring Road, Patna',
      lat: 25.6051,
      lng: 85.1251,
      rating: 4.8,
      userRatingCount: 120,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: '0612 254 1122',
      types: ['dentist']
    },
    {
      id: 'd2',
      name: 'City General Polyclinic',
      address: 'Kankarbagh, Patna',
      lat: 25.595,
      lng: 85.139,
      rating: 4.2,
      userRatingCount: 40,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: null,
      types: ['doctor']
    },
    {
      id: 'd3-closed',
      name: 'Dr. Old Closed Dentist',
      address: 'Fraser Road, Patna',
      lat: 25.5945,
      lng: 85.138,
      rating: 4.9,
      userRatingCount: 200,
      businessStatus: 'CLOSED_PERMANENTLY',
      googleMapsUri: null,
      phone: '0612 000 0000',
      types: ['dentist']
    }
  ];

  const ranked = rankAppointmentDoctors(candidates, origin, illness);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].name, 'Dr. Priya Verma Dental Clinic');
  assert.equal(ranked[0].specialty, 'Dentist');
  assert.equal(ranked[0].matchedSpecialtyForIllness, true);
  assert.equal(ranked[0].timings.isLiveHours, true);
  assert.equal(ranked[0].phone, '0612 254 1122');
  assert.ok(ranked[0].fee.consultationFee >= 300);
});

test('sanitizePhoneForTelHref formats valid phone numbers and rejects invalid strings', () => {
  assert.equal(sanitizePhoneForTelHref('+91 612 254-1122'), 'tel:+916122541122');
  assert.equal(sanitizePhoneForTelHref('0612-222333'), 'tel:0612222333');
  assert.equal(sanitizePhoneForTelHref('abc'), null);
  assert.equal(sanitizePhoneForTelHref(null), null);
  assert.ok(ILLNESS_PRESETS.length >= 10);
});

test('filterRealDoctorSiteAppointments shows ONLY bookings made on this site to real doctors', () => {
  const mixed = [
    { id: 'APP-101', doctorId: 'DOC-001', bookingSource: 'seed' },
    { id: 'APP-102', doctorId: 'DOC-002', bookingSource: 'hospital-internal' },
    { id: 'APP-103', doctorId: 'DOC-003', bookingSource: 'real-doctor-site' }, // mock doctor ID rejected
    { id: 'APP-104', doctorId: 'ChIJ_real_place_1', bookingSource: undefined }, // unverified legacy row rejected
    { id: 'APP-201', doctorId: 'ChIJ_real_place_2', bookingSource: 'real-doctor-site' }
  ];

  const filtered = filterRealDoctorSiteAppointments(mixed);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'APP-201');
  assert.equal(isRealDoctorSiteBooking(mixed[0]), false);
  assert.equal(isRealDoctorSiteBooking(mixed[2]), false);
  assert.equal(isRealDoctorSiteBooking(mixed[4]), true);
});

test('buildDoctorNamePlacesQuery normalizes Dr. prefix and clinic context without duplication', () => {
  assert.equal(buildDoctorNamePlacesQuery('Rajesh Kumar'), 'Dr. Rajesh Kumar doctor clinic');
  assert.equal(buildDoctorNamePlacesQuery('Dr. Sharma'), 'Dr. Sharma doctor clinic');
  assert.equal(buildDoctorNamePlacesQuery('Dr. Anita Verma Clinic'), 'Dr. Anita Verma Clinic');
  assert.equal(buildDoctorNamePlacesQuery('  '), 'Dr. doctor clinic');
});

test('scoreDoctorNameMatch and rankAppointmentDoctors prioritize exact/partial doctor name matches', () => {
  assert.equal(scoreDoctorNameMatch('Dr. Rajesh Kumar', 'Rajesh Kumar'), 100);
  assert.ok(scoreDoctorNameMatch('Dr. Rajesh Kumar Heart Clinic', 'Dr. Rajesh Kumar') >= 85);
  assert.ok(scoreDoctorNameMatch('Dr. Ananya Sharma', 'Sharma') >= 70);
  assert.equal(scoreDoctorNameMatch('City Care Polyclinic', 'Dr. Sharma'), 0);

  const origin = { lat: 28.6139, lng: 77.209 };
  const defaultIllness = matchIllnessToSpecialty('High fever');
  const candidates: AppointmentDoctorCandidate[] = [
    {
      id: 'closer-unrelated',
      name: 'Dr. Vivek Gupta General Clinic',
      address: 'Connaught Place, New Delhi',
      lat: 28.6145,
      lng: 77.2095,
      rating: 4.7,
      userRatingCount: 90,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: '011-23331111',
      types: ['doctor']
    },
    {
      id: 'matching-sharma',
      name: 'Dr. Meenakshi Sharma Clinic',
      address: 'South Extension, New Delhi',
      lat: 28.573,
      lng: 77.221,
      rating: 4.8,
      userRatingCount: 140,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: '011-24442222',
      types: ['doctor']
    }
  ];

  const ranked = rankAppointmentDoctors(
    candidates,
    origin,
    defaultIllness,
    '',
    new Date(),
    50,
    'Dr. Sharma'
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].id, 'matching-sharma');
  assert.equal(ranked[0].matchedSpecialtyForIllness, true);
});
