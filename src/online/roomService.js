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
import { db, firebaseConfig, requireDb } from './firebase.js';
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
/* Presence (heartbeat)                                                        */
/* -------------------------------------------------------------------------- */

export function presenceDocRef(roomCode, clientId) {
  return doc(requireDb(), 'rooms', roomCode, 'presence', clientId);
}

export function presenceColRef(roomCode) {
  return collection(requireDb(), 'rooms', roomCode, 'presence');
}

export function subscribePresence(roomCode, onData, onError) {
  return onSnapshot(
    presenceColRef(roomCode),
    (snap) => {
      const map = {};
      snap.forEach((d) => {
        map[d.id] = d.data();
      });
      onData(map);
    },
    onError
  );
}

/** Each client writes only its own presence doc, so no write races occur. */
export async function writePresence(roomCode, clientId, data = {}) {
  await setDoc(
    presenceDocRef(roomCode, clientId),
    {
      clientId,
      lastSeen: Date.now(),
      ...data,
    },
    { merge: true }
  );
}

/** Host heartbeat stored in the room doc so guests can detect host failure. */
export async function touchHostSeen(roomCode) {
  await updateDoc(roomDocRef(roomCode), { hostSeenAt: Date.now() });
}

export async function updateRoomFields(roomCode, fields) {
  await updateDoc(roomDocRef(roomCode), fields);
}

/** Best-effort heartbeat mirror on the room member record. */
export async function touchMemberSeen(roomCode, clientId) {
  await runTransaction(requireDb(), async (tx) => {
    const ref = roomDocRef(roomCode);
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const members = Array.isArray(data.members) ? data.members : [];
    if (!members.some((m) => m?.clientId === clientId)) return;
    tx.update(ref, {
      members: members.map((m) =>
        m?.clientId === clientId ? { ...m, lastSeen: Date.now() } : m
      ),
    });
  });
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

    const hostSeen = Number(data.hostSeenAt) || 0;
    let hostPresenceSeen = 0;
    try {
      const hostPresence = await tx.get(presenceDocRef(roomCode, data.hostId));
      hostPresenceSeen = Number(hostPresence.exists() ? hostPresence.data()?.lastSeen : 0) || 0;
    } catch {
      hostPresenceSeen = 0;
    }

    const lastHostSeen = Math.max(hostSeen, hostPresenceSeen);
    if (lastHostSeen && Date.now() - lastHostSeen <= staleMs) {
      return { claimed: false, reason: 'alive' };
    }

    tx.update(roomRef, { hostId: myClientId, hostSeenAt: Date.now() });
    return { claimed: true, previousHostId: data.hostId };
  });
}

/**
 * Best-effort immediate offline marker for beforeunload/pagehide. The normal
 * Firestore SDK cannot await during unload, so a `keepalive` REST request is
 * used instead. If it fails the 15s heartbeat timeout still handles it.
 */
export function sendPresenceBeacon(roomCode, clientId, isHost = false) {
  const projectId = firebaseConfig.projectId;
  const apiKey = firebaseConfig.apiKey;
  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/rooms/${roomCode}`;
  const headers = { 'Content-Type': 'application/json' };

  try {
    fetch(
      `${base}/presence/${encodeURIComponent(clientId)}?updateMask.fieldPaths=lastSeen&key=${apiKey}`,
      {
        method: 'PATCH',
        keepalive: true,
        headers,
        body: JSON.stringify({ fields: { lastSeen: { integerValue: '0' } } }),
      }
    ).catch(() => {});
  } catch {
    // ignore
  }

  if (isHost) {
    try {
      fetch(`${base}?updateMask.fieldPaths=hostSeenAt&key=${apiKey}`, {
        method: 'PATCH',
        keepalive: true,
        headers,
        body: JSON.stringify({ fields: { hostSeenAt: { integerValue: '0' } } }),
      }).catch(() => {});
    } catch {
      // ignore
    }
  }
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
