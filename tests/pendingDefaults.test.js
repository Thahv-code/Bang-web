import test from 'node:test';
import assert from 'node:assert/strict';

import { ACTION_TYPES, PENDING_TYPES, SUITS } from '../src/engine/constants.js';
import { getDefaultPendingAction, getPendingSignature } from '../src/engine/pendingDefaults.js';

function card(id, suit = SUITS.HEARTS, rank = 'A') {
  return { id, name: 'Card', suit, rank };
}

test('Default reaction actions cover every pending type and are deterministic', () => {
  const base = { playerId: 'p_1', targetId: 'p_2' };

  const cases = [
    [{ ...base, type: PENDING_TYPES.DEFEND_BANG }, ACTION_TYPES.RESPOND_DEFENSE, { cardId: null }],
    [{ ...base, type: PENDING_TYPES.DEFEND_GATLING }, ACTION_TYPES.RESPOND_DEFENSE, { cardId: null }],
    [{ ...base, type: PENDING_TYPES.DEFEND_INDIANS }, ACTION_TYPES.RESPOND_DEFENSE, { cardId: null }],
    [{ ...base, type: PENDING_TYPES.DEFEND_DUEL }, ACTION_TYPES.RESPOND_DEFENSE, { cardId: null }],
    [
      { ...base, type: PENDING_TYPES.GENERAL_STORE_PICK, pool: [card('c1'), card('c2')] },
      ACTION_TYPES.GENERAL_STORE_CHOOSE,
      { cardId: 'c1' },
    ],
    [
      { ...base, type: PENDING_TYPES.KIT_CARLSON_PICK, cards: [card('k1'), card('k2'), card('k3')] },
      ACTION_TYPES.KIT_CARLSON_CHOOSE,
      { keepCardIds: ['k1', 'k2'] },
    ],
    [
      { ...base, type: PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO, mode: 'jesse' },
      ACTION_TYPES.JESSE_CHOOSE_TARGET,
      { targetId: null },
    ],
    [
      { ...base, type: PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO, mode: 'pedro' },
      ACTION_TYPES.PEDRO_CHOOSE_SOURCE,
      { useDiscard: false },
    ],
    [
      { ...base, type: PENDING_TYPES.PICK_TARGET_CARD, allowHand: true, visibleCards: [card('e1')] },
      ACTION_TYPES.CHOOSE_TARGET_CARD,
      { selectionType: 'hand' },
    ],
    [
      { ...base, type: PENDING_TYPES.PICK_TARGET_CARD, allowHand: false, visibleCards: [card('e1')] },
      ACTION_TYPES.CHOOSE_TARGET_CARD,
      { selectionType: 'equipment', cardId: 'e1' },
    ],
  ];

  for (const [pending, expectedType, expectedPayload] of cases) {
    const action = getDefaultPendingAction(pending, 'p_1');
    assert.ok(action, `Missing default action for ${pending.type}`);
    assert.equal(action.type, expectedType);
    assert.equal(action.playerId, 'p_1');
    assert.deepEqual(action.payload, expectedPayload);
  }

  // Lucky Duke prefers Hearts for Jail / Barrel checks and avoids 2-9 Spades for Dynamite.
  const cards = [card('spade', SUITS.SPADES, '5'), card('heart', SUITS.HEARTS, '3')];
  const jail = getDefaultPendingAction(
    { ...base, type: PENDING_TYPES.LUCKY_DUKE_CHECK, reason: 'Jail', cards },
    'p_1'
  );
  assert.equal(jail.payload.chosenCardId, 'heart');
  const dynamite = getDefaultPendingAction(
    { ...base, type: PENDING_TYPES.LUCKY_DUKE_CHECK, reason: 'Dynamite', cards },
    'p_1'
  );
  assert.equal(dynamite.payload.chosenCardId, 'heart');
});

test('Pending signature changes when the pending request changes', () => {
  const a = { type: PENDING_TYPES.DEFEND_BANG, playerId: 'p_1', attackerId: 'p_2' };
  const b = { ...a, neededMissed: 2 };
  assert.notEqual(getPendingSignature(a), getPendingSignature(b));
  assert.equal(getPendingSignature(a), getPendingSignature({ ...a }));
});
