// CHAINBREAKER Warden brain: LEX picks legal answers by exchange tier.
// Early exchanges use common short words, middle exchanges add traps, and
// late exchanges hunt high-value words and frequent trap endings.

import { TRAP_WORDS, endsInTrapLetter } from "./lexicon.js";
import { baseWordPoints, hasDistinctLetters, isChainbreakAnswer, legalAnswers } from "./chainRules.js";

// Taunt and reaction lines in LEX's voice (plain ASCII for the canvas).
// Moments with several lines rotate through their pool in call order.
export const WARDEN_LINES = {
  opening: ["The chain is mine to guard."],
  calm: [
    "A fair link. Continue.",
    "The chain grows. So does my patience.",
    "Adequate. Barely a ripple."
  ],
  trap: [
    "A trap. Answer THAT.",
    "Mind the last letter, mortal."
  ],
  chainbroken: [
    "Impressive... for a mortal.",
    "That... was not in my ledger."
  ],
  wardenChainbreak: [
    "Your trap? Broken.",
    "Snapped. As expected."
  ],
  wardenStuck: [
    "No word... the chain slips.",
    "Impossible. Recount the letters."
  ],
  playerStuck: ["The fuse eats the weak."],
  wardenAhead: ["The chain tightens around you."],
  playerAhead: ["You dare pull ahead?"],
  finalWin: ["The chain holds. As always."],
  finalLose: ["Broken... by a mortal tongue."]
};

// Rotation counter so repeated moments cycle their pool deterministically.
let wardenLineRotation = 0;

// Picks a line for a duel moment.
export function wardenLineFor(moment) {
  const pool = WARDEN_LINES[moment] || WARDEN_LINES.calm;
  const line = pool[wardenLineRotation % pool.length];
  wardenLineRotation += 1;
  return line;
}

// Trap chance by exchange tier.
export function trapChanceForExchange(exchange) {
  if (exchange <= 4) return 0.12;
  if (exchange <= 8) return 0.32;
  return 0.52;
}

// Preferred word-length window by exchange tier.
export function lengthWindowForExchange(exchange) {
  if (exchange <= 4) return { min: 4, max: 6 };
  if (exchange <= 8) return { min: 5, max: 8 };
  return { min: 6, max: 12 };
}

// Scores a candidate for the Warden: base points plus tier shaping.
export function wardenCandidateScore(word, duel) {
  let score = baseWordPoints(word);
  const window = lengthWindowForExchange(duel.exchange);
  if (word.length >= window.min && word.length <= window.max) score += 6;
  if (duel.exchange >= 9) score += word.length;
  if (TRAP_WORDS.includes(word)) score += 4;
  const distinctCardActive = duel.activeCards.some((card) => card.kind === "distinctBonus");
  if (distinctCardActive && hasDistinctLetters(word)) score += 8;
  return score;
}

// Chooses the Warden's next word, or null when no legal word exists.
// options.demoDirector may force trap play or chainbreak answers for demos.
export function chooseWardenWord(duel, rng, options) {
  const opts = options || {};
  const legal = legalAnswers(duel);
  if (legal.length === 0) return null;
  const previous = duel.chain[duel.chain.length - 1];

  // Answering a player trap: strong Warden play breaks it with 6+ letters.
  const breakers = legal.filter((word) => isChainbreakAnswer(word, previous));
  if (breakers.length > 0 && (opts.forceChainbreak || rng() < 0.75)) {
    breakers.sort((a, b) => wardenCandidateScore(b, duel) - wardenCandidateScore(a, duel));
    const pickWindow = breakers.slice(0, Math.min(4, breakers.length));
    return pickWindow[Math.floor(rng() * pickWindow.length)];
  }

  // Trap play: prefer curated trap words, then any hard ending.
  const wantsTrap = opts.forceTrap || rng() < trapChanceForExchange(duel.exchange);
  if (wantsTrap) {
    const curated = legal.filter((word) => TRAP_WORDS.includes(word));
    const hardEndings = legal.filter((word) => endsInTrapLetter(word));
    const trapPool = curated.length > 0 ? curated : hardEndings;
    if (trapPool.length > 0) {
      trapPool.sort((a, b) => wardenCandidateScore(b, duel) - wardenCandidateScore(a, duel));
      const pickWindow = trapPool.slice(0, Math.min(5, trapPool.length));
      return pickWindow[Math.floor(rng() * pickWindow.length)];
    }
  }

  // Ordinary tier play: seeded pick among the best-shaped candidates.
  const ranked = [...legal].sort(
    (a, b) => wardenCandidateScore(b, duel) - wardenCandidateScore(a, duel) || (a < b ? -1 : 1)
  );
  const windowSize = duel.exchange <= 4 ? 14 : duel.exchange <= 8 ? 9 : 6;
  const pickWindow = ranked.slice(0, Math.min(windowSize, ranked.length));
  return pickWindow[Math.floor(rng() * pickWindow.length)];
}

// Chooses a hint word for the player: a solid legal answer, seeded.
export function chooseHintWord(duel, rng) {
  const legal = legalAnswers(duel);
  if (legal.length === 0) return null;
  const previous = duel.chain[duel.chain.length - 1];
  const breakers = legal.filter((word) => isChainbreakAnswer(word, previous));
  const pool = breakers.length > 0 ? breakers : legal;
  const ranked = [...pool].sort(
    (a, b) => baseWordPoints(b) - baseWordPoints(a) || (a < b ? -1 : 1)
  );
  const pickWindow = ranked.slice(0, Math.min(6, ranked.length));
  return pickWindow[Math.floor(rng() * pickWindow.length)];
}

// Chooses the demo autopilot's word: strong play with scripted drama beats.
export function chooseDemoWord(duel, rng, director) {
  const legal = legalAnswers(duel);
  if (legal.length === 0) return null;
  const previous = duel.chain[duel.chain.length - 1];
  if (director && director.playTrapEnding) {
    const traps = legal.filter((word) => endsInTrapLetter(word));
    if (traps.length > 0) {
      traps.sort((a, b) => baseWordPoints(b) - baseWordPoints(a));
      return traps[Math.floor(rng() * Math.min(4, traps.length))];
    }
  }
  const breakers = legal.filter((word) => isChainbreakAnswer(word, previous));
  if (breakers.length > 0) {
    breakers.sort((a, b) => baseWordPoints(b) - baseWordPoints(a));
    return breakers[0];
  }
  const ranked = [...legal].sort(
    (a, b) => baseWordPoints(b) - baseWordPoints(a) || (a < b ? -1 : 1)
  );
  const pickWindow = ranked.slice(0, Math.min(5, ranked.length));
  return pickWindow[Math.floor(rng() * pickWindow.length)];
}
