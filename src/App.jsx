import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACTION_TYPES,
  CARD_NAMES,
  CHARACTERS,
  PHASES,
  ROLE_META,
} from './engine/constants.js';
import { shuffleArray } from './engine/deck.js';
import { getAlivePlayers, getValidTargetsForCard } from './engine/distance.js';
import { LocalGameTransport } from './engine/network/transport.js';
import { getDefaultPendingAction, getPendingSignature } from './engine/pendingDefaults.js';
import { getAutoTurnActions } from './engine/turnDefaults.js';
import { soundEngine } from './audio/soundEffects.js';
import { CenterTable } from './components/CenterTable.jsx';
import {
  CharacterDraftModal,
  CharacterInspectModal,
  GameOverModal,
  PendingActionModal,
  RulesEncyclopediaModal,
  SetupModal,
} from './components/Modals.jsx';
import { OrientationGate } from './components/OrientationGate.jsx';
import { PlayerControlArea } from './components/PlayerControlArea.jsx';
import { PlayerSeat } from './components/PlayerSeat.jsx';
import { BulletIcon, RoleEmblem } from './components/WesternIcons.jsx';
import { LandingScreen, OnlineChatPanel, WaitingRoom } from './components/OnlineLobby.jsx';
import { useOnlineRoom } from './online/useOnlineRoom.js';

function useMediaQuery(query) {
  const getMatch = () => {
    try {
      return window.matchMedia(query).matches;
    } catch {
      return false;
    }
  };
  const [matches, setMatches] = useState(getMatch);
  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia(query);
    } catch {
      return undefined;
    }
    const onChange = (e) => setMatches(e.matches);
    setMatches(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener?.(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener?.(onChange);
    };
  }, [query]);
  return matches;
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy copy
  }
  try {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(tempInput);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Compute clockwise seat coordinates (in percentages) anchored with viewer at bottom (90 deg).
 */
function getSeatPositions(players, viewerId) {
  const n = players.length;
  const viewerIdx = Math.max(
    0,
    players.findIndex((p) => p.id === viewerId)
  );
  const positions = new Map();

  for (let offset = 0; offset < n; offset++) {
    const p = players[(viewerIdx + offset) % n];
    // Start at bottom (90 deg = PI/2) and step clockwise (increasing angle in screen space)
    const angle = Math.PI / 2 + (2 * Math.PI * offset) / n;
    const rx = n >= 6 ? 42 : 40;
    const ry = n >= 6 ? 41 : 40;
    const xPct = 50 + rx * Math.cos(angle);
    const yPct = 50 + ry * Math.sin(angle);
    positions.set(p.id, { xPct, yPct });
  }
  return positions;
}

function getInitialPlayerName() {
  try {
    const saved = sessionStorage.getItem('bang_tab_player_name');
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return `CaoBồi_${Math.floor(100 + Math.random() * 899)}`;
}

function persistPlayerName(name) {
  try {
    sessionStorage.setItem('bang_tab_player_name', String(name || '').trim());
  } catch {
    // ignore storage errors
  }
}

const REACTION_TIMEOUT_SEC = 12;
const TURN_TIMEOUT_SEC = 30;
const TURN_TIMEOUT_MS = TURN_TIMEOUT_SEC * 1000;

export default function App() {
  const online = useOnlineRoom();
  const transportRef = useRef(null);
  const isMobileLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');

  // 'lobby' = online landing, 'offline' = local game session
  const [mode, setMode] = useState('lobby');
  const [offlineView, setOfflineView] = useState(null);
  const [lastConfig, setLastConfig] = useState({
    playerCount: 5,
    humanName: 'Cao Bồi',
    preferredRole: null,
    preferredCharacterId: null,
    botDelayMs: 650,
  });

  // UI interaction states
  const [selectedCard, setSelectedCard] = useState(null);
  const [hoveredTargetInfo, setHoveredTargetInfo] = useState(null);
  const [calamityAsBang, setCalamityAsBang] = useState(false);
  const [sidKetchumMode, setSidKetchumMode] = useState(false);
  const [multiSelectIds, setMultiSelectIds] = useState([]);
  const [uiError, setUiError] = useState('');
  const [pendingSeconds, setPendingSeconds] = useState(REACTION_TIMEOUT_SEC);
  const [turnSeconds, setTurnSeconds] = useState(null);
  const [mobilePreviewCard, setMobilePreviewCard] = useState(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Audio & VFX states
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('bang_muted') === '1';
    } catch {
      return false;
    }
  });
  const [botDelayMs, setBotDelayMs] = useState(650);
  const [shaking, setShaking] = useState(false);
  const [tracers, setTracers] = useState([]);
  const [vfxByPlayer, setVfxByPlayer] = useState({});
  const [showChat, setShowChat] = useState(false);

  // Lobby / modals
  const [playerName, setPlayerName] = useState(getInitialPlayerName);
  const [showSetup, setShowSetup] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [draftState, setDraftState] = useState(null); // { config, candidates }
  const [inspectedChar, setInspectedChar] = useState(null);

  const seatPositionsRef = useRef(new Map());
  const lastOnlineEventIdRef = useRef(null);
  const autoFiredPendingRef = useRef({ key: null });
  const dispatchRef = useRef(null);
  const viewRef = useRef(null);

  useEffect(() => {
    soundEngine.setMuted(muted);
    try {
      localStorage.setItem('bang_muted', muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [muted]);

  useEffect(() => {
    return () => {
      transportRef.current?.destroy();
      transportRef.current = null;
    };
  }, []);

  const pushPlayerVfx = useCallback((playerId, text, colorClass) => {
    if (!playerId) return;
    const id = `${Date.now()}_${Math.random()}`;
    setVfxByPlayer((prev) => ({
      ...prev,
      [playerId]: [...(prev[playerId] || []), { id, text, colorClass }],
    }));
    setTimeout(() => {
      setVfxByPlayer((prev) => ({
        ...prev,
        [playerId]: (prev[playerId] || []).filter((item) => item.id !== id),
      }));
    }, 1400);
  }, []);

  const pushTracer = useCallback((fromId, toId, color = '#f59e0b') => {
    const fromPos = seatPositionsRef.current.get(fromId);
    const toPos = seatPositionsRef.current.get(toId);
    if (!fromPos || !toPos) return;
    const id = `${Date.now()}_${Math.random()}`;
    setTracers((prev) => [
      ...prev,
      { id, x1: fromPos.xPct, y1: fromPos.yPct, x2: toPos.xPct, y2: toPos.yPct, color },
    ]);
    setTimeout(() => {
      setTracers((prev) => prev.filter((t) => t.id !== id));
    }, 700);
  }, []);

  const handleEngineEvents = useCallback(
    (events = []) => {
      if (!events || events.length === 0) return;
      soundEngine.playEvents(events);

      for (const ev of events) {
        switch (ev.type) {
          case 'SHOT_FIRED':
            pushTracer(ev.attackerId, ev.targetId, '#fbbf24');
            break;
          case 'DUEL_STARTED':
            pushTracer(ev.challengerId, ev.targetId, '#f43f5e');
            break;
          case 'CARD_STOLEN':
            if (ev.thiefId && ev.targetId) {
              pushTracer(ev.targetId, ev.thiefId, '#38bdf8');
              pushPlayerVfx(
                ev.thiefId,
                ev.from === 'equipment' ? `🃏 Cướp [${ev.card?.name || 'bài'}]` : '🃏 Cướp 1 lá',
                'bg-sky-700 text-white border border-sky-300'
              );
            }
            break;
          case 'DAMAGE':
            pushPlayerVfx(
              ev.targetId,
              `-${ev.amount} Máu 💥`,
              'bg-rose-600 text-white border border-rose-300'
            );
            break;
          case 'HEAL':
            pushPlayerVfx(
              ev.targetId,
              `+${ev.amount} Máu 🍺`,
              'bg-emerald-600 text-white border border-emerald-300'
            );
            break;
          case 'SHOT_MISSED':
            pushPlayerVfx(
              ev.targetId,
              ev.via === 'Barrel' ? '🛢️ Barrel!' : '💨 Né đòn!',
              'bg-sky-600 text-white border border-sky-300'
            );
            break;
          case 'DYNAMITE_EXPLODED':
            pushPlayerVfx(
              ev.playerId,
              '💣 BÙM! -3',
              'bg-red-700 text-amber-100 border border-amber-400'
            );
            setShaking(true);
            setTimeout(() => setShaking(false), 500);
            break;
          case 'GATLING_FIRED':
            setShaking(true);
            setTimeout(() => setShaking(false), 450);
            break;
          case 'JAIL_RESULT':
            pushPlayerVfx(
              ev.playerId,
              ev.escaped ? '🔓 Thoát tù!' : '⛓️ Mất lượt!',
              ev.escaped
                ? 'bg-emerald-700 text-white border border-emerald-300'
                : 'bg-stone-700 text-amber-200 border border-amber-400'
            );
            break;
          case 'PLAYER_ELIMINATED':
            pushPlayerVfx(
              ev.playerId,
              `💀 ${ev.role}`,
              'bg-black text-red-400 border border-red-500'
            );
            break;
          case 'ABILITY_TRIGGERED':
            if (ev.character) {
              pushPlayerVfx(
                ev.playerId,
                `✨ ${ev.character}`,
                'bg-amber-800 text-amber-100 border border-amber-400'
              );
            }
            break;
          case 'BOUNTY_DRAW':
            pushPlayerVfx(
              ev.playerId,
              `🎁 Thưởng +${ev.count} lá`,
              'bg-amber-600 text-stone-950 border border-amber-200'
            );
            break;
          case 'SHERIFF_PENALTY':
            pushPlayerVfx(
              ev.playerId,
              '⚖️ Mất toàn bộ bài!',
              'bg-red-900 text-red-100 border border-red-400'
            );
            break;
          default:
            break;
        }
      }
    },
    [pushPlayerVfx, pushTracer]
  );

  // Play online event stream (host local dispatch + guest room snapshots)
  useEffect(() => {
    const incoming = online.incomingEvents;
    if (!incoming || !incoming.events?.length) return;
    if (lastOnlineEventIdRef.current === incoming.id) return;
    lastOnlineEventIdRef.current = incoming.id;
    handleEngineEvents(incoming.events);
  }, [online.incomingEvents, handleEngineEvents]);

  const startSession = useCallback(
    (config) => {
      if (transportRef.current) {
        transportRef.current.destroy();
      }
      setSelectedCard(null);
      setHoveredTargetInfo(null);
      setCalamityAsBang(false);
      setSidKetchumMode(false);
      setMultiSelectIds([]);
      setUiError('');
      setVfxByPlayer({});
      setTracers([]);
      setShowChat(false);
      setDraftState(null);
      setShowSetup(false);
      setLastConfig(config);
      setBotDelayMs(config.botDelayMs ?? 650);
      setMode('offline');

      const transport = new LocalGameTransport(config);
      transportRef.current = transport;
      transport.subscribe(({ view: nextView, events }) => {
        if (!nextView) return;
        seatPositionsRef.current = getSeatPositions(nextView.players, transport.getViewerId());
        setOfflineView(nextView);
        handleEngineEvents(events);
      });
      transport.scheduleNextBotStep();
    },
    [handleEngineEvents]
  );

  const onlineRoom = online.room;
  const isOnlineSession = Boolean(onlineRoom);
  const isOnlinePlaying = isOnlineSession && onlineRoom.status === 'PLAYING';
  const screen = isOnlineSession
    ? isOnlinePlaying
      ? 'game'
      : 'waiting'
    : mode === 'offline' && offlineView
      ? 'game'
      : 'lobby';

  const view = isOnlineSession ? online.view : mode === 'offline' ? offlineView : null;
  const viewerId = isOnlineSession
    ? online.viewerId
    : mode === 'offline'
      ? transportRef.current?.getViewerId() || 'p_1'
      : null;

  const humanPlayer = useMemo(
    () => view?.players?.find((p) => p.id === viewerId) || null,
    [view, viewerId]
  );

  viewRef.current = view;

  // Keep the game shell locked to the viewport so browser zoom / 125% DPI
  // cannot create a page-level scrollbar.
  useEffect(() => {
    const root = document.documentElement;
    if (screen === 'game') root.classList.add('game-no-scroll');
    else root.classList.remove('game-no-scroll');
    return () => root.classList.remove('game-no-scroll');
  }, [screen]);

  const seatPositions = useMemo(() => {
    if (!view?.players || !viewerId) return new Map();
    const map = getSeatPositions(view.players, viewerId);
    seatPositionsRef.current = map;
    return map;
  }, [view?.players, viewerId]);

  // Reset per-game interaction state whenever a new match begins / viewer changes.
  const activeGameId = view?.gameId || null;
  useEffect(() => {
    setSelectedCard(null);
    setHoveredTargetInfo(null);
    setCalamityAsBang(false);
    setSidKetchumMode(false);
    setMultiSelectIds([]);
    setUiError('');
    setVfxByPlayer({});
    setTracers([]);
    setShowChat(false);
    setPendingSeconds(REACTION_TIMEOUT_SEC);
    setTurnSeconds(null);
    setMobilePreviewCard(null);
    autoFiredPendingRef.current = { key: null };
  }, [activeGameId, viewerId]);

  // Main-turn countdown is driven by the authoritative Firestore deadline.
  // Offline games use the same local deadline so AFK turns cannot wait forever.
  const activeTurnOwner = view?.players?.find((p) => p.id === view.currentTurnPlayerId);
  const activeActorHuman = Boolean(
    activeTurnOwner &&
      (isOnlineSession
        ? onlineRoom?.members?.find((m) => m.clientId === onlineRoom?.seatMap?.[activeTurnOwner.id])?.isBot !== true
        : activeTurnOwner.isHuman)
  );
  const mainTurn =
    Boolean(view && !view.pending && view.phase !== PHASES.GAME_OVER);
  const turnDeadline = Number(onlineRoom?.turnDeadline);
  useEffect(() => {
    if (!mainTurn) {
      setTurnSeconds(null);
      return undefined;
    }
    const target = Number.isFinite(turnDeadline) && turnDeadline > Date.now()
      ? turnDeadline
      : Date.now() + TURN_TIMEOUT_MS;
    const tick = () =>
      setTurnSeconds(Math.max(0, Math.ceil((target - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    const timeout = setTimeout(() => {
      if (isOnlineSession || !activeActorHuman) return;
      const latest = viewRef.current;
      const actor = latest?.currentTurnPlayerId;
      if (!latest || latest.pending || !actor) return;
      for (const action of getAutoTurnActions(latest, actor)) {
        dispatchRef.current?.(action);
      }
    }, Math.max(0, target - Date.now()) + 80);
    return () => {
      clearInterval(id);
      clearTimeout(timeout);
    };
  }, [mainTurn, activeActorHuman, turnDeadline, activeGameId, view?.turnNumber, isOnlineSession]);

  const dispatch = (action) => {
    if (isOnlineSession) {
      const res = online.dispatchOnline(action);
      return res;
    }
    if (!transportRef.current) return { ok: false, error: 'Chưa có trận đấu.' };
    setUiError('');
    const res = transportRef.current.dispatch(action);
    if (!res.ok) {
      setUiError(res.error || 'Hành động không hợp lệ.');
      setTimeout(() => setUiError(''), 3500);
    }
    return res;
  };
  dispatchRef.current = dispatch;

  // 12-second reaction countdown for human pending prompts (offline + online).
  const humanPending =
    Boolean(view?.pending && humanPlayer && view.pending.playerId === humanPlayer.id) &&
    view?.phase !== PHASES.GAME_OVER;
  const pendingKey = humanPending
    ? `${view.gameId || 'game'}|${view.turnNumber}|${getPendingSignature(view.pending)}`
    : '';

  useEffect(() => {
    if (!humanPending) {
      autoFiredPendingRef.current = { key: null };
      setPendingSeconds(REACTION_TIMEOUT_SEC);
      return undefined;
    }
    const totalMs = REACTION_TIMEOUT_SEC * 1000;
    const now = Date.now();
    const rawDeadline = Number(onlineRoom?.pendingDeadline);
    const targetAt =
      Number.isFinite(rawDeadline) && rawDeadline > now && rawDeadline <= now + totalMs + 1500
        ? rawDeadline
        : now + totalMs;
    setPendingSeconds(
      Math.max(1, Math.min(REACTION_TIMEOUT_SEC, Math.ceil((targetAt - now) / 1000)))
    );

    const intervalId = setInterval(() => {
      const left = Math.max(0, Math.ceil((targetAt - Date.now()) / 1000));
      setPendingSeconds(Math.min(REACTION_TIMEOUT_SEC, left));
    }, 250);

    const timeoutId = setTimeout(() => {
      if (autoFiredPendingRef.current.key === pendingKey) return;
      autoFiredPendingRef.current.key = pendingKey;
      const defaultAction = getDefaultPendingAction(view.pending, humanPlayer.id);
      if (defaultAction) {
        dispatchRef.current?.({ ...defaultAction, auto: true });
      }
    }, Math.max(0, targetAt - Date.now()) + 120);

    return () => {
      clearInterval(intervalId);
      clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey, humanPending]);

  const handleSetupSubmit = (setup) => {
    setShowSetup(false);
    setDraftState(null);
    const baseConfig = {
      playerCount: setup.playerCount,
      humanName: setup.humanName,
      preferredRole: setup.preferredRole,
      botDelayMs: setup.botDelayMs,
    };

    if (setup.charMode === 'DRAFT_2') {
      const pair = shuffleArray(CHARACTERS).slice(0, 2);
      setDraftState({ config: baseConfig, candidates: pair });
      return;
    }

    if (setup.charMode === 'CUSTOM') {
      startSession({ ...baseConfig, preferredCharacterId: setup.customCharId });
      return;
    }

    startSession({ ...baseConfig, preferredCharacterId: null });
  };

  // Online lobby handlers
  const handleNameChange = (name) => {
    setPlayerName(name);
    persistPlayerName(name);
  };

  const handleCreateOnline = async () => {
    persistPlayerName(playerName);
    const ok = await online.createRoom(playerName);
    if (ok) {
      setMode('lobby');
      setShowSetup(false);
    }
  };

  const handleJoinOnline = async (code) => {
    persistPlayerName(playerName);
    const ok = await online.joinRoom(code, playerName);
    if (ok) {
      setMode('lobby');
      setShowSetup(false);
    }
  };

  const handleLeaveOnline = async () => {
    setShowChat(false);
    await online.leaveRoom();
    setMode('lobby');
  };

  const handleExitOffline = () => {
    transportRef.current?.destroy();
    transportRef.current = null;
    setOfflineView(null);
    setMode('lobby');
    setShowSetup(false);
    setDraftState(null);
    setShowChat(false);
    setSelectedCard(null);
    setHoveredTargetInfo(null);
    setMultiSelectIds([]);
    setSidKetchumMode(false);
    setUiError('');
  };

  // Gameplay handlers
  const targetingInfo = useMemo(() => {
    if (!view || !humanPlayer) return null;
    if (selectedCard) {
      const asBang =
        calamityAsBang &&
        selectedCard.name === CARD_NAMES.MISSED &&
        humanPlayer.character?.id === 'calamity_janet';
      return {
        card: selectedCard,
        validTargetIds: getValidTargetsForCard(view, humanPlayer.id, selectedCard, { asBang }),
        isSelectedMode: true,
      };
    }
    if (hoveredTargetInfo) {
      return hoveredTargetInfo;
    }
    return null;
  }, [view, humanPlayer, selectedCard, hoveredTargetInfo, calamityAsBang]);

  const handleCardClick = (card, check) => {
    if (!check?.playable || !humanPlayer) return;
    const asBang =
      calamityAsBang &&
      card.name === CARD_NAMES.MISSED &&
      humanPlayer.character?.id === 'calamity_janet';

    if (check.targets && check.targets.length > 0) {
      if (selectedCard?.id === card.id) {
        setSelectedCard(null);
      } else {
        setSelectedCard(card);
      }
      return;
    }

    // Immediate non-targeted play
    setSelectedCard(null);
    setHoveredTargetInfo(null);
    dispatch({
      type: ACTION_TYPES.PLAY_CARD,
      playerId: humanPlayer.id,
      payload: { cardId: card.id, asBang },
    });
  };

  const handleMobileCardTap = (card, check) => {
    if (!card) return;
    // First tap only previews the card. A second tap uses it, while targeted
    // cards still enter target-selection mode rather than firing accidentally.
    if (mobilePreviewCard?.id !== card.id) {
      setMobilePreviewCard(card);
      return;
    }
    if (check?.playable) {
      setMobilePreviewCard(null);
      handleCardClick(card, check);
    }
  };

  const handleUseMobilePreview = (card, check) => {
    if (!card || !check?.playable) return;
    setMobilePreviewCard(null);
    handleCardClick(card, check);
  };

  const handleHoverCard = (card, check) => {
    if (!card || !humanPlayer || !view) {
      setHoveredTargetInfo(null);
      return;
    }
    const asBang =
      calamityAsBang &&
      card.name === CARD_NAMES.MISSED &&
      humanPlayer.character?.id === 'calamity_janet';
    const validTargets = getValidTargetsForCard(view, humanPlayer.id, card, { asBang });
    const isTargetableCard = [
      CARD_NAMES.BANG,
      CARD_NAMES.PANIC,
      CARD_NAMES.CAT_BALOU,
      CARD_NAMES.DUEL,
      CARD_NAMES.JAIL,
    ].includes(asBang ? CARD_NAMES.BANG : card.name);

    if (isTargetableCard && check?.playable) {
      setHoveredTargetInfo({
        card,
        validTargetIds: validTargets,
        isSelectedMode: false,
      });
    } else if (isTargetableCard) {
      setHoveredTargetInfo({
        card,
        validTargetIds: [],
        isSelectedMode: false,
      });
    } else {
      setHoveredTargetInfo(null);
    }
  };

  const handleSelectTarget = (targetId) => {
    if (!selectedCard || !humanPlayer) return;
    const asBang =
      calamityAsBang &&
      selectedCard.name === CARD_NAMES.MISSED &&
      humanPlayer.character?.id === 'calamity_janet';
    const cardToPlay = selectedCard;
    setSelectedCard(null);
    setHoveredTargetInfo(null);
    dispatch({
      type: ACTION_TYPES.PLAY_CARD,
      playerId: humanPlayer.id,
      payload: { cardId: cardToPlay.id, targetId, asBang },
    });
  };

  const handleToggleMultiSelect = (cardId) => {
    const limit = sidKetchumMode
      ? 2
      : Math.max(0, (humanPlayer?.hand?.length || 0) - (humanPlayer?.hp || 0));
    setMultiSelectIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= limit) {
        return [...prev.slice(1), cardId];
      }
      return [...prev, cardId];
    });
  };

  const handleEndTurn = () => {
    setSelectedCard(null);
    setHoveredTargetInfo(null);
    setMultiSelectIds([]);
    dispatch({
      type: ACTION_TYPES.END_TURN,
      playerId: humanPlayer.id,
      payload: {},
    });
  };

  const handleConfirmDiscard = () => {
    const ids = [...multiSelectIds];
    setMultiSelectIds([]);
    dispatch({
      type: ACTION_TYPES.DISCARD_CARDS,
      playerId: humanPlayer.id,
      payload: { cardIds: ids },
    });
  };

  const handleConfirmSidKetchum = () => {
    const ids = [...multiSelectIds];
    setMultiSelectIds([]);
    setSidKetchumMode(false);
    dispatch({
      type: ACTION_TYPES.USE_SID_KETCHUM,
      playerId: humanPlayer.id,
      payload: { cardIds: ids },
    });
  };

  const toggleMute = () => setMuted((v) => !v);

  const handleSpeedChange = (ms) => {
    setBotDelayMs(ms);
    if (isOnlineSession) {
      online.setBotDelay(ms);
    } else {
      transportRef.current?.setBotDelay(ms);
    }
  };

  // ---------------------------------------------------------------------------
  // LOBBY / LANDING SCREEN
  // ---------------------------------------------------------------------------
  if (screen === 'lobby') {
    return (
      <>
        <LandingScreen
          playerName={playerName}
          onNameChange={handleNameChange}
          onCreate={handleCreateOnline}
          onJoin={handleJoinOnline}
          onPlayOffline={() => setShowSetup(true)}
          busy={online.busy}
          error={online.error}
          errorRulesHint={online.errorRulesHint}
          onDismissError={online.clearError}
          dbReady={online.dbReady}
          muted={muted}
          onToggleMute={toggleMute}
          onOpenRules={() => setShowRules(true)}
        />

        <SetupModal
          isOpen={showSetup}
          onClose={() => setShowSetup(false)}
          onStartGame={handleSetupSubmit}
          canCancel
        />

        <CharacterDraftModal
          candidates={draftState?.candidates}
          onSelect={(charId) => {
            const cfg = { ...draftState.config, preferredCharacterId: charId };
            setDraftState(null);
            startSession(cfg);
          }}
        />

        <RulesEncyclopediaModal isOpen={showRules} onClose={() => setShowRules(false)} />
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // ONLINE WAITING ROOM
  // ---------------------------------------------------------------------------
  if (screen === 'waiting') {
    return (
      <>
        <WaitingRoom
          room={onlineRoom}
          clientId={online.clientId}
          isHost={online.isHost}
          onAddBot={online.addBot}
          onRemoveBot={online.removeBot}
          onStartMatch={() => online.startMatch({ botDelayMs: 650 })}
          onLeave={handleLeaveOnline}
          onSendChat={online.sendChat}
          error={online.error}
          errorRulesHint={online.errorRulesHint}
          onDismissError={online.clearError}
          muted={muted}
          onToggleMute={toggleMute}
          onOpenRules={() => setShowRules(true)}
        />
        <RulesEncyclopediaModal isOpen={showRules} onClose={() => setShowRules(false)} />
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // GAME SCREEN
  // ---------------------------------------------------------------------------
  if (!view || !humanPlayer) {
    return (
      <div className="min-h-screen wood-surface flex items-center justify-center p-6">
        <div className="rounded-2xl border-2 border-amber-500 bg-[#24140b] px-6 py-5 text-center shadow-2xl">
          <div className="text-3xl">🤠</div>
          <div className="mt-2 font-western text-xl text-amber-300">Đang vào bàn đấu...</div>
          <div className="mt-1 text-xs text-amber-100/70">Đồng bộ trạng thái ván chơi...</div>
          {isOnlineSession && (
            <button
              type="button"
              onClick={handleLeaveOnline}
              className="mt-4 px-4 py-2 rounded-xl bg-red-900/85 hover:bg-red-800 border border-red-500/60 text-xs font-bold text-red-100 cursor-pointer"
            >
              🚪 Rời phòng
            </button>
          )}
        </div>
      </div>
    );
  }

  const aliveCount = getAlivePlayers(view.players).length;
  const gameError = isOnlineSession ? '' : uiError;
  const onlineChats = onlineRoom?.chats || [];

  const inviteUrl = isOnlineSession
    ? `${window.location.href.split('?')[0].split('#')[0]}?room=${onlineRoom.roomCode}`
    : '';
  const copyInvite = async () => {
    if (!inviteUrl) return;
    const ok = await copyTextToClipboard(inviteUrl);
    setCopiedInvite(ok);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  return (
    <div className={`h-[100dvh] max-h-[100dvh] overflow-hidden wood-surface flex flex-col ${shaking ? 'animate-shake' : ''}`}>
      <OrientationGate />
      {/* Top Bar */}
      <header className="w-full h-[36px] shrink-0 border-b border-amber-800/60 bg-[#150b05]/95 backdrop-blur-md px-2 sm:px-4 py-1 z-30">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="hidden sm:block px-2 py-0.5 rounded-md bg-gradient-to-b from-amber-500 to-amber-700 text-stone-950 font-western text-sm shadow border border-amber-200">
              BANG!
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1 text-[clamp(9px,1.5vh,12px)] font-display font-bold text-amber-200">
                <span className="truncate">Cao Bồi Miền Tây • {view.playerCount} Người</span>
                {isOnlineSession && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-950/85 border border-emerald-500/60 text-[9px] font-sans font-bold text-emerald-200">
                    🌐 {onlineRoom.roomCode} · {online.isHost ? 'Host' : 'Guest'}
                  </span>
                )}
              </div>
              <div className="hidden sm:block text-[9px] text-amber-200/70">
                Lượt #{view.turnNumber} • Còn sống: <b>{aliveCount}/{view.playerCount}</b>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1 text-[10px] text-amber-100/90">
              <RoleEmblem role={humanPlayer.role} className="w-3.5 h-3.5" />
              <span>{humanPlayer.hp}/{humanPlayer.maxHp} HP</span>
            </div>
            <div className="sm:hidden flex items-center gap-1 text-[9px] text-amber-100/90 shrink-0">
              <span>{humanPlayer.role || '—'}</span>
              <span className="text-emerald-300">♥{humanPlayer.hp}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {isOnlineSession && (
              <button type="button" onClick={copyInvite}
                className="min-h-[28px] px-1.5 rounded border border-amber-700/70 bg-stone-900 text-[9px] font-bold text-amber-200 cursor-pointer">
                {copiedInvite ? '✅ Đã chép' : '🔗 Mời'}
              </button>
            )}
            <span className={`hidden sm:inline-flex px-1.5 py-0.5 rounded border text-[9px] font-bold ${online.dbReady ? 'border-emerald-600/60 text-emerald-300' : 'border-rose-600/60 text-rose-300'}`}>
              {online.dbReady ? '● Firebase' : '○ Offline'}
            </span>
            <span className={`px-1.5 py-0.5 rounded border font-bold tabular-nums text-[clamp(10px,1.7vh,13px)] ${
              humanPending ? 'border-rose-400 bg-rose-950 text-rose-200' : 'border-amber-600/60 bg-stone-900 text-amber-200'
            }`}>
              {humanPending ? `⚡ ${pendingSeconds}s` : mainTurn ? `⏱ ${turnSeconds ?? TURN_TIMEOUT_SEC}s` : '—'}
            </span>
          <div className="hidden sm:flex flex-wrap items-center gap-2">
            {/* Bot Speed Control */}
            {(!isOnlineSession || online.isHost) && (
              <div className="hidden sm:flex items-center gap-1 bg-stone-900/90 border border-amber-800/60 rounded-lg px-2 py-1 text-[11px]">
                <span className="text-amber-200/75 mr-1">Tốc độ AI:</span>
                {[
                  { label: 'Chậm', ms: 1050 },
                  { label: 'Vừa', ms: 650 },
                  { label: 'Nhanh', ms: 300 },
                ].map((s) => (
                  <button
                    key={s.ms}
                    type="button"
                    onClick={() => handleSpeedChange(s.ms)}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                      botDelayMs === s.ms
                        ? 'bg-amber-600 text-stone-950'
                        : 'text-amber-200 hover:bg-stone-800'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {isOnlineSession && (
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                  showChat
                    ? 'bg-amber-600 border-amber-300 text-stone-950'
                    : 'bg-stone-900 hover:bg-stone-800 border-amber-800/70 text-amber-200'
                }`}
                title="Bật/Tắt trò chuyện trong phòng"
              >
                💬 Chat ({onlineChats.length})
              </button>
            )}

            <button
              type="button"
              onClick={toggleMute}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-800/70 text-xs font-bold text-amber-200 cursor-pointer"
              title="Bật/Tắt âm thanh súng đạn & hiệu ứng"
            >
              {muted ? '🔇 Tắt tiếng' : '🔊 Âm thanh'}
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-700/70 text-xs font-bold text-amber-200 cursor-pointer"
            >
              📖 Luật &amp; Nhân Vật
            </button>

            {isOnlineSession ? (
              <button
                type="button"
                onClick={handleLeaveOnline}
                className="px-3 py-1.5 rounded-lg bg-red-900/85 hover:bg-red-800 border border-red-500/60 text-xs font-bold text-red-100 cursor-pointer"
              >
                🚪 Rời phòng
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleExitOffline}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-emerald-700/70 text-xs font-bold text-emerald-200 cursor-pointer"
                >
                  🌐 Sảnh Online
                </button>
                <button
                  type="button"
                  onClick={() => setShowSetup(true)}
                  className="px-3 py-1.5 rounded-lg bg-gradient-to-b from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 border border-amber-300/70 text-xs font-bold text-stone-950 shadow cursor-pointer"
                >
                  ⚙️ Ván Mới
                </button>
              </>
            )}
          </div>
          </div>
        </div>
      </header>

      {/* Online game error toast */}
      {isOnlineSession && online.error && (
        <div className="fixed top-20 right-3 z-[65] max-w-sm rounded-xl border-2 border-red-500/80 bg-red-950/95 p-3 text-red-100 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold leading-relaxed">⚠️ {online.error}</div>
            <button
              type="button"
              onClick={online.clearError}
              className="px-1.5 py-0.5 rounded bg-red-800 hover:bg-red-700 text-[10px] font-bold text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Reaction countdown banner */}
      {humanPending && (
        <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[70] w-[280px] sm:w-[330px] pointer-events-none">
          <div className="rounded-2xl border-2 border-rose-400 bg-red-950/95 px-3.5 py-2.5 shadow-2xl text-rose-50">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>⏳ Đang chờ phản hồi của bạn...</span>
              <span className="tabular-nums">{pendingSeconds}s</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-black/50 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  pendingSeconds <= 5 ? 'bg-rose-500' : 'bg-gradient-to-r from-amber-400 to-rose-400'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (pendingSeconds / REACTION_TIMEOUT_SEC) * 100))}%`,
                }}
              />
            </div>
            <div className="mt-1 text-[10px] text-rose-200/75 text-center">
              Hết giờ hệ thống sẽ tự động chọn mặc định
            </div>
          </div>
        </div>
      )}

      {/* Main Circular Table Arena */}
      <main className="flex-1 min-h-0 w-full max-w-[1500px] mx-auto px-1 sm:px-3 py-1 flex flex-col items-center justify-center overflow-hidden">
        {/* Desktop/Tablet Circular Table */}
        <div className="hidden md:flex relative w-full max-w-[1460px] h-full max-h-[56dvh] rounded-[48%] saloon-table items-center justify-center">
          {/* Decorative inner brass table ring */}
          <div className="pointer-events-none absolute inset-6 rounded-[46%] border border-amber-500/20" />

          {/* Bullet / Action SVG Tracer Layer */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full z-30"
          >
            {tracers.map((t) => (
              <g key={t.id}>
                <line
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.color}
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  pathLength="100"
                  className="animate-bullet-trace"
                />
                <circle cx={t.x2} cy={t.y2} r="1.4" fill={t.color} opacity="0.85" />
              </g>
            ))}
          </svg>

          {/* Center Draw Pile, Discard Pile, Draw Check Spotlight & Log */}
          <CenterTable
            deckCount={view.deckCount}
            discardCount={view.discardCount}
            topDiscard={view.topDiscard}
            recentDiscards={view.recentDiscards}
            lastDrawCheck={view.lastDrawCheck}
            actionLog={view.actionLog}
            players={view.players}
          />

          {/* Seats around the circle */}
          {view.players.map((p) => {
            const pos = seatPositions.get(p.id) || { xPct: 50, yPct: 50 };
            return (
              <PlayerSeat
                key={p.id}
                player={p}
                allPlayers={view.players}
                viewerId={viewerId}
                isCurrentTurn={view.currentTurnPlayerId === p.id && !view.pending}
                isPendingResponder={view.pending?.playerId === p.id}
                targetingInfo={targetingInfo}
                vfxPopups={vfxByPlayer[p.id] || []}
                onSelectTarget={handleSelectTarget}
                onInspectCharacter={setInspectedChar}
                positionStyle={{
                  left: `${pos.xPct}%`,
                  top: `${pos.yPct}%`,
                }}
              />
            );
          })}
        </div>

        {/* Mobile Responsive Fallback Layout (< md) */}
        <div className="md:hidden w-full h-full min-h-0 flex flex-col items-center gap-1 py-0 overflow-hidden">
          <div className={`w-full shrink-0 px-2 py-0.5 rounded border text-[clamp(9px,2.7vh,12px)] font-semibold truncate ${
            humanPending
              ? 'bg-rose-950/90 border-rose-400 text-rose-100'
              : mainTurn
                ? 'bg-amber-950/90 border-amber-500 text-amber-100'
                : 'bg-stone-900/90 border-amber-800/70 text-amber-200'
          }`}>
            {humanPending
              ? `⚡ Đang chờ phản hồi — ${pendingSeconds}s`
              : mainTurn
                ? `🤠 Lượt của ${activeTurnOwner?.name || 'bạn'} — ${turnSeconds ?? TURN_TIMEOUT_SEC}s`
                : `⏳ Đang đến lượt ${activeTurnOwner?.name || 'đối thủ'}`}
          </div>
          <div className="mobile-opponents w-full h-[20dvh] min-h-0 flex items-start gap-1.5 overflow-x-auto overflow-y-hidden px-1 pb-1">
            {view.players.filter((p) => p.id !== viewerId).map((p) => (
              <PlayerSeat
                key={p.id}
                player={p}
                allPlayers={view.players}
                viewerId={viewerId}
                compact
                inline
                isCurrentTurn={view.currentTurnPlayerId === p.id && !view.pending}
                isPendingResponder={view.pending?.playerId === p.id}
                targetingInfo={targetingInfo}
                vfxPopups={vfxByPlayer[p.id] || []}
                onSelectTarget={handleSelectTarget}
                onInspectCharacter={setInspectedChar}
                positionStyle={{}}
              />
            ))}
          </div>
          <div className="w-full flex-1 min-h-0 flex items-center justify-center px-1 overflow-hidden">
          <CenterTable
            deckCount={view.deckCount}
            discardCount={view.discardCount}
            topDiscard={view.topDiscard}
            recentDiscards={view.recentDiscards}
            lastDrawCheck={view.lastDrawCheck}
            actionLog={view.actionLog}
            players={view.players}
          />
          </div>
        </div>
      </main>

      {/* Bottom Human Hand & Action Controls */}
      <PlayerControlArea
        view={view}
        humanPlayer={humanPlayer}
        selectedCard={selectedCard}
        calamityAsBang={calamityAsBang}
        setCalamityAsBang={setCalamityAsBang}
        sidKetchumMode={sidKetchumMode}
        setSidKetchumMode={(val) => {
          setSidKetchumMode(val);
          setMultiSelectIds([]);
        }}
        multiSelectIds={multiSelectIds}
        onToggleMultiSelect={handleToggleMultiSelect}
        onCardClick={handleCardClick}
        onHoverCard={handleHoverCard}
        onEndTurn={handleEndTurn}
        onConfirmDiscard={handleConfirmDiscard}
        onConfirmSidKetchum={handleConfirmSidKetchum}
        onCancelSelection={() => {
          setSelectedCard(null);
          setHoveredTargetInfo(null);
        }}
        onInspectCharacter={setInspectedChar}
        errorMsg={gameError}
        mobile={isMobileLandscape}
        previewCard={mobilePreviewCard}
        onMobileCardTap={handleMobileCardTap}
        onUsePreview={handleUseMobilePreview}
        hideStatusBanner={isMobileLandscape}
      />

      {/* Floating Online Chat Dock */}
      {isOnlineSession && showChat && (
        <div className="fixed right-3 bottom-3 z-40 w-[300px] max-w-[calc(100vw-1.5rem)] shadow-2xl">
          <OnlineChatPanel
            chats={onlineChats}
            clientId={online.clientId}
            onSend={online.sendChat}
            onClose={() => setShowChat(false)}
            heightClass="h-[180px]"
          />
        </div>
      )}

      {/* Interactive Pending Action Modal (Defense / Store / Character Choices) */}
      <PendingActionModal view={view} humanPlayer={humanPlayer} onDispatch={dispatch} />

      {/* Setup Modal (offline new game) */}
      <SetupModal
        isOpen={showSetup}
        onClose={() => setShowSetup(false)}
        onStartGame={handleSetupSubmit}
        canCancel={Boolean(view)}
      />

      {/* 2-Pick-1 Character Draft Modal */}
      <CharacterDraftModal
        candidates={draftState?.candidates}
        onSelect={(charId) => {
          const cfg = { ...draftState.config, preferredCharacterId: charId };
          setDraftState(null);
          startSession(cfg);
        }}
      />

      {/* Rules & 16 Characters Encyclopedia */}
      <RulesEncyclopediaModal isOpen={showRules} onClose={() => setShowRules(false)} />

      {/* Character Quick Inspect */}
      <CharacterInspectModal
        character={inspectedChar}
        onClose={() => setInspectedChar(null)}
      />

      {/* Game Over Modal */}
      {view.phase === PHASES.GAME_OVER && (
        <GameOverModal
          view={view}
          viewerId={viewerId}
          isOnline={isOnlineSession}
          isHost={online.isHost}
          onLeave={handleLeaveOnline}
          onPlayAgain={() => {
            if (isOnlineSession) {
              online.resetToLobby();
            } else {
              startSession(lastConfig);
            }
          }}
          onOpenSetup={() => setShowSetup(true)}
        />
      )}
    </div>
  );
}
