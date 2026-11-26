import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_AVATAR_BYTES,
  getUserInitials,
  readPersistedAvatarMap,
  resolvePersistedUserAvatar,
  validateAvatarImageBuffer,
  validateAvatarUrl,
  validateProfileInput
} from './profileUtils';

test('validateProfileInput accepts clean profile updates and trims whitespace', () => {
  const res = validateProfileInput({
    name: '  Aaditya Sahay  ',
    email: '  admin@aihms.org ',
    phone: ' +91 98765 43210 ',
    department: ' Hospital Administration ',
    specialty: ' Lead Architect ',
    bio: ' Overseeing clinical operations & AI telemetry. '
  });

  assert.equal(res.valid, true);
  assert.deepEqual(res.data, {
    name: 'Aaditya Sahay',
    email: 'admin@aihms.org',
    phone: '+91 98765 43210',
    department: 'Hospital Administration',
    specialty: 'Lead Architect',
    bio: 'Overseeing clinical operations & AI telemetry.'
  });
});

test('validateProfileInput rejects blank name, invalid email, and oversized bio', () => {
  const res = validateProfileInput({
    name: 'A',
    email: 'not-an-email',
    bio: 'x'.repeat(245)
  });

  assert.equal(res.valid, false);
  assert.ok(res.errors.name);
  assert.ok(res.errors.email);
  assert.ok(res.errors.bio);
});

test('validateAvatarUrl allows safe local uploads, SQLite avatar endpoints, and https URLs, and blocks XSS/traversal URLs', () => {
  assert.equal(validateAvatarUrl('').valid, true);
  assert.equal(validateAvatarUrl('/uploads/avatars/avatar-123.png').valid, true);
  assert.equal(validateAvatarUrl('/avatars/admin-executive.png').valid, true);
  assert.equal(validateAvatarUrl('/api/v1/users/USR-001/avatar?v=1732200000').valid, true);
  assert.equal(validateAvatarUrl('https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200').valid, true);

  assert.equal(validateAvatarUrl('javascript:alert(1)').valid, false);
  assert.equal(validateAvatarUrl('data:image/svg+xml,<svg onload=alert(1)>').valid, false);
  assert.equal(validateAvatarUrl('http://insecure.example.com/pic.png').valid, false);
  assert.equal(validateAvatarUrl('/uploads/avatars/../../etc/passwd').valid, false);
});

test('validateAvatarImageBuffer verifies PNG/JPEG/WebP/GIF magic bytes and rejects SVG or oversized buffers', () => {
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  assert.deepEqual(validateAvatarImageBuffer(validPng, 'image/png'), { valid: true, extension: 'png' });

  const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  assert.deepEqual(validateAvatarImageBuffer(validJpeg, 'image/jpeg'), { valid: true, extension: 'jpg' });

  const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.equal(validateAvatarImageBuffer(svgBytes, 'image/svg+xml').valid, false);
  assert.equal(validateAvatarImageBuffer(svgBytes, 'image/png').valid, false);

  const oversized = new Uint8Array(MAX_AVATAR_BYTES + 16);
  oversized.set(validPng, 0);
  assert.equal(validateAvatarImageBuffer(oversized, 'image/png').valid, false);
});

test('getUserInitials computes clean initials including doctor titles', () => {
  assert.equal(getUserInitials('Aaditya Sahay'), 'AS');
  assert.equal(getUserInitials('Dr. Sarah Smith'), 'SS');
  assert.equal(getUserInitials('Eleanor'), 'EL');
  assert.equal(getUserInitials(''), 'US');
});

test('readPersistedAvatarMap filters unsafe entries and resolvePersistedUserAvatar keeps uploaded photos saved until changed', () => {
  const validDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const raw = JSON.stringify({
    'USR-001': { kind: 'uploaded', dataUrl: validDataUrl, updatedAt: 100 },
    'USR-002': { kind: 'uploaded', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', updatedAt: 100 },
    'USR-003': { kind: 'removed', updatedAt: 100 }
  });

  const parsed = readPersistedAvatarMap(raw);
  assert.ok(parsed['USR-001']);
  assert.equal(parsed['USR-002'], undefined); // SVG rejected
  assert.equal(parsed['USR-003']?.kind, 'removed');

  // If server already has uploaded SQLite avatar, prefer server URL and keep dataUrl fallback
  const withServerUploaded = resolvePersistedUserAvatar('/api/v1/users/USR-001/avatar?v=123', parsed['USR-001']);
  assert.equal(withServerUploaded.avatar, '/api/v1/users/USR-001/avatar?v=123');
  assert.equal(withServerUploaded.fallbackDataUrl, validDataUrl);
  assert.equal(withServerUploaded.needsServerResync, false);

  // If server reset to default avatar, restore uploaded photo and flag background resync
  const afterServerReset = resolvePersistedUserAvatar('https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', parsed['USR-001']);
  assert.equal(afterServerReset.avatar, validDataUrl);
  assert.equal(afterServerReset.needsServerResync, true);

  // Explicit removal stays removed until user uploads/selects another image
  const removed = resolvePersistedUserAvatar('/avatars/admin-executive.png', parsed['USR-003']);
  assert.equal(removed.avatar, undefined);
  assert.equal(removed.needsServerResync, true);
});

