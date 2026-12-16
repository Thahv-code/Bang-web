/**
 * 80-Card Official Base BANG! Deck Generator & Deterministic Shuffle Utilities
 */
import { CARD_META, CARD_NAMES, SUITS } from './constants.js';

const {
  HEARTS,
  DIAMONDS,
  CLUBS,
  SPADES,
} = SUITS;

const {
  BANG,
  MISSED,
  BEER,
  PANIC,
  CAT_BALOU,
  DUEL,
  INDIANS,
  GENERAL_STORE,
  STAGECOACH,
  GATLING,
  SALOON,
  WELLS_FARGO,
  VOLCANIC,
  SCHOFIELD,
  REMINGTON,
  REV_CARABINE,
  WINCHESTER,
  BARREL,
  MUSTANG,
  SCOPE,
  JAIL,
  DYNAMITE,
} = CARD_NAMES;

/**
 * Exact 80-card blueprint (22 card types).
 * Suits and ranks match the authentic BANG! 80-card base deck distribution.
 */
const DECK_BLUEPRINT = [
  // 1. Bang! (25)
  [BANG, SPADES, 'A'],
  [BANG, HEARTS, 'Q'], [BANG, HEARTS, 'K'], [BANG, HEARTS, 'A'],
  [BANG, DIAMONDS, '2'], [BANG, DIAMONDS, '3'], [BANG, DIAMONDS, '4'],
  [BANG, DIAMONDS, '5'], [BANG, DIAMONDS, '6'], [BANG, DIAMONDS, '7'],
  [BANG, DIAMONDS, '8'], [BANG, DIAMONDS, '9'], [BANG, DIAMONDS, '10'],
  [BANG, DIAMONDS, 'J'], [BANG, DIAMONDS, 'Q'], [BANG, DIAMONDS, 'K'],
  [BANG, DIAMONDS, 'A'],
  [BANG, CLUBS, '2'], [BANG, CLUBS, '3'], [BANG, CLUBS, '4'],
  [BANG, CLUBS, '5'], [BANG, CLUBS, '6'], [BANG, CLUBS, '7'],
  [BANG, CLUBS, '8'], [BANG, CLUBS, '9'],

  // 2. Missed! (12)
  [MISSED, CLUBS, '10'], [MISSED, CLUBS, 'J'], [MISSED, CLUBS, 'Q'],
  [MISSED, CLUBS, 'K'], [MISSED, CLUBS, 'A'],
  [MISSED, SPADES, '2'], [MISSED, SPADES, '3'], [MISSED, SPADES, '4'],
  [MISSED, SPADES, '5'], [MISSED, SPADES, '6'], [MISSED, SPADES, '7'],
  [MISSED, SPADES, '8'],

  // 3. Beer (6)
  [BEER, HEARTS, '6'], [BEER, HEARTS, '7'], [BEER, HEARTS, '8'],
  [BEER, HEARTS, '9'], [BEER, HEARTS, '10'], [BEER, HEARTS, 'J'],

  // 4. Panic! (4)
  [PANIC, HEARTS, 'J'], [PANIC, HEARTS, 'Q'], [PANIC, HEARTS, 'A'],
  [PANIC, DIAMONDS, '8'],

  // 5. Cat Balou (4)
  [CAT_BALOU, HEARTS, 'K'], [CAT_BALOU, DIAMONDS, '9'],
  [CAT_BALOU, DIAMONDS, '10'], [CAT_BALOU, DIAMONDS, 'J'],

  // 6. Duel (3)
  [DUEL, DIAMONDS, 'Q'], [DUEL, SPADES, 'J'], [DUEL, CLUBS, '8'],

  // 7. Indians! (2)
  [INDIANS, DIAMONDS, 'K'], [INDIANS, DIAMONDS, 'A'],

  // 8. General Store (2)
  [GENERAL_STORE, CLUBS, '9'], [GENERAL_STORE, SPADES, 'Q'],

  // 9. Stagecoach (2)
  [STAGECOACH, SPADES, '9'], [STAGECOACH, SPADES, '9'],

  // 10. Gatling (1)
  [GATLING, HEARTS, '10'],

  // 11. Saloon (1)
  [SALOON, HEARTS, '5'],

  // 12. Wells Fargo (1)
  [WELLS_FARGO, HEARTS, '3'],

  // 13. Volcanic (2)
  [VOLCANIC, SPADES, '10'], [VOLCANIC, CLUBS, '10'],

  // 14. Schofield (3)
  [SCHOFIELD, CLUBS, 'J'], [SCHOFIELD, CLUBS, 'Q'], [SCHOFIELD, SPADES, 'K'],

  // 15. Remington (1)
  [REMINGTON, CLUBS, 'K'],

  // 16. Rev. Carabine (1)
  [REV_CARABINE, CLUBS, 'A'],

  // 17. Winchester (1)
  [WINCHESTER, SPADES, '8'],

  // 18. Barrel (2)
  [BARREL, SPADES, 'Q'], [BARREL, SPADES, 'K'],

  // 19. Mustang (2)
  [MUSTANG, HEARTS, '8'], [MUSTANG, HEARTS, '9'],

  // 20. Scope (1)
  [SCOPE, SPADES, 'A'],

  // 21. Jail (3)
  [JAIL, SPADES, 'J'], [JAIL, SPADES, '10'], [JAIL, HEARTS, '4'],

  // 22. Dynamite (1)
  [DYNAMITE, HEARTS, '2'],
];

/**
 * Create a seeded pseudo-random generator (Mulberry32).
 */
export function createRng(seed = Date.now()) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Build the complete 80-card deck with all required attributes:
 * id, name, type ('brown'|'blue'), subType ('weapon'|'equipment'|'action'), suit, rank
 */
export function createDeck() {
  return DECK_BLUEPRINT.map(([name, suit, rank], idx) => {
    const meta = CARD_META[name];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return {
      id: `card_${String(idx + 1).padStart(2, '0')}_${slug}`,
      name,
      type: meta.type,
      subType: meta.subType,
      suit,
      rank,
      ...(meta.range ? { range: meta.range } : {}),
    };
  });
}
