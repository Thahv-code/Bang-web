/**
 * Firestore room & action-queue persistence helpers.
 *
 * Schema:
 *   rooms/{roomCode}:
 *     roomCode, hostId, hostSeenAt, status: 'LOBBY' | 'PLAYING' | 'CLOSED'
 *     members: [{ clientId, name, isBot, isHost, lastSeen, autoBot, left }]
 *       `lastSeen` is only the join/reclaim grace timestamp; liveness lives in
 *       RTDB presence.
 *     chats: [{ id, senderName, text, ts }]
 *     gameState: authoritative engine state (null in lobby)
 *     seatMap: { [enginePlayerId]: memberClientId } (null in lobby)
 *     gameEvent: { seq, events } (event stream for audio / VFX on clients)
 *     lastError: { seq, clientId, message } | null
 *     actionAcks: { [clientId]: lastProcessedSeq } (guest inbox cursor)
 *     updatedAt: serverTimestamp()
 *   rooms/{roomCode}/actions/{clientId}:
 *     { clientId, items: [{ id, clientId, seq, type, ..., clientTs }], updatedAt }
 *     One inbox document per guest; processed items are skipped by actionAcks
 *     and pruned on the guest's next write, avoiding addDoc + deleteDoc churn.
 *   presence/{roomCode}/{clientId} (RTDB):
 *     { clientId, name, online: true, lastSeen: serverTimestamp() }
 *     Removed automatically by RTDB onDisconnect; no periodic heartbeat.
 */
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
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
import { isPresenceEntryOnline } from './presence.js';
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
  if (payload.status !== 'CLOSED') {
    // Host write timestamp is only a safety grace when RTDB presence is missing
    // right after a write. It no longer depends on a Firestore heartbeat.
    payload.hostSeenAt = Date.now();
  }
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

/**
 * Each guest owns one inbox document (`actions/{clientId}`) holding its pending
 * command items. The host keeps a monotonic ack cursor in the room document,
 * so processed items are pruned on the next guest write without a deleteDoc
 * write per action.
 */
export function actionInboxRef(roomCode, clientId) {
  return doc(requireDb(), 'rooms', roomCode, 'actions', clientId);
}

export async function writeActionInbox(roomCode, clientId, items) {
  await setDoc(actionInboxRef(roomCode, clientId), {
    clientId,
    items,
    updatedAt: serverTimestamp(),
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
 * Register RTDB's server-side disconnect cleanup and publish this client's
 * presence node. Call this when `.info/connected` becomes true (including
 * reconnects): RTDB drops disconnect handlers whenever the connection ends.
 */
export async function registerPresence(roomCode, clientId, data = {}) {
  const presenceRef = presenceDocRef(roomCode, clientId);
  await onDisconnect(presenceRef).remove();
  await writePresence(roomCode, clientId, data);
}

/**
 * Refresh the presence node without re-registering `onDisconnect`. Used for
 * tab wake-up / reconnect edge cases; there is no periodic heartbeat timer.
 */
export async function writePresence(roomCode, clientId, data = {}) {
  const presenceRef = presenceDocRef(roomCode, clientId);
  await realtimeSet(presenceRef, {
    clientId,
    online: true,
    lastSeen: realtimeServerTimestamp(),
    ...data,
  });
}

export function subscribeConnection(onChange, onError) {
  const connectedRef = realtimeRef(realtimeDb || getDatabase(), '.info/connected');
  return onValue(
    connectedRef,
    (snap) => onChange(snap.val() === true),
    onError
  );
}

export async function removePresence(roomCode, clientId) {
  if (!roomCode || !clientId) return;
  const presenceRef = presenceDocRef(roomCode, clientId);
  try {
    await onDisconnect(presenceRef).cancel();
  } catch {
    // The handler may already have fired while offline; still try removing.
  }
  await realtimeRemove(presenceRef);
}

/** Remove the entire room presence subtree when the last host closes the room. */
export async function clearRoomPresence(roomCode) {
  if (!roomCode) return;
  await realtimeRemove(presenceColRef(roomCode));
}

/**
 * Atomically promote this client to host when the current host's RTDB
 * presence node is gone. A transaction prevents two guests from claiming the
 * room at the same time. `hostSeenAt` is only a short write-grace so a just-
 * created room or a presence read race cannot steal a live host.
 */
export async function claimHostIfStale(roomCode, myClientId, staleMs) {
  return runTransaction(requireDb(), async (tx) => {
    const roomRef = roomDocRef(roomCode);
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { claimed: false, reason: 'missing' };

    const data = snap.data();
    if (data.status === 'CLOSED') return { claimed: false, reason: 'closed' };
    if (data.hostId === myClientId) return { claimed: true, alreadyHost: true };
    const members = Array.isArray(data.members)
      ? data.members.map((m) => {
          if (!m) return m;
          const isHost = m.clientId === myClientId;
          return Boolean(m.isHost) === isHost ? m : { ...m, isHost };
        })
      : data.members;
    if (!data.hostId) {
      tx.update(roomRef, {
        hostId: myClientId,
        hostSeenAt: Date.now(),
        ...(members !== undefined ? { members } : {}),
      });
      return { claimed: true, previousHostId: null };
    }

    // RTDB presence node existence is authoritative for liveness.
    try {
      const hostPresenceRef = presenceDocRef(roomCode, data.hostId);
      const hostPresence = await new Promise((resolve, reject) => {
        onValue(hostPresenceRef, resolve, reject, { onlyOnce: true });
      });
      if (isPresenceEntryOnline(hostPresence.val())) {
        return { claimed: false, reason: 'alive' };
      }
    } catch {
      // Never migrate on an RTDB permission/network error: the host may still
      // be alive and only the presence read failed.
      return { claimed: false, reason: 'presence-error' };
    }

    const hostSeen = Number(data.hostSeenAt) || 0;
    if (hostSeen && Date.now() - hostSeen <= staleMs) {
      return { claimed: false, reason: 'grace' };
    }

    tx.update(roomRef, {
      hostId: myClientId,
      hostSeenAt: Date.now(),
      ...(members !== undefined ? { members } : {}),
    });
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
