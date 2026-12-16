/**
 * useOnlineRoom — host-authoritative Firebase Firestore multiplayer controller.
 *
 * Flow:
 *  - Host owns the authoritative engine state and persists room snapshots to
 *    `rooms/{code}`. Guests listen to that document and sanitize their own view.
 *  - Guests (and the host's lobby actions from remote players) append small
 *    command docs to `rooms/{code}/actions`; the host consumes the queue in
 *    timestamp order and runs `dispatchAction` / AI bot decisions.
 *  - Each engine dispatch increments `gameEvent.seq` and publishes `events` so
 *    every client plays the same procedural audio + VFX stream exactly once.
 *  - The host also schedules AI for bot seats (and seats whose human left).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BOT_NAMES, PHASES } from '../engine/constants.js';
import { createGame, dispatchAction } from '../engine/engine.js';
import { sanitizeStateForPlayer } from '../engine/view.js';
import { decideNextAIAction } from '../engine/ai.js';
import { getDefaultPendingAction, getPendingSignature } from '../engine/pendingDefaults.js';
import { getActiveActorId } from '../engine/network/transport.js';
import { db, formatFirestoreError, initError } from './firebase.js';
import {
  deepClone,
  deleteActionDoc,
  fetchRoomOnce,
  forgetRememberedRoomCode,
  generateRoomCode,
  getOrCreateClientId,
  getRememberedRoomCode,
  normalizeRoomCode,
  rememberRoomCode,
  saveRoom,
  sendActionDoc,
  shouldAutoRejoin,
  subscribeActions,
  subscribeRoom,
} from './roomService.js';

const MIN_MEMBERS = 4;
const MAX_MEMBERS = 7;
const MAX_CHATS = 100;
const MAX_ACTION_LOG = 180;
const JOIN_TIMEOUT_MS = 6000;
const PENDING_TIMEOUT_MS = 20000;

function sanitizeName(rawName, fallback) {
  const cleaned = String(rawName || '').trim().replace(/\s+/g, ' ').slice(0, 22);
  return cleaned || fallback;
}

function pruneStateForRoom(state) {
  if (!state) return state;
  if (Array.isArray(state.actionLog) && state.actionLog.length > MAX_ACTION_LOG) {
    state.actionLog = state.actionLog.slice(-MAX_ACTION_LOG);
  }
  return state;
}

export function useOnlineRoom() {
  const clientIdRef = useRef(getOrCreateClientId());

  const [room, setRoom] = useState(null);
  const [incomingEvents, setIncomingEvents] = useState(null);
  const [error, setError] = useState('');
  const [errorRulesHint, setErrorRulesHint] = useState(false);
  const [busy, setBusy] = useState(false);

  const roomRef = useRef(null);
  const stateRef = useRef(null);
  const isHostRef = useRef(false);
  const roomCodeRef = useRef('');
  const unsubsRef = useRef([]);
  const botTimerRef = useRef(null);
  const pendingTimerRef = useRef(null);
  const pendingKeyRef = useRef(null);
  const pendingDeadlineRef = useRef(null);
  const joinTimeoutRef = useRef(null);
  const eventSeqRef = useRef(0);
  const lastErrorSeqRef = useRef(0);
  const sawRoomSnapshotRef = useRef(false);
  const processedActionIdsRef = useRef(new Set());
  const actionChainRef = useRef(Promise.resolve());
  const saveChainRef = useRef(Promise.resolve());
  const botDelayRef = useRef(650);
  const incomingNonceRef = useRef(0);
  const mountedRef = useRef(true);
  const autoRejoinTriedRef = useRef(false);
  const busyRef = useRef(false);
  const startingRef = useRef(false);

  const scheduleBotsRef = useRef(() => {});
  const applyHostActionRef = useRef(() => ({ ok: false, error: 'Chưa sẵn sàng.' }));

  const viewerId = useMemo(() => {
    if (!room?.gameState || !room?.seatMap) return null;
    const entry = Object.entries(room.seatMap).find(([, cid]) => cid === clientIdRef.current);
    return entry ? entry[0] : null;
  }, [room?.gameState, room?.seatMap]);

  const view = useMemo(() => {
    if (room?.status !== 'PLAYING' || !room.gameState || !viewerId) return null;
    return sanitizeStateForPlayer(room.gameState, viewerId);
  }, [room?.status, room?.gameState, viewerId]);

  function isMounted() {
    return mountedRef.current;
  }

  function reportError(message, showRules = false) {
    if (!isMounted()) return;
    setError(message);
    setErrorRulesHint(Boolean(showRules));
  }

  function clearError() {
    setError('');
    setErrorRulesHint(false);
  }

  function clearBotTimer() {
    if (botTimerRef.current) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }

  function clearPendingTimer() {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    pendingKeyRef.current = null;
    pendingDeadlineRef.current = null;
  }

  function clearJoinTimeout() {
    if (joinTimeoutRef.current) {
      clearTimeout(joinTimeoutRef.current);
      joinTimeoutRef.current = null;
    }
  }

  function cleanupSubscriptions() {
    for (const unsub of unsubsRef.current) {
      try {
        unsub?.();
      } catch {
        // ignore unsubscribe errors
      }
    }
    unsubsRef.current = [];
    clearBotTimer();
    clearPendingTimer();
    clearJoinTimeout();
  }

  function resetSessionRefs() {
    roomCodeRef.current = '';
    isHostRef.current = false;
    roomRef.current = null;
    stateRef.current = null;
    eventSeqRef.current = 0;
    lastErrorSeqRef.current = 0;
    sawRoomSnapshotRef.current = false;
    clearPendingTimer();
    processedActionIdsRef.current.clear();
    actionChainRef.current = Promise.resolve();
    saveChainRef.current = Promise.resolve();
  }

  function persistRoom(nextRoom) {
    const code = roomCodeRef.current;
    if (!code) return Promise.resolve();
    const snapshot = deepClone(nextRoom);
    saveChainRef.current = saveChainRef.current
      .catch(() => {})
      .then(() => saveRoom(code, snapshot))
      .catch((err) => {
        const formatted = formatFirestoreError(err, 'đồng bộ phòng');
        reportError(formatted.text, formatted.showRules);
      });
    return saveChainRef.current;
  }

  function publishRoom(nextRoom) {
    roomRef.current = nextRoom;
    if (isMounted()) setRoom(nextRoom);
  }

  function emitEvents(seq, events) {
    if (!isMounted() || !events || events.length === 0) return;
    setIncomingEvents({
      id: `ev_${seq}_${++incomingNonceRef.current}`,
      seq,
      events,
    });
  }

  function getSeatMember(currentRoom, enginePlayerId) {
    const memberId = currentRoom?.seatMap?.[enginePlayerId];
    if (!memberId) return null;
    return currentRoom.members?.find((m) => m.clientId === memberId) || null;
  }

  function appendChatAndPersist(currentRoom, senderName, text, senderClientId = null) {
    const cleanText = String(text || '').trim().slice(0, 120);
    if (!cleanText) return;
    const entry = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderName,
      senderClientId,
      text: cleanText,
      ts: Date.now(),
    };
    const nextRoom = {
      ...currentRoom,
      chats: [...(currentRoom.chats || []), entry].slice(-MAX_CHATS),
    };
    publishRoom(nextRoom);
    persistRoom(nextRoom);
  }

  function pushLastErrorToClient(clientId, message) {
    const currentRoom = roomRef.current;
    if (!currentRoom || !clientId) return;
    const nextRoom = {
      ...currentRoom,
      lastError: {
        seq: Math.max(Number(currentRoom.lastError?.seq) || 0, lastErrorSeqRef.current) + 1,
        clientId,
        message,
      },
    };
    // Keep lastError across actions so its sequence stays monotonic for clients.
    lastErrorSeqRef.current = nextRoom.lastError.seq;
    publishRoom(nextRoom);
    persistRoom(nextRoom);
  }

  function scheduleBots(delayMs = botDelayRef.current) {
    clearBotTimer();
    const currentRoom = roomRef.current;
    const state = stateRef.current;
    if (!currentRoom || currentRoom.status !== 'PLAYING' || !state || state.phase === PHASES.GAME_OVER) {
      return;
    }

    const actorId = getActiveActorId(state);
    const member = getSeatMember(currentRoom, actorId);
    if (!member || !member.isBot) return;

    botTimerRef.current = setTimeout(() => {
      botTimerRef.current = null;
      const latestRoom = roomRef.current;
      const latestState = stateRef.current;
      if (!latestRoom || latestRoom.status !== 'PLAYING' || !latestState || latestState.phase === PHASES.GAME_OVER) {
        return;
      }
      const activeId = getActiveActorId(latestState);
      const activeMember = getSeatMember(latestRoom, activeId);
      if (!activeMember?.isBot) return;

      const botView = sanitizeStateForPlayer(latestState, activeId);
      const action = decideNextAIAction(botView, activeId);
      if (!action) {
        reportError(`AI ${activeMember.name} không tìm thấy nước đi hợp lệ.`);
        return;
      }
      applyHostActionRef.current?.(action);
    }, Math.max(150, Number(delayMs) || 650));
  }
  scheduleBotsRef.current = scheduleBots;

  function armPendingTimeout() {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    pendingKeyRef.current = null;

    const currentRoom = roomRef.current;
    const state = stateRef.current;
    if (
      !isHostRef.current ||
      !currentRoom ||
      currentRoom.status !== 'PLAYING' ||
      !state ||
      state.phase === PHASES.GAME_OVER ||
      !state.pending
    ) {
      pendingDeadlineRef.current = null;
      return;
    }

    const key = `${state.gameId}|${state.turnNumber}|${getPendingSignature(state.pending)}`;
    const deadline = Number(currentRoom.pendingDeadline) || Date.now() + PENDING_TIMEOUT_MS;
    pendingKeyRef.current = key;
    pendingDeadlineRef.current = deadline;

    pendingTimerRef.current = setTimeout(() => {
      pendingTimerRef.current = null;
      const latestRoom = roomRef.current;
      const latestState = stateRef.current;
      if (
        !isHostRef.current ||
        !latestRoom ||
        latestRoom.status !== 'PLAYING' ||
        !latestState?.pending ||
        latestState.phase === PHASES.GAME_OVER
      ) {
        return;
      }
      const latestKey = `${latestState.gameId}|${latestState.turnNumber}|${getPendingSignature(latestState.pending)}`;
      if (latestKey !== pendingKeyRef.current) return;

      const defaultAction = getDefaultPendingAction(latestState.pending, latestState.pending.playerId);
      if (defaultAction) {
        applyHostActionRef.current?.({ ...defaultAction, auto: true });
      }
    }, Math.max(0, deadline - Date.now()));
  }

  function computePendingDeadline(state) {
    if (!state || state.phase === PHASES.GAME_OVER || !state.pending) return null;
    return Date.now() + PENDING_TIMEOUT_MS;
  }

  function applyHostAction(action, options = {}) {
    const currentRoom = roomRef.current;
    const currentState = stateRef.current;
    if (!isHostRef.current || !currentRoom || currentRoom.status !== 'PLAYING' || !currentState) {
      return { ok: false, error: 'Chưa có trận đấu đang diễn ra.' };
    }

    let result;
    try {
      result = dispatchAction(currentState, action);
    } catch (err) {
      console.error('dispatchAction failed:', err);
      result = { state: currentState, events: [], error: err?.message || 'Lỗi xử lý hành động.' };
    }

    if (result.error) {
      if (options.silent) {
        return { ok: false, error: result.error };
      }
      if (options.errorClientId) {
        pushLastErrorToClient(options.errorClientId, result.error);
      } else {
        reportError(result.error);
      }
      return { ok: false, error: result.error };
    }

    const nextState = pruneStateForRoom(result.state);
    stateRef.current = nextState;
    clearPendingTimer();
    const seq = (currentRoom.gameEvent?.seq || 0) + 1;
    const events = result.events || [];
    const nextRoom = {
      ...currentRoom,
      gameState: nextState,
      gameEvent: { seq, events },
      pendingDeadline: computePendingDeadline(nextState),
    };
    roomRef.current = nextRoom;
    eventSeqRef.current = seq;
    if (isMounted()) setRoom(nextRoom);
    emitEvents(seq, events);
    persistRoom(nextRoom);
    armPendingTimeout();
    scheduleBotsRef.current?.();
    return { ok: true, events };
  }
  applyHostActionRef.current = applyHostAction;

  async function handleHostRoomAction(data) {
    const currentRoom = roomRef.current;
    if (!currentRoom || !data) return;

    if (data.type === 'JOIN_ROOM') {
      const player = data.player;
      if (!player?.clientId) return;
      if (currentRoom.status !== 'LOBBY') {
        pushLastErrorToClient(player.clientId, 'Trận đấu trong phòng này đã bắt đầu!');
        return;
      }
      if (currentRoom.members.length >= MAX_MEMBERS) {
        pushLastErrorToClient(player.clientId, 'Phòng đã đủ tối đa 7 người chơi!');
        return;
      }
      if (currentRoom.members.some((m) => m.clientId === player.clientId)) return;

      const fallback = `TaySúng_${Math.floor(10 + Math.random() * 89)}`;
      const cleanName = sanitizeName(player.name, fallback);
      const nextRoom = {
        ...currentRoom,
        members: [
          ...currentRoom.members,
          {
            clientId: player.clientId,
            name: cleanName,
            isBot: false,
            isHost: false,
          },
        ],
      };
      publishRoom(nextRoom);
      persistRoom(nextRoom);
      return;
    }

    if (data.type === 'LEAVE_ROOM') {
      if (currentRoom.status === 'LOBBY') {
        const nextRoom = {
          ...currentRoom,
          members: currentRoom.members.filter((m) => m.clientId !== data.clientId),
        };
        publishRoom(nextRoom);
        persistRoom(nextRoom);
        return;
      }
      if (currentRoom.status === 'PLAYING') {
        let changed = false;
        const members = currentRoom.members.map((m) => {
          if (m.clientId === data.clientId && !m.isBot) {
            changed = true;
            return { ...m, isBot: true };
          }
          return m;
        });
        if (changed) {
          const nextRoom = { ...currentRoom, members };
          publishRoom(nextRoom);
          persistRoom(nextRoom);
          scheduleBotsRef.current?.();
        }
      }
      return;
    }

    if (data.type === 'CHAT') {
      const member = currentRoom.members.find((m) => m.clientId === data.clientId);
      if (!member || member.isBot) return;
      appendChatAndPersist(currentRoom, member.name, data.text, member.clientId);
      return;
    }

    if (data.type === 'PLAYER_ACTION') {
      const action = data.action;
      if (!action || typeof action !== 'object') return;
      if (currentRoom.status !== 'PLAYING' || !stateRef.current) {
        pushLastErrorToClient(data.clientId, 'Trận đấu chưa bắt đầu.');
        return;
      }
      const member = currentRoom.members.find((m) => m.clientId === data.clientId && !m.isBot);
      if (!member) return;
      const seat = Object.entries(currentRoom.seatMap || {}).find(([, cid]) => cid === data.clientId);
      if (!seat || seat[0] !== action.playerId) {
        pushLastErrorToClient(data.clientId, 'Bạn không điều khiển được nhân vật này.');
        return;
      }
      applyHostAction(action, {
        errorClientId: data.clientId,
        silent: action.auto === true,
      });
    }
  }

  function subscribeAsHost(code) {
    const unsubActions = subscribeActions(
      code,
      (docs) => {
        const fresh = [];
        for (const d of docs) {
          if (!processedActionIdsRef.current.has(d.id)) {
            processedActionIdsRef.current.add(d.id);
            fresh.push(d);
          }
        }
        fresh.sort((a, b) => (a.data?.clientTs || 0) - (b.data?.clientTs || 0));

        for (const item of fresh) {
          actionChainRef.current = actionChainRef.current
            .catch(() => {})
            .then(async () => {
              try {
                await deleteActionDoc(code, item.id);
              } catch (err) {
                console.warn('Delete processed action warning:', err);
              }
              if (roomCodeRef.current === code && isHostRef.current) {
                await handleHostRoomAction(item.data);
              }
            });
        }
      },
      (err) => {
        const formatted = formatFirestoreError(err, 'nhận hành động từ người chơi');
        reportError(formatted.text, formatted.showRules);
      }
    );
    unsubsRef.current.push(unsubActions);
  }

  function subscribeAsGuest(code) {
    sawRoomSnapshotRef.current = false;
    const unsubRoom = subscribeRoom(
      code,
      (data) => {
        if (roomCodeRef.current !== code) return;

        if (!data) {
          forgetRememberedRoomCode(code);
          reportError(`Phòng "${code}" không còn tồn tại trên máy chủ.`);
          cleanupSubscriptions();
          resetSessionRefs();
          if (isMounted()) setRoom(null);
          return;
        }

        if (data.status === 'CLOSED') {
          forgetRememberedRoomCode(code);
          reportError('Chủ phòng đã rời và đóng phòng này.');
          cleanupSubscriptions();
          resetSessionRefs();
          if (isMounted()) setRoom(null);
          return;
        }

        const firstSnapshot = !sawRoomSnapshotRef.current;
        sawRoomSnapshotRef.current = true;
        roomRef.current = data;
        if (isMounted()) setRoom(data);

        const mine = data.members?.find((m) => m.clientId === clientIdRef.current);
        if (mine) clearJoinTimeout();

        const seq = data.gameEvent?.seq || 0;
        if (firstSnapshot || seq < eventSeqRef.current) {
          // First snapshot, or a fresh match whose event counter restarted at 0/1.
          eventSeqRef.current = seq;
        } else if (seq > eventSeqRef.current) {
          eventSeqRef.current = seq;
          emitEvents(seq, data.gameEvent?.events || []);
        }

        const lastErr = data.lastError;
        if (lastErr && lastErr.clientId === clientIdRef.current && lastErr.seq > lastErrorSeqRef.current) {
          lastErrorSeqRef.current = lastErr.seq;
          reportError(lastErr.message);
        }
      },
      (err) => {
        const formatted = formatFirestoreError(err, 'đồng bộ dữ liệu phòng');
        reportError(formatted.text, formatted.showRules);
      }
    );
    unsubsRef.current.push(unsubRoom);
  }

  async function pickUniqueRoomCode() {
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = generateRoomCode();
      const existing = await fetchRoomOnce(code);
      if (!existing || existing.status === 'CLOSED') return code;
    }
    return generateRoomCode();
  }

  async function createRoom(rawName) {
    if (busyRef.current) return false;
    if (!db) {
      reportError(`Firebase chưa khởi tạo được: ${initError?.message || 'không rõ nguyên nhân'}. Hãy kiểm tra kết nối mạng rồi tải lại trang.`);
      return false;
    }
    clearError();
    busyRef.current = true;
    setBusy(true);
    try {
      const name = sanitizeName(rawName, `CaoBồi_${Math.floor(100 + Math.random() * 899)}`);
      const code = await pickUniqueRoomCode();
      const roomData = {
        roomCode: code,
        hostId: clientIdRef.current,
        status: 'LOBBY',
        members: [
          {
            clientId: clientIdRef.current,
            name,
            isBot: false,
            isHost: true,
          },
        ],
        chats: [],
        gameState: null,
        seatMap: null,
        gameEvent: { seq: 0, events: [] },
        pendingDeadline: null,
        lastError: null,
      };

      cleanupSubscriptions();
      resetSessionRefs();
      await saveRoom(code, roomData);
      rememberRoomCode(code);

      roomCodeRef.current = code;
      isHostRef.current = true;
      roomRef.current = roomData;
      subscribeAsHost(code);
      setRoom(roomData);
      return true;
    } catch (err) {
      console.error('createRoom failed:', err);
      resetSessionRefs();
      const formatted = formatFirestoreError(err, 'tạo phòng mới');
      reportError(formatted.text, formatted.showRules);
      return false;
    } finally {
      busyRef.current = false;
      if (isMounted()) setBusy(false);
    }
  }

  async function joinRoom(rawCode, rawName, options = {}) {
    const silent = options.silent === true;
    if (busyRef.current) return false;
    if (!db) {
      if (!silent) {
        reportError(`Firebase chưa khởi tạo được: ${initError?.message || 'không rõ nguyên nhân'}. Hãy kiểm tra kết nối mạng rồi tải lại trang.`);
      }
      return false;
    }
    const code = normalizeRoomCode(rawCode);
    if (code.length !== 4) {
      if (!silent) reportError('Vui lòng nhập đúng mã phòng gồm 4 ký tự!');
      return false;
    }

    if (!silent) clearError();
    busyRef.current = true;
    setBusy(true);
    try {
      const existingRoom = await fetchRoomOnce(code);
      if (!existingRoom || existingRoom.status === 'CLOSED') {
        forgetRememberedRoomCode(code);
        if (!silent) {
          reportError(`Không tìm thấy phòng "${code}" trên máy chủ. Hãy kiểm tra lại mã mời từ chủ phòng!`);
        }
        return false;
      }

      const myId = clientIdRef.current;
      const existingMember = existingRoom.members?.find((m) => m.clientId === myId);
      if (!existingMember) {
        if (existingRoom.status !== 'LOBBY') {
          if (silent) forgetRememberedRoomCode(code);
          else reportError('Trận đấu trong phòng này đã bắt đầu! Hãy xin mã phòng mới hoặc chờ ván sau.');
          return false;
        }
        if ((existingRoom.members?.length || 0) >= MAX_MEMBERS) {
          if (silent) forgetRememberedRoomCode(code);
          else reportError('Phòng đã đủ tối đa 7 người chơi!');
          return false;
        }
      }

      const name = existingMember?.name
        || sanitizeName(rawName, `TaySúng_${Math.floor(100 + Math.random() * 899)}`);

      cleanupSubscriptions();
      resetSessionRefs();
      rememberRoomCode(code);
      roomCodeRef.current = code;
      isHostRef.current = existingRoom.hostId === myId;
      roomRef.current = existingRoom;
      setRoom(existingRoom);

      if (isHostRef.current) {
        // Host reloaded the tab and resumed their own room: re-attach authority.
        stateRef.current = existingRoom.gameState || null;
        eventSeqRef.current = existingRoom.gameEvent?.seq || 0;
        lastErrorSeqRef.current = existingRoom.lastError?.seq || 0;
        subscribeAsHost(code);
        if (existingRoom.status === 'PLAYING') {
          armPendingTimeout();
          scheduleBotsRef.current?.();
        }
        return true;
      }

      lastErrorSeqRef.current = existingRoom.lastError?.seq || 0;
      subscribeAsGuest(code);

      if (!existingMember) {
        joinTimeoutRef.current = setTimeout(() => {
          joinTimeoutRef.current = null;
          const latest = roomRef.current;
          const joined = latest?.members?.some((m) => m.clientId === myId);
          if (!joined && roomCodeRef.current === code) {
            reportError('Không thể vào phòng (có thể phòng đã đủ người hoặc chủ phòng không phản hồi).');
            cleanupSubscriptions();
            resetSessionRefs();
            if (isMounted()) setRoom(null);
          }
        }, JOIN_TIMEOUT_MS);

        await sendActionDoc(code, {
          type: 'JOIN_ROOM',
          clientId: myId,
          player: {
            clientId: myId,
            name,
            isBot: false,
            isHost: false,
          },
        });
      }
      return true;
    } catch (err) {
      console.error('joinRoom failed:', err);
      cleanupSubscriptions();
      resetSessionRefs();
      if (isMounted()) setRoom(null);
      if (!silent) {
        const formatted = formatFirestoreError(err, 'tham gia phòng');
        reportError(formatted.text, formatted.showRules);
      } else {
        forgetRememberedRoomCode();
      }
      return false;
    } finally {
      busyRef.current = false;
      if (isMounted()) setBusy(false);
    }
  }

  async function leaveRoom() {
    const code = roomCodeRef.current;
    const wasHost = isHostRef.current;
    const currentRoom = roomRef.current;

    if (code) {
      forgetRememberedRoomCode(code);
      try {
        if (wasHost) {
          await saveChainRef.current.catch(() => {});
          if (currentRoom) {
            await saveRoom(code, { ...currentRoom, status: 'CLOSED' });
          }
        } else if (currentRoom?.members?.some((m) => m.clientId === clientIdRef.current)) {
          await sendActionDoc(code, {
            type: 'LEAVE_ROOM',
            clientId: clientIdRef.current,
          });
        }
      } catch (err) {
        console.warn('leaveRoom warning:', err);
      }
    }

    cleanupSubscriptions();
    resetSessionRefs();
    if (isMounted()) {
      setRoom(null);
      setIncomingEvents(null);
      setError('');
      setErrorRulesHint(false);
      setBusy(false);
    }
  }

  function addBot() {
    const currentRoom = roomRef.current;
    if (!isHostRef.current || !currentRoom || currentRoom.status !== 'LOBBY') return;
    if (currentRoom.members.length >= MAX_MEMBERS) return;

    const usedNames = currentRoom.members.map((m) => m.name);
    const base =
      BOT_NAMES.find((n) => !usedNames.some((used) => used.includes(n))) ||
      `Bot ${currentRoom.members.length + 1}`;

    const nextRoom = {
      ...currentRoom,
      members: [
        ...currentRoom.members,
        {
          clientId: `bot_${Math.random().toString(36).substring(2, 10)}`,
          name: `${base} (Bot)`,
          isBot: true,
          isHost: false,
        },
      ],
    };
    publishRoom(nextRoom);
    persistRoom(nextRoom);
  }

  function removeBot() {
    const currentRoom = roomRef.current;
    if (!isHostRef.current || !currentRoom || currentRoom.status !== 'LOBBY') return;
    const idx = [...currentRoom.members].reverse().findIndex((m) => m.isBot);
    if (idx === -1) return;
    const realIdx = currentRoom.members.length - 1 - idx;
    const members = currentRoom.members.filter((_, i) => i !== realIdx);
    const nextRoom = { ...currentRoom, members };
    publishRoom(nextRoom);
    persistRoom(nextRoom);
  }

  async function startMatch(options = {}) {
    const currentRoom = roomRef.current;
    if (startingRef.current || !isHostRef.current || !currentRoom || currentRoom.status !== 'LOBBY') {
      return false;
    }
    const members = currentRoom.members || [];
    if (members.length < MIN_MEMBERS || members.length > MAX_MEMBERS) {
      reportError(`Cần từ ${MIN_MEMBERS} đến ${MAX_MEMBERS} người chơi để bắt đầu (hiện có ${members.length}).`);
      return false;
    }

    startingRef.current = true;
    clearBotTimer();
    clearError();
    if (Number(options.botDelayMs)) {
      botDelayRef.current = Math.max(150, Math.min(2000, Number(options.botDelayMs)));
    }

    try {
      const seatNames = members.map(
        (m) => m.name.replace(/\s*\(Bot\)\s*$/i, '').trim() || 'Cao Bồi'
      );
      const { state } = createGame({
        playerCount: members.length,
        allBots: true,
        playerNames: seatNames,
        seed: Date.now() + Math.floor(Math.random() * 100000),
      });

      state.players.forEach((p, idx) => {
        const member = members[idx];
        if (!member) return;
        p.name = seatNames[idx] || p.name;
        p.isHuman = false;
      });
      pruneStateForRoom(state);

      const seatMap = {};
      state.players.forEach((p, idx) => {
        seatMap[p.id] = members[idx].clientId;
      });

      clearPendingTimer();
      const seq = 1;
      const nextRoom = {
        ...currentRoom,
        status: 'PLAYING',
        gameState: state,
        seatMap,
        gameEvent: { seq, events: [] },
        pendingDeadline: computePendingDeadline(state),
      };

      stateRef.current = state;
      eventSeqRef.current = seq;
      publishRoom(nextRoom);
      armPendingTimeout();
      await persistRoom(nextRoom);
      scheduleBotsRef.current?.();
      return true;
    } catch (err) {
      console.error('startMatch failed:', err);
      reportError(err?.message || 'Không thể bắt đầu trận đấu.');
      return false;
    } finally {
      startingRef.current = false;
    }
  }

  function resetToLobby() {
    const currentRoom = roomRef.current;
    if (!isHostRef.current || !currentRoom) return;
    clearBotTimer();
    clearPendingTimer();
    clearError();
    const nextRoom = {
      ...currentRoom,
      status: 'LOBBY',
      gameState: null,
      seatMap: null,
      gameEvent: { seq: 0, events: [] },
      pendingDeadline: null,
    };
    stateRef.current = null;
    eventSeqRef.current = 0;
    publishRoom(nextRoom);
    persistRoom(nextRoom);
  }

  function dispatchOnline(action) {
    const currentRoom = roomRef.current;
    if (!currentRoom) return { ok: false, error: 'Chưa vào phòng.' };
    if (isHostRef.current) {
      return applyHostAction(action);
    }
    sendActionDoc(currentRoom.roomCode, {
      type: 'PLAYER_ACTION',
      clientId: clientIdRef.current,
      action,
    }).catch((err) => {
      const formatted = formatFirestoreError(err, 'gửi hành động');
      reportError(formatted.text, formatted.showRules);
    });
    return { ok: true, events: [] };
  }

  function sendChat(text) {
    const currentRoom = roomRef.current;
    if (!currentRoom) return;
    const cleanText = String(text || '').trim().slice(0, 120);
    if (!cleanText) return;
    const member = currentRoom.members?.find((m) => m.clientId === clientIdRef.current);
    if (!member) return;

    if (isHostRef.current) {
      appendChatAndPersist(currentRoom, member.name, cleanText, member.clientId);
      return;
    }
    sendActionDoc(currentRoom.roomCode, {
      type: 'CHAT',
      clientId: clientIdRef.current,
      text: cleanText,
    }).catch((err) => {
      const formatted = formatFirestoreError(err, 'gửi tin nhắn');
      reportError(formatted.text, formatted.showRules);
    });
  }

  function setBotDelay(ms) {
    botDelayRef.current = Math.max(150, Math.min(2000, Number(ms) || 650));
    if (isHostRef.current && roomRef.current?.status === 'PLAYING') {
      scheduleBotsRef.current?.(botDelayRef.current);
    }
  }

  useEffect(() => {
    mountedRef.current = true;

    // Rejoin the room this tab was in before a reload (sessionStorage is per tab).
    if (!autoRejoinTriedRef.current) {
      autoRejoinTriedRef.current = true;
      let urlCode = '';
      try {
        urlCode = normalizeRoomCode(new URLSearchParams(window.location.search).get('room'));
      } catch {
        urlCode = '';
      }
      const savedCode = getRememberedRoomCode();
      if (savedCode.length === 4) {
        if (shouldAutoRejoin(savedCode, urlCode)) {
          let savedName = '';
          try {
            savedName = sessionStorage.getItem('bang_tab_player_name') || '';
          } catch {
            savedName = '';
          }
          joinRoom(savedCode, savedName, { silent: true });
        } else {
          // A different invite link was opened in this tab: keep the new code, not the old room.
          forgetRememberedRoomCode(savedCode);
        }
      }
    }

    return () => {
      mountedRef.current = false;
      cleanupSubscriptions();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const me = room?.members?.find((m) => m.clientId === clientIdRef.current) || null;
  const isHost = Boolean(room && room.hostId === clientIdRef.current);

  return {
    dbReady: Boolean(db),
    initError,
    clientId: clientIdRef.current,
    room,
    viewerId,
    view,
    me,
    isHost,
    busy,
    error,
    errorRulesHint,
    incomingEvents,
    botDelayMs: botDelayRef.current,
    createRoom,
    joinRoom,
    leaveRoom,
    addBot,
    removeBot,
    startMatch,
    resetToLobby,
    dispatchOnline,
    sendChat,
    setBotDelay,
    clearError,
  };
}
