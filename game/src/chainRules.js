// CHAINBREAKER chain rules: letter values, word scoring, and submission checks.
// Every score in the duel flows through scoreWord so staged scenes, the demo
// autopilot, and live play all share one scoring truth.

import { LEXICON_SET, WORDS_BY_START, endsInTrapLetter } from "./lexicon.js";

// Scrabble-like letter values: vowels and common letters score 1,
// mid letters score 5-8, and the rare J/Q/X/Z score 8-10.
export const LETTER_VALUES = {
  A: 1, B: 6, C: 6, D: 5, E: 1, F: 8, G: 5, H: 8, I: 1, J: 8, K: 8, L: 1,
  M: 6, N: 1, O: 1, P: 6, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 8, W: 8, X: 8,
  Y: 8, Z: 10
};

// Points for breaking a trap with a long answer.
export const CHAINBREAK_BONUS = 50;

// Points a hint costs the player.
export const HINT_COST = 25;

// Long-word bonus granted while the LONG WORD card is active.
export const LONG_WORD_BONUS = 15;

// Distinct-letters bonus granted while the DISTINCT LETTERS card is active.
export const DISTINCT_BONUS = 20;

// Letter value of one uppercase letter, 0 for anything else.
export function letterValue(letter) {
  return LETTER_VALUES[letter] || 0;
}

// Sum of letter values in a word.
export function letterValueSum(word) {
  let total = 0;
  for (const letter of word) total += letterValue(letter);
  return total;
}

// Base points before streak multiplier: letter sum plus length bonus.
export function baseWordPoints(word) {
  return letterValueSum(word) + 2 * Math.max(0, word.length - 4);
}

// Streak multiplier: first answer x1, second in a row x2, third and beyond x3.
export function streakMultiplier(streakCount) {
  if (streakCount >= 3) return 3;
  if (streakCount === 2) return 2;
  return 1;
}

// True when a constraint card is a non-blocking bonus card.
export function isBonusCard(card) {
  return card.kind === "longBonus" || card.kind === "distinctBonus";
}

// True when a word uses every letter at most once.
export function hasDistinctLetters(word) {
  return new Set(word).size === word.length;
}

// True when a word satisfies one constraint card.
export function wordSatisfiesCard(word, card) {
  switch (card.kind) {
    case "minLength":
      return word.length >= card.length;
    case "bannedLetter":
      return !word.includes(card.letter);
    case "mustContain":
      return word.includes(card.letter);
    case "endVowel":
      return "AEIOU".includes(word[word.length - 1]);
    case "doubleLetter":
      return /(.)\1/.test(word);
    case "longBonus":
      return word.length >= 8;
    case "distinctBonus":
      return hasDistinctLetters(word);
    default:
      return true;
  }
}

// Short plain-words label for a card, used in feedback and on the card face.
export function cardShortLabel(card) {
  switch (card.kind) {
    case "minLength":
      return "MIN " + card.length;
    case "bannedLetter":
      return "NO " + card.letter;
    case "mustContain":
      return "HAS " + card.letter;
    case "endVowel":
      return "END VOWEL";
    case "doubleLetter":
      return "DOUBLE";
    case "longBonus":
      return "LONG +15";
    case "distinctBonus":
      return "DISTINCT +20";
    default:
      return "RULE";
  }
}

// Full rule sentence for a card, shown enlarged when the card is clicked.
export function cardRuleText(card) {
  switch (card.kind) {
    case "minLength":
      return "Every word needs at least " + card.length + " letters.";
    case "bannedLetter":
      return "No word may contain the letter " + card.letter + ".";
    case "mustContain":
      return "Every word must contain the letter " + card.letter + ".";
    case "endVowel":
      return "Every word must end in a vowel: A E I O U.";
    case "doubleLetter":
      return "Every word needs a double letter, like LL or EE.";
    case "longBonus":
      return "Words of 8 or more letters earn +15 bonus points.";
    case "distinctBonus":
      return "Words with no repeated letter earn +20 bonus points.";
    default:
      return "Follow the card.";
  }
}

// Full scoring for one played word.
// options: { streakAfter, activeCards, breaksTrap }
export function scoreWord(word, options) {
  const streakAfter = options.streakAfter || 1;
  const activeCards = options.activeCards || [];
  const multiplier = streakMultiplier(streakAfter);
  let bonus = 0;
  for (const card of activeCards) {
    if (card.kind === "longBonus" && word.length >= 8) bonus += LONG_WORD_BONUS;
    if (card.kind === "distinctBonus" && hasDistinctLetters(word)) bonus += DISTINCT_BONUS;
  }
  const base = baseWordPoints(word) + bonus;
  const chainbreak = options.breaksTrap ? CHAINBREAK_BONUS : 0;
  return {
    base: base,
    multiplier: multiplier,
    chainbreakBonus: chainbreak,
    total: base * multiplier + chainbreak,
    isTrapEnding: endsInTrapLetter(word)
  };
}

// Live preview while typing: base, multiplier, and projected total.
export function previewWordScore(word, streakCount, activeCards) {
  if (!word) return { base: 0, multiplier: streakMultiplier(streakCount + 1), total: 0 };
  const scored = scoreWord(word, {
    streakAfter: streakCount + 1,
    activeCards: activeCards,
    breaksTrap: false
  });
  return { base: scored.base, multiplier: scored.multiplier, total: scored.total };
}

// Checks a submission against the chain rule, lexicon, repeats, and cards.
// Returns { ok: true } or { ok: false, message } with specific feedback.
export function validateSubmission(rawWord, duel) {
  const word = (rawWord || "").toUpperCase();
  if (!word) return { ok: false, message: "TYPE A WORD" };
  if (duel.usedWords.has(word)) return { ok: false, message: "ALREADY USED" };
  if (word[0] !== duel.requiredLetter) {
    return { ok: false, message: "MUST START WITH " + duel.requiredLetter };
  }
  if (!LEXICON_SET.has(word)) return { ok: false, message: "NOT IN LEXICON" };
  for (const card of duel.activeCards) {
    if (isBonusCard(card)) continue;
    if (!wordSatisfiesCard(word, card)) {
      return { ok: false, message: "BREAKS: " + cardShortLabel(card) };
    }
  }
  return { ok: true, word: word };
}

// True when a word is a legal answer right now (start letter, cards, unused).
export function isLegalAnswer(word, duel) {
  if (duel.usedWords.has(word)) return false;
  if (word[0] !== duel.requiredLetter) return false;
  for (const card of duel.activeCards) {
    if (isBonusCard(card)) continue;
    if (!wordSatisfiesCard(word, card)) return false;
  }
  return true;
}

// Every legal answer for the current required letter, best base score first.
export function legalAnswers(duel) {
  const candidates = WORDS_BY_START.get(duel.requiredLetter) || [];
  const legal = candidates.filter((word) => isLegalAnswer(word, duel));
  legal.sort((a, b) => baseWordPoints(b) - baseWordPoints(a) || (a < b ? -1 : 1));
  return legal;
}

// True when answering the previous word counts as a chainbreak.
export function isChainbreakAnswer(word, previousEntry) {
  if (!previousEntry) return false;
  if (!previousEntry.isTrapEnding) return false;
  return word.length >= 6;
}

// Grade from final margin, chainbreaks, and best streak.
export function gradeForResult(margin, chainbreaks, bestStreak, playerWon) {
  if (!playerWon) return margin > -80 ? "C" : "D";
  const gradePoints = margin + chainbreaks * 60 + bestStreak * 20;
  if (gradePoints >= 520) return "S";
  if (gradePoints >= 340) return "A";
  if (gradePoints >= 180) return "B";
  return "C";
}
