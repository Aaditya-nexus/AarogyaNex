import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleEarthUrl,
  calculateDistanceKm,
  formatCoordinates,
  generateLocationsKml,
  parseCoordinatesInput
} from './googleEarth';

test('buildGoogleEarthUrl creates valid Google Earth Web deep link with clamped camera geometry', () => {
  const url = buildGoogleEarthUrl({
    lat: 28.6139,
    lng: 77.209,
    altitude: 220,
    range: 1200,
    heading: 45,
    tilt: 65
  });
  assert.equal(
    url,
    'https://earth.google.com/web/@28.613900,77.209000,220a,1200d,35y,45.0h,65.0t,0r'
  );

  // Clamps out-of-range tilt/lat/lng and normalizes negative heading
  const clamped = buildGoogleEarthUrl({
    lat: 120,
    lng: -250,
    altitude: -10,
    range: 10,
    heading: -30,
    tilt: 95
  });
  assert.equal(
    clamped,
    'https://earth.google.com/web/@90.000000,-180.000000,0a,50d,35y,330.0h,85.0t,0r'
  );
});

test('parseCoordinatesInput validates comma/space pairs and rejects invalid ranges', () => {
  assert.deepEqual(parseCoordinatesInput('28.6139, 77.2090'), { lat: 28.6139, lng: 77.209 });
  assert.deepEqual(parseCoordinatesInput('-33.8688 151.2093'), { lat: -33.8688, lng: 151.2093 });
  assert.equal(parseCoordinatesInput('91.0, 10.0'), null);
  assert.equal(parseCoordinatesInput('10.0, 181.0'), null);
  assert.equal(parseCoordinatesInput('not coordinates'), null);
  assert.equal(parseCoordinatesInput(''), null);
});

test('calculateDistanceKm computes accurate Haversine distance and formatCoordinates formats hemispheres', () => {
  const zeroDist = calculateDistanceKm({ lat: 28.6139, lng: 77.209 }, { lat: 28.6139, lng: 77.209 });
  assert.equal(zeroDist, 0);

  // One degree latitude along meridian is ~111.19 km
  const oneDegLat = calculateDistanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
  assert.ok(oneDegLat > 110.5 && oneDegLat < 112.0, `Expected ~111.19 km, got ${oneDegLat}`);

  assert.equal(formatCoordinates(28.6139, 77.209), '28.61390° N, 77.20900° E');
  assert.equal(formatCoordinates(-33.8688, -70.6693), '33.86880° S, 70.66930° W');
});

test('generateLocationsKml outputs valid escaped KML 2.2 with LookAt and Point coordinates', () => {
  const kml = generateLocationsKml([
    {
      name: 'Campus A & Research <North>',
      category: 'Hospital Campus',
      address: 'Block 1 & 2',
      lat: 28.6139,
      lng: 77.209,
      altitude: 150,
      heading: 20,
      tilt: 60,
      range: 900,
      notes: 'Main facility wing'
    }
  ]);

  assert.ok(kml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(kml.includes('<kml xmlns="http://www.opengis.net/kml/2.2">'));
  assert.ok(kml.includes('<name>Campus A &amp; Research &lt;North&gt;</name>'));
  assert.ok(kml.includes('<coordinates>77.209000,28.613900,150</coordinates>'));
  assert.ok(kml.includes('<tilt>60.0</tilt>'));
  assert.ok(kml.includes('<range>900</range>'));
});
