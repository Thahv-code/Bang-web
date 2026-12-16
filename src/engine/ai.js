/**
 * Smart Role-Aware BANG! AI Bot Decision Engine
 *
 * Operates strictly on `botView` (sanitized view via `sanitizeStateForPlayer`),
 * guaranteeing zero hidden-information cheating and seamless multiplayer parity.
 */
import {
  ACTION_TYPES,
  CARD_NAMES,
  isDynamiteExplosionCard,
  isHearts,
  PENDING_TYPES,
  PHASES,
  ROLES,
  WEAPON_RANGES,
} from './constants.js';
import {
  canPlayCardInPlayPhase,
  getAlivePlayers,
  getTotalCardsOnPlayer,
  getValidTargetsForCard,
  getWeaponRange,
  hasEquipment,
  hasUnlimitedBang,
} from './distance.js';
import { isCardUsableAsBang, isCardUsableAsMissed } from './engine.js';

/**
 * Infer public behavioral alignment from the public actionLog.
 * Positive score = likely hostile to Sheriff (Outlaw / late Renegade).
 * Negative score = likely protective of Sheriff (Deputy / helpful Renegade).
 */
function inferSuspicionMap(botView) {
  const scores = {};
  const sheriff = botView.players.find((p) => p.role === ROLES.SHERIFF);
  for (const p of botView.players) {
    scores[p.id] = 0;
  }
  if (!sheriff) return scores;

  const nameToPlayer = new Map(botView.players.map((p) => [p.name, p]));

  for (const entry of botView.actionLog || []) {
    const text = entry.text || '';
    // Check direct attacks on Sheriff
    if (text.includes(sheriff.name)) {
      for (const p of botView.players) {
        if (p.id === sheriff.id) continue;
        if (
          text.startsWith(`🔫 ${p.name} bắn`) ||
          text.startsWith(`⚔️ ${p.name} thách đấu`) ||
          text.startsWith(`🤏 ${p.name} dùng [Panic!]`) ||
          text.startsWith(`💣 ${p.name} dùng [Cat Balou]`)
        ) {
          if (text.endsWith(`${sheriff.name}!`) || text.endsWith(`${sheriff.name}.`)) {
            scores[p.id] += 5;
          }
        }
      }
    }

    // Reward players who eliminated revealed Outlaws
    if (text.includes('hạ gục Outlaw')) {
      for (const p of botView.players) {
        if (text.includes(`💰 ${p.name} hạ gục Outlaw`)) {
          scores[p.id] -= 4;
        }
      }
    }

    // Penalize / track players who attacked known high-suspicion Outlaws
    for (const [name, actor] of nameToPlayer.entries()) {
      if (actor.id === sheriff.id) continue;
      if (text.startsWith(`🔫 ${name} bắn`) || text.startsWith(`⛓️ ${name} đặt [Jail]`)) {
        for (const [targetName, target] of nameToPlayer.entries()) {
          if (target.id === actor.id || target.id === sheriff.id) continue;
          if (text.includes(targetName) && (target.role === ROLES.OUTLAW || scores[target.id] >= 5)) {
            scores[actor.id] -= 2;
          }
        }
      }
    }
  }

  return scores;
}

/**
 * Score how much `bot` wants to harm `target` (higher = better target to attack).
 * Returns -Infinity if bot MUST NOT target this player.
 */
function scoreHostility(botView, bot, target, suspicions) {
  if (!target || !target.isAlive || target.id === bot.id) return -Infinity;
  const alive = getAlivePlayers(botView.players);
  const sheriff = botView.players.find((p) => p.role === ROLES.SHERIFF);
  const susp = suspicions[target.id] || 0;

  if (bot.role === ROLES.OUTLAW) {
    if (target.role === ROLES.SHERIFF) return 200 + (5 - target.hp) * 15;
    // Avoid shooting players who openly attacked Sheriff (likely fellow Outlaws)
    if (susp >= 4) return -40;
    // Prefer shooting players protecting Sheriff
    let score = 40 - susp * 10;
    if (target.hp <= 2) score += 20;
    return score;
  }

  if (bot.role === ROLES.DEPUTY) {
    if (target.role === ROLES.SHERIFF) return -Infinity; // NEVER shoot Sheriff!
    let score = 30 + susp * 18;
    if (target.weapon?.name === CARD_NAMES.VOLCANIC) score += 15;
    if (target.hp <= 2 && susp > 0) score += 20;
    return score;
  }

  if (bot.role === ROLES.SHERIFF) {
    let score = 30 + susp * 20;
    if (susp < 0) score -= 25;
    if (target.weapon?.name === CARD_NAMES.VOLCANIC && susp >= 0) score += 15;
    return score;
  }

  if (bot.role === ROLES.RENEGADE) {
    // End-game 1v1 against Sheriff -> kill Sheriff!
    if (alive.length <= 2) {
      return target.role === ROLES.SHERIFF ? 500 : 100;
    }
    // More than 2 alive: DO NOT kill Sheriff!
    if (target.role === ROLES.SHERIFF) {
      if (target.hp <= 2) return -Infinity;
      return -80;
    }
    // Balance: prioritize obvious Outlaws (high suspicion) or strong threats
    let score = 50 + susp * 12;
    if (target.hp <= 2) score += 15;
    if (sheriff && sheriff.hp <= 2 && susp > 0) score += 30;
    return score;
  }

  return 10;
}

/**
 * Evaluate utility value of a card in hand (for General Store, Kit Carlson, Discard, Pedro).
 */
function evaluateCardUtility(botView, bot, card) {
  if (!card) return -100;
  const aliveCount = getAlivePlayers(botView.players).length;
  const isInjured = bot.hp < bot.maxHp;

  switch (card.name) {
    case CARD_NAMES.WELLS_FARGO:
      return 95;
    case CARD_NAMES.STAGECOACH:
      return 88;
    case CARD_NAMES.BARREL:
      return hasEquipment(bot, CARD_NAMES.BARREL) ? 15 : 86;
    case CARD_NAMES.BEER:
      if (aliveCount <= 2) return 5;
      return isInjured || bot.hp <= 2 ? 90 : 72;
    case CARD_NAMES.MISSED:
      return bot.hand.filter((c) => c.name === CARD_NAMES.MISSED).length >= 3 ? 55 : 78;
    case CARD_NAMES.BANG:
      return 74;
    case CARD_NAMES.PANIC:
      return 76;
    case CARD_NAMES.CAT_BALOU:
      return 75;
    case CARD_NAMES.MUSTANG:
      return hasEquipment(bot, CARD_NAMES.MUSTANG) ? 12 : 77;
    case CARD_NAMES.SCOPE:
      return hasEquipment(bot, CARD_NAMES.SCOPE) ? 12 : 73;
    case CARD_NAMES.VOLCANIC: {
      const bangCount = bot.hand.filter((c) => isCardUsableAsBang(bot, c)).length;
      if (bot.weapon?.name === CARD_NAMES.VOLCANIC) return 10;
      return bangCount >= 2 ? 84 : 60;
    }
    case CARD_NAMES.WINCHESTER:
    case CARD_NAMES.REV_CARABINE:
    case CARD_NAMES.REMINGTON:
    case CARD_NAMES.SCHOFIELD: {
      const curRange = getWeaponRange(bot);
      const newRange = WEAPON_RANGES[card.name] || 1;
      return newRange > curRange ? 68 + newRange * 3 : 14;
    }
    case CARD_NAMES.GATLING:
      return bot.role === ROLES.OUTLAW ? 80 : 62;
    case CARD_NAMES.INDIANS:
      return 64;
    case CARD_NAMES.DUEL:
      return bot.hand.filter((c) => isCardUsableAsBang(bot, c)).length >= 2 ? 70 : 42;
    case CARD_NAMES.SALOON:
      return isInjured ? 79 : 45;
    case CARD_NAMES.JAIL:
      return 66;
    case CARD_NAMES.GENERAL_STORE:
      return 58;
    case CARD_NAMES.DYNAMITE:
      return bot.role === ROLES.OUTLAW ? 48 : 18;
    default:
      return 30;
  }
}

function pickBestTargetId(botView, bot, candidateIds, suspicions) {
  let bestId = null;
  let bestScore = -Infinity;
  for (const id of candidateIds) {
    const target = botView.players.find((p) => p.id === id);
    const s = scoreHostility(botView, bot, target, suspicions);
    if (s > bestScore) {
      bestScore = s;
      bestId = id;
    }
  }
  return { bestId, bestScore };
}

function shouldAvoidAoEForSheriff(botView, bot) {
  if (bot.role !== ROLES.DEPUTY && bot.role !== ROLES.RENEGADE) return false;
  const aliveCount = getAlivePlayers(botView.players).length;
  if (bot.role === ROLES.RENEGADE && aliveCount <= 2) return false;
  const sheriff = botView.players.find((p) => p.role === ROLES.SHERIFF && p.isAlive);
  if (!sheriff) return false;
  return sheriff.hp <= 2;
}

/**
 * Decide the next single action for `botId` based ONLY on `botView`.
 */
export function decideNextAIAction(botView, botId) {
  if (!botView || botView.phase === PHASES.GAME_OVER) return null;
  const bot = botView.players.find((p) => p.id === botId);
  if (!bot || !bot.isAlive) return null;

  const suspicions = inferSuspicionMap(botView);

  // 1. Pending Interrupts
  if (botView.pending && botView.pending.playerId === botId) {
    const p = botView.pending;

    switch (p.type) {
      case PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO: {
        if (p.mode === 'jesse') {
          const { bestId, bestScore } = pickBestTargetId(botView, bot, p.eligibleTargetIds, suspicions);
          return {
            type: ACTION_TYPES.JESSE_CHOOSE_TARGET,
            playerId: botId,
            payload: { targetId: bestScore > 0 ? bestId : p.eligibleTargetIds[0] },
          };
        }
        if (p.mode === 'pedro') {
          const util = evaluateCardUtility(botView, bot, p.topDiscard);
          return {
            type: ACTION_TYPES.PEDRO_CHOOSE_SOURCE,
            playerId: botId,
            payload: { useDiscard: util >= 65 },
          };
        }
        break;
      }

      case PENDING_TYPES.KIT_CARLSON_PICK: {
        const sorted = [...p.cards].sort(
          (a, b) => evaluateCardUtility(botView, bot, b) - evaluateCardUtility(botView, bot, a)
        );
        return {
          type: ACTION_TYPES.KIT_CARLSON_CHOOSE,
          playerId: botId,
          payload: { keepCardIds: [sorted[0].id, sorted[1].id] },
        };
      }

      case PENDING_TYPES.LUCKY_DUKE_CHECK: {
        let chosen = p.cards[0];
        if (p.reason === 'Barrel' || p.reason === 'Jail') {
          chosen = p.cards.find((c) => isHearts(c)) || p.cards[0];
        } else if (p.reason === 'Dynamite') {
          chosen = p.cards.find((c) => !isDynamiteExplosionCard(c)) || p.cards[0];
        }
        return {
          type: ACTION_TYPES.LUCKY_DUKE_CHOOSE,
          playerId: botId,
          payload: { chosenCardId: chosen.id },
        };
      }

      case PENDING_TYPES.PICK_TARGET_CARD: {
        const visible = p.visibleCards || [];
        // Prefer stealing/destroying Barrel > Mustang > Volcanic/High Weapon > Scope > Hand
        const priorityOrder = [
          CARD_NAMES.BARREL,
          CARD_NAMES.MUSTANG,
          CARD_NAMES.VOLCANIC,
          CARD_NAMES.WINCHESTER,
          CARD_NAMES.REV_CARABINE,
          CARD_NAMES.REMINGTON,
          CARD_NAMES.SCHOFIELD,
          CARD_NAMES.SCOPE,
        ];
        for (const name of priorityOrder) {
          const match = visible.find((c) => c.name === name);
          if (match) {
            return {
              type: ACTION_TYPES.CHOOSE_TARGET_CARD,
              playerId: botId,
              payload: { selectionType: 'equipment', cardId: match.id },
            };
          }
        }
        if (p.allowHand) {
          return {
            type: ACTION_TYPES.CHOOSE_TARGET_CARD,
            playerId: botId,
            payload: { selectionType: 'hand' },
          };
        }
        if (visible.length > 0) {
          return {
            type: ACTION_TYPES.CHOOSE_TARGET_CARD,
            playerId: botId,
            payload: { selectionType: 'equipment', cardId: visible[0].id },
          };
        }
        break;
      }

      case PENDING_TYPES.GENERAL_STORE_PICK: {
        const sorted = [...p.pool].sort(
          (a, b) => evaluateCardUtility(botView, bot, b) - evaluateCardUtility(botView, bot, a)
        );
        return {
          type: ACTION_TYPES.GENERAL_STORE_CHOOSE,
          playerId: botId,
          payload: { cardId: sorted[0].id },
        };
      }

      case PENDING_TYPES.DEFEND_BANG: {
        const defenseCards = bot.hand.filter((c) => isCardUsableAsMissed(bot, c));
        // Don't waste Missed! on Slab the Killer if we don't have enough Missed! cards
        if (defenseCards.length >= p.neededMissed) {
          // Prefer real Missed! over Bang! if Calamity Janet
          const preferred =
            defenseCards.find((c) => c.name === CARD_NAMES.MISSED) || defenseCards[0];
          return {
            type: ACTION_TYPES.RESPOND_DEFENSE,
            playerId: botId,
            payload: { cardId: preferred.id },
          };
        }
        return {
          type: ACTION_TYPES.RESPOND_DEFENSE,
          playerId: botId,
          payload: { cardId: null },
        };
      }

      case PENDING_TYPES.DEFEND_GATLING: {
        const defenseCards = bot.hand.filter((c) => isCardUsableAsMissed(bot, c));
        const preferred =
          defenseCards.find((c) => c.name === CARD_NAMES.MISSED) || defenseCards[0];
        return {
          type: ACTION_TYPES.RESPOND_DEFENSE,
          playerId: botId,
          payload: { cardId: preferred ? preferred.id : null },
        };
      }

      case PENDING_TYPES.DEFEND_INDIANS:
      case PENDING_TYPES.DEFEND_DUEL: {
        const bangCards = bot.hand.filter((c) => isCardUsableAsBang(bot, c));
        const preferred =
          bangCards.find((c) => c.name === CARD_NAMES.BANG) || bangCards[0];
        return {
          type: ACTION_TYPES.RESPOND_DEFENSE,
          playerId: botId,
          payload: { cardId: preferred ? preferred.id : null },
        };
      }
    }
  }

  if (botView.currentTurnPlayerId !== botId) return null;

  // 2. Discard Phase
  if (botView.phase === PHASES.DISCARD) {
    const excess = bot.hand.length - bot.hp;
    const sorted = [...bot.hand].sort(
      (a, b) => evaluateCardUtility(botView, bot, a) - evaluateCardUtility(botView, bot, b)
    );
    return {
      type: ACTION_TYPES.DISCARD_CARDS,
      playerId: botId,
      payload: { cardIds: sorted.slice(0, excess).map((c) => c.id) },
    };
  }

  // 3. Play Phase
  if (botView.phase !== PHASES.PLAY) return null;

  const aliveCount = getAlivePlayers(botView.players).length;

  // Priority A: Draw cards immediately (Wells Fargo, Stagecoach, General Store)
  for (const name of [CARD_NAMES.WELLS_FARGO, CARD_NAMES.STAGECOACH, CARD_NAMES.GENERAL_STORE]) {
    const card = bot.hand.find((c) => c.name === name);
    if (card) {
      return {
        type: ACTION_TYPES.PLAY_CARD,
        playerId: botId,
        payload: { cardId: card.id },
      };
    }
  }

  // Priority B: Saloon / Beer healing
  const saloon = bot.hand.find((c) => c.name === CARD_NAMES.SALOON);
  if (saloon) {
    const sheriff = botView.players.find((p) => p.role === ROLES.SHERIFF && p.isAlive);
    const shouldHelpSheriff =
      (bot.role === ROLES.DEPUTY || (bot.role === ROLES.RENEGADE && aliveCount > 2)) &&
      sheriff &&
      sheriff.hp <= 2 &&
      sheriff.hp < sheriff.maxHp;
    if (bot.hp < bot.maxHp || shouldHelpSheriff) {
      return {
        type: ACTION_TYPES.PLAY_CARD,
        playerId: botId,
        payload: { cardId: saloon.id },
      };
    }
  }

  const beers = bot.hand.filter((c) => c.name === CARD_NAMES.BEER);
  if (beers.length > 0 && aliveCount > 2 && bot.hp < bot.maxHp) {
    if (bot.hp <= 2 || beers.length >= 2 || bot.hand.length > bot.hp) {
      return {
        type: ACTION_TYPES.PLAY_CARD,
        playerId: botId,
        payload: { cardId: beers[0].id },
      };
    }
  }

  // Sid Ketchum healing
  if (bot.character?.id === 'sid_ketchum' && bot.hp < bot.maxHp && bot.hand.length >= 2) {
    if (bot.hp <= 2 || bot.hand.length - 2 >= bot.hp) {
      const sorted = [...bot.hand].sort(
        (a, b) => evaluateCardUtility(botView, bot, a) - evaluateCardUtility(botView, bot, b)
      );
      return {
        type: ACTION_TYPES.USE_SID_KETCHUM,
        playerId: botId,
        payload: { cardIds: [sorted[0].id, sorted[1].id] },
      };
    }
  }

  // Priority C: Equip defensive / range equipment
  for (const name of [CARD_NAMES.BARREL, CARD_NAMES.MUSTANG, CARD_NAMES.SCOPE]) {
    const card = bot.hand.find((c) => c.name === name);
    if (card && canPlayCardInPlayPhase(botView, botId, card).playable) {
      return {
        type: ACTION_TYPES.PLAY_CARD,
        playerId: botId,
        payload: { cardId: card.id },
      };
    }
  }

  // Weapons: upgrade range or equip Volcanic when holding multiple Bang!s
  const weaponCards = bot.hand.filter((c) => c.type === 'blue' && c.subType === 'weapon');
  for (const w of weaponCards) {
    if (!canPlayCardInPlayPhase(botView, botId, w).playable) continue;
    const curRange = getWeaponRange(bot);
    const bangCount = bot.hand.filter((c) => isCardUsableAsBang(bot, c)).length;
    if (!bot.weapon) {
      return { type: ACTION_TYPES.PLAY_CARD, playerId: botId, payload: { cardId: w.id } };
    }
    if (w.name === CARD_NAMES.VOLCANIC && bangCount >= 2) {
      return { type: ACTION_TYPES.PLAY_CARD, playerId: botId, payload: { cardId: w.id } };
    }
    if ((w.range || 1) > curRange && !(bot.weapon.name === CARD_NAMES.VOLCANIC && bangCount >= 2)) {
      return { type: ACTION_TYPES.PLAY_CARD, playerId: botId, payload: { cardId: w.id } };
    }
  }

  // Dynamite: Outlaws play it when Sheriff is alive and table is active
  const dynamite = bot.hand.find((c) => c.name === CARD_NAMES.DYNAMITE);
  if (
    dynamite &&
    canPlayCardInPlayPhase(botView, botId, dynamite).playable &&
    bot.role === ROLES.OUTLAW &&
    aliveCount >= 4
  ) {
    return { type: ACTION_TYPES.PLAY_CARD, playerId: botId, payload: { cardId: dynamite.id } };
  }

  // Priority D: Jail on highest-threat enemy
  const jail = bot.hand.find((c) => c.name === CARD_NAMES.JAIL);
  if (jail) {
    const check = canPlayCardInPlayPhase(botView, botId, jail);
    if (check.playable) {
      const { bestId, bestScore } = pickBestTargetId(botView, bot, check.targets, suspicions);
      if (bestId && bestScore > 0) {
        return {
          type: ACTION_TYPES.PLAY_CARD,
          playerId: botId,
          payload: { cardId: jail.id, targetId: bestId },
        };
      }
    }
  }

  // Priority E: Panic! & Cat Balou
  for (const name of [CARD_NAMES.PANIC, CARD_NAMES.CAT_BALOU]) {
    const card = bot.hand.find((c) => c.name === name);
    if (!card) continue;
    const check = canPlayCardInPlayPhase(botView, botId, card);
    if (!check.playable) continue;
    // Prefer targets with equipment or high hostility
    let chosenId = null;
    let chosenScore = -Infinity;
    for (const tid of check.targets) {
      const t = botView.players.find((p) => p.id === tid);
      let s = scoreHostility(botView, bot, t, suspicions);
      if (s < 0) continue;
      if (t.equipment?.some((e) => e.name === CARD_NAMES.BARREL || e.name === CARD_NAMES.MUSTANG)) {
        s += 25;
      }
      if (t.weapon) s += 12;
      if (s > chosenScore && getTotalCardsOnPlayer(t) > 0) {
        chosenScore = s;
        chosenId = tid;
      }
    }
    if (chosenId) {
      return {
        type: ACTION_TYPES.PLAY_CARD,
        playerId: botId,
        payload: { cardId: card.id, targetId: chosenId },
      };
    }
  }

  // Priority F: Gatling & Indians!
  const avoidAoE = shouldAvoidAoEForSheriff(botView, bot);
  if (!avoidAoE) {
    for (const name of [CARD_NAMES.GATLING, CARD_NAMES.INDIANS]) {
      const card = bot.hand.find((c) => c.name === name);
      if (card) {
        const enemyCount = botView.players.filter(
          (p) => p.isAlive && p.id !== botId && scoreHostility(botView, bot, p, suspicions) > 0
        ).length;
        if (enemyCount >= 2 || (aliveCount === 2 && enemyCount >= 1)) {
          return {
            type: ACTION_TYPES.PLAY_CARD,
            playerId: botId,
            payload: { cardId: card.id },
          };
        }
      }
    }
  }

  // Priority G: Bang! (and Calamity Janet Missed! as Bang! if extra Missed! or lethal chance)
  if (bot.bangsPlayedThisTurn < 1 || hasUnlimitedBang(bot)) {
    const bang = bot.hand.find((c) => c.name === CARD_NAMES.BANG);
    if (bang) {
      const check = canPlayCardInPlayPhase(botView, botId, bang);
      if (check.playable) {
        const { bestId, bestScore } = pickBestTargetId(botView, bot, check.targets, suspicions);
        if (bestId && bestScore > 0) {
          return {
            type: ACTION_TYPES.PLAY_CARD,
            playerId: botId,
            payload: { cardId: bang.id, targetId: bestId },
          };
        }
      }
    }

    if (bot.character?.id === 'calamity_janet') {
      const misseds = bot.hand.filter((c) => c.name === CARD_NAMES.MISSED);
      if (misseds.length >= 2 || (misseds.length === 1 && bot.hp >= 3)) {
        const check = canPlayCardInPlayPhase(botView, botId, misseds[0], { asBang: true });
        if (check.playable) {
          const { bestId, bestScore } = pickBestTargetId(botView, bot, check.targets, suspicions);
          if (bestId && bestScore > 0) {
            return {
              type: ACTION_TYPES.PLAY_CARD,
              playerId: botId,
              payload: { cardId: misseds[0].id, targetId: bestId, asBang: true },
            };
          }
        }
      }
    }
  }

  // Priority H: Duel (when holding >= 1 Bang! or target is very low on hand cards)
  const duel = bot.hand.find((c) => c.name === CARD_NAMES.DUEL);
  if (duel) {
    const check = canPlayCardInPlayPhase(botView, botId, duel);
    if (check.playable) {
      const myBangs = bot.hand.filter((c) => isCardUsableAsBang(bot, c)).length;
      if (myBangs >= 1) {
        let bestDuelTarget = null;
        let bestDuelScore = -Infinity;
        for (const tid of check.targets) {
          const t = botView.players.find((p) => p.id === tid);
          const s = scoreHostility(botView, bot, t, suspicions);
          if (s <= 0) continue;
          const cardAdvantage = (myBangs - (t.handCount || 0) * 0.4) * 15;
          if (s + cardAdvantage > bestDuelScore && (myBangs >= 2 || (t.handCount || 0) <= 2)) {
            bestDuelScore = s + cardAdvantage;
            bestDuelTarget = tid;
          }
        }
        if (bestDuelTarget) {
          return {
            type: ACTION_TYPES.PLAY_CARD,
            playerId: botId,
            payload: { cardId: duel.id, targetId: bestDuelTarget },
          };
        }
      }
    }
  }

  // Done playing -> End Turn
  return {
    type: ACTION_TYPES.END_TURN,
    playerId: botId,
    payload: {},
  };
}
