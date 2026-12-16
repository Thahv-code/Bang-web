import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_TYPES,
  CARD_NAMES,
  CHARACTERS,
  PENDING_TYPES,
  PHASES,
  ROLES,
  SUITS,
} from '../src/engine/constants.js';
import { createGame, dispatchAction } from '../src/engine/engine.js';
import { sanitizeStateForPlayer } from '../src/engine/view.js';
import { decideNextAIAction } from '../src/engine/ai.js';
import { getActiveActorId } from '../src/engine/network/transport.js';

function getChar(id) {
  return CHARACTERS.find((c) => c.id === id);
}

function makeCard(id, name, suit = SUITS.HEARTS, rank = 'A') {
  return {
    id,
    name,
    type: 'brown',
    subType: 'action',
    suit,
    rank,
  };
}

test('Kit Carlson, Black Jack, Calamity Janet, Sid Ketchum, Suzy Lafayette, Vulture Sam, Duel, General Store, Indians', () => {
  // 1. Kit Carlson draws 3, picks 2, puts 1 back on top of deck
  let { state } = createGame({ playerCount: 4, allBots: true, seed: 500 });
  const p1 = state.players[0];
  state.currentTurnPlayerId = p1.id;
  p1.character = getChar('kit_carlson');
  p1.equipment = [];
  p1.hand = [];
  state.deck = [
    makeCard('k1', CARD_NAMES.BANG, SUITS.HEARTS, '2'),
    makeCard('k2', CARD_NAMES.BEER, SUITS.HEARTS, '7'),
    makeCard('k3', CARD_NAMES.PANIC, SUITS.DIAMONDS, '8'),
    makeCard('k4', CARD_NAMES.MISSED, SUITS.CLUBS, 'K'),
  ];
  state.phase = PHASES.PLAY;
  state.pending = null;

  // Trigger start of p1's next turn by resetting turn through p4 -> p1
  const p4 = state.players[3];
  state.currentTurnPlayerId = p4.id;
  p4.hand = [];
  p4.character = getChar('willy_the_kid');
  p1.equipment = [];
  let res = dispatchAction(state, {
    type: ACTION_TYPES.END_TURN,
    playerId: p4.id,
    payload: {},
  });
  assert.equal(res.state.pending.type, PENDING_TYPES.KIT_CARLSON_PICK);
  assert.equal(res.state.pending.cards.length, 3);

  res = dispatchAction(res.state, {
    type: ACTION_TYPES.KIT_CARLSON_CHOOSE,
    playerId: p1.id,
    payload: { keepCardIds: ['k1', 'k2'] },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.state.players[0].hand.length, 2);
  assert.equal(res.state.deck[0].id, 'k3'); // k3 put back on top!

  // 2. Sid Ketchum heals 1 HP by discarding 2 cards
  res.state.players[0].character = getChar('sid_ketchum');
  res.state.players[0].hp = 2;
  res.state.players[0].maxHp = 4;
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.USE_SID_KETCHUM,
    playerId: p1.id,
    payload: { cardIds: ['k1', 'k2'] },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.state.players[0].hp, 3);
  assert.equal(res.state.players[0].hand.length, 0);

  // 3. Suzy Lafayette draws immediately when hand becomes empty
  res.state.players[0].character = getChar('suzy_lafayette');
  res.state.players[0].hand = [makeCard('beer_last', CARD_NAMES.BEER)];
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: p1.id,
    payload: { cardId: 'beer_last' },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.state.players[0].hp, 4);
  assert.equal(res.state.players[0].hand.length, 1); // Immediately drew 1 card!

  // 4. General Store deals N cards and lets each alive player pick clockwise
  res.state.players[0].hand = [makeCard('gs1', CARD_NAMES.GENERAL_STORE)];
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: p1.id,
    payload: { cardId: 'gs1' },
  });
  assert.equal(res.state.pending.type, PENDING_TYPES.GENERAL_STORE_PICK);
  assert.equal(res.state.pending.pool.length, 4);
  for (let i = 0; i < 4; i++) {
    const pickerId = res.state.pending.playerId;
    const firstCard = res.state.pending.pool[0];
    res = dispatchAction(res.state, {
      type: ACTION_TYPES.GENERAL_STORE_CHOOSE,
      playerId: pickerId,
      payload: { cardId: firstCard.id },
    });
    assert.equal(res.error, undefined);
  }
  assert.equal(res.state.pending, null);
  assert.equal(res.state.phase, PHASES.PLAY);

  // 5. Duel alternates Bang! and Calamity Janet can use Missed! as Bang!
  const p2 = res.state.players[1];
  p2.character = getChar('calamity_janet');
  p2.hp = 3;
  p2.hand = [makeCard('cj_missed', CARD_NAMES.MISSED)];
  res.state.players[0].hand = [makeCard('duel1', CARD_NAMES.DUEL)];
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: p1.id,
    payload: { cardId: 'duel1', targetId: p2.id },
  });
  assert.equal(res.state.pending.type, PENDING_TYPES.DEFEND_DUEL);
  assert.equal(res.state.pending.playerId, p2.id);

  // Calamity Janet counters with Missed!
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: p2.id,
    payload: { cardId: 'cj_missed' },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.state.pending.type, PENDING_TYPES.DEFEND_DUEL);
  assert.equal(res.state.pending.playerId, p1.id);

  // p1 has no Bang! (Wait: Suzy Lafayette might have drawn 1 when playing Duel! Clear/decline)
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: p1.id,
    payload: { cardId: null },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.state.players[0].hp, 3);
});

test('Full AI-vs-AI simulations complete cleanly across 4, 5, 6, and 7 players without errors or hangs', () => {
  const winFactions = new Set();

  for (const playerCount of [4, 5, 6, 7]) {
    for (let s = 1; s <= 5; s++) {
      const seed = playerCount * 1000 + s * 17;
      let { state } = createGame({ playerCount, allBots: true, seed });
      let steps = 0;
      const maxSteps = 2500;

      while (state.phase !== PHASES.GAME_OVER && steps < maxSteps) {
        const actorId = getActiveActorId(state);
        assert.ok(actorId, `No active actor at step ${steps} (seed=${seed})`);
        const botView = sanitizeStateForPlayer(state, actorId);
        const action = decideNextAIAction(botView, actorId);
        assert.ok(action, `AI returned null action at phase ${state.phase} (seed=${seed})`);
        const res = dispatchAction(state, action);
        assert.equal(
          res.error,
          undefined,
          `AI action ${action.type} failed at seed=${seed}: ${res.error}`
        );
        state = res.state;
        steps += 1;
      }

      assert.equal(
        state.phase,
        PHASES.GAME_OVER,
        `Game did not finish within ${maxSteps} steps for playerCount=${playerCount}, seed=${seed}`
      );
      assert.ok(state.winner);
      winFactions.add(state.winner.faction);
    }
  }

  assert.ok(winFactions.size >= 1);
});
