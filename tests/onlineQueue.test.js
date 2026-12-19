import test from 'node:test';
import assert from 'node:assert/strict';

import {
  collectFreshInboxItems,
  createQueueItem,
  pruneAckedItems,
} from '../src/online/actionQueue.js';
import {
  isJoinGraceActive,
  isNativeBot,
  isPresenceEntryOnline,
  isPresenceStale,
  pickNextHostId,
  renameSeatToBot,
} from '../src/online/presence.js';

test('presence entries are authoritative while the RTDB node exists', () => {
  assert.equal(isPresenceEntryOnline(null), false);
  assert.equal(isPresenceEntryOnline(undefined), false);
  assert.equal(isPresenceEntryOnline({ online: true }), true);
  assert.equal(isPresenceEntryOnline({ clientId: 'p1' }), true);
  assert.equal(isPresenceEntryOnline({ online: false }), false);
});

test('join grace only covers a recent seat join timestamp', () => {
  const now = 100000;
  assert.equal(isJoinGraceActive(now - 5000, now), true);
  assert.equal(isJoinGraceActive(now - 20000, now), false);
  assert.equal(isJoinGraceActive(0, now), false);
  assert.equal(isPresenceStale(now - 20000, now), true);
});

test('queue item ids are stable per client sequence and prune by ack cursor', () => {
  const a = createQueueItem('p1', 1, { type: 'CHAT', text: 'hi' }, 10);
  const b = createQueueItem('p1', 2, { type: 'PLAYER_ACTION' }, 11);
  assert.equal(a.id, 'p1_1');
  assert.equal(a.clientId, 'p1');
  assert.equal(a.seq, 1);
  assert.equal(a.text, 'hi');
  assert.equal(a.clientTs, 10);

  const pending = pruneAckedItems([a, b], 1);
  assert.deepEqual(pending.map((item) => item.id), ['p1_2']);
  assert.deepEqual(pruneAckedItems([a, b], 2), []);
  assert.deepEqual(pruneAckedItems([a, b], 0), [a, b]);
});

test('inbox collector filters acked/processed items and keeps jobs ordered', () => {
  const itemsA = [
    { id: 'pa_1', seq: 1, clientId: 'pa', type: 'CHAT', text: 'old', clientTs: 1 },
    { id: 'pa_2', seq: 2, clientId: 'pa', type: 'PLAYER_ACTION', clientTs: 30 },
  ];
  const itemsB = [
    { id: 'pb_1', seq: 1, clientId: 'pb', type: 'CHAT', text: 'new', clientTs: 20 },
  ];
  const docs = [
    { id: 'pa', data: { clientId: 'pa', items: itemsA } },
    { id: 'pb', data: { clientId: 'pb', items: itemsB } },
    { id: 'legacy1', data: { type: 'CHAT', clientId: 'pc', clientTs: 25 } },
  ];
  const fresh = collectFreshInboxItems(docs, { pa: 1 }, new Set(['legacy1']));
  assert.deepEqual(fresh.map((entry) => entry.id), ['pb_1', 'pa_2']);
  assert.equal(fresh[0].data.text, 'new');
  assert.equal(fresh[1].data.type, 'PLAYER_ACTION');
});

test('legacy action docs are still collected and marked for cleanup', () => {
  const fresh = collectFreshInboxItems(
    [{ id: 'legacy1', data: { type: 'JOIN_ROOM', clientId: 'pc', clientTs: 5 } }],
    {},
    new Set()
  );
  assert.equal(fresh.length, 1);
  assert.equal(fresh[0].legacy, true);
  assert.equal(fresh[0].docId, 'legacy1');
  assert.equal(fresh[0].clientId, 'pc');
});

test('pickNextHostId skips native bots and the leaving host', () => {
  const members = [
    { clientId: 'p_host', isBot: false },
    { clientId: 'bot_abc123', isBot: true },
    { clientId: 'p_guest2', isBot: true, autoBot: true },
    { clientId: 'p_guest3', isBot: false },
  ];
  assert.equal(pickNextHostId(members, 'p_host'), 'p_guest3');
  assert.equal(pickNextHostId(members.slice(0, 3), 'p_host'), '');
  assert.equal(isNativeBot(members[1]), true);
  assert.equal(isNativeBot(members[2]), false);
});

test('renameSeatToBot toggles the bot prefix and human flag consistently', () => {
  const state = {
    players: [{ id: 'p0', name: 'Cao Bồi', isHuman: true }],
  };
  const seatMap = { p0: 'client_1' };
  assert.equal(renameSeatToBot(state, seatMap, 'client_1', true), true);
  assert.equal(state.players[0].name, '[Bot] Cao Bồi');
  assert.equal(state.players[0].isHuman, false);
  assert.equal(renameSeatToBot(state, seatMap, 'client_1', false), true);
  assert.equal(state.players[0].name, 'Cao Bồi');
  assert.equal(state.players[0].isHuman, true);
});
