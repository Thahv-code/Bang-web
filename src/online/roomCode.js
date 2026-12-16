/**
 * Pure room-code helpers (shared by the Firestore service and unit tests).
 */
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function generateRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CODE_CHARS[Math.floor(rand() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

/**
 * Decide whether a page load should silently rejoin the room this tab was in.
 * - Reloading the same tab (with or without `?room=XXXX` matching the saved room) -> rejoin.
 * - Opening a brand new invite link in the same tab -> let the landing screen use the new code.
 */
export function shouldAutoRejoin(savedCode, urlCode = '') {
  const saved = normalizeRoomCode(savedCode);
  if (saved.length !== 4) return false;
  const invite = normalizeRoomCode(urlCode);
  return !invite || invite === saved;
}
