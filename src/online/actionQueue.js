/**
 * Pure helpers for the per-guest Firestore action inbox. Keeping them free of
 * Firebase imports makes queue ordering, ack pruning and cursor filtering easy
 * to unit test.
 */

export function createQueueItem(clientId, seq, payload = {}, now = Date.now()) {
  return {
    ...payload,
    id: `${clientId}_${seq}`,
    clientId,
    seq,
    clientTs: now,
  };
}

/** Drop items that the host already acknowledged through `actionAcks`. */
export function pruneAckedItems(items = [], ackedSeq = 0) {
  const cursor = Number(ackedSeq) || 0;
  if (!Array.isArray(items)) return [];
  return items.filter((item) => item && Number(item.seq) > cursor);
}

/**
 * Turn inbox snapshot documents into an ordered list of unprocessed actions.
 * New clients store `{ clientId, items: [...] }`; legacy single-action docs
 * are still accepted so a room that straddles a deploy keeps working.
 */
export function collectFreshInboxItems(docs = [], cursors = {}, processed = new Set()) {
  const fresh = [];
  const seenIds = new Set();

  for (const entry of docs || []) {
    if (!entry) continue;
    const docId = entry.id || '';
    const data = entry.data || {};

    if (Array.isArray(data.items)) {
      const clientId = data.clientId || docId;
      const cursor = Number(cursors?.[clientId]) || 0;
      for (const raw of data.items) {
        const seq = Number(raw?.seq) || 0;
        if (!raw || !seq || seq <= cursor) continue;
        const itemId = raw.id || `${clientId}_${seq}`;
        if (processed.has(itemId) || seenIds.has(itemId)) continue;
        seenIds.add(itemId);
        fresh.push({
          id: itemId,
          docId,
          clientId,
          seq,
          legacy: false,
          data: raw,
        });
      }
      continue;
    }

    if (data.type && docId) {
      if (processed.has(docId) || seenIds.has(docId)) continue;
      seenIds.add(docId);
      fresh.push({
        id: docId,
        docId,
        clientId: data.clientId || docId,
        seq: 0,
        legacy: true,
        data,
      });
    }
  }

  fresh.sort((a, b) => {
    const byTime = (Number(a.data?.clientTs) || 0) - (Number(b.data?.clientTs) || 0);
    if (byTime !== 0) return byTime;
    if (a.seq !== b.seq) return a.seq - b.seq;
    return String(a.id).localeCompare(String(b.id));
  });
  return fresh;
}
