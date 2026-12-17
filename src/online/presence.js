/**
 * Pure presence / disconnect helpers shared by the online room controller and
 * unit tests. Keeping them free of React and Firestore makes the 15s stale
 * rules easy to verify.
 */

export const STALE_TIMEOUT_MS = 15000;
export const HEARTBEAT_MS = 5000;
export const WATCHDOG_MS = 3000;

export function isNativeBot(member) {
  return Boolean(member?.isBot) && String(member?.clientId || '').startsWith('bot_');
}

export function isPresenceStale(lastSeen, now = Date.now(), timeout = STALE_TIMEOUT_MS) {
  const ts = Number(lastSeen) || 0;
  if (!ts) return true;
  return now - ts > timeout;
}

/** Pick the next real (human) member after the current host leaves. */
export function pickNextHostId(members = [], excludeClientId = '') {
  const next = members.find(
    (m) => m && !m.isBot && m.clientId && m.clientId !== excludeClientId
  );
  return next?.clientId || '';
}

/** `[Bot] Tên` label used when a disconnected human is taken over by the AI. */
export function prefixBotName(name) {
  const clean = String(name || '').trim();
  if (!clean) return '[Bot] Cao Bồi';
  return /^\[Bot\]\s*/i.test(clean) ? clean : `[Bot] ${clean}`;
}

export function stripBotPrefix(name) {
  return String(name || '').replace(/^\[Bot\]\s*/i, '').trim();
}

export function findSeatForMember(seatMap, clientId) {
  if (!seatMap || !clientId) return null;
  const entry = Object.entries(seatMap).find(([, cid]) => cid === clientId);
  return entry ? entry[0] : null;
}

/**
 * Apply the "disconnected human becomes a bot" rename to a cloned engine
 * state. Returns true when the state changed.
 */
export function renameSeatToBot(state, seatMap, clientId, toBot = true) {
  if (!state) return false;
  const seatId = findSeatForMember(seatMap, clientId);
  if (!seatId) return false;
  const player = state.players?.find((p) => p.id === seatId);
  if (!player) return false;

  const nextName = toBot ? prefixBotName(player.name) : stripBotPrefix(player.name);
  const changed = player.name !== nextName;
  player.name = nextName;
  player.isHuman = !toBot;
  return changed;
}
