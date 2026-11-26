import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDoctorSearchQuery,
  buildPractoDoctorLookupUrl,
  inferDoctorSpecialty,
  isIndividualDoctorListing,
  rankNearbyDoctors,
  type NearbyDoctorCandidate
} from './doctorFinder';

test('isIndividualDoctorListing distinguishes named doctors (Dr.) from generic unnamed clinics', () => {
  assert.equal(isIndividualDoctorListing('Dr. Rajesh Kumar - Cardiologist'), true);
  assert.equal(isIndividualDoctorListing('Prof. Dr. A. K. Singh'), true);
  assert.equal(isIndividualDoctorListing('City Polyclinic & Diagnostic Center'), false);
});

test('inferDoctorSpecialty maps doctor names and types to accurate clinical specialties', () => {
  assert.equal(inferDoctorSpecialty('Dr. Nirav Kumar Heart & Cardiology Clinic'), 'Cardiologist');
  assert.equal(inferDoctorSpecialty('Dr. Ananya Sharma Child Care Pediatrics'), 'Pediatrician');
  assert.equal(inferDoctorSpecialty('Dr. R. Verma Skin & Dermatology Centre'), 'Dermatologist');
  assert.equal(inferDoctorSpecialty('Dr. S. Mishra Bone & Joint Ortho Clinic'), 'Orthopedic');
  assert.equal(inferDoctorSpecialty('Dr. A. K. Verma Clinic'), 'General Physician');
});

test('buildDoctorSearchQuery and buildPractoDoctorLookupUrl produce targeted doctor search queries and Practo URLs', () => {
  assert.ok(buildDoctorSearchQuery('Cardiologist').toLowerCase().includes('cardiologist'));
  assert.ok(buildDoctorSearchQuery('All').toLowerCase().includes('dr.'));

  const practoUrl = buildPractoDoctorLookupUrl(
    'Dr. Rajiv Krishna - Heart Clinic',
    'Kankarbagh Main Road, Patna, Bihar 800020, India'
  );
  assert.ok(practoUrl.startsWith('https://www.practo.com/search/doctors?'));
  assert.ok(practoUrl.includes('Patna'));
});

test('rankNearbyDoctors deduplicates, excludes permanently closed doctors, prioritizes named doctors, and filters by specialty', () => {
  const origin = { lat: 25.5941, lng: 85.1376 };
  const candidates: NearbyDoctorCandidate[] = [
    {
      id: 'd-clinic',
      name: 'Central Polyclinic',
      address: 'Station Road, Patna, Bihar 800001, India',
      lat: 25.5948,
      lng: 85.138,
      rating: 4.1,
      userRatingCount: 25,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: 'https://maps.google.com/?q=polyclinic',
      phone: '0612-2220001'
    },
    {
      id: 'd-named-near',
      name: 'Dr. Rajiv Krishna - Cardiologist',
      address: 'Kankarbagh, Patna, Bihar 800020, India',
      lat: 25.597,
      lng: 85.141,
      rating: 4.8,
      userRatingCount: 112,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: 'https://maps.google.com/?q=dr-rajiv',
      phone: '0612-2350002'
    },
    {
      id: 'd-named-dup',
      name: 'Dr. Rajiv Krishna - Cardiologist',
      address: 'Kankarbagh, Patna, Bihar 800020, India',
      lat: 25.5971,
      lng: 85.1411,
      rating: 4.8,
      userRatingCount: 112,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: null
    },
    {
      id: 'd-closed',
      name: 'Dr. Old Closed Clinic',
      address: 'Mithapur, Patna',
      lat: 25.5942,
      lng: 85.1377,
      rating: 4.0,
      userRatingCount: 5,
      businessStatus: 'CLOSED_PERMANENTLY',
      googleMapsUri: null,
      phone: null
    }
  ];

  const allRanked = rankNearbyDoctors(candidates, origin, 'All', '');
  assert.equal(allRanked.length, 2);
  assert.equal(allRanked[0].id, 'd-named-near', 'Named real doctor should rank ahead of unnamed clinic nearby');

  const cardioOnly = rankNearbyDoctors(candidates, origin, 'Cardiologist', '');
  assert.equal(cardioOnly.length, 1);
  assert.equal(cardioOnly[0].specialty, 'Cardiologist');
});
