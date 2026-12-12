/**
 * photo.test.js
 * -------------
 * Tests for the photo validation rules (R07). The rules are pure, so they can be
 * checked without a browser. Run with: node tests/photo.test.js
 */

import assert from 'node:assert/strict';

import { validatePhotoFile, PHOTO_MAX_BYTES, PHOTO_ALLOWED_TYPES, PHOTO_ERRORS } from '../js/photo.js';

let failures = 0;
let total = 0;

function test(name, fn) {
  total += 1;
  try {
    fn();
    console.log(`  ok    ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`  FAIL  ${name}`);
    console.error(`        ${error.message}`);
  }
}

const file = (overrides = {}) => ({
  name: 'gevel.jpg',
  type: 'image/jpeg',
  size: 1024 * 1024,
  ...overrides,
});

console.log('\nPhoto validation · js/photo.js\n');

test('the documented limit is 8 MB', () => {
  assert.equal(PHOTO_MAX_BYTES, 8 * 1024 * 1024);
});

test('only JPG, PNG and WebP are accepted', () => {
  assert.deepEqual(PHOTO_ALLOWED_TYPES, ['image/jpeg', 'image/png', 'image/webp']);
  for (const type of PHOTO_ALLOWED_TYPES) {
    assert.equal(validatePhotoFile(file({ type })).ok, true, `${type} should be accepted`);
  }
});

test('a valid photo passes', () => {
  const result = validatePhotoFile(file());
  assert.equal(result.ok, true);
  assert.equal(result.code, null);
});

test('an unsupported type is rejected with a Dutch message', () => {
  const result = validatePhotoFile(file({ type: 'application/pdf', name: 'gevel.pdf' }));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'type');
  assert.match(result.message, /JPG|PNG|WebP/);
});

test('a GIF is rejected even though browsers can display it', () => {
  assert.equal(validatePhotoFile(file({ type: 'image/gif' })).code, 'type');
});

test('an empty file is rejected', () => {
  const result = validatePhotoFile(file({ size: 0 }));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'empty');
  assert.equal(result.message, PHOTO_ERRORS.empty);
});

test('a file above the limit is rejected', () => {
  const result = validatePhotoFile(file({ size: PHOTO_MAX_BYTES + 1 }));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'size');
  assert.match(result.message, /8 MB/);
});

test('a file exactly on the limit is accepted', () => {
  assert.equal(validatePhotoFile(file({ size: PHOTO_MAX_BYTES })).ok, true);
});

test('a missing file returns a neutral result instead of throwing', () => {
  for (const value of [null, undefined]) {
    const result = validatePhotoFile(value);
    assert.equal(result.ok, false);
    assert.equal(result.code, 'none');
  }
});

test('the type check is case insensitive', () => {
  assert.equal(validatePhotoFile(file({ type: 'IMAGE/PNG' })).ok, true);
});

test('the allow list and limit can be overridden for tests', () => {
  const result = validatePhotoFile(file({ type: 'image/gif', size: 2048 }), {
    allowedTypes: ['image/gif'],
    maxBytes: 1024,
  });
  assert.equal(result.code, 'size');
});

console.log(`\n${total - failures}/${total} tests passed\n`);
if (failures > 0) {
  console.error(`${failures} test(s) failed.`);
  process.exit(1);
}
