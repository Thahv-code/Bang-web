/**
 * View Projection / State Sanitizer
 *
 * Strips hidden information (opponent hands, hidden roles, deck order, private draw choices)
 * so both AI Bots and Multiplayer Clients only ever see legal public + self information.
 */
import { PENDING_TYPES, PHASES, ROLES } from './constants.js';

export function sanitizeStateForPlayer(state, viewerId, options = {}) {
  const { revealAllRoles = false } = options;
  const isGameOver = state.phase === PHASES.GAME_OVER;

  const players = state.players.map((p) => {
    const isSelf = p.id === viewerId;
    const roleVisible =
      isSelf ||
      p.role === ROLES.SHERIFF ||
      !p.isAlive ||
      isGameOver ||
      revealAllRoles;

    return {
      id: p.id,
      name: p.name,
      isHuman: p.isHuman,
      character: p.character,
      hp: p.hp,
      maxHp: p.maxHp,
      weapon: p.weapon,
      equipment: p.equipment,
      isAlive: p.isAlive,
      bangsPlayedThisTurn: p.bangsPlayedThisTurn,
      role: roleVisible ? p.role : null,
      roleRevealed: roleVisible,
      handCount: p.hand.length,
      hand: isSelf || isGameOver ? p.hand : [],
    };
  });

  let pending = state.pending;
  if (pending && pending.playerId !== viewerId) {
    if (
      pending.type === PENDING_TYPES.KIT_CARLSON_PICK ||
      pending.type === PENDING_TYPES.LUCKY_DUKE_CHECK
    ) {
      pending = {
        type: pending.type,
        playerId: pending.playerId,
        reason: pending.reason || null,
        hiddenCount: pending.cards?.length || 0,
      };
    }
  }

  return {
    gameId: state.gameId,
    playerCount: state.playerCount,
    players,
    deckCount: state.deck.length,
    discardCount: state.discardPile.length,
    topDiscard:
      state.discardPile.length > 0
        ? state.discardPile[state.discardPile.length - 1]
        : null,
    recentDiscards: state.discardPile.slice(-8).reverse(),
    currentTurnPlayerId: state.currentTurnPlayerId,
    turnNumber: state.turnNumber,
    phase: state.phase,
    pending,
    lastDrawCheck: state.lastDrawCheck,
    actionLog: state.actionLog,
    winner: state.winner,
    stats: state.stats,
  };
}
