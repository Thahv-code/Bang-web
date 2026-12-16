/**
 * Pure BANG! Game Engine (Deterministic State Machine)
 *
 * Completely decoupled from DOM, React, Audio, or browser globals.
 * Every state transition happens via `createGame(config)` or `dispatchAction(state, action)`
 * returning `{ state, events }` so the engine works identically for:
 *  - Local Singleplayer (Human + AI Bots)
 *  - Automated Node.js Simulation & Unit Tests
 *  - Authoritative Multiplayer Server / WebSocket Rooms
 */
import {
  ACTION_TYPES,
  BOT_NAMES,
  CARD_NAMES,
  CHARACTERS,
  isDynamiteExplosionCard,
  isHearts,
  isRedSuit,
  PENDING_TYPES,
  PHASES,
  ROLE_DISTRIBUTIONS,
  ROLE_META,
  ROLES,
} from './constants.js';
import { createDeck, createRng, shuffleArray } from './deck.js';
import {
  canPlayCardInPlayPhase,
  getAlivePlayers,
  getClockwiseAlivePlayersStartingFrom,
  getEffectiveDistance,
  getNextAlivePlayerId,
  getPlayerById,
  getTotalCardsOnPlayer,
  getValidTargetsForCard,
} from './distance.js';

function cloneState(state) {
  return structuredClone(state);
}

function addLog(state, text, category = 'info') {
  state.actionLog.push({
    id: `log_${state.turnNumber}_${state.actionLog.length + 1}`,
    turn: state.turnNumber,
    category, // 'info' | 'combat' | 'heal' | 'check' | 'ability' | 'death' | 'system'
    text,
  });
  if (state.actionLog.length > 200) {
    state.actionLog = state.actionLog.slice(-200);
  }
}

/**
 * Draw 1 card from top of deck, reshuffling discardPile if deck is empty.
 */
function drawOneCard(state, events, rng = Math.random) {
  if (state.deck.length === 0) {
    if (state.discardPile.length === 0) {
      return null;
    }
    state.deck = shuffleArray(state.discardPile, rng);
    state.discardPile = [];
    addLog(state, '🔄 Chồng bài rút đã hết — xào lại chồng bài bỏ thành chồng bài rút mới!', 'system');
    events.push({ type: 'DECK_RESHUFFLED' });
  }
  return state.deck.shift();
}

function drawCardsToHand(state, playerId, count, events, rng = Math.random) {
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return [];
  const drawn = [];
  for (let i = 0; i < count; i++) {
    const card = drawOneCard(state, events, rng);
    if (!card) break;
    player.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

function discardCard(state, card) {
  if (card) {
    state.discardPile.push(card);
  }
}

function removeCardFromHand(player, cardId) {
  const idx = player.hand.findIndex((c) => c.id === cardId);
  if (idx === -1) return null;
  const [removed] = player.hand.splice(idx, 1);
  return removed;
}

/**
 * Suzy Lafayette: Whenever she has 0 cards in hand (and is alive), immediately draw 1 card.
 */
function checkSuzyLafayette(state, playerId, events, rng) {
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return;
  if (player.character?.id === 'suzy_lafayette' && player.hand.length === 0) {
    const drawn = drawOneCard(state, events, rng);
    if (drawn) {
      player.hand.push(drawn);
      addLog(state, `🃏 ${player.name} (Suzy Lafayette) hết bài trên tay — lập tức rút thêm 1 lá!`, 'ability');
      events.push({ type: 'ABILITY_TRIGGERED', playerId: player.id, character: 'Suzy Lafayette' });
    }
  }
}

/**
 * Check if victory conditions have been met.
 */
function evaluateWinCondition(state, events) {
  if (state.phase === PHASES.GAME_OVER) return true;
  const sheriff = state.players.find((p) => p.role === ROLES.SHERIFF);
  const alive = getAlivePlayers(state.players);

  if (!sheriff || !sheriff.isAlive) {
    let winner;
    if (alive.length === 1 && alive[0].role === ROLES.RENEGADE) {
      winner = {
        faction: 'Renegade',
        winningRoles: [ROLES.RENEGADE],
        reason: `${alive[0].name} (Renegade) là kẻ sống sót cuối cùng sau khi hạ Cảnh sát trưởng!`,
      };
    } else {
      winner = {
        faction: 'Outlaw',
        winningRoles: [ROLES.OUTLAW],
        reason: 'Cảnh sát trưởng đã bị hạ gục — phe Outlaw chiến thắng!',
      };
    }
    state.winner = winner;
    state.phase = PHASES.GAME_OVER;
    state.pending = null;
    state.continuationQueue = [];
    addLog(state, `🏆 KẾT THÚC TRẬN ĐẤU: ${winner.reason}`, 'death');
    events.push({ type: 'GAME_OVER', winner });
    return true;
  }

  const threatAlive = alive.some(
    (p) => p.role === ROLES.OUTLAW || p.role === ROLES.RENEGADE
  );
  if (!threatAlive) {
    const winner = {
      faction: 'Sheriff & Deputy',
      winningRoles: [ROLES.SHERIFF, ROLES.DEPUTY],
      reason: 'Toàn bộ Outlaw và Renegade đã bị tiêu diệt — Công lý Viễn Tây chiến thắng!',
    };
    state.winner = winner;
    state.phase = PHASES.GAME_OVER;
    state.pending = null;
    state.continuationQueue = [];
    addLog(state, `🏆 KẾT THÚC TRẬN ĐẤU: ${winner.reason}`, 'death');
    events.push({ type: 'GAME_OVER', winner });
    return true;
  }

  return false;
}

/**
 * Eliminate a player (hp <= 0), resolve Vulture Sam, Sheriff->Deputy penalty,
 * Outlaw 3-card bounty, and check win conditions.
 */
function eliminatePlayer(state, victim, killerId, events, rng) {
  victim.isAlive = false;
  victim.hp = 0;
  const killer = killerId ? getPlayerById(state.players, killerId) : null;
  const roleLabel = ROLE_META[victim.role]?.viName || victim.role;

  addLog(
    state,
    `💀 ${victim.name} (${victim.character.name}) đã bị loại! Vai trò được lật: [${victim.role} - ${roleLabel}].`,
    'death'
  );
  events.push({
    type: 'PLAYER_ELIMINATED',
    playerId: victim.id,
    role: victim.role,
    killerId: killer?.id || null,
  });

  // Clean any pending references if victim was eliminated
  if (evaluateWinCondition(state, events)) {
    return true; // Game over!
  }

  // Gather all cards held by victim
  const victimCards = [
    ...victim.hand.splice(0),
    ...(victim.weapon ? [victim.weapon] : []),
    ...victim.equipment.splice(0),
  ];
  victim.weapon = null;

  // Vulture Sam check
  const vultureSam = getAlivePlayers(state.players).find(
    (p) => p.character?.id === 'vulture_sam' && p.id !== victim.id
  );
  if (vultureSam && victimCards.length > 0) {
    vultureSam.hand.push(...victimCards);
    addLog(
      state,
      `🦅 ${vultureSam.name} (Vulture Sam) thu gom toàn bộ ${victimCards.length} lá bài của ${victim.name}!`,
      'ability'
    );
    events.push({
      type: 'ABILITY_TRIGGERED',
      playerId: vultureSam.id,
      character: 'Vulture Sam',
      count: victimCards.length,
    });
  } else {
    for (const c of victimCards) {
      discardCard(state, c);
    }
  }

  // Bounty / Penalty for killer (if alive and not self-inflicted like Dynamite)
  if (killer && killer.isAlive && killer.id !== victim.id) {
    if (victim.role === ROLES.OUTLAW) {
      const bounty = drawCardsToHand(state, killer.id, 3, events, rng);
      addLog(
        state,
        `💰 ${killer.name} hạ gục Outlaw ${victim.name} và nhận thưởng ${bounty.length} lá bài!`,
        'ability'
      );
      events.push({ type: 'BOUNTY_DRAW', playerId: killer.id, count: bounty.length });
    } else if (killer.role === ROLES.SHERIFF && victim.role === ROLES.DEPUTY) {
      const penaltyCards = [
        ...killer.hand.splice(0),
        ...(killer.weapon ? [killer.weapon] : []),
        ...killer.equipment.splice(0),
      ];
      killer.weapon = null;
      for (const c of penaltyCards) {
        discardCard(state, c);
      }
      addLog(
        state,
        `⚖️ Án phạt Cảnh sát trưởng! ${killer.name} bắn nhầm Phó cảnh sát ${victim.name} nên phải bỏ toàn bộ ${penaltyCards.length} lá bài!`,
        'combat'
      );
      events.push({ type: 'SHERIFF_PENALTY', playerId: killer.id });
      checkSuzyLafayette(state, killer.id, events, rng);
    }
  }

  return false;
}

/**
 * Apply damage to `targetId` from `sourceId` (or null for Dynamite).
 * Handles Beer auto-save, Bart Cassidy, El Gringo, Suzy Lafayette, and Elimination.
 * Returns { gameOver: boolean, survived: boolean }.
 */
function applyDamage(state, targetId, amount, sourceId, events, rng) {
  const victim = getPlayerById(state.players, targetId);
  if (!victim || !victim.isAlive) return { gameOver: false, survived: false };

  const prevHp = victim.hp;
  victim.hp -= amount;

  const source = sourceId ? getPlayerById(state.players, sourceId) : null;
  const sourceLabel = source ? ` từ ${source.name}` : ' từ Dynamite';
  addLog(
    state,
    `💥 ${victim.name} nhận ${amount} sát thương${sourceLabel}! (Máu: ${Math.max(0, victim.hp)}/${victim.maxHp})`,
    'combat'
  );
  events.push({
    type: 'DAMAGE',
    targetId: victim.id,
    sourceId: sourceId || null,
    amount,
    hpAfter: Math.max(0, victim.hp),
  });

  // Lethal Beer Auto-Save (only when > 2 alive players!)
  const aliveCount = getAlivePlayers(state.players).length;
  if (victim.hp <= 0 && aliveCount > 2) {
    const neededBeers = 1 - victim.hp;
    const beersInHand = victim.hand.filter((c) => c.name === CARD_NAMES.BEER);
    if (beersInHand.length >= neededBeers) {
      for (let i = 0; i < neededBeers; i++) {
        const beer = removeCardFromHand(victim, beersInHand[i].id);
        discardCard(state, beer);
      }
      victim.hp = 1;
      addLog(
        state,
        `🍺 ${victim.name} tự động uống ${neededBeers} lá Beer lúc nguy kịch để giữ lại 1 máu!`,
        'heal'
      );
      events.push({
        type: 'HEAL',
        targetId: victim.id,
        amount: neededBeers,
        newHp: victim.hp,
        via: 'BeerAutoSave',
      });
      checkSuzyLafayette(state, victim.id, events, rng);
    }
  }

  if (victim.hp <= 0) {
    const gameOver = eliminatePlayer(state, victim, sourceId, events, rng);
    return { gameOver, survived: false };
  }

  // Victim survived! Trigger on-damage abilities (Bart Cassidy & El Gringo)
  const damagePoints = Math.max(1, prevHp - victim.hp + (prevHp > 0 && victim.hp === 1 && prevHp - amount <= 0 ? amount : 0));
  const triggerCount = Math.min(amount, damagePoints);

  if (victim.character?.id === 'bart_cassidy') {
    const drawn = drawCardsToHand(state, victim.id, triggerCount, events, rng);
    if (drawn.length > 0) {
      addLog(state, `🩹 ${victim.name} (Bart Cassidy) mất ${triggerCount} máu -> rút ${drawn.length} lá bài.`, 'ability');
      events.push({ type: 'ABILITY_TRIGGERED', playerId: victim.id, character: 'Bart Cassidy', count: drawn.length });
    }
  }

  if (victim.character?.id === 'el_gringo' && source && source.isAlive && source.id !== victim.id) {
    let stolenCount = 0;
    for (let i = 0; i < triggerCount; i++) {
      if (source.hand.length === 0) break;
      const randIdx = Math.floor(rng() * source.hand.length);
      const [stolen] = source.hand.splice(randIdx, 1);
      victim.hand.push(stolen);
      stolenCount++;
    }
    if (stolenCount > 0) {
      addLog(
        state,
        `🤠 ${victim.name} (El Gringo) rút ngẫu nhiên ${stolenCount} lá từ tay ${source.name}!`,
        'ability'
      );
      events.push({ type: 'ABILITY_TRIGGERED', playerId: victim.id, character: 'El Gringo', count: stolenCount, fromId: source.id });
      checkSuzyLafayette(state, source.id, events, rng);
    }
  }

  return { gameOver: false, survived: true };
}

/**
 * Perform a Draw Check ("Rút kiểm tra / Draw!") for Barrel, Jail, or Dynamite.
 * If player is Lucky Duke, pauses with LUCKY_DUKE_CHECK pending.
 * Otherwise resolves immediately and calls `onResolved(state, chosenCard, events, rng)`.
 */
function performDrawCheck(state, playerId, reason, context, onResolved, events, rng) {
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return;

  if (player.character?.id === 'lucky_duke') {
    const c1 = drawOneCard(state, events, rng);
    const c2 = drawOneCard(state, events, rng);
    const cards = [c1, c2].filter(Boolean);
    if (cards.length === 0) {
      onResolved(state, null, events, rng);
      return;
    }
    if (cards.length === 1) {
      discardCard(state, cards[0]);
      onResolved(state, cards[0], events, rng);
      return;
    }
    state.phase = PHASES.RESPONSE;
    state.pending = {
      type: PENDING_TYPES.LUCKY_DUKE_CHECK,
      playerId: player.id,
      reason,
      cards,
      context,
    };
    addLog(
      state,
      `🍀 ${player.name} (Lucky Duke) lật 2 lá kiểm tra (${reason}): ${cards.map((c) => `${c.rank}${c.suit.slice(-1)}`).join(' và ')}...`,
      'check'
    );
    return;
  }

  const card = drawOneCard(state, events, rng);
  if (card) {
    discardCard(state, card);
  }
  onResolved(state, card, events, rng);
}

/**
 * Resolve Draw Check result depending on `context.kind`
 */
function resolveDrawCheckContext(state, context, chosenCard, events, rng) {
  switch (context.kind) {
    case 'START_DYNAMITE': {
      const player = getPlayerById(state.players, context.playerId);
      const exploded = Boolean(chosenCard && isDynamiteExplosionCard(chosenCard));
      state.lastDrawCheck = {
        reason: 'Dynamite',
        playerId: player.id,
        card: chosenCard,
        success: !exploded,
        label: exploded ? '💥 NỔ TUNG! (2–9 Bích)' : '💨 An toàn — chuyển Dynamite',
      };
      events.push({
        type: 'DRAW_CHECK',
        playerId: player.id,
        reason: 'Dynamite',
        chosenCard,
        success: !exploded,
      });

      const dynIdx = player.equipment.findIndex((c) => c.name === CARD_NAMES.DYNAMITE);
      const [dynCard] = dynIdx !== -1 ? player.equipment.splice(dynIdx, 1) : [null];

      if (exploded) {
        if (dynCard) discardCard(state, dynCard);
        addLog(
          state,
          `💣 DYNAMITE PHÁT NỔ! ${player.name} rút trúng ${chosenCard.rank}${chosenCard.suit.slice(-1)} và chịu 3 sát thương!`,
          'combat'
        );
        events.push({ type: 'DYNAMITE_EXPLODED', playerId: player.id });
        const { gameOver } = applyDamage(state, player.id, 3, null, events, rng);
        if (gameOver) return;
        if (!player.isAlive) {
          // Current turn player died to Dynamite -> advance turn
          advanceToNextTurn(state, events, rng);
          return;
        }
      } else {
        const nextId = getNextAlivePlayerId(state.players, player.id);
        const nextPlayer = getPlayerById(state.players, nextId);
        if (dynCard && nextPlayer) {
          nextPlayer.equipment.push(dynCard);
          addLog(
            state,
            `🧨 ${player.name} kiểm tra Dynamite ra ${chosenCard ? `${chosenCard.rank}${chosenCard.suit.slice(-1)}` : '?'} — an toàn! Chuyển Dynamite sang ${nextPlayer.name}.`,
            'check'
          );
          events.push({ type: 'DYNAMITE_PASSED', fromId: player.id, toId: nextPlayer.id });
        } else if (dynCard) {
          discardCard(state, dynCard);
        }
      }
      continueStartTurnAfterDynamite(state, player.id, events, rng);
      return;
    }

    case 'START_JAIL': {
      const player = getPlayerById(state.players, context.playerId);
      const escaped = Boolean(chosenCard && isHearts(chosenCard));
      state.lastDrawCheck = {
        reason: 'Jail',
        playerId: player.id,
        card: chosenCard,
        success: escaped,
        label: escaped ? '🔓 Thoát tù! (Chất Cơ ♥)' : '⛓️ Mất lượt! (Không phải Cơ)',
      };
      events.push({
        type: 'DRAW_CHECK',
        playerId: player.id,
        reason: 'Jail',
        chosenCard,
        success: escaped,
      });

      const jailIdx = player.equipment.findIndex((c) => c.name === CARD_NAMES.JAIL);
      if (jailIdx !== -1) {
        const [jailCard] = player.equipment.splice(jailIdx, 1);
        discardCard(state, jailCard);
      }
      events.push({ type: 'JAIL_RESULT', playerId: player.id, escaped });

      if (escaped) {
        addLog(
          state,
          `🔓 ${player.name} kiểm tra Jail ra ${chosenCard.rank}${chosenCard.suit.slice(-1)} (Cơ ♥) -> Thoát tù thành công!`,
          'check'
        );
        beginDrawPhase(state, player.id, events, rng);
      } else {
        addLog(
          state,
          `⛓️ ${player.name} kiểm tra Jail ra ${chosenCard ? `${chosenCard.rank}${chosenCard.suit.slice(-1)}` : '?'} -> Không thoát được tù, MẤT LƯỢT!`,
          'check'
        );
        advanceToNextTurn(state, events, rng);
      }
      return;
    }

    case 'BANG_BARREL': {
      const target = getPlayerById(state.players, context.targetId);
      const attacker = getPlayerById(state.players, context.attackerId);
      const blocked = Boolean(chosenCard && isHearts(chosenCard));
      let neededMissed = context.neededMissed;
      if (blocked) neededMissed = Math.max(0, neededMissed - 1);

      state.lastDrawCheck = {
        reason: 'Barrel',
        playerId: target.id,
        card: chosenCard,
        success: blocked,
        label: blocked ? '🛢️ Barrel chặn được đòn! (♥)' : '🛢️ Barrel hụt!',
      };
      events.push({
        type: 'DRAW_CHECK',
        playerId: target.id,
        reason: 'Barrel',
        chosenCard,
        success: blocked,
      });
      addLog(
        state,
        `🛢️ ${target.name} dùng Barrel kiểm tra: ${chosenCard ? `${chosenCard.rank}${chosenCard.suit.slice(-1)}` : '?'} -> ${blocked ? 'Né được 1 phát!' : 'Không phải Cơ!'}`,
        'check'
      );

      if (blocked) {
        events.push({ type: 'SHOT_MISSED', attackerId: attacker.id, targetId: target.id, via: 'Barrel' });
      }

      continueBangResolution(
        state,
        {
          ...context,
          neededMissed,
        },
        events,
        rng
      );
      return;
    }

    case 'GATLING_BARREL': {
      const target = getPlayerById(state.players, context.targetId);
      const attacker = getPlayerById(state.players, context.attackerId);
      const blocked = Boolean(chosenCard && isHearts(chosenCard));

      state.lastDrawCheck = {
        reason: 'Barrel',
        playerId: target.id,
        card: chosenCard,
        success: blocked,
        label: blocked ? '🛢️ Barrel chặn Gatling! (♥)' : '🛢️ Barrel hụt Gatling!',
      };
      events.push({
        type: 'DRAW_CHECK',
        playerId: target.id,
        reason: 'Barrel',
        chosenCard,
        success: blocked,
      });
      addLog(
        state,
        `🛢️ ${target.name} kiểm tra Barrel trước Gatling: ${chosenCard ? `${chosenCard.rank}${chosenCard.suit.slice(-1)}` : '?'} -> ${blocked ? 'Né thành công!' : 'Trượt!'}`,
        'check'
      );

      if (blocked) {
        events.push({ type: 'SHOT_MISSED', attackerId: attacker.id, targetId: target.id, via: 'Barrel' });
        processNextGatlingTarget(state, context.attackerId, context.remainingTargets, events, rng);
      } else {
        state.phase = PHASES.RESPONSE;
        state.pending = {
          type: PENDING_TYPES.DEFEND_GATLING,
          playerId: target.id,
          attackerId: attacker.id,
          targetId: target.id,
          remainingTargets: context.remainingTargets,
        };
      }
      return;
    }
  }
}

/**
 * Start Turn: Dynamite check -> Jail check -> Draw Phase
 */
function beginTurn(state, playerId, events, rng) {
  if (state.phase === PHASES.GAME_OVER) return;
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) {
    advanceToNextTurn(state, events, rng);
    return;
  }

  state.currentTurnPlayerId = player.id;
  state.phase = PHASES.START_TURN;
  state.pending = null;
  player.bangsPlayedThisTurn = 0;
  state.stats.turnsPlayed += 1;

  addLog(state, `━━━ Lượt của ${player.name} (${player.character.name}) ━━━`, 'system');
  events.push({ type: 'TURN_STARTED', playerId: player.id, turnNumber: state.turnNumber });

  // 1. Check Dynamite first
  const hasDynamite = player.equipment.some((c) => c.name === CARD_NAMES.DYNAMITE);
  if (hasDynamite) {
    const context = { kind: 'START_DYNAMITE', playerId: player.id };
    performDrawCheck(
      state,
      player.id,
      'Dynamite',
      context,
      (st, chosenCard, ev, r) => resolveDrawCheckContext(st, context, chosenCard, ev, r),
      events,
      rng
    );
    return;
  }

  continueStartTurnAfterDynamite(state, player.id, events, rng);
}

function continueStartTurnAfterDynamite(state, playerId, events, rng) {
  if (state.phase === PHASES.GAME_OVER) return;
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return;

  // 2. Check Jail second
  const hasJail = player.equipment.some((c) => c.name === CARD_NAMES.JAIL);
  if (hasJail) {
    const context = { kind: 'START_JAIL', playerId: player.id };
    performDrawCheck(
      state,
      player.id,
      'Jail',
      context,
      (st, chosenCard, ev, r) => resolveDrawCheckContext(st, context, chosenCard, ev, r),
      events,
      rng
    );
    return;
  }

  beginDrawPhase(state, player.id, events, rng);
}

/**
 * Phase 1: Draw Phase with Character Abilities
 */
function beginDrawPhase(state, playerId, events, rng) {
  if (state.phase === PHASES.GAME_OVER) return;
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return;

  state.phase = PHASES.DRAW;
  state.pending = null;
  const charId = player.character?.id;

  // Kit Carlson: Look at top 3, pick 2, put 1 back on top
  if (charId === 'kit_carlson') {
    const topCards = [];
    for (let i = 0; i < 3; i++) {
      const c = drawOneCard(state, events, rng);
      if (c) topCards.push(c);
    }
    if (topCards.length <= 2) {
      player.hand.push(...topCards);
      addLog(state, `🧭 ${player.name} (Kit Carlson) rút ${topCards.length} lá bài.`, 'ability');
      enterPlayPhase(state, player.id);
      return;
    }
    state.pending = {
      type: PENDING_TYPES.KIT_CARLSON_PICK,
      playerId: player.id,
      cards: topCards,
    };
    addLog(state, `🧭 ${player.name} (Kit Carlson) đang xem 3 lá trên cùng chồng bài để chọn 2 lá...`, 'ability');
    return;
  }

  // Jesse Jones: May draw 1st card from another player's hand
  if (charId === 'jesse_jones') {
    const eligible = getAlivePlayers(state.players)
      .filter((p) => p.id !== player.id && p.hand.length > 0)
      .map((p) => p.id);
    if (eligible.length > 0) {
      state.pending = {
        type: PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO,
        mode: 'jesse',
        playerId: player.id,
        eligibleTargetIds: eligible,
      };
      return;
    }
  }

  // Pedro Ramirez: May draw 1st card from top of Discard pile
  if (charId === 'pedro_ramirez' && state.discardPile.length > 0) {
    state.pending = {
      type: PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO,
      mode: 'pedro',
      playerId: player.id,
      topDiscard: state.discardPile[state.discardPile.length - 1],
    };
    return;
  }

  // Black Jack: Draw 2, reveal 2nd; if Red (♥/♦), draw 3rd!
  if (charId === 'black_jack') {
    const c1 = drawOneCard(state, events, rng);
    const c2 = drawOneCard(state, events, rng);
    if (c1) player.hand.push(c1);
    if (c2) {
      player.hand.push(c2);
      const isRed = isRedSuit(c2);
      state.lastDrawCheck = {
        reason: 'Black Jack',
        playerId: player.id,
        card: c2,
        success: isRed,
        label: isRed ? '🃏 Lá thứ 2 chất Đỏ -> Rút thêm lá thứ 3!' : '🃏 Lá thứ 2 chất Đen -> Không rút thêm',
      };
      events.push({
        type: 'DRAW_CHECK',
        playerId: player.id,
        reason: 'Black Jack',
        chosenCard: c2,
        success: isRed,
      });
      if (isRed) {
        const c3 = drawOneCard(state, events, rng);
        if (c3) player.hand.push(c3);
        addLog(
          state,
          `🃏 ${player.name} (Black Jack) lật lá thứ 2 là ${c2.rank}${c2.suit.slice(-1)} (Đỏ) -> Rút thêm lá thứ 3!`,
          'ability'
        );
      } else {
        addLog(
          state,
          `🃏 ${player.name} (Black Jack) lật lá thứ 2 là ${c2.rank}${c2.suit.slice(-1)} (Đen) -> Rút tổng 2 lá.`,
          'ability'
        );
      }
    }
    enterPlayPhase(state, player.id);
    return;
  }

  // Normal 2-card draw
  const drawn = drawCardsToHand(state, player.id, 2, events, rng);
  addLog(state, `🃏 ${player.name} rút ${drawn.length} lá bài.`, 'info');
  enterPlayPhase(state, player.id);
}

function enterPlayPhase(state, playerId) {
  if (state.phase === PHASES.GAME_OVER) return;
  const turnOwner = getPlayerById(state.players, state.currentTurnPlayerId);
  if (!turnOwner || !turnOwner.isAlive) {
    // Turn owner died mid-turn (e.g. from own Duel)
    return;
  }
  state.phase = PHASES.PLAY;
  state.pending = null;
}

function advanceToNextTurn(state, events, rng) {
  if (evaluateWinCondition(state, events)) return;
  const nextId = getNextAlivePlayerId(state.players, state.currentTurnPlayerId);
  if (!nextId) return;
  state.turnNumber += 1;
  beginTurn(state, nextId, events, rng);
}

function finishTurnOrDiscard(state, playerId, events, rng) {
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) {
    advanceToNextTurn(state, events, rng);
    return;
  }
  if (player.hand.length > player.hp) {
    state.phase = PHASES.DISCARD;
    state.pending = null;
    addLog(
      state,
      `✋ ${player.name} đang có ${player.hand.length} lá (> ${player.hp} máu), cần bỏ ${player.hand.length - player.hp} lá.`,
      'info'
    );
    return;
  }
  advanceToNextTurn(state, events, rng);
}

/**
 * Resolve Bang! defense chain (Barrels -> Missed! prompt).
 */
function getBarrelCount(player) {
  if (!player || !player.isAlive) return 0;
  let count = 0;
  if (player.character?.id === 'jourdonnais') count += 1;
  if (player.equipment.some((c) => c.name === CARD_NAMES.BARREL)) count += 1;
  return count;
}

function continueBangResolution(state, ctx, events, rng) {
  if (state.phase === PHASES.GAME_OVER) return;
  const target = getPlayerById(state.players, ctx.targetId);
  const attacker = getPlayerById(state.players, ctx.attackerId);

  if (ctx.neededMissed <= 0) {
    addLog(state, `🛡️ ${target.name} đã né hoàn toàn phát bắn của ${attacker.name}!`, 'combat');
    enterPlayPhase(state, state.currentTurnPlayerId);
    return;
  }

  if (ctx.barrelsRemaining > 0) {
    const nextCtx = {
      ...ctx,
      kind: 'BANG_BARREL',
      barrelsRemaining: ctx.barrelsRemaining - 1,
    };
    performDrawCheck(
      state,
      target.id,
      'Barrel',
      nextCtx,
      (st, chosenCard, ev, r) => resolveDrawCheckContext(st, nextCtx, chosenCard, ev, r),
      events,
      rng
    );
    return;
  }

  // Prompt target to play Missed! (or Bang! if Calamity Janet) or take damage
  state.phase = PHASES.RESPONSE;
  state.pending = {
    type: PENDING_TYPES.DEFEND_BANG,
    playerId: target.id,
    attackerId: attacker.id,
    targetId: target.id,
    neededMissed: ctx.neededMissed,
    totalRequired: ctx.totalRequired,
  };
}

function processNextGatlingTarget(state, attackerId, remainingTargets, events, rng) {
  if (state.phase === PHASES.GAME_OVER) return;

  // Skip any target that might somehow no longer be alive
  while (remainingTargets.length > 0) {
    const nextTargetId = remainingTargets[0];
    const rest = remainingTargets.slice(1);
    const target = getPlayerById(state.players, nextTargetId);
    if (!target || !target.isAlive) {
      remainingTargets = rest;
      continue;
    }

    const barrels = getBarrelCount(target);
    if (barrels > 0) {
      // Check barrel(s)
      if (target.character?.id === 'lucky_duke') {
        const ctx = {
          kind: 'GATLING_BARREL',
          attackerId,
          targetId: target.id,
          remainingTargets: rest,
        };
        performDrawCheck(
          state,
          target.id,
          'Barrel',
          ctx,
          (st, chosenCard, ev, r) => resolveDrawCheckContext(st, ctx, chosenCard, ev, r),
          events,
          rng
        );
        return;
      }

      // Non-Lucky Duke barrel resolution (1 or 2 barrels if Jourdonnais+Barrel)
      let dodged = false;
      for (let b = 0; b < barrels; b++) {
        const card = drawOneCard(state, events, rng);
        if (card) discardCard(state, card);
        const ok = Boolean(card && isHearts(card));
        state.lastDrawCheck = {
          reason: 'Barrel',
          playerId: target.id,
          card,
          success: ok,
          label: ok ? '🛢️ Barrel chặn Gatling! (♥)' : '🛢️ Barrel hụt Gatling!',
        };
        events.push({
          type: 'DRAW_CHECK',
          playerId: target.id,
          reason: 'Barrel',
          chosenCard: card,
          success: ok,
        });
        addLog(
          state,
          `🛢️ ${target.name} dùng Barrel trước Gatling: ${card ? `${card.rank}${card.suit.slice(-1)}` : '?'} -> ${ok ? 'Né thành công!' : 'Trượt!'}`,
          'check'
        );
        if (ok) {
          dodged = true;
          events.push({ type: 'SHOT_MISSED', attackerId, targetId: target.id, via: 'Barrel' });
          break;
        }
      }
      if (dodged) {
        remainingTargets = rest;
        continue;
      }
    }

    state.phase = PHASES.RESPONSE;
    state.pending = {
      type: PENDING_TYPES.DEFEND_GATLING,
      playerId: target.id,
      attackerId,
      targetId: target.id,
      remainingTargets: rest,
    };
    return;
  }

  // All Gatling targets finished
  const turnOwner = getPlayerById(state.players, state.currentTurnPlayerId);
  if (!turnOwner || !turnOwner.isAlive) {
    advanceToNextTurn(state, events, rng);
  } else {
    enterPlayPhase(state, state.currentTurnPlayerId);
  }
}

function processNextIndiansTarget(state, attackerId, remainingTargets, events, rng) {
  if (state.phase === PHASES.GAME_OVER) return;

  while (remainingTargets.length > 0) {
    const nextTargetId = remainingTargets[0];
    const rest = remainingTargets.slice(1);
    const target = getPlayerById(state.players, nextTargetId);
    if (!target || !target.isAlive) {
      remainingTargets = rest;
      continue;
    }

    state.phase = PHASES.RESPONSE;
    state.pending = {
      type: PENDING_TYPES.DEFEND_INDIANS,
      playerId: target.id,
      attackerId,
      targetId: target.id,
      remainingTargets: rest,
    };
    return;
  }

  const turnOwner = getPlayerById(state.players, state.currentTurnPlayerId);
  if (!turnOwner || !turnOwner.isAlive) {
    advanceToNextTurn(state, events, rng);
  } else {
    enterPlayPhase(state, state.currentTurnPlayerId);
  }
}

/**
 * Helper: can `card` serve as `Bang!` for `player`?
 */
export function isCardUsableAsBang(player, card) {
  if (!card) return false;
  if (card.name === CARD_NAMES.BANG) return true;
  if (card.name === CARD_NAMES.MISSED && player?.character?.id === 'calamity_janet') return true;
  return false;
}

/**
 * Helper: can `card` serve as `Missed!` for `player`?
 */
export function isCardUsableAsMissed(player, card) {
  if (!card) return false;
  if (card.name === CARD_NAMES.MISSED) return true;
  if (card.name === CARD_NAMES.BANG && player?.character?.id === 'calamity_janet') return true;
  return false;
}

/**
 * Create a brand new BANG! game.
 * @param {Object} config
 * @param {number} config.playerCount - 4..7
 * @param {string} [config.humanName='Cao Bồi']
 * @param {string[]} [config.playerNames] - optional seat-ordered display names (online rooms)
 * @param {string|null} [config.preferredRole=null] - optional role override for human
 * @param {string|null} [config.preferredCharacterId=null] - optional character override for human
 * @param {boolean} [config.allBots=false] - true for AI-only simulation tests
 * @param {number} [config.seed] - deterministic RNG seed
 */
export function createGame(config = {}) {
  const {
    playerCount = 5,
    humanName = 'Bạn (Cao Bồi)',
    playerNames = null,
    preferredRole = null,
    preferredCharacterId = null,
    allBots = false,
    seed = Date.now(),
  } = config;

  const clampedCount = Math.min(7, Math.max(4, Number(playerCount) || 5));
  const rng = createRng(seed);
  const events = [];

  // Assign Roles
  const rolePool = [...ROLE_DISTRIBUTIONS[clampedCount]];
  let assignedRoles;
  if (preferredRole && rolePool.includes(preferredRole) && !allBots) {
    const idx = rolePool.indexOf(preferredRole);
    rolePool.splice(idx, 1);
    const restRoles = shuffleArray(rolePool, rng);
    assignedRoles = [preferredRole, ...restRoles];
  } else {
    assignedRoles = shuffleArray(rolePool, rng);
  }

  // Assign Characters
  let charPool = [...CHARACTERS];
  let humanChar = null;
  if (preferredCharacterId && !allBots) {
    humanChar = charPool.find((c) => c.id === preferredCharacterId) || null;
    if (humanChar) {
      charPool = charPool.filter((c) => c.id !== humanChar.id);
    }
  }
  const shuffledChars = shuffleArray(charPool, rng);
  const shuffledBotNames = shuffleArray(BOT_NAMES, rng);

  // Build Players
  const players = [];
  let botCounter = 0;
  for (let i = 0; i < clampedCount; i++) {
    const isHuman = !allBots && i === 0;
    const role = assignedRoles[i];
    const character = isHuman && humanChar ? humanChar : shuffledChars[i];
    const isSheriff = role === ROLES.SHERIFF;
    const maxHp = character.hp + (isSheriff ? 1 : 0);
    const customName = Array.isArray(playerNames)
      ? String(playerNames[i] ?? '').trim()
      : '';

    players.push({
      id: `p_${i + 1}`,
      name: customName || (isHuman ? humanName : shuffledBotNames[botCounter++ % shuffledBotNames.length]),
      isHuman,
      role,
      character,
      hp: maxHp,
      maxHp,
      hand: [],
      weapon: null,
      equipment: [],
      isAlive: true,
      bangsPlayedThisTurn: 0,
    });
  }

  // Create & Shuffle 80-card Deck
  const deck = shuffleArray(createDeck(), rng);

  const sheriff = players.find((p) => p.role === ROLES.SHERIFF);

  const state = {
    gameId: `bang_${seed}`,
    seed,
    rngStep: 0,
    playerCount: clampedCount,
    players,
    deck,
    discardPile: [],
    currentTurnPlayerId: sheriff.id,
    turnNumber: 1,
    phase: PHASES.START_TURN,
    pending: null,
    continuationQueue: [],
    lastDrawCheck: null,
    actionLog: [],
    winner: null,
    stats: {
      turnsPlayed: 0,
      cardsPlayed: 0,
      shotsFired: 0,
    },
  };

  addLog(
    state,
    `🤠 Trận đấu BANG! (${clampedCount} người) bắt đầu! ${sheriff.name} (${sheriff.character.name}) là Cảnh Sát Trưởng (+1 máu tối đa) và đi đầu tiên.`,
    'system'
  );

  // Initial Draw: each player draws cards equal to their starting HP
  for (const p of state.players) {
    drawCardsToHand(state, p.id, p.hp, events, rng);
  }

  // Start Sheriff's first turn
  beginTurn(state, sheriff.id, events, rng);

  return { state, events };
}

/**
 * Pure State Machine Reducer: dispatch a player action and return `{ state, events, error }`.
 */
export function dispatchAction(prevState, action) {
  if (!prevState || prevState.phase === PHASES.GAME_OVER) {
    return { state: prevState, events: [], error: 'Trận đấu đã kết thúc.' };
  }

  const state = cloneState(prevState);
  state.rngStep = (state.rngStep || 0) + 1;
  const rng = createRng((state.seed || 1) + state.rngStep * 9973);
  const events = [];

  const { type, playerId, payload = {} } = action || {};
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) {
    return { state: prevState, events: [], error: 'Người chơi không tồn tại hoặc đã bị loại.' };
  }

  // 1. Handle Pending Interrupts first!
  if (state.pending) {
    if (state.pending.playerId !== playerId) {
      return { state: prevState, events: [], error: 'Chưa tới lượt phản hồi của bạn.' };
    }

    switch (state.pending.type) {
      case PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO: {
        if (state.pending.mode === 'jesse' && type === ACTION_TYPES.JESSE_CHOOSE_TARGET) {
          const { targetId } = payload;
          if (targetId) {
            const target = getPlayerById(state.players, targetId);
            if (!target || !target.isAlive || target.id === player.id || target.hand.length === 0) {
              return { state: prevState, events: [], error: 'Mục tiêu không hợp lệ để rút bài.' };
            }
            const randIdx = Math.floor(rng() * target.hand.length);
            const [stolen] = target.hand.splice(randIdx, 1);
            player.hand.push(stolen);
            drawCardsToHand(state, player.id, 1, events, rng);
            addLog(
              state,
              `🕵️ ${player.name} (Jesse Jones) rút 1 lá ngẫu nhiên từ tay ${target.name} và 1 lá từ chồng bài.`,
              'ability'
            );
            events.push({ type: 'CARD_STOLEN', thiefId: player.id, targetId: target.id, from: 'hand' });
            checkSuzyLafayette(state, target.id, events, rng);
          } else {
            drawCardsToHand(state, player.id, 2, events, rng);
            addLog(state, `🃏 ${player.name} (Jesse Jones) chọn rút 2 lá từ chồng bài.`, 'info');
          }
          enterPlayPhase(state, player.id);
          return { state, events };
        }

        if (state.pending.mode === 'pedro' && type === ACTION_TYPES.PEDRO_CHOOSE_SOURCE) {
          const { useDiscard } = payload;
          if (useDiscard && state.discardPile.length > 0) {
            const top = state.discardPile.pop();
            player.hand.push(top);
            drawCardsToHand(state, player.id, 1, events, rng);
            addLog(
              state,
              `⚰️ ${player.name} (Pedro Ramirez) lấy lá [${top.name}] từ chồng bài bỏ và rút thêm 1 lá.`,
              'ability'
            );
            events.push({ type: 'ABILITY_TRIGGERED', playerId: player.id, character: 'Pedro Ramirez', card: top });
          } else {
            drawCardsToHand(state, player.id, 2, events, rng);
            addLog(state, `🃏 ${player.name} (Pedro Ramirez) chọn rút 2 lá từ chồng bài rút.`, 'info');
          }
          enterPlayPhase(state, player.id);
          return { state, events };
        }
        return { state: prevState, events: [], error: 'Hành động rút bài không hợp lệ.' };
      }

      case PENDING_TYPES.KIT_CARLSON_PICK: {
        if (type !== ACTION_TYPES.KIT_CARLSON_CHOOSE) {
          return { state: prevState, events: [], error: 'Cần chọn 2 lá bài cho Kit Carlson.' };
        }
        const { keepCardIds = [] } = payload;
        const pool = state.pending.cards;
        const uniqueIds = new Set(keepCardIds);
        if (uniqueIds.size !== 2 || !keepCardIds.every((id) => pool.some((c) => c.id === id))) {
          return { state: prevState, events: [], error: 'Vui lòng chọn đúng 2 lá bài.' };
        }
        const kept = pool.filter((c) => uniqueIds.has(c.id));
        const returned = pool.find((c) => !uniqueIds.has(c.id));
        player.hand.push(...kept);
        if (returned) {
          state.deck.unshift(returned); // Put back on top of Draw pile!
        }
        addLog(state, `🧭 ${player.name} (Kit Carlson) giữ 2 lá và trả 1 lá lên đỉnh chồng bài.`, 'ability');
        events.push({ type: 'ABILITY_TRIGGERED', playerId: player.id, character: 'Kit Carlson' });
        enterPlayPhase(state, player.id);
        return { state, events };
      }

      case PENDING_TYPES.LUCKY_DUKE_CHECK: {
        if (type !== ACTION_TYPES.LUCKY_DUKE_CHOOSE) {
          return { state: prevState, events: [], error: 'Lucky Duke cần chọn 1 trong 2 lá kiểm tra.' };
        }
        const { chosenCardId } = payload;
        const pool = state.pending.cards;
        const chosen = pool.find((c) => c.id === chosenCardId);
        if (!chosen) {
          return { state: prevState, events: [], error: 'Lá bài kiểm tra không hợp lệ.' };
        }
        // Discard both drawn check cards
        for (const c of pool) {
          discardCard(state, c);
        }
        const ctx = state.pending.context;
        state.pending = null;
        resolveDrawCheckContext(state, ctx, chosen, events, rng);
        return { state, events };
      }

      case PENDING_TYPES.PICK_TARGET_CARD: {
        if (type !== ACTION_TYPES.CHOOSE_TARGET_CARD) {
          return { state: prevState, events: [], error: 'Cần chọn lá bài từ mục tiêu.' };
        }
        const { selectionType, cardId } = payload; // selectionType: 'hand' | 'equipment'
        const { cardEffect, targetId } = state.pending;
        const target = getPlayerById(state.players, targetId);
        if (!target || !target.isAlive) {
          enterPlayPhase(state, state.currentTurnPlayerId);
          return { state, events };
        }

        let targetCard = null;
        let sourceZone = selectionType;

        if (selectionType === 'hand') {
          if (target.hand.length === 0) {
            return { state: prevState, events: [], error: 'Đối thủ không có bài trên tay.' };
          }
          const idx = Math.floor(rng() * target.hand.length);
          [targetCard] = target.hand.splice(idx, 1);
        } else {
          if (target.weapon && target.weapon.id === cardId) {
            targetCard = target.weapon;
            target.weapon = null;
            sourceZone = 'weapon';
          } else {
            const eqIdx = target.equipment.findIndex((c) => c.id === cardId);
            if (eqIdx === -1) {
              return { state: prevState, events: [], error: 'Lá trang bị không tồn tại.' };
            }
            [targetCard] = target.equipment.splice(eqIdx, 1);
            sourceZone = 'equipment';
          }
        }

        if (cardEffect === CARD_NAMES.PANIC) {
          player.hand.push(targetCard);
          const desc = sourceZone === 'hand' ? '1 lá trên tay' : `lá [${targetCard.name}] trước mặt`;
          addLog(state, `🤏 ${player.name} dùng Panic! cướp ${desc} của ${target.name}.`, 'combat');
          events.push({ type: 'CARD_STOLEN', thiefId: player.id, targetId: target.id, card: targetCard, from: sourceZone });
        } else {
          discardCard(state, targetCard);
          const desc = sourceZone === 'hand' ? `1 lá trên tay (${targetCard.name})` : `lá [${targetCard.name}] trước mặt`;
          addLog(state, `💣 ${player.name} dùng Cat Balou ép ${target.name} bỏ ${desc}.`, 'combat');
          events.push({ type: 'CARD_DISCARDED_BY_EFFECT', attackerId: player.id, targetId: target.id, card: targetCard, from: sourceZone });
        }

        if (sourceZone === 'hand') {
          checkSuzyLafayette(state, target.id, events, rng);
        }
        enterPlayPhase(state, state.currentTurnPlayerId);
        return { state, events };
      }

      case PENDING_TYPES.GENERAL_STORE_PICK: {
        if (type !== ACTION_TYPES.GENERAL_STORE_CHOOSE) {
          return { state: prevState, events: [], error: 'Cần chọn 1 lá từ General Store.' };
        }
        const { cardId } = payload;
        const { pool, queue, sourcePlayerId } = state.pending;
        const idx = pool.findIndex((c) => c.id === cardId);
        if (idx === -1) {
          return { state: prevState, events: [], error: 'Lá bài không có trong General Store.' };
        }
        const [picked] = pool.splice(idx, 1);
        player.hand.push(picked);
        addLog(state, `🏪 ${player.name} chọn lấy [${picked.name}] từ General Store.`, 'info');
        events.push({ type: 'GENERAL_STORE_PICKED', playerId: player.id, card: picked });

        // Find next alive player in queue
        const remainingQueue = [...queue];
        while (remainingQueue.length > 0 && pool.length > 0) {
          const nextId = remainingQueue.shift();
          const nextP = getPlayerById(state.players, nextId);
          if (nextP && nextP.isAlive) {
            state.pending = {
              type: PENDING_TYPES.GENERAL_STORE_PICK,
              playerId: nextId,
              sourcePlayerId,
              pool,
              queue: remainingQueue,
            };
            return { state, events };
          }
        }

        // Leftover cards (if someone died unexpectedly) go to discard
        for (const leftover of pool) {
          discardCard(state, leftover);
        }
        enterPlayPhase(state, state.currentTurnPlayerId);
        return { state, events };
      }

      case PENDING_TYPES.DEFEND_BANG: {
        if (type !== ACTION_TYPES.RESPOND_DEFENSE) {
          return { state: prevState, events: [], error: 'Cần phản hồi phát bắn Bang!.' };
        }
        const { cardId = null } = payload;
        const { attackerId, targetId, neededMissed, totalRequired } = state.pending;

        if (cardId) {
          const card = player.hand.find((c) => c.id === cardId);
          if (!isCardUsableAsMissed(player, card)) {
            return { state: prevState, events: [], error: 'Chỉ có thể dùng Missed! (hoặc Bang! nếu là Calamity Janet).' };
          }
          removeCardFromHand(player, cardId);
          discardCard(state, card);
          const remaining = neededMissed - 1;
          addLog(
            state,
            `💨 ${player.name} đánh [${card.name}] để né!${remaining > 0 ? ` (Cần thêm ${remaining} lá nữa!)` : ''}`,
            'combat'
          );
          events.push({ type: 'SHOT_MISSED', attackerId, targetId, via: card.name });
          checkSuzyLafayette(state, player.id, events, rng);

          if (remaining > 0) {
            state.pending = {
              ...state.pending,
              neededMissed: remaining,
            };
            return { state, events };
          }
          enterPlayPhase(state, state.currentTurnPlayerId);
          return { state, events };
        }

        // Player takes 1 damage
        state.pending = null;
        const { gameOver } = applyDamage(state, targetId, 1, attackerId, events, rng);
        if (!gameOver) {
          enterPlayPhase(state, state.currentTurnPlayerId);
        }
        return { state, events };
      }

      case PENDING_TYPES.DEFEND_GATLING: {
        if (type !== ACTION_TYPES.RESPOND_DEFENSE) {
          return { state: prevState, events: [], error: 'Cần phản hồi Gatling.' };
        }
        const { cardId = null } = payload;
        const { attackerId, targetId, remainingTargets } = state.pending;

        if (cardId) {
          const card = player.hand.find((c) => c.id === cardId);
          if (!isCardUsableAsMissed(player, card)) {
            return { state: prevState, events: [], error: 'Chỉ có thể dùng Missed! để né Gatling.' };
          }
          removeCardFromHand(player, cardId);
          discardCard(state, card);
          addLog(state, `💨 ${player.name} đánh [${card.name}] né đạn Gatling!`, 'combat');
          events.push({ type: 'SHOT_MISSED', attackerId, targetId, via: card.name });
          checkSuzyLafayette(state, player.id, events, rng);
        } else {
          const { gameOver } = applyDamage(state, targetId, 1, attackerId, events, rng);
          if (gameOver) return { state, events };
        }

        state.pending = null;
        processNextGatlingTarget(state, attackerId, [...remainingTargets], events, rng);
        return { state, events };
      }

      case PENDING_TYPES.DEFEND_INDIANS: {
        if (type !== ACTION_TYPES.RESPOND_DEFENSE) {
          return { state: prevState, events: [], error: 'Cần phản hồi Indians!.' };
        }
        const { cardId = null } = payload;
        const { attackerId, targetId, remainingTargets } = state.pending;

        if (cardId) {
          const card = player.hand.find((c) => c.id === cardId);
          if (!isCardUsableAsBang(player, card)) {
            return { state: prevState, events: [], error: 'Cần đánh Bang! (hoặc Missed! nếu là Calamity Janet) trước Indians!.' };
          }
          removeCardFromHand(player, cardId);
          discardCard(state, card);
          addLog(state, `🔫 ${player.name} đánh [${card.name}] đẩy lùi Thổ dân!`, 'combat');
          events.push({ type: 'SHOT_MISSED', attackerId, targetId, via: card.name });
          checkSuzyLafayette(state, player.id, events, rng);
        } else {
          const { gameOver } = applyDamage(state, targetId, 1, attackerId, events, rng);
          if (gameOver) return { state, events };
        }

        state.pending = null;
        processNextIndiansTarget(state, attackerId, [...remainingTargets], events, rng);
        return { state, events };
      }

      case PENDING_TYPES.DEFEND_DUEL: {
        if (type !== ACTION_TYPES.RESPOND_DEFENSE) {
          return { state: prevState, events: [], error: 'Cần phản hồi Quyết đấu (Duel).' };
        }
        const { cardId = null } = payload;
        const { challengerId, targetId, currentResponderId, otherPlayerId } = state.pending;

        if (cardId) {
          const card = player.hand.find((c) => c.id === cardId);
          if (!isCardUsableAsBang(player, card)) {
            return { state: prevState, events: [], error: 'Cần đánh Bang! để đáp trả Quyết đấu.' };
          }
          removeCardFromHand(player, cardId);
          discardCard(state, card);
          const otherP = getPlayerById(state.players, otherPlayerId);
          addLog(state, `⚔️ ${player.name} đáp trả Duel bằng [${card.name}]! Tới lượt ${otherP.name}...`, 'combat');
          events.push({ type: 'DUEL_COUNTER', playerId: player.id, nextPlayerId: otherPlayerId });
          checkSuzyLafayette(state, player.id, events, rng);

          state.pending = {
            type: PENDING_TYPES.DEFEND_DUEL,
            playerId: otherPlayerId,
            challengerId,
            targetId,
            currentResponderId: otherPlayerId,
            otherPlayerId: currentResponderId,
          };
          return { state, events };
        }

        // Current responder loses Duel and takes 1 damage from otherPlayerId
        state.pending = null;
        const { gameOver } = applyDamage(state, currentResponderId, 1, otherPlayerId, events, rng);
        if (gameOver) return { state, events };

        const turnOwner = getPlayerById(state.players, state.currentTurnPlayerId);
        if (!turnOwner || !turnOwner.isAlive) {
          advanceToNextTurn(state, events, rng);
        } else {
          enterPlayPhase(state, state.currentTurnPlayerId);
        }
        return { state, events };
      }
    }
  }

  // 2. Normal Turn Actions (must be currentTurnPlayerId!)
  if (state.currentTurnPlayerId !== playerId) {
    return { state: prevState, events: [], error: 'Không phải lượt của bạn.' };
  }

  // DISCARD PHASE
  if (state.phase === PHASES.DISCARD) {
    if (type !== ACTION_TYPES.DISCARD_CARDS) {
      return { state: prevState, events: [], error: 'Đang ở giai đoạn bỏ bài cuối lượt.' };
    }
    const { cardIds = [] } = payload;
    const requiredDiscard = player.hand.length - player.hp;
    const uniqueIds = new Set(cardIds);
    if (uniqueIds.size !== requiredDiscard) {
      return { state: prevState, events: [], error: `Cần bỏ đúng ${requiredDiscard} lá bài.` };
    }
    for (const cid of uniqueIds) {
      const removed = removeCardFromHand(player, cid);
      if (!removed) {
        return { state: prevState, events: [], error: 'Có lá bài không nằm trên tay bạn.' };
      }
      discardCard(state, removed);
    }
    addLog(state, `🗑️ ${player.name} bỏ ${requiredDiscard} lá bài thừa cuối lượt.`, 'info');
    advanceToNextTurn(state, events, rng);
    return { state, events };
  }

  // PLAY PHASE
  if (state.phase !== PHASES.PLAY) {
    return { state: prevState, events: [], error: 'Không thể hành động ở giai đoạn hiện tại.' };
  }

  if (type === ACTION_TYPES.END_TURN) {
    finishTurnOrDiscard(state, player.id, events, rng);
    return { state, events };
  }

  if (type === ACTION_TYPES.USE_SID_KETCHUM) {
    if (player.character?.id !== 'sid_ketchum') {
      return { state: prevState, events: [], error: 'Chỉ Sid Ketchum mới có kỹ năng này.' };
    }
    if (player.hp >= player.maxHp) {
      return { state: prevState, events: [], error: 'Máu đã đầy rồi!' };
    }
    const { cardIds = [] } = payload;
    const uniqueIds = new Set(cardIds);
    if (uniqueIds.size !== 2) {
      return { state: prevState, events: [], error: 'Cần chọn đúng 2 lá bài để bỏ.' };
    }
    for (const cid of uniqueIds) {
      const removed = removeCardFromHand(player, cid);
      if (!removed) {
        return { state: prevState, events: [], error: 'Không tìm thấy lá bài đã chọn trên tay.' };
      }
      discardCard(state, removed);
    }
    player.hp = Math.min(player.maxHp, player.hp + 1);
    addLog(
      state,
      `💊 ${player.name} (Sid Ketchum) bỏ 2 lá bài để hồi 1 máu! (${player.hp}/${player.maxHp})`,
      'heal'
    );
    events.push({ type: 'HEAL', targetId: player.id, amount: 1, newHp: player.hp, via: 'Sid Ketchum' });
    return { state, events };
  }

  if (type === ACTION_TYPES.PLAY_CARD) {
    const { cardId, targetId = null, asBang = false } = payload;
    const card = player.hand.find((c) => c.id === cardId);
    if (!card) {
      return { state: prevState, events: [], error: 'Lá bài không có trên tay bạn.' };
    }

    const validation = canPlayCardInPlayPhase(state, player.id, card, { asBang });
    if (!validation.playable) {
      return { state: prevState, events: [], error: validation.reason };
    }

    const effectiveName =
      asBang && card.name === CARD_NAMES.MISSED && player.character?.id === 'calamity_janet'
        ? CARD_NAMES.BANG
        : card.name;

    // Validate target if needed
    if (validation.targets && validation.targets.length > 0) {
      if (!targetId || !validation.targets.includes(targetId)) {
        return { state: prevState, events: [], error: 'Mục tiêu không hợp lệ hoặc ngoài tầm.' };
      }
    }

    // Remove card from hand first
    removeCardFromHand(player, card.id);
    state.stats.cardsPlayed += 1;
    events.push({ type: 'CARD_PLAYED', playerId: player.id, card, targetId, asBang });

    // Blue cards: equip or place in front of target
    if (card.type === 'blue') {
      if (card.subType === 'weapon') {
        const oldWeapon = player.weapon;
        if (oldWeapon) discardCard(state, oldWeapon);
        player.weapon = card;
        addLog(
          state,
          `🔫 ${player.name} trang bị vũ khí [${card.name}] (Tầm bắn: ${card.range})${oldWeapon ? `, thay thế [${oldWeapon.name}]` : ''}.`,
          'info'
        );
        checkSuzyLafayette(state, player.id, events, rng);
        return { state, events };
      }

      if (card.name === CARD_NAMES.JAIL) {
        const target = getPlayerById(state.players, targetId);
        target.equipment.push(card);
        addLog(state, `⛓️ ${player.name} đặt [Jail] trước mặt ${target.name}!`, 'combat');
        checkSuzyLafayette(state, player.id, events, rng);
        return { state, events };
      }

      // Barrel, Mustang, Scope, Dynamite
      player.equipment.push(card);
      addLog(state, `🛡️ ${player.name} đặt trang bị [${card.name}] trước mặt.`, 'info');
      checkSuzyLafayette(state, player.id, events, rng);
      return { state, events };
    }

    // Brown cards: discard immediately upon play
    discardCard(state, card);

    switch (effectiveName) {
      case CARD_NAMES.BANG: {
        const target = getPlayerById(state.players, targetId);
        player.bangsPlayedThisTurn += 1;
        state.stats.shotsFired += 1;
        const isSlab = player.character?.id === 'slab_the_killer';
        const neededMissed = isSlab ? 2 : 1;
        const barrels = getBarrelCount(target);

        addLog(
          state,
          `🔫 ${player.name} bắn [Bang!]${asBang ? ' (từ Missed!)' : ''} vào ${target.name}!${isSlab ? ' (Slab the Killer: cần 2 Missed!)' : ''}`,
          'combat'
        );
        events.push({ type: 'SHOT_FIRED', attackerId: player.id, targetId: target.id, cardName: card.name });

        // Check Suzy Lafayette immediately after playing Bang!
        checkSuzyLafayette(state, player.id, events, rng);

        continueBangResolution(
          state,
          {
            attackerId: player.id,
            targetId: target.id,
            neededMissed,
            totalRequired: neededMissed,
            barrelsRemaining: barrels,
          },
          events,
          rng
        );
        return { state, events };
      }

      case CARD_NAMES.BEER: {
        const aliveCount = getAlivePlayers(state.players).length;
        if (aliveCount <= 2) {
          addLog(state, `🍺 ${player.name} đánh [Beer], nhưng chỉ còn 2 người sống sót nên vô hiệu!`, 'info');
        } else if (player.hp >= player.maxHp) {
          addLog(state, `🍺 ${player.name} uống [Beer] nhưng máu đã đầy (${player.hp}/${player.maxHp}).`, 'heal');
        } else {
          player.hp += 1;
          addLog(state, `🍺 ${player.name} uống [Beer] hồi 1 máu! (${player.hp}/${player.maxHp})`, 'heal');
          events.push({ type: 'HEAL', targetId: player.id, amount: 1, newHp: player.hp, via: 'Beer' });
        }
        checkSuzyLafayette(state, player.id, events, rng);
        return { state, events };
      }

      case CARD_NAMES.SALOON: {
        const alive = getAlivePlayers(state.players);
        let healedNames = [];
        for (const p of alive) {
          if (p.hp < p.maxHp) {
            p.hp += 1;
            healedNames.push(p.name);
            events.push({ type: 'HEAL', targetId: p.id, amount: 1, newHp: p.hp, via: 'Saloon' });
          }
        }
        addLog(
          state,
          `🍻 ${player.name} mở tiệc [Saloon]! ${healedNames.length > 0 ? `Hồi 1 máu cho: ${healedNames.join(', ')}.` : 'Mọi người đều đã đầy máu.'}`,
          'heal'
        );
        checkSuzyLafayette(state, player.id, events, rng);
        return { state, events };
      }

      case CARD_NAMES.STAGECOACH: {
        const drawn = drawCardsToHand(state, player.id, 2, events, rng);
        addLog(state, `🐎 ${player.name} dùng [Stagecoach] rút ${drawn.length} lá bài.`, 'info');
        checkSuzyLafayette(state, player.id, events, rng);
        return { state, events };
      }

      case CARD_NAMES.WELLS_FARGO: {
        const drawn = drawCardsToHand(state, player.id, 3, events, rng);
        addLog(state, `💰 ${player.name} dùng [Wells Fargo] rút ${drawn.length} lá bài.`, 'info');
        checkSuzyLafayette(state, player.id, events, rng);
        return { state, events };
      }

      case CARD_NAMES.PANIC:
      case CARD_NAMES.CAT_BALOU: {
        const target = getPlayerById(state.players, targetId);
        const visibleCards = [
          ...(target.weapon ? [target.weapon] : []),
          ...target.equipment,
        ];
        const hasHand = target.hand.length > 0;
        checkSuzyLafayette(state, player.id, events, rng);

        // If only hand cards exist, resolve immediately!
        if (hasHand && visibleCards.length === 0) {
          const randIdx = Math.floor(rng() * target.hand.length);
          const [taken] = target.hand.splice(randIdx, 1);
          if (effectiveName === CARD_NAMES.PANIC) {
            player.hand.push(taken);
            addLog(state, `🤏 ${player.name} dùng [Panic!] cướp 1 lá trên tay của ${target.name}.`, 'combat');
            events.push({ type: 'CARD_STOLEN', thiefId: player.id, targetId: target.id, card: taken, from: 'hand' });
          } else {
            discardCard(state, taken);
            addLog(state, `💣 ${player.name} dùng [Cat Balou] ép ${target.name} bỏ 1 lá trên tay (${taken.name}).`, 'combat');
            events.push({ type: 'CARD_DISCARDED_BY_EFFECT', attackerId: player.id, targetId: target.id, card: taken, from: 'hand' });
          }
          checkSuzyLafayette(state, target.id, events, rng);
          return { state, events };
        }

        // If no hand cards and only 1 visible card, resolve immediately!
        if (!hasHand && visibleCards.length === 1) {
          const single = visibleCards[0];
          if (target.weapon?.id === single.id) {
            target.weapon = null;
          } else {
            target.equipment = target.equipment.filter((c) => c.id !== single.id);
          }
          if (effectiveName === CARD_NAMES.PANIC) {
            player.hand.push(single);
            addLog(state, `🤏 ${player.name} dùng [Panic!] cướp [${single.name}] của ${target.name}.`, 'combat');
            events.push({ type: 'CARD_STOLEN', thiefId: player.id, targetId: target.id, card: single, from: 'equipment' });
          } else {
            discardCard(state, single);
            addLog(state, `💣 ${player.name} dùng [Cat Balou] phá [${single.name}] của ${target.name}.`, 'combat');
            events.push({ type: 'CARD_DISCARDED_BY_EFFECT', attackerId: player.id, targetId: target.id, card: single, from: 'equipment' });
          }
          return { state, events };
        }

        // Multiple choices -> pause for target card choice
        state.phase = PHASES.RESPONSE;
        state.pending = {
          type: PENDING_TYPES.PICK_TARGET_CARD,
          playerId: player.id,
          cardEffect: effectiveName,
          targetId: target.id,
          allowHand: hasHand,
          handCount: target.hand.length,
          visibleCards,
        };
        return { state, events };
      }

      case CARD_NAMES.DUEL: {
        const target = getPlayerById(state.players, targetId);
        addLog(state, `⚔️ ${player.name} thách đấu [Duel] với ${target.name}!`, 'combat');
        events.push({ type: 'DUEL_STARTED', challengerId: player.id, targetId: target.id });
        checkSuzyLafayette(state, player.id, events, rng);

        state.phase = PHASES.RESPONSE;
        state.pending = {
          type: PENDING_TYPES.DEFEND_DUEL,
          playerId: target.id,
          challengerId: player.id,
          targetId: target.id,
          currentResponderId: target.id,
          otherPlayerId: player.id,
        };
        return { state, events };
      }

      case CARD_NAMES.GENERAL_STORE: {
        const order = getClockwiseAlivePlayersStartingFrom(state.players, player.id);
        const pool = [];
        for (let i = 0; i < order.length; i++) {
          const c = drawOneCard(state, events, rng);
          if (c) pool.push(c);
        }
        addLog(state, `🏪 ${player.name} mở [General Store] lật ${pool.length} lá bài!`, 'info');
        checkSuzyLafayette(state, player.id, events, rng);

        if (pool.length === 0) return { state, events };

        state.phase = PHASES.RESPONSE;
        state.pending = {
          type: PENDING_TYPES.GENERAL_STORE_PICK,
          playerId: order[0].id,
          sourcePlayerId: player.id,
          pool,
          queue: order.slice(1).map((p) => p.id),
        };
        return { state, events };
      }

      case CARD_NAMES.GATLING: {
        const order = getClockwiseAlivePlayersStartingFrom(state.players, player.id)
          .filter((p) => p.id !== player.id)
          .map((p) => p.id);
        addLog(state, `🔥 ${player.name} xả súng máy [Gatling] nhắm vào tất cả đối thủ!`, 'combat');
        events.push({ type: 'GATLING_FIRED', attackerId: player.id });
        checkSuzyLafayette(state, player.id, events, rng);
        processNextGatlingTarget(state, player.id, order, events, rng);
        return { state, events };
      }

      case CARD_NAMES.INDIANS: {
        const order = getClockwiseAlivePlayersStartingFrom(state.players, player.id)
          .filter((p) => p.id !== player.id)
          .map((p) => p.id);
        addLog(state, `🏹 ${player.name} kích hoạt [Indians!] — tất cả người khác phải đánh Bang! hoặc mất 1 máu!`, 'combat');
        events.push({ type: 'INDIANS_FIRED', attackerId: player.id });
        checkSuzyLafayette(state, player.id, events, rng);
        processNextIndiansTarget(state, player.id, order, events, rng);
        return { state, events };
      }
    }
  }

  return { state: prevState, events: [], error: 'Hành động không được hỗ trợ.' };
}
