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
import { createDeck } from '../src/engine/deck.js';
import {
  canPlayCardInPlayPhase,
  getEffectiveDistance,
  getWeaponRange,
} from '../src/engine/distance.js';
import { createGame, dispatchAction } from '../src/engine/engine.js';
import { sanitizeStateForPlayer } from '../src/engine/view.js';

function makeCard(id, name, suit = SUITS.HEARTS, rank = 'A') {
  const isBlue = [
    CARD_NAMES.VOLCANIC,
    CARD_NAMES.SCHOFIELD,
    CARD_NAMES.REMINGTON,
    CARD_NAMES.REV_CARABINE,
    CARD_NAMES.WINCHESTER,
    CARD_NAMES.BARREL,
    CARD_NAMES.MUSTANG,
    CARD_NAMES.SCOPE,
    CARD_NAMES.JAIL,
    CARD_NAMES.DYNAMITE,
  ].includes(name);
  const ranges = {
    [CARD_NAMES.VOLCANIC]: 1,
    [CARD_NAMES.SCHOFIELD]: 2,
    [CARD_NAMES.REMINGTON]: 3,
    [CARD_NAMES.REV_CARABINE]: 4,
    [CARD_NAMES.WINCHESTER]: 5,
  };
  const subType = ranges[name] ? 'weapon' : isBlue ? 'equipment' : 'action';
  return {
    id,
    name,
    type: isBlue ? 'blue' : 'brown',
    subType,
    suit,
    rank,
    ...(ranges[name] ? { range: ranges[name] } : {}),
  };
}

function getChar(id) {
  return CHARACTERS.find((c) => c.id === id);
}

test('Deck contains exact 80 cards across 22 types with required fields', () => {
  const deck = createDeck();
  assert.equal(deck.length, 80);

  const counts = {};
  const ids = new Set();
  for (const card of deck) {
    assert.ok(card.id);
    assert.ok(!ids.has(card.id), `Duplicate card id: ${card.id}`);
    ids.add(card.id);
    assert.ok(['brown', 'blue'].includes(card.type));
    assert.ok(['weapon', 'equipment', 'action'].includes(card.subType));
    assert.ok(Object.values(SUITS).includes(card.suit));
    assert.ok(card.rank);
    counts[card.name] = (counts[card.name] || 0) + 1;
  }

  assert.equal(Object.keys(counts).length, 22);
  assert.equal(counts[CARD_NAMES.BANG], 25);
  assert.equal(counts[CARD_NAMES.MISSED], 12);
  assert.equal(counts[CARD_NAMES.BEER], 6);
  assert.equal(counts[CARD_NAMES.PANIC], 4);
  assert.equal(counts[CARD_NAMES.CAT_BALOU], 4);
  assert.equal(counts[CARD_NAMES.DUEL], 3);
  assert.equal(counts[CARD_NAMES.INDIANS], 2);
  assert.equal(counts[CARD_NAMES.GENERAL_STORE], 2);
  assert.equal(counts[CARD_NAMES.STAGECOACH], 2);
  assert.equal(counts[CARD_NAMES.GATLING], 1);
  assert.equal(counts[CARD_NAMES.SALOON], 1);
  assert.equal(counts[CARD_NAMES.WELLS_FARGO], 1);
  assert.equal(counts[CARD_NAMES.VOLCANIC], 2);
  assert.equal(counts[CARD_NAMES.SCHOFIELD], 3);
  assert.equal(counts[CARD_NAMES.REMINGTON], 1);
  assert.equal(counts[CARD_NAMES.REV_CARABINE], 1);
  assert.equal(counts[CARD_NAMES.WINCHESTER], 1);
  assert.equal(counts[CARD_NAMES.BARREL], 2);
  assert.equal(counts[CARD_NAMES.MUSTANG], 2);
  assert.equal(counts[CARD_NAMES.SCOPE], 1);
  assert.equal(counts[CARD_NAMES.JAIL], 3);
  assert.equal(counts[CARD_NAMES.DYNAMITE], 1);
});

test('Role distributions, Sheriff +1 HP, first turn, and starting hands for 4-7 players', () => {
  const expected = {
    4: { Sheriff: 1, Outlaw: 2, Deputy: 0, Renegade: 1 },
    5: { Sheriff: 1, Outlaw: 2, Deputy: 1, Renegade: 1 },
    6: { Sheriff: 1, Outlaw: 3, Deputy: 1, Renegade: 1 },
    7: { Sheriff: 1, Outlaw: 3, Deputy: 2, Renegade: 1 },
  };

  for (const count of [4, 5, 6, 7]) {
    const { state } = createGame({ playerCount: count, allBots: true, seed: 100 + count });
    assert.equal(state.players.length, count);

    const roleCount = { Sheriff: 0, Outlaw: 0, Deputy: 0, Renegade: 0 };
    for (const p of state.players) {
      roleCount[p.role] += 1;
      if (p.role === ROLES.SHERIFF) {
        assert.equal(p.maxHp, p.character.hp + 1);
        assert.equal(state.currentTurnPlayerId, p.id);
      } else {
        assert.equal(p.maxHp, p.character.hp);
      }
      // Sheriff already drew 2 cards in turn 1 unless Kit/Jesse/Pedro paused in DRAW
      if (p.id !== state.currentTurnPlayerId) {
        assert.equal(p.hand.length, p.hp);
      }
    }
    assert.deepEqual(roleCount, expected[count]);
  }
});

test('Distance formula with alive-only ring, Mustang, Scope, Paul Regret, Rose Doolan', () => {
  const { state } = createGame({ playerCount: 5, allBots: true, seed: 42 });
  // Normalize characters so abilities don't interfere unexpectedly
  state.players.forEach((p, idx) => {
    p.character = getChar('bart_cassidy');
    p.equipment = [];
    p.weapon = null;
    p.isAlive = true;
    p.id = `p_${idx + 1}`;
  });

  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_2'), 1);
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_3'), 2);
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_4'), 2);
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_5'), 1);

  // Eliminate p_2 -> distance from p_1 to p_3 shrinks to 1!
  state.players[1].isAlive = false;
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_3'), 1);

  // Equip Mustang on p_3 -> +1 defense
  state.players[2].equipment.push(makeCard('m1', CARD_NAMES.MUSTANG));
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_3'), 2);

  // Make p_3 Paul Regret as well -> +2 defense total!
  state.players[2].character = getChar('paul_regret');
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_3'), 3);

  // Equip Scope on p_1 and make p_1 Rose Doolan -> -2 offense! 1 + 2 - 2 = 1
  state.players[0].character = getChar('rose_doolan');
  state.players[0].equipment.push(makeCard('s1', CARD_NAMES.SCOPE));
  assert.equal(getEffectiveDistance(state.players, 'p_1', 'p_3'), 1);
});

test('Slab the Killer requires 2 Missed!, Barrel + Missed! combination, and Jourdonnais + Barrel stack', () => {
  const { state } = createGame({ playerCount: 4, allBots: true, seed: 77 });
  const p1 = state.players[0];
  const p2 = state.players[1];
  state.currentTurnPlayerId = p1.id;
  state.phase = PHASES.PLAY;
  state.pending = null;

  p1.character = getChar('slab_the_killer');
  p1.hand = [makeCard('b1', CARD_NAMES.BANG, SUITS.HEARTS, 'A')];
  p1.bangsPlayedThisTurn = 0;

  p2.character = getChar('jourdonnais');
  p2.hp = 4;
  p2.maxHp = 4;
  p2.equipment = [makeCard('bar1', CARD_NAMES.BARREL, SUITS.SPADES, 'Q')];
  p2.hand = [makeCard('m1', CARD_NAMES.MISSED, SUITS.CLUBS, 'K')];

  // Top 2 deck cards: first is Spades (miss), second is Hearts (Jourdonnais + Barrel -> 1 block!)
  state.deck = [
    makeCard('d1', CARD_NAMES.BANG, SUITS.CLUBS, '2'),
    makeCard('d2', CARD_NAMES.BEER, SUITS.HEARTS, '6'),
  ];

  let res = dispatchAction(state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: p1.id,
    payload: { cardId: 'b1', targetId: p2.id },
  });
  assert.equal(res.error, undefined);
  // 1 Barrel blocked 1, so only 1 Missed! still needed!
  assert.equal(res.state.pending.type, PENDING_TYPES.DEFEND_BANG);
  assert.equal(res.state.pending.neededMissed, 1);

  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: p2.id,
    payload: { cardId: 'm1' },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.state.phase, PHASES.PLAY);
  assert.equal(res.state.players[1].hp, 4);
});

test('Beer auto-saves from lethal damage when >2 alive, but is void at 2 alive players', () => {
  const { state } = createGame({ playerCount: 4, allBots: true, seed: 55 });
  const p1 = state.players[0];
  const p2 = state.players[1];
  state.currentTurnPlayerId = p1.id;
  state.phase = PHASES.PLAY;
  state.pending = null;

  p1.character = getChar('bart_cassidy');
  p1.hand = [makeCard('b1', CARD_NAMES.BANG), makeCard('b2', CARD_NAMES.BANG)];
  p1.bangsPlayedThisTurn = 0;
  p1.weapon = makeCard('v1', CARD_NAMES.VOLCANIC);

  p2.character = getChar('willy_the_kid');
  p2.hp = 1;
  p2.equipment = [];
  p2.hand = [makeCard('beer1', CARD_NAMES.BEER), makeCard('beer2', CARD_NAMES.BEER)];

  // 4 players alive -> Beer1 auto-saves p2 at 1 HP!
  let res = dispatchAction(state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: p1.id,
    payload: { cardId: 'b1', targetId: p2.id },
  });
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: p2.id,
    payload: { cardId: null },
  });
  assert.equal(res.state.players[1].isAlive, true);
  assert.equal(res.state.players[1].hp, 1);
  assert.equal(res.state.players[1].hand.length, 1);

  // Now eliminate p3 and p4 so only 2 players remain alive
  res.state.players[2].isAlive = false;
  res.state.players[2].hp = 0;
  res.state.players[3].isAlive = false;
  res.state.players[3].hp = 0;

  // At 2 alive players, p2's remaining Beer CANNOT auto-save!
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: p1.id,
    payload: { cardId: 'b2', targetId: p2.id },
  });
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: p2.id,
    payload: { cardId: null },
  });
  assert.equal(res.state.players[1].isAlive, false);
  assert.equal(res.state.players[1].hp, 0);
});

test('Dynamite checked before Jail; 2-9 Spades explodes for 3 damage; Jail discards on any result', () => {
  const { state } = createGame({ playerCount: 4, allBots: true, seed: 88 });
  const p1 = state.players[0];
  const p2 = state.players[1];
  p1.role = ROLES.SHERIFF;
  p1.character = getChar('willy_the_kid');
  p2.character = getChar('bart_cassidy');
  p2.role = ROLES.OUTLAW;
  state.players[2].role = ROLES.OUTLAW;
  state.players[3].role = ROLES.RENEGADE;

  p2.hp = 4;
  p2.maxHp = 4;
  p2.hand = [];
  p2.equipment = [
    makeCard('dyn1', CARD_NAMES.DYNAMITE, SUITS.HEARTS, '2'),
    makeCard('jail1', CARD_NAMES.JAIL, SUITS.SPADES, 'J'),
  ];

  // Ensure p1 ends turn cleanly into p2's start of turn
  state.currentTurnPlayerId = p1.id;
  state.phase = PHASES.PLAY;
  state.pending = null;
  p1.hand = [];

  // Deck top: 5 Spades (Dynamite explodes for 3 dmg!), next 3: Bart Cassidy draws 3, next: King Hearts (Jail escapes!), next 2: Draw phase
  state.deck = [
    makeCard('chk1', CARD_NAMES.BANG, SUITS.SPADES, '5'),
    makeCard('bc1', CARD_NAMES.BEER, SUITS.CLUBS, '2'),
    makeCard('bc2', CARD_NAMES.BEER, SUITS.CLUBS, '3'),
    makeCard('bc3', CARD_NAMES.BEER, SUITS.CLUBS, '4'),
    makeCard('chk2', CARD_NAMES.BANG, SUITS.HEARTS, 'K'),
    makeCard('d6', CARD_NAMES.BANG),
    makeCard('d7', CARD_NAMES.MISSED),
  ];

  const res = dispatchAction(state, {
    type: ACTION_TYPES.END_TURN,
    playerId: p1.id,
    payload: {},
  });

  assert.equal(res.error, undefined);
  const p2After = res.state.players[1];
  assert.equal(res.state.currentTurnPlayerId, p2.id);
  // Took 3 damage from Dynamite (4 -> 1 HP), Bart Cassidy drew 3 cards, escaped Jail, drew 2 more cards!
  assert.equal(p2After.hp, 1);
  assert.equal(p2After.hand.length, 5);
  assert.equal(p2After.equipment.length, 0);
  assert.equal(res.state.phase, PHASES.PLAY);
});

test('Sheriff killing Deputy incurs full card penalty; killing Outlaw grants 3 cards', () => {
  const { state } = createGame({ playerCount: 5, allBots: true, seed: 123 });
  const sheriff = state.players.find((p) => p.role === ROLES.SHERIFF);
  const deputy = state.players.find((p) => p.role === ROLES.DEPUTY);
  const outlaw = state.players.find((p) => p.role === ROLES.OUTLAW);

  state.currentTurnPlayerId = sheriff.id;
  state.phase = PHASES.PLAY;
  state.pending = null;

  sheriff.character = getChar('willy_the_kid');
  sheriff.weapon = makeCard('w1', CARD_NAMES.WINCHESTER);
  sheriff.equipment = [makeCard('bar1', CARD_NAMES.BARREL)];
  sheriff.hand = [
    makeCard('b1', CARD_NAMES.BANG),
    makeCard('b2', CARD_NAMES.BANG),
    makeCard('extra', CARD_NAMES.BEER),
  ];

  outlaw.character = getChar('paul_regret');
  outlaw.hp = 1;
  outlaw.equipment = [];
  outlaw.hand = [];

  deputy.character = getChar('bart_cassidy');
  deputy.hp = 1;
  deputy.equipment = [];
  deputy.hand = [];

  // 1. Sheriff kills Outlaw -> draws 3 cards!
  let res = dispatchAction(state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: sheriff.id,
    payload: { cardId: 'b1', targetId: outlaw.id },
  });
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: outlaw.id,
    payload: { cardId: null },
  });
  let shAfter = res.state.players.find((p) => p.id === sheriff.id);
  assert.equal(shAfter.hand.length, 5); // 2 left + 3 reward

  // 2. Sheriff kills Deputy -> loses ALL hand, weapon, equipment!
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.PLAY_CARD,
    playerId: sheriff.id,
    payload: { cardId: 'b2', targetId: deputy.id },
  });
  res = dispatchAction(res.state, {
    type: ACTION_TYPES.RESPOND_DEFENSE,
    playerId: deputy.id,
    payload: { cardId: null },
  });
  shAfter = res.state.players.find((p) => p.id === sheriff.id);
  assert.equal(shAfter.hand.length, 0);
  assert.equal(shAfter.weapon, null);
  assert.equal(shAfter.equipment.length, 0);
});

test('Sanitize view hides opponent hands, hidden roles, and deck order', () => {
  const { state } = createGame({ playerCount: 5, allBots: false, seed: 222 });
  const human = state.players[0];
  const view = sanitizeStateForPlayer(state, human.id);

  assert.equal(view.deck, undefined);
  assert.equal(typeof view.deckCount, 'number');

  for (const vp of view.players) {
    if (vp.id === human.id) {
      assert.ok(vp.role !== null);
      assert.equal(vp.hand.length, vp.handCount);
    } else {
      assert.equal(vp.hand.length, 0);
      if (vp.roleRevealed) {
        assert.equal(vp.role, ROLES.SHERIFF);
      } else {
        assert.equal(vp.role, null);
      }
    }
  }
});

test('All 16 characters are distinct and have valid HP', () => {
  assert.equal(CHARACTERS.length, 16);
  const ids = new Set(CHARACTERS.map((c) => c.id));
  assert.equal(ids.size, 16);
  for (const c of CHARACTERS) {
    assert.ok(c.hp === 3 || c.hp === 4);
  }
});

test('Blue card uniqueness prevents equipping duplicate blue cards', () => {
  const { state } = createGame({ playerCount: 4, allBots: true, seed: 303 });
  const p1 = state.players[0];
  state.currentTurnPlayerId = p1.id;
  state.phase = PHASES.PLAY;
  state.pending = null;
  const dupBarrel = makeCard('b_dup', CARD_NAMES.BARREL);
  p1.equipment = [makeCard('b_orig', CARD_NAMES.BARREL)];
  p1.hand = [dupBarrel];

  const check = canPlayCardInPlayPhase(state, p1.id, dupBarrel);
  assert.equal(check.playable, false);
  assert.equal(getWeaponRange(p1), 1);
});

test('createGame accepts seat-ordered playerNames for online rooms and logs them', () => {
  const names = ['An', 'Bình', 'Chi', 'Dũng'];
  const { state } = createGame({ playerCount: 4, allBots: true, playerNames: names, seed: 404 });
  assert.deepEqual(state.players.map((p) => p.name), names);
  const sheriff = state.players.find((p) => p.role === ROLES.SHERIFF);
  assert.ok(state.actionLog[0].text.includes(sheriff.name));
  assert.ok(state.actionLog[0].text.includes(sheriff.character.name));
  // Empty / missing names fall back to generated names instead of blank strings.
  const fallback = createGame({ playerCount: 4, allBots: true, playerNames: ['', null], seed: 405 });
  for (const p of fallback.state.players) {
    assert.ok(p.name && p.name.trim().length > 0);
  }
});
