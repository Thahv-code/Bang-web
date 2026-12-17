/**
 * Firestore room & action-queue persistence helpers.
 *
 * Schema:
 *   rooms/{roomCode}:
 *     roomCode, hostId, status: 'LOBBY' | 'PLAYING' | 'CLOSED'
 *     members: [{ clientId, name, isBot, isHost }]
 *     chats: [{ id, senderName, text, ts }]
 *     gameState: authoritative engine state (null in lobby)
 *     seatMap: { [enginePlayerId]: memberClientId } (null in lobby)
 *     gameEvent: { seq, events } (event stream for audio / VFX on clients)
 *     lastError: { seq, clientId, message } | null
 *     updatedAt: serverTimestamp()
 *   rooms/{roomCode}/actions/{autoId}:
 *     { type, clientId, player?, action?, senderName?, text?, clientTs }
 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  getDatabase,
  onDisconnect,
  onValue,
  ref as realtimeRef,
  remove as realtimeRemove,
  serverTimestamp as realtimeServerTimestamp,
  set as realtimeSet,
} from 'firebase/database';
import { db, realtimeDb, requireDb } from './firebase.js';
import { generateRoomCode, normalizeRoomCode, shouldAutoRejoin } from './roomCode.js';

export { generateRoomCode, normalizeRoomCode, shouldAutoRejoin };

export function deepClone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

export function roomDocRef(roomCode) {
  return doc(requireDb(), 'rooms', roomCode);
}

export function actionsColRef(roomCode) {
  return collection(requireDb(), 'rooms', roomCode, 'actions');
}

export async function fetchRoomOnce(roomCode) {
  const snap = await getDoc(roomDocRef(roomCode));
  return snap.exists() ? snap.data() : null;
}

export async function saveRoom(roomCode, roomData) {
  const payload = deepClone(roomData) || {};
  delete payload.updatedAt;
  payload.updatedAt = serverTimestamp();
  await setDoc(roomDocRef(roomCode), payload);
}

export function subscribeRoom(roomCode, onData, onError) {
  return onSnapshot(
    roomDocRef(roomCode),
    (snap) => {
      onData(snap.exists() ? snap.data() : null);
    },
    onError
  );
}

export function subscribeActions(roomCode, onDocs, onError) {
  return onSnapshot(
    actionsColRef(roomCode),
    (snap) => {
      const docs = [];
      snap.forEach((d) => {
        docs.push({ id: d.id, data: d.data() });
      });
      onDocs(docs);
    },
    onError
  );
}

export async function deleteActionDoc(roomCode, actionId) {
  await deleteDoc(doc(requireDb(), 'rooms', roomCode, 'actions', actionId));
}

export async function sendActionDoc(roomCode, payload) {
  await addDoc(actionsColRef(roomCode), {
    ...payload,
    clientTs: Date.now(),
  });
}

/* -------------------------------------------------------------------------- */
/* Presence (Firebase Realtime Database)                                      */
/* -------------------------------------------------------------------------- */

export function presenceDocRef(roomCode, clientId) {
  return realtimeRef(realtimeDb || getDatabase(), `presence/${roomCode}/${clientId}`);
}

export function presenceColRef(roomCode) {
  return realtimeRef(realtimeDb || getDatabase(), `presence/${roomCode}`);
}

export function subscribePresence(roomCode, onData, onError) {
  return onValue(
    presenceColRef(roomCode),
    (snap) => onData(snap.val() || {}),
    onError
  );
}

/**
 * Register RTDB's server-side disconnect cleanup before writing online state.
 * This replaces the Firestore heartbeat document and creates no Firestore
 * writes.
 */
export async function writePresence(roomCode, clientId, data = {}) {
  const presenceRef = presenceDocRef(roomCode, clientId);
  await onDisconnect(presenceRef).remove();
  await realtimeSet(
    presenceRef,
    {
      clientId,
      online: true,
      lastSeen: realtimeServerTimestamp(),
      ...data,
    }
  );
}

export async function removePresence(roomCode, clientId) {
  const presenceRef = presenceDocRef(roomCode, clientId);
  await onDisconnect(presenceRef).cancel();
  await realtimeRemove(presenceRef);
}

/**
 * Atomically promote this client to host when the current host has been
 * silent for longer than `staleMs`. A transaction prevents two guests from
 * claiming the room at the same time.
 */
export async function claimHostIfStale(roomCode, myClientId, staleMs) {
  return runTransaction(requireDb(), async (tx) => {
    const roomRef = roomDocRef(roomCode);
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { claimed: false, reason: 'missing' };

    const data = snap.data();
    if (data.status === 'CLOSED') return { claimed: false, reason: 'closed' };
    if (data.hostId === myClientId) return { claimed: true, alreadyHost: true };
    if (!data.hostId) {
      tx.update(roomRef, { hostId: myClientId, hostSeenAt: Date.now() });
      return { claimed: true, previousHostId: null };
    }

    let hostPresenceSeen = 0;
    // RTDB is authoritative for liveness. A missing node means onDisconnect
    // already removed the host, while a present node is checked by timestamp.
    try {
      const hostPresenceRef = presenceDocRef(roomCode, data.hostId);
      const hostPresence = await new Promise((resolve, reject) => {
        onValue(hostPresenceRef, resolve, reject, { onlyOnce: true });
      });
      const value = hostPresence.val();
      hostPresenceSeen = Number(value?.lastSeen) || 0;
      if (value?.online === true && hostPresenceSeen && Date.now() - hostPresenceSeen <= staleMs) {
        return { claimed: false, reason: 'alive' };
      }
    } catch {
      // Never migrate on an RTDB permission/network error: the host may still
      // be alive and only the presence read failed.
      return { claimed: false, reason: 'presence-error' };
    }

    if (hostPresenceSeen && Date.now() - hostPresenceSeen <= staleMs) {
      return { claimed: false, reason: 'alive' };
    }

    tx.update(roomRef, { hostId: myClientId, hostSeenAt: Date.now() });
    return { claimed: true, previousHostId: data.hostId };
  });
}

export function getOrCreateClientId() {
  try {
    let pid = sessionStorage.getItem('bang_tab_player_id');
    if (!pid) {
      pid = `p_${Math.random().toString(36).substring(2, 10)}_${Date.now().toString(36)}`;
      sessionStorage.setItem('bang_tab_player_id', pid);
    }
    return pid;
  } catch {
    return `p_${Math.random().toString(36).substring(2, 10)}_${Date.now().toString(36)}`;
  }
}

/** Remember the active room for this tab so a page reload can rejoin automatically. */
export function rememberRoomCode(code) {
  try {
    const clean = normalizeRoomCode(code);
    if (clean.length === 4) sessionStorage.setItem('bang_tab_room_code', clean);
  } catch {
    // sessionStorage unavailable (private mode / embedded webview)
  }
}

export function getRememberedRoomCode() {
  try {
    return normalizeRoomCode(sessionStorage.getItem('bang_tab_room_code'));
  } catch {
    return '';
  }
}

export function forgetRememberedRoomCode(code = '') {
  try {
    const clean = normalizeRoomCode(code);
    const saved = normalizeRoomCode(sessionStorage.getItem('bang_tab_room_code'));
    if (!clean || clean === saved) {
      sessionStorage.removeItem('bang_tab_room_code');
    }
  } catch {
    // ignore storage errors
  }
}

export { db };
