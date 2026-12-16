/**
 * Distance Calculation, Weapon Range, and Target Validation Helpers
 */
import { CARD_NAMES, ROLES, WEAPON_RANGES } from './constants.js';

export function getAlivePlayers(players) {
  return players.filter((p) => p.isAlive);
}

export function getPlayerById(players, playerId) {
  return players.find((p) => p.id === playerId) || null;
}

export function getWeaponRange(player) {
  if (!player) return 1;
  if (player.weapon && WEAPON_RANGES[player.weapon.name]) {
    return WEAPON_RANGES[player.weapon.name];
  }
  return 1;
}

export function hasUnlimitedBang(player) {
  if (!player) return false;
  return (
    player.character?.id === 'willy_the_kid' ||
    player.weapon?.name === CARD_NAMES.VOLCANIC
  );
}

export function hasEquipment(player, cardName) {
  return Boolean(player?.equipment?.some((c) => c.name === cardName));
}

export function getPlayerDefenseMod(target) {
  if (!target) return 0;
  let mod = 0;
  if (hasEquipment(target, CARD_NAMES.MUSTANG)) mod += 1;
  if (target.character?.id === 'paul_regret') mod += 1;
  return mod;
}

export function getPlayerOffenseMod(attacker) {
  if (!attacker) return 0;
  let mod = 0;
  if (hasEquipment(attacker, CARD_NAMES.SCOPE)) mod += 1;
  if (attacker.character?.id === 'rose_doolan') mod += 1;
  return mod;
}

/**
 * Compute base circle distance and effective distance from `fromId` to `toId`.
 * Distance is computed over ALIVE players only.
 */
export function getDistanceDetails(players, fromId, toId) {
  if (fromId === toId) {
    return { base: 0, defenseMod: 0, offenseMod: 0, effective: 0 };
  }
  const alive = getAlivePlayers(players);
  const idxA = alive.findIndex((p) => p.id === fromId);
  const idxB = alive.findIndex((p) => p.id === toId);
  if (idxA === -1 || idxB === -1) {
    return { base: Infinity, defenseMod: 0, offenseMod: 0, effective: Infinity };
  }
  const diff = Math.abs(idxA - idxB);
  const base = Math.min(diff, alive.length - diff);
  const attacker = alive[idxA];
  const target = alive[idxB];
  const defenseMod = getPlayerDefenseMod(target);
  const offenseMod = getPlayerOffenseMod(attacker);
  const effective = Math.max(1, base + defenseMod - offenseMod);
  return { base, defenseMod, offenseMod, effective };
}

export function getEffectiveDistance(players, fromId, toId) {
  return getDistanceDetails(players, fromId, toId).effective;
}

export function getTotalCardsOnPlayer(player) {
  if (!player) return 0;
  return (
    (player.hand?.length || 0) +
    (player.weapon ? 1 : 0) +
    (player.equipment?.length || 0)
  );
}

/**
 * Determine whether `player` can legally play `card` right now during PLAY phase.
 * Optionally supports `asBang` for Calamity Janet playing Missed! as Bang!.
 */
export function canPlayCardInPlayPhase(state, playerId, card, options = {}) {
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return { playable: false, reason: 'Người chơi không hợp lệ.' };

  const effectiveName =
    options.asBang &&
    card.name === CARD_NAMES.MISSED &&
    player.character?.id === 'calamity_janet'
      ? CARD_NAMES.BANG
      : card.name;

  if (effectiveName === CARD_NAMES.MISSED) {
    return { playable: false, reason: 'Missed! chỉ dùng để né đòn ngoài lượt (trừ Calamity Janet đánh như Bang!).' };
  }

  if (effectiveName === CARD_NAMES.BANG) {
    if (player.bangsPlayedThisTurn >= 1 && !hasUnlimitedBang(player)) {
      return { playable: false, reason: 'Mỗi lượt chỉ được bắn 1 lá Bang! (trừ Volcanic / Willy the Kid).' };
    }
    const targets = getValidTargetsForCard(state, playerId, card, options);
    if (targets.length === 0) {
      return { playable: false, reason: 'Không có mục tiêu nào trong tầm bắn.' };
    }
    return { playable: true, targets };
  }

  if (effectiveName === CARD_NAMES.PANIC) {
    const targets = getValidTargetsForCard(state, playerId, card, options);
    if (targets.length === 0) {
      return { playable: false, reason: 'Không có người chơi có bài ở khoảng cách 1.' };
    }
    return { playable: true, targets };
  }

  if (effectiveName === CARD_NAMES.CAT_BALOU) {
    const targets = getValidTargetsForCard(state, playerId, card, options);
    if (targets.length === 0) {
      return { playable: false, reason: 'Không có đối thủ nào có bài để phá.' };
    }
    return { playable: true, targets };
  }

  if (effectiveName === CARD_NAMES.DUEL) {
    const targets = getValidTargetsForCard(state, playerId, card, options);
    if (targets.length === 0) {
      return { playable: false, reason: 'Không có mục tiêu để thách đấu.' };
    }
    return { playable: true, targets };
  }

  if (effectiveName === CARD_NAMES.JAIL) {
    const targets = getValidTargetsForCard(state, playerId, card, options);
    if (targets.length === 0) {
      return { playable: false, reason: 'Không có mục tiêu hợp lệ để bỏ tù (không thể nhắm Sheriff hoặc người đã có Jail).' };
    }
    return { playable: true, targets };
  }

  if (card.type === 'blue' && card.subType === 'weapon') {
    if (player.weapon?.name === card.name) {
      return { playable: false, reason: `Bạn đã trang bị ${card.name} rồi.` };
    }
    return { playable: true, targets: [] };
  }

  if (card.type === 'blue' && card.subType === 'equipment' && card.name !== CARD_NAMES.JAIL) {
    if (hasEquipment(player, card.name)) {
      return { playable: false, reason: `Không thể đặt 2 lá ${card.name} trùng tên trước mặt.` };
    }
    return { playable: true, targets: [] };
  }

  // Beer, Stagecoach, Wells Fargo, General Store, Indians!, Gatling, Saloon
  return { playable: true, targets: [] };
}

/**
 * Return list of valid target player IDs for targetable cards.
 */
export function getValidTargetsForCard(state, playerId, card, options = {}) {
  const player = getPlayerById(state.players, playerId);
  if (!player || !player.isAlive) return [];
  const aliveOthers = getAlivePlayers(state.players).filter((p) => p.id !== playerId);

  const effectiveName =
    options.asBang &&
    card.name === CARD_NAMES.MISSED &&
    player.character?.id === 'calamity_janet'
      ? CARD_NAMES.BANG
      : card.name;

  switch (effectiveName) {
    case CARD_NAMES.BANG: {
      const range = getWeaponRange(player);
      return aliveOthers
        .filter((other) => getEffectiveDistance(state.players, playerId, other.id) <= range)
        .map((p) => p.id);
    }
    case CARD_NAMES.PANIC: {
      return aliveOthers
        .filter(
          (other) =>
            getEffectiveDistance(state.players, playerId, other.id) <= 1 &&
            getTotalCardsOnPlayer(other) > 0
        )
        .map((p) => p.id);
    }
    case CARD_NAMES.CAT_BALOU: {
      return aliveOthers
        .filter((other) => getTotalCardsOnPlayer(other) > 0)
        .map((p) => p.id);
    }
    case CARD_NAMES.DUEL: {
      return aliveOthers.map((p) => p.id);
    }
    case CARD_NAMES.JAIL: {
      return aliveOthers
        .filter(
          (other) =>
            other.role !== ROLES.SHERIFF &&
            !hasEquipment(other, CARD_NAMES.JAIL)
        )
        .map((p) => p.id);
    }
    default:
      return [];
  }
}

export function getNextAlivePlayerId(players, fromPlayerId) {
  const idx = players.findIndex((p) => p.id === fromPlayerId);
  if (idx === -1) return null;
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(idx + offset) % players.length];
    if (candidate.isAlive) return candidate.id;
  }
  return null;
}

export function getClockwiseAlivePlayersStartingFrom(players, startPlayerId) {
  const startIdx = players.findIndex((p) => p.id === startPlayerId);
  if (startIdx === -1) return [];
  const result = [];
  for (let offset = 0; offset < players.length; offset++) {
    const p = players[(startIdx + offset) % players.length];
    if (p.isAlive) result.push(p);
  }
  return result;
}
