import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoleSystemInstruction,
  extractGroundingSources,
  normalizeGeminiError,
  selectModelForChatMode
} from './geminiService';

test('selectModelForChatMode selects gemini-3.1-flash-lite for fast mode and gemini-4-hydrogen for general/search/maps', () => {
  assert.equal(selectModelForChatMode('fast'), 'gemini-3.1-flash-lite');
  assert.equal(selectModelForChatMode('general'), 'gemini-4-hydrogen');
  assert.equal(selectModelForChatMode('search'), 'gemini-4-hydrogen');
  assert.equal(selectModelForChatMode('maps'), 'gemini-4-hydrogen');
});

test('extractGroundingSources extracts deduplicated web sources, maps places, and review snippets', () => {
  const metadata = {
    webSearchQueries: ['AHA hypertension guidelines 2026'],
    groundingChunks: [
      { web: { uri: 'https://www.heart.org/guidelines', title: 'AHA Guidelines' } },
      { web: { uri: 'https://www.heart.org/guidelines', title: 'AHA Guidelines Duplicate' } },
      {
        maps: {
          uri: 'https://maps.google.com/?cid=12345',
          title: 'AIIMS New Delhi',
          placeId: 'places/ChIJ123',
          placeAnswerSources: {
            reviewSnippets: [
              { content: '24/7 cardiac emergency wing with experienced specialists.', googleMapsUri: 'https://maps.google.com/review/1' }
            ]
          }
        }
      }
    ]
  };

  const result = extractGroundingSources(metadata);
  assert.equal(result.webSources.length, 1);
  assert.equal(result.webSources[0].title, 'AHA Guidelines');
  assert.equal(result.mapsSources.length, 1);
  assert.equal(result.mapsSources[0].title, 'AIIMS New Delhi');
  assert.equal(result.mapsSources[0].uri, 'https://maps.google.com/?cid=12345');
  assert.equal(result.mapsSources[0].reviewSnippets.length, 1);
  assert.match(result.mapsSources[0].reviewSnippets[0].text, /cardiac emergency/i);
  assert.deepEqual(result.searchQueries, ['AHA hypertension guidelines 2026']);
});

test('buildRoleSystemInstruction customizes clinical instructions per role and grounding mode', () => {
  const docInstr = buildRoleSystemInstruction('doctor', 'Dr. Sarah Smith', 'search');
  assert.match(docInstr, /Physician Clinical Copilot/i);
  assert.match(docInstr, /Dr\. Sarah Smith/);
  assert.match(docInstr, /Google Search/i);

  const patInstr = buildRoleSystemInstruction('patient', 'Eleanor Vance', 'maps');
  assert.match(patInstr, /Patient Care Navigator/i);
  assert.match(patInstr, /Google Maps/i);
});

test('normalizeGeminiError maps 403 and 429 cleanly without swallowing errors', () => {
  const authErr = normalizeGeminiError({ status: 403, message: 'PERMISSION_DENIED' });
  assert.equal(authErr.statusCode, 403);
  assert.match(authErr.message, /Settings > Secrets/);

  const quotaErr = normalizeGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(quotaErr.statusCode, 429);
  assert.match(quotaErr.message, /429/);
});
