import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AAROGYANEX_ECG_PATH,
  AAROGYANEX_LOGO_ASSET_PATH,
  AAROGYANEX_LOGO_VIEWBOX,
  AAROGYANEX_LOGO_WORDMARK,
  LOGO_SIZE_SPECS,
  getLogoSizeSpec
} from './logoConfig';

test('AAROGYANEX_LOGO_ASSET_PATH points to the user-supplied local logo image and wordmark spells AAROGYANEX', () => {
  assert.equal(
    AAROGYANEX_LOGO_ASSET_PATH,
    '/assets/aistudio/WhatsApp_Image_2026-11-24_at_4.54.35_PM_5b36ef0f.jpeg'
  );
  assert.equal(AAROGYANEX_LOGO_WORDMARK, 'AAROGYANEX');
  assert.ok(AAROGYANEX_LOGO_WORDMARK.includes('YA'), 'Wordmark must include A immediately after Y');
});

test('getLogoSizeSpec scales icon medallions strictly and keeps exact 3:2 hero ratio', () => {
  const sm = getLogoSizeSpec('sm');
  const md = getLogoSizeSpec('md');
  const lg = getLogoSizeSpec('lg');
  const hero = getLogoSizeSpec('hero');

  assert.equal(Object.keys(LOGO_SIZE_SPECS).length, 4);
  assert.ok(sm.width < md.width && md.width < lg.width && lg.width < hero.width);
  assert.equal(sm.width, sm.height);
  assert.equal(md.width, md.height);
  assert.equal(lg.width, lg.height);
  assert.equal(hero.isWideShowcase, true);
  assert.equal(Math.round((hero.width / hero.height) * 100), 150, 'Hero showcase must match 3:2 image ratio');
});

test('AarogyaNex SVG overlay geometry constants are valid', () => {
  assert.equal(AAROGYANEX_LOGO_VIEWBOX, '0 0 120 120');
  assert.ok(AAROGYANEX_ECG_PATH.startsWith('M 6 20'));
  assert.ok(AAROGYANEX_ECG_PATH.includes('L 52 5'));
});
