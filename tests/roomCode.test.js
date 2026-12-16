import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateRoomCode,
  normalizeRoomCode,
  shouldAutoRejoin,
} from '../src/online/roomCode.js';

test('normalizeRoomCode cleans user input into 4 uppercase characters', () => {
  assert.equal(normalizeRoomCode(' ab-cd '), 'ABCD');
  assert.equal(normalizeRoomCode('xy12zz'), 'XY12');
  assert.equal(normalizeRoomCode(null), '');
  assert.equal(normalizeRoomCode('a'), 'A');
});

test('generateRoomCode always returns 4 unambiguous characters', () => {
  for (const value of [0, 0.15, 0.5, 0.999999]) {
    const code = generateRoomCode(() => value);
    assert.match(code, /^[A-HJ-NP-Z2-9]{4}$/);
  }
  const code = generateRoomCode();
  assert.equal(code.length, 4);
  assert.equal(normalizeRoomCode(code), code);
});

test('shouldAutoRejoin restores the tab room on reload but respects a new invite', () => {
  // Plain reload: no invite in URL.
  assert.equal(shouldAutoRejoin('ABCD', ''), true);
  // Reload while the URL still has the same invite code.
  assert.equal(shouldAutoRejoin('ABCD', 'abcd'), true);
  // Same tab opens a different invite link: let the landing screen use the new code.
  assert.equal(shouldAutoRejoin('ABCD', 'WXYZ'), false);
  // No remembered room.
  assert.equal(shouldAutoRejoin('', 'ABCD'), false);
  assert.equal(shouldAutoRejoin(null, ''), false);
  // Malformed saved value is ignored.
  assert.equal(shouldAutoRejoin('AB', ''), false);
});
