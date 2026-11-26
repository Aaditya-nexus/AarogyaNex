import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDistanceKm } from './googleEarth';
import {
  COMPASS_DIRECTIONS,
  GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
  LOCATION_RADIUS_OPTIONS,
  MAX_GLOBAL_LOCATION_RADIUS_KM,
  MAX_PHARMACY_RADIUS_KM,
  PHARMACY_RADIUS_OPTIONS,
  buildDirectionalSearchZones,
  destinationPoint,
  estimateTravelDriveMinutes,
  formatDriveDuration,
  getCompassDirection
} from './radialSearch';
import { rankNearbyPharmacies } from './pharmacyFinder';
import { analyzePatientIssueAndProfile, rankNearbyHospitals } from './hospitalMatcher';
import { matchIllnessToSpecialty, rankAppointmentDoctors } from './appointmentDoctorMatcher';

const DELHI = { lat: 28.6139, lng: 77.209 };

test('radius constants provide up to 1000 km for pharmacies and up to 500 km for other sections', () => {
  assert.equal(MAX_PHARMACY_RADIUS_KM, 1000);
  assert.equal(MAX_GLOBAL_LOCATION_RADIUS_KM, 500);

  const maxPharm = Math.max(...PHARMACY_RADIUS_OPTIONS.map(o => o.km));
  const maxGlobal = Math.max(...LOCATION_RADIUS_OPTIONS.map(o => o.km));
  assert.equal(maxPharm, 1000);
  assert.equal(maxGlobal, 500);
});

test('destinationPoint projects accurate coordinates in all 8 compass directions up to 1000 km', () => {
  const bearings = [0, 45, 90, 135, 180, 225, 270, 315];
  for (let i = 0; i < bearings.length; i++) {
    const projected = destinationPoint(DELHI, 800, bearings[i]);
    const dist = calculateDistanceKm(DELHI, projected);
    assert.ok(Math.abs(dist - 800) < 3, `Expected ~800 km at bearing ${bearings[i]}, got ${dist}`);
    const dir = getCompassDirection(DELHI, projected);
    assert.equal(dir, COMPASS_DIRECTIONS[i]);
  }
});

test('buildDirectionalSearchZones covers all 8 directions up to 1000 km with every circle <= 50,000 m', () => {
  const zones1000 = buildDirectionalSearchZones(DELHI, 1_000_000, MAX_PHARMACY_RADIUS_KM);
  assert.ok(zones1000.length >= 9, 'Should include center plus multi-directional zones');

  const coveredDirs = new Set(zones1000.map(z => z.direction));
  assert.ok(coveredDirs.has('CENTER'));
  for (const dir of COMPASS_DIRECTIONS) {
    assert.ok(coveredDirs.has(dir), `Expected direction ${dir} to be covered in 1000 km search`);
  }

  for (const z of zones1000) {
    assert.ok(
      z.radiusMeters <= GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
      `Zone radius ${z.radiusMeters} exceeded Google Places API 50,000m cap`
    );
    const distFromOrigin = calculateDistanceKm(DELHI, z.center);
    assert.ok(distFromOrigin <= 1000, `Zone center ${distFromOrigin} km exceeded 1000 km`);
  }
});

test('buildDirectionalSearchZones covers all 8 directions up to 500 km for hospitals and appointments', () => {
  const zones500 = buildDirectionalSearchZones(DELHI, 500_000, MAX_GLOBAL_LOCATION_RADIUS_KM);
  const coveredDirs = new Set(zones500.map(z => z.direction));
  assert.ok(coveredDirs.has('CENTER'));
  for (const dir of COMPASS_DIRECTIONS) {
    assert.ok(coveredDirs.has(dir), `Expected direction ${dir} to be covered in 500 km search`);
  }
  for (const z of zones500) {
    assert.ok(z.radiusMeters <= GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS);
    assert.ok(calculateDistanceKm(DELHI, z.center) <= 500);
  }
});

test('buildDirectionalSearchZones uses single center call for radius <= 50 km', () => {
  const zones15 = buildDirectionalSearchZones(DELHI, 15_000, MAX_GLOBAL_LOCATION_RADIUS_KM);
  assert.equal(zones15.length, 1);
  assert.equal(zones15[0].direction, 'CENTER');
  assert.equal(zones15[0].radiusMeters, 15_000);
});

test('rankNearbyPharmacies enforces 1000 km maxRadiusKm and tags compass directions', () => {
  const north400 = destinationPoint(DELHI, 400, 0);
  const west950 = destinationPoint(DELHI, 950, 270);
  const south1250 = destinationPoint(DELHI, 1250, 180);

  const ranked = rankNearbyPharmacies(
    [
      {
        id: 'p-north',
        name: 'Apollo Pharmacy North',
        address: 'Chandigarh Highway',
        lat: north400.lat,
        lng: north400.lng,
        rating: 4.5,
        userRatingCount: 120,
        businessStatus: 'OPERATIONAL',
        googleMapsUri: null,
        phone: null
      },
      {
        id: 'p-west',
        name: 'Jan Aushadhi West',
        address: 'Ahmedabad',
        lat: west950.lat,
        lng: west950.lng,
        rating: 4.6,
        userRatingCount: 80,
        businessStatus: 'OPERATIONAL',
        googleMapsUri: null,
        phone: null
      },
      {
        id: 'p-too-far',
        name: 'Beyond Range Medical',
        address: 'Far South',
        lat: south1250.lat,
        lng: south1250.lng,
        rating: 4.9,
        userRatingCount: 500,
        businessStatus: 'OPERATIONAL',
        googleMapsUri: null,
        phone: null
      }
    ],
    DELHI,
    '',
    'All',
    undefined,
    1000
  );

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].id, 'p-north');
  assert.equal(ranked[0].direction, 'N');
  assert.equal(ranked[1].id, 'p-west');
  assert.equal(ranked[1].direction, 'W');
});

test('rankNearbyHospitals and rankAppointmentDoctors enforce 500 km maxRadiusKm and tag compass direction', () => {
  const east300 = destinationPoint(DELHI, 300, 90);
  const south650 = destinationPoint(DELHI, 650, 180);

  const triage = analyzePatientIssueAndProfile({
    name: 'Test Patient',
    age: 42,
    gender: 'Male',
    issue: 'chest pain'
  });

  const hospitals = rankNearbyHospitals(
    [
      {
        id: 'h-in',
        name: 'Lucknow Heart Hospital',
        address: 'East Highway',
        lat: east300.lat,
        lng: east300.lng,
        rating: 4.5
      },
      {
        id: 'h-out',
        name: 'Far South Medical Center',
        address: 'South',
        lat: south650.lat,
        lng: south650.lng,
        rating: 4.9
      }
    ],
    DELHI,
    triage,
    500
  );

  assert.equal(hospitals.length, 1);
  assert.equal(hospitals[0].id, 'h-in');
  assert.equal(hospitals[0].direction, 'E');

  const illnessMatch = matchIllnessToSpecialty('migraine headache');
  const doctors = rankAppointmentDoctors(
    [
      {
        id: 'd-in',
        name: 'Dr. Neuro Specialist',
        address: 'East Road',
        lat: east300.lat,
        lng: east300.lng,
        rating: 4.7,
        userRatingCount: 40,
        businessStatus: 'OPERATIONAL',
        googleMapsUri: null,
        phone: '+91-9999999999',
        websiteUri: null,
        types: ['doctor'],
        primaryTypeDisplayName: 'Neurologist'
      },
      {
        id: 'd-out',
        name: 'Dr. Far Away',
        address: '650 km South',
        lat: south650.lat,
        lng: south650.lng,
        rating: 4.9,
        userRatingCount: 100,
        businessStatus: 'OPERATIONAL',
        googleMapsUri: null,
        phone: null,
        websiteUri: null,
        types: ['doctor'],
        primaryTypeDisplayName: 'Neurologist'
      }
    ],
    DELHI,
    illnessMatch,
    '',
    new Date(),
    500
  );

  assert.equal(doctors.length, 1);
  assert.equal(doctors[0].id, 'd-in');
  assert.equal(doctors[0].direction, 'E');
});

test('formatDriveDuration formats short and multi-hour regional drives cleanly', () => {
  assert.equal(formatDriveDuration(18), '18 min');
  assert.equal(formatDriveDuration(60), '1h');
  assert.equal(formatDriveDuration(145), '2h 25m');
  assert.ok(estimateTravelDriveMinutes(600) > 400);
});
