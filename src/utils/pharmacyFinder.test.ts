import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPharmacyMedicineCatalog,
  buildPharmacyPlacesSearchQuery,
  classifyPharmacyStoreType,
  filterPharmacyMedicines,
  formatInr,
  rankNearbyPharmacies,
  scorePharmacyNameAndCityMatch,
  type NearbyPharmacyCandidate
} from './pharmacyFinder';

test('classifyPharmacyStoreType identifies chains, Jan Aushadhi generic stores, hospital pharmacies, and local chemists', () => {
  assert.equal(classifyPharmacyStoreType('Apollo Pharmacy - Boring Road').type, 'chain');
  assert.equal(classifyPharmacyStoreType('Pradhan Mantri Bhartiya Jan Aushadhi Kendra').type, 'jan-aushadhi');
  assert.equal(classifyPharmacyStoreType('AIIMS Hospital 24x7 Pharmacy').type, 'hospital');
  assert.equal(classifyPharmacyStoreType('Shree Balaji Medical Store').type, 'local');
});

test('buildPharmacyMedicineCatalog produces deterministic per-store medicine list with lower generic pricing for Jan Aushadhi', () => {
  const janAushadhiA = buildPharmacyMedicineCatalog('place-ja-1', 'Jan Aushadhi Kendra');
  const janAushadhiB = buildPharmacyMedicineCatalog('place-ja-1', 'Jan Aushadhi Kendra');
  const apollo = buildPharmacyMedicineCatalog('place-ap-1', 'Apollo Pharmacy');

  assert.deepEqual(janAushadhiA, janAushadhiB);
  assert.ok(janAushadhiA.length >= 24);

  const doloJa = janAushadhiA.find(m => m.brandName === 'Dolo 650');
  const doloApollo = apollo.find(m => m.brandName === 'Dolo 650');
  assert.ok(doloJa && doloApollo);
  assert.ok(doloJa.priceInr < doloApollo.priceInr);
  assert.ok(doloJa.savingsPercent > doloApollo.savingsPercent);
  assert.equal(formatInr(doloApollo.priceInr).startsWith('₹'), true);
});

test('filterPharmacyMedicines matches by brand name, generic salt, and therapeutic category', () => {
  const catalog = buildPharmacyMedicineCatalog('place-1', 'MedPlus Pharmacy');

  const byBrand = filterPharmacyMedicines(catalog, 'Dolo 650');
  assert.equal(byBrand.length, 1);
  assert.equal(byBrand[0].brandName, 'Dolo 650');

  const byGeneric = filterPharmacyMedicines(catalog, 'Paracetamol');
  assert.ok(byGeneric.length >= 3);

  const byCategory = filterPharmacyMedicines(catalog, '', 'Diabetes');
  assert.ok(byCategory.length >= 3);
  assert.ok(byCategory.every(m => m.category === 'Diabetes'));
});

test('rankNearbyPharmacies deduplicates places, excludes permanently closed stores, and ranks closest matching pharmacy first', () => {
  const origin = { lat: 25.5941, lng: 85.1376 };
  const candidates: NearbyPharmacyCandidate[] = [
    {
      id: 'p-far',
      name: 'Apollo Pharmacy Frazer Road',
      address: 'Frazer Road, Patna',
      lat: 25.612,
      lng: 85.145,
      rating: 4.5,
      userRatingCount: 120,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: 'https://maps.google.com/?q=apollo',
      phone: '0612-2221111'
    },
    {
      id: 'p-near',
      name: 'Jan Aushadhi Medical Kendra',
      address: 'Kankarbagh Main Road, Patna',
      lat: 25.596,
      lng: 85.139,
      rating: 4.3,
      userRatingCount: 84,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: 'https://maps.google.com/?q=janaushadhi',
      phone: '0612-2222222'
    },
    {
      id: 'p-near-dup',
      name: 'Jan Aushadhi Medical Kendra',
      address: 'Kankarbagh Main Road, Patna',
      lat: 25.5961,
      lng: 85.1391,
      rating: 4.3,
      userRatingCount: 84,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: 'https://maps.google.com/?q=janaushadhi',
      phone: null
    },
    {
      id: 'p-closed',
      name: 'Old Closed Chemist',
      address: 'Station Road, Patna',
      lat: 25.5945,
      lng: 85.1379,
      rating: 3.8,
      userRatingCount: 12,
      businessStatus: 'CLOSED_PERMANENTLY',
      googleMapsUri: null,
      phone: null
    }
  ];

  const ranked = rankNearbyPharmacies(candidates, origin, 'Dolo 650', 'All');
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].id, 'p-near');
  assert.equal(ranked[1].id, 'p-far');
  assert.ok(ranked[0].distanceKm < ranked[1].distanceKm);
  assert.equal(ranked[0].matchingMedicines.length, 1);
  assert.ok(ranked[0].lowestMatchPriceInr !== null);
});

test('buildPharmacyPlacesSearchQuery composes clean queries for pharmacy name, city name, or both', () => {
  assert.equal(buildPharmacyPlacesSearchQuery('', ''), 'pharmacy medical store chemist Jan Aushadhi');
  assert.equal(buildPharmacyPlacesSearchQuery('', 'Patna'), 'pharmacy medical store chemist in Patna');
  assert.equal(buildPharmacyPlacesSearchQuery('Apollo Pharmacy', 'Patna'), 'Apollo Pharmacy in Patna');
  assert.equal(
    buildPharmacyPlacesSearchQuery('Apollo', 'Patna'),
    'Apollo pharmacy medical store in Patna'
  );
  assert.equal(buildPharmacyPlacesSearchQuery('MedPlus', 'Jaipur'), 'MedPlus in Jaipur');
  assert.equal(
    buildPharmacyPlacesSearchQuery('Shree Balaji', 'Ranchi'),
    'Shree Balaji pharmacy medical store in Ranchi'
  );
  assert.equal(
    buildPharmacyPlacesSearchQuery('Shree Balaji', ''),
    'Shree Balaji pharmacy medical store'
  );
});

test('rankNearbyPharmacies supports searching pharmacies by name and city even across distant cities', () => {
  // User is in New Delhi, searching for Apollo pharmacies in Patna (~850 km away) with a 50 km default radius
  const delhiOrigin = { lat: 28.6139, lng: 77.209 };
  const candidates: NearbyPharmacyCandidate[] = [
    {
      id: 'patna-apollo',
      name: 'Apollo Pharmacy Boring Road',
      address: 'Boring Road Crossing, Patna, Bihar',
      lat: 25.615,
      lng: 85.119,
      rating: 4.6,
      userRatingCount: 210,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: '0612-2550001'
    },
    {
      id: 'patna-other',
      name: 'City Medico Store',
      address: 'Kankarbagh, Patna, Bihar',
      lat: 25.6,
      lng: 85.15,
      rating: 4.2,
      userRatingCount: 40,
      businessStatus: 'OPERATIONAL',
      googleMapsUri: null,
      phone: null
    }
  ];

  const scored = scorePharmacyNameAndCityMatch(candidates[0], 'Apollo', 'Patna');
  assert.ok(scored.nameScore >= 70);
  assert.equal(scored.cityMatch, true);

  // Even when maxRadiusKm is 50, cityQuery bypasses origin radius clamp and filters/prioritizes Apollo
  const rankedByNameAndCity = rankNearbyPharmacies(
    candidates,
    delhiOrigin,
    '',
    'All',
    undefined,
    50,
    'Apollo',
    'Patna'
  );
  assert.equal(rankedByNameAndCity.length, 1);
  assert.equal(rankedByNameAndCity[0].id, 'patna-apollo');

  // City-only search returns all operational pharmacies in that city sorted by city match & rating
  const rankedByCityOnly = rankNearbyPharmacies(
    candidates,
    delhiOrigin,
    '',
    'All',
    undefined,
    50,
    '',
    'Patna'
  );
  assert.equal(rankedByCityOnly.length, 2);
  assert.equal(rankedByCityOnly[0].id, 'patna-apollo');
});
