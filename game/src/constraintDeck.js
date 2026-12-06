// CHAINBREAKER constraint deck: the escalating stack of rule cards.
// One card opens the duel, a new card joins every two exchanges, and a
// fourth draw expires the oldest card so at most three rules bind play.

import { LEXICON_WORDS } from "./lexicon.js";
import { isBonusCard, wordSatisfiesCard } from "./chainRules.js";

// Letters a banned-letter card may name (common enough to matter).
export const BANNABLE_LETTERS = ["E", "A", "S", "R", "T", "O", "I", "N"];

// Letters a must-contain card may name (common enough to stay playable).
export const CONTAINABLE_LETTERS = ["A", "E", "R", "S", "T", "L", "N", "O", "I", "C"];

// Card kinds in deck order; the seeded shuffle decides draw order.
export const DECK_KINDS = [
  "minLength", "bannedLetter", "mustContain", "endVowel",
  "doubleLetter", "longBonus", "distinctBonus", "minLength", "bannedLetter"
];

// Builds one card of the given kind, choosing letters with the seeded rng.
export function makeConstraintCard(kind, rng, activeCards) {
  if (kind === "minLength") {
    const hasMinFive = activeCards.some((c) => c.kind === "minLength" && c.length === 5);
    return { kind: "minLength", length: hasMinFive ? 6 : (rng() < 0.6 ? 5 : 6) };
  }
  if (kind === "bannedLetter") {
    const banned = new Set(activeCards.filter((c) => c.kind === "bannedLetter").map((c) => c.letter));
    const contained = new Set(activeCards.filter((c) => c.kind === "mustContain").map((c) => c.letter));
    const pool = BANNABLE_LETTERS.filter((l) => !banned.has(l) && !contained.has(l));
    return { kind: "bannedLetter", letter: pool[Math.floor(rng() * pool.length)] || "E" };
  }
  if (kind === "mustContain") {
    const banned = new Set(activeCards.filter((c) => c.kind === "bannedLetter").map((c) => c.letter));
    const pool = CONTAINABLE_LETTERS.filter((l) => !banned.has(l));
    return { kind: "mustContain", letter: pool[Math.floor(rng() * pool.length)] || "A" };
  }
  if (kind === "endVowel") return { kind: "endVowel" };
  if (kind === "doubleLetter") return { kind: "doubleLetter" };
  if (kind === "distinctBonus") return { kind: "distinctBonus" };
  return { kind: "longBonus" };
}

// Counts lexicon words satisfying every blocking card, capped for speed.
export function countSatisfyingWords(cards, cap) {
  const blocking = cards.filter((c) => !isBonusCard(c));
  let count = 0;
  for (const word of LEXICON_WORDS) {
    let ok = true;
    for (const card of blocking) {
      if (!wordSatisfiesCard(word, card)) { ok = false; break; }
    }
    if (ok) {
      count++;
      if (count >= cap) return count;
    }
  }
  return count;
}

// True when a card stack still leaves a healthy pool of playable words.
export function cardStackIsPlayable(cards) {
  return countSatisfyingWords(cards, 120) >= 120;
}

// A shuffled deck for one duel; draws skip unplayable stacks deterministically.
export function createConstraintDeck(rng) {
  const kinds = [...DECK_KINDS];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const held = kinds[i];
    kinds[i] = kinds[j];
    kinds[j] = held;
  }
  return { kinds: kinds, nextIndex: 0, rng: rng };
}

// Draws the next playable card for the active stack.
export function drawConstraintCard(deck, activeCards) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const kind = deck.kinds[deck.nextIndex % deck.kinds.length];
    deck.nextIndex++;
    const card = makeConstraintCard(kind, deck.rng, activeCards);
    const duplicate = activeCards.some((c) =>
      c.kind === card.kind &&
      (c.letter || "") === (card.letter || "") &&
      (c.length || 0) === (card.length || 0));
    if (duplicate) continue;
    const trialStack = [...activeCards, card];
    const trimmed = trialStack.length > 3 ? trialStack.slice(trialStack.length - 3) : trialStack;
    if (cardStackIsPlayable(trimmed)) return card;
  }
  return { kind: "longBonus" };
}

// Applies a drawn card: appends it and expires the oldest beyond three.
export function applyConstraintDraw(activeCards, card) {
  const next = [...activeCards, card];
  const expired = next.length > 3 ? next.shift() : null;
  return { activeCards: next, expiredCard: expired };
}

// Opening card for a fresh duel (seeded, always playable alone).
export function openingConstraintCard(rng) {
  const openers = [
    { kind: "minLength", length: 5 },
    { kind: "minLength", length: 5 },
    { kind: "bannedLetter", letter: "E" },
    { kind: "mustContain", letter: "A" },
    { kind: "longBonus" }
  ];
  return openers[Math.floor(rng() * openers.length)];
}
