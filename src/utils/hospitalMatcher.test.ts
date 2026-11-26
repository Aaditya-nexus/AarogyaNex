import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePatientIssueAndProfile,
  rankNearbyHospitals,
  buildGoogleMapsDirectionsUrl
} from './hospitalMatcher';

test('analyzePatientIssueAndProfile matches cardiac emergency for senior with chest pain and CAD history', () => {
  const result = analyzePatientIssueAndProfile({
    name: 'Eleanor Vance',
    age: 62,
    gender: 'Female',
    issue: 'Severe chest pain and shortness of breath since morning',
    medicalHistory: ['Hypertension (10 yrs)', 'Coronary Artery Disease'],
    allergies: ['Penicillin']
  });

  assert.equal(result.departmentTag, 'Cardiology');
  assert.equal(result.urgency, 'Emergency');
  assert.ok(result.searchQuery.includes('cardiology'));
  assert.ok(result.profileFactors.some(f => f.includes('62')));
  assert.ok(result.profileFactors.some(f => f.includes('Coronary Artery Disease')));
});

test('analyzePatientIssueAndProfile prioritizes Pediatrics for children <= 14', () => {
  const result = analyzePatientIssueAndProfile({
    name: 'Aarav Sharma',
    age: 7,
    gender: 'Male',
    issue: 'High fever and persistent cough for two days'
  });

  assert.ok(result.searchQuery.includes('pediatric'));
  assert.equal(result.urgency, 'Emergency');
  assert.ok(result.profileFactors.some(f => f.toLowerCase().includes('pediatric')));
});

test('analyzePatientIssueAndProfile matches Maternity/OB-GYN for female pregnancy issue but skips OB-GYN for male', () => {
  const femaleRes = analyzePatientIssueAndProfile({
    name: 'Meera Nair',
    age: 28,
    gender: 'Female',
    issue: 'Pregnancy checkup and sudden pelvic pain'
  });
  assert.equal(femaleRes.departmentTag, 'OB-GYN & Maternity');

  const maleRes = analyzePatientIssueAndProfile({
    name: 'Rohan Kumar',
    age: 34,
    gender: 'Male',
    issue: 'Knee fracture after sports injury'
  });
  assert.equal(maleRes.departmentTag, 'Orthopedics');
  assert.equal(maleRes.urgency, 'Urgent');
});

test('rankNearbyHospitals ranks closer specialty-aligned hospitals first and deduplicates entries', () => {
  const match = analyzePatientIssueAndProfile({
    name: 'Test Patient',
    age: 55,
    gender: 'Male',
    issue: 'Chest pain and high blood pressure'
  });

  const ranked = rankNearbyHospitals(
    [
      {
        id: 'h-far',
        name: 'Far Suburban Clinic',
        address: 'Outer Ring Rd',
        lat: 28.75,
        lng: 77.35,
        rating: 4.1,
        isOpenNow: true
      },
      {
        id: 'h-near-cardiac',
        name: 'Metro Heart & Cardiac Multi-Specialty Hospital',
        address: 'Central Delhi',
        lat: 28.62,
        lng: 77.21,
        rating: 4.6,
        isOpenNow: true
      },
      {
        id: 'h-near-cardiac',
        name: 'Metro Heart & Cardiac Multi-Specialty Hospital',
        address: 'Central Delhi',
        lat: 28.62,
        lng: 77.21,
        rating: 4.6,
        isOpenNow: true
      }
    ],
    { lat: 28.6139, lng: 77.209 },
    match
  );

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].id, 'h-near-cardiac');
  assert.equal(ranked[0].specialtyMatched, true);
  assert.ok(ranked[0].distanceKm < 2);
  assert.ok(ranked[0].matchScore > ranked[1].matchScore);
});

test('buildGoogleMapsDirectionsUrl generates valid directions deep link', () => {
  const url = buildGoogleMapsDirectionsUrl(
    { lat: 28.6139, lng: 77.209 },
    { lat: 28.5672, lng: 77.21 },
    'DRIVING'
  );
  assert.ok(url.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(url.includes('origin=28.613900%2C77.209000'));
  assert.ok(url.includes('destination=28.567200%2C77.210000'));
  assert.ok(url.includes('travelmode=driving'));
});
