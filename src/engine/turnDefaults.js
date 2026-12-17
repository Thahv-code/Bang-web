/**
 * Deterministic actions used when the human turn timer runs out (30s).
 *
 * The engine keeps the turn owner in `DISCARD` phase when the hand is larger
 * than the current HP, so timing out during `PLAY` may need two dispatches:
 *   1. END_TURN  -> engine switches to DISCARD (or advances the turn)
 *   2. DISCARD_CARDS -> discard the excess cards and advance the turn
 */
import { ACTION_TYPES, PHASES } from './constants.js';

/**
 * @param {Object} state authoritative engine state
 * @param {string} playerId active player
 * @returns {Array<Object>} ordered actions to auto-resolve the turn
 */
export function getAutoTurnActions(state, playerId) {
  if (!state || !playerId) return [];
  if (state.phase === PHASES.GAME_OVER || state.pending) return [];

  const player = state.players?.find((p) => p.id === playerId);
  if (!player || !player.isAlive) return [];

  if (state.phase === PHASES.DISCARD) {
    const required = Math.max(0, player.hand.length - player.hp);
    if (required === 0) return [];
    return [
      {
        type: ACTION_TYPES.DISCARD_CARDS,
        playerId,
        payload: { cardIds: player.hand.slice(0, required).map((c) => c.id) },
      },
    ];
  }

  if (state.phase !== PHASES.PLAY) return [];

  const actions = [
    { type: ACTION_TYPES.END_TURN, playerId, payload: {} },
  ];

  // END_TURN only switches to DISCARD; the cards are removed by DISCARD_CARDS.
  const excess = player.hand.length - player.hp;
  if (excess > 0) {
    actions.push({
      type: ACTION_TYPES.DISCARD_CARDS,
      playerId,
      payload: { cardIds: player.hand.slice(0, excess).map((c) => c.id) },
    });
  }

  return actions;
}

export function getTurnSecondsLeft(deadline, now = Date.now()) {
  const value = Number(deadline);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.max(0, Math.ceil((value - now) / 1000));
}
