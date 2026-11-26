import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGeolocationError,
  createCustomLocation,
  createLiveGpsLocation,
  createNetworkIpLocation,
  formatShortLocationBadge,
  parseStoredUserLocation,
  revokeLocationAccess
} from './locationState.ts';

test('createLiveGpsLocation and createCustomLocation produce valid structured location states', () => {
  const gps = createLiveGpsLocation({ lat: 28.6139, lng: 77.209, accuracyMeters: 14.7 });
  assert.equal(gps.mode, 'live-gps');
  assert.equal(gps.lat, 28.6139);
  assert.equal(gps.accuracyMeters, 15);
  assert.match(formatShortLocationBadge(gps), /Live GPS/);

  const namedGps = createLiveGpsLocation({
    lat: 25.5941,
    lng: 85.1376,
    accuracyMeters: 18,
    label: 'Patna, Bihar',
    address: 'Boring Road, Patna, Bihar, India'
  });
  assert.equal(namedGps.label, 'Patna, Bihar');
  assert.equal(formatShortLocationBadge(namedGps), 'GPS · Patna, Bihar');

  const custom = createCustomLocation({
    lat: 19.076,
    lng: 72.8777,
    label: 'Mumbai Coastal Trauma Center',
    address: 'Bandra West, Mumbai'
  });
  assert.equal(custom.mode, 'custom');
  assert.equal(custom.label, 'Mumbai Coastal Trauma Center');
  assert.equal(custom.address, 'Bandra West, Mumbai');
  assert.ok(formatShortLocationBadge(custom).length <= 18);
});

test('createNetworkIpLocation and classifyGeolocationError handle cross-browser fallback cleanly', () => {
  const netLoc = createNetworkIpLocation({
    lat: 25.5941,
    lng: 85.1376,
    label: 'Patna, Bihar',
    address: 'Patna, Bihar, India'
  });
  assert.equal(netLoc.mode, 'network-ip');
  assert.equal(formatShortLocationBadge(netLoc), 'Auto · Patna, Bihar');

  const policyErr = classifyGeolocationError({
    code: 1,
    message: 'Geolocation has been disabled in this document by permissions policy.'
  });
  assert.equal(policyErr.isPermissionPolicyBlocked, true);
  assert.equal(policyErr.isPermissionDenied, true);

  const deniedErr = classifyGeolocationError({ code: 1, message: 'User denied Geolocation' });
  assert.equal(deniedErr.isPermissionDenied, true);
  assert.equal(deniedErr.isPermissionPolicyBlocked, false);

  const timeoutErr = classifyGeolocationError({ code: 3, message: 'Timeout expired' });
  assert.equal(timeoutErr.shouldRetryLowAccuracy, true);
  assert.equal(timeoutErr.isPermissionDenied, false);
});

test('revokeLocationAccess resets active location to unset', () => {
  const revoked = revokeLocationAccess();
  assert.equal(revoked.mode, 'unset');
  assert.equal(revoked.lat, null);
  assert.equal(revoked.lng, null);
  assert.equal(formatShortLocationBadge(revoked), 'Enable Location');
});

test('parseStoredUserLocation restores valid JSON and safely rejects corrupt or out-of-range storage', () => {
  const valid = JSON.stringify({
    mode: 'network-ip',
    lat: 25.5941,
    lng: 85.1376,
    label: 'Patna, Bihar',
    address: 'Patna, Bihar, India',
    accuracyMeters: 3500
  });
  const parsed = parseStoredUserLocation(valid);
  assert.equal(parsed.mode, 'network-ip');
  assert.equal(parsed.lat, 25.5941);
  assert.equal(parsed.label, 'Patna, Bihar');

  assert.equal(parseStoredUserLocation('not-json').mode, 'unset');
  assert.equal(parseStoredUserLocation(JSON.stringify({ mode: 'live-gps', lat: 999, lng: 10 })).mode, 'unset');
  assert.equal(parseStoredUserLocation(null).mode, 'unset');
});
