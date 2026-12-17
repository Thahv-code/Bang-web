/**
 * Deterministic default choices used when a reaction prompt times out (12s).
 * The same mapping mirrors what the reaction modal shows as a safe fallback.
 */
import {
  ACTION_TYPES,
  PENDING_TYPES,
  isDynamiteExplosionCard,
  isHearts,
} from './constants.js';

export function getPendingSignature(pending) {
  if (!pending) return '';
  return JSON.stringify(pending);
}

export function getDefaultPendingAction(pending, playerId) {
  if (!pending || !playerId) return null;

  switch (pending.type) {
    case PENDING_TYPES.DEFEND_BANG:
    case PENDING_TYPES.DEFEND_GATLING:
    case PENDING_TYPES.DEFEND_INDIANS:
    case PENDING_TYPES.DEFEND_DUEL:
      return {
        type: ACTION_TYPES.RESPOND_DEFENSE,
        playerId,
        payload: { cardId: null },
      };

    case PENDING_TYPES.GENERAL_STORE_PICK: {
      const first = pending.pool?.[0];
      if (!first) return null;
      return {
        type: ACTION_TYPES.GENERAL_STORE_CHOOSE,
        playerId,
        payload: { cardId: first.id },
      };
    }

    case PENDING_TYPES.KIT_CARLSON_PICK: {
      const ids = (pending.cards || []).slice(0, 2).map((c) => c.id);
      if (ids.length < 2) return null;
      return {
        type: ACTION_TYPES.KIT_CARLSON_CHOOSE,
        playerId,
        payload: { keepCardIds: ids },
      };
    }

    case PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO: {
      if (pending.mode === 'jesse') {
        return {
          type: ACTION_TYPES.JESSE_CHOOSE_TARGET,
          playerId,
          payload: { targetId: null },
        };
      }
      if (pending.mode === 'pedro') {
        return {
          type: ACTION_TYPES.PEDRO_CHOOSE_SOURCE,
          playerId,
          payload: { useDiscard: false },
        };
      }
      return null;
    }

    case PENDING_TYPES.LUCKY_DUKE_CHECK: {
      const cards = pending.cards || [];
      if (cards.length === 0) return null;
      const isGood =
        pending.reason === 'Dynamite'
          ? (c) => !isDynamiteExplosionCard(c)
          : (c) => isHearts(c);
      const chosen = cards.find(isGood) || cards[0];
      return {
        type: ACTION_TYPES.LUCKY_DUKE_CHOOSE,
        playerId,
        payload: { chosenCardId: chosen.id },
      };
    }

    case PENDING_TYPES.PICK_TARGET_CARD: {
      if (pending.allowHand) {
        return {
          type: ACTION_TYPES.CHOOSE_TARGET_CARD,
          playerId,
          payload: { selectionType: 'hand' },
        };
      }
      const first = pending.visibleCards?.[0];
      if (!first) return null;
      return {
        type: ACTION_TYPES.CHOOSE_TARGET_CARD,
        playerId,
        payload: { selectionType: 'equipment', cardId: first.id },
      };
    }

    default:
      return null;
  }
}
