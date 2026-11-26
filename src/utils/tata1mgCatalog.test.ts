import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TATA_1MG_CATEGORIES,
  TATA_1MG_MEDICINES,
  TATA_1MG_PLATFORM_URL,
  buildTata1mgMedicineUrl,
  filterTata1mgMedicines,
  findMatchingTata1mgMedicines
} from './tata1mgCatalog';

test('Every Tata 1mg medicine redirects directly to its specific Tata 1mg medicine page URL', () => {
  assert.equal(TATA_1MG_PLATFORM_URL, 'https://www.1mg.com/?wpsrc=Google+Organic+Search');
  assert.ok(TATA_1MG_MEDICINES.length >= 100, `Expected at least 100 medicines, got ${TATA_1MG_MEDICINES.length}`);
  assert.equal(
    buildTata1mgMedicineUrl('Dolo 650 Tablet'),
    'https://www.1mg.com/search/all?name=Dolo%20650%20Tablet'
  );
  assert.equal(buildTata1mgMedicineUrl('   '), TATA_1MG_PLATFORM_URL);

  for (const med of TATA_1MG_MEDICINES) {
    assert.equal(med.redirectUrl, buildTata1mgMedicineUrl(med.name));
    assert.ok(med.redirectUrl.startsWith('https://www.1mg.com/search/all?name='));
    assert.ok(med.name.length > 0);
    assert.ok(med.composition.length > 0);
    assert.ok(med.indicativeMrpInr > 0);
  }
});

test('filterTata1mgMedicines filters by text search, category, Rx/OTC mode, and A-Z letter', () => {
  const doloResults = filterTata1mgMedicines(TATA_1MG_MEDICINES, 'Dolo 650');
  assert.equal(doloResults.length, 1);
  assert.equal(doloResults[0].id, '1mg-dolo-650');

  const diabetesMeds = filterTata1mgMedicines(TATA_1MG_MEDICINES, '', 'Diabetes Care');
  assert.ok(diabetesMeds.length >= 6);
  assert.ok(diabetesMeds.every(m => m.category === 'Diabetes Care'));

  const otcOnly = filterTata1mgMedicines(TATA_1MG_MEDICINES, '', 'All', 'otc');
  assert.ok(otcOnly.length > 0);
  assert.ok(otcOnly.every(m => !m.requiresPrescription));

  const rxOnly = filterTata1mgMedicines(TATA_1MG_MEDICINES, '', 'All', 'rx');
  assert.ok(rxOnly.length > 0);
  assert.ok(rxOnly.every(m => m.requiresPrescription));

  const startsWithA = filterTata1mgMedicines(TATA_1MG_MEDICINES, '', 'All', 'all', 'A');
  assert.ok(startsWithA.length >= 5);
  assert.ok(startsWithA.every(m => m.name.toUpperCase().startsWith('A')));
});

test('findMatchingTata1mgMedicines maps patient symptoms to relevant Tata 1mg medicines', () => {
  const acidityMeds = findMatchingTata1mgMedicines('acidity heartburn gas reflux after spicy meal', 3);
  assert.ok(acidityMeds.length >= 2);
  assert.ok(acidityMeds.some(m => m.id === '1mg-digene-gel' || m.id === '1mg-pan-d'));

  const feverMeds = findMatchingTata1mgMedicines('high fever chills and body ache', 3);
  assert.ok(feverMeds.some(m => m.id === '1mg-dolo-650' || m.id === '1mg-crocin-advance'));

  assert.ok(TATA_1MG_CATEGORIES.includes('Fever & Pain Relief'));
  assert.ok(TATA_1MG_CATEGORIES.includes('Thyroid & Hormones'));
  assert.ok(TATA_1MG_CATEGORIES.includes('Liver & Kidney Care'));
});
