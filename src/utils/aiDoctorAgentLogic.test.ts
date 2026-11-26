import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePatientSymptomsUnlimited,
  mergeGeminiAiDoctorEnrichment
} from './aiDoctorAgentLogic';
import { buildTata1mgMedicineUrl } from './tata1mgCatalog';

test('analyzePatientSymptomsUnlimited detects cardiac emergency, disease reasons, Cardiologist, and Tata 1mg meds', () => {
  const result = analyzePatientSymptomsUnlimited('I have tight chest pain radiating to my left arm and high blood pressure');
  assert.equal(result.urgencyLevel, 'Emergency');
  assert.equal(result.recommendedDepartment, 'Cardiology');
  assert.ok(result.diseaseReasons.length >= 2);
  assert.ok(result.recommendedDoctors.length >= 1);
  assert.ok(result.recommendedDoctors.every(d => d.practoProfileUrl.startsWith('https://www.practo.com')));
  assert.ok(result.suggestedMedicines.length >= 2);
  assert.ok(result.suggestedMedicines.every(m => m.redirectUrl === buildTata1mgMedicineUrl(m.name)));
});

test('analyzePatientSymptomsUnlimited handles migraine, acidity, fever, and generic statements with zero limits', () => {
  const migraine = analyzePatientSymptomsUnlimited('Throbbing migraine headache on one side with nausea and light sensitivity');
  assert.equal(migraine.recommendedDepartment, 'Neurology');
  assert.ok(migraine.suggestedMedicines.some(m => m.id === '1mg-dolo-650' || m.id === '1mg-vasograin'));

  const acidity = analyzePatientSymptomsUnlimited('Severe acidity and heartburn with gas after dinner');
  assert.equal(acidity.recommendedDepartment, 'Gastroenterology');
  assert.ok(acidity.suggestedMedicines.some(m => m.id === '1mg-digene-gel' || m.id === '1mg-pan-d'));

  const fever = analyzePatientSymptomsUnlimited('High fever and body ache with chills for two days');
  assert.equal(fever.recommendedDepartment, 'General Medicine');
  assert.ok(fever.suggestedMedicines.some(m => m.id === '1mg-dolo-650'));

  // Run 25 consecutive invocations to confirm completely unlimited stateless execution
  for (let i = 0; i < 25; i++) {
    const repeat = analyzePatientSymptomsUnlimited(`Check #${i + 1}: feeling mild tiredness and weakness`);
    assert.ok(repeat.conditionTitle.length > 0);
    assert.ok(repeat.diseaseReasons.length >= 2);
    assert.ok(repeat.suggestedMedicines.length >= 2);
  }
});

test('mergeGeminiAiDoctorEnrichment enriches fields safely while keeping verified doctors and Tata 1mg URLs', () => {
  const base = analyzePatientSymptomsUnlimited('I have sore throat and sinus congestion');
  const merged = mergeGeminiAiDoctorEnrichment(base, {
    conditionTitle: 'Acute Viral Rhinosinusitis & Pharyngitis',
    diseaseReasons: ['Viral swelling of nasal sinus linings', 'Post-nasal drip irritating throat mucosa'],
    recommendedDepartment: 'ENT',
    recommendedSpecialty: 'ENT Specialist',
    urgencyLevel: 'Routine'
  });

  assert.equal(merged.engineSource, 'Gemini 4 Hydrogen + Clinical Engine');
  assert.equal(merged.conditionTitle, 'Acute Viral Rhinosinusitis & Pharyngitis');
  assert.equal(merged.diseaseReasons.length, 2);
  assert.ok(merged.suggestedMedicines.every(m => m.redirectUrl === buildTata1mgMedicineUrl(m.name)));
  assert.ok(merged.recommendedDoctors.length >= 1);
});
