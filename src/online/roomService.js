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
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, requireDb } from './firebase.js';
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
