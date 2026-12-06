// CHAINBREAKER duel state: exchanges, hearts, streaks, and turn flow.
// Live play, the demo autopilot, and staged screenshots all advance the
// duel through these functions so every visible score is rule-earned.

import { SEED_WORDS, endsInTrapLetter } from "./lexicon.js";
import {
  CHAINBREAK_BONUS, HINT_COST, gradeForResult, isChainbreakAnswer,
  legalAnswers, scoreWord, validateSubmission
} from "./chainRules.js";
import {
  applyConstraintDraw, createConstraintDeck, drawConstraintCard,
  openingConstraintCard
} from "./constraintDeck.js";
import { chooseHintWord, chooseWardenWord, wardenLineFor } from "./wardenBrain.js";
import { createFuse, tickFuse } from "./pressureFuse.js";

export const MAX_EXCHANGES = 12;
export const STARTING_HEARTS = 3;
export const MAX_HINTS = 3;

// Seeded RNG (mulberry32): same seed replays the same duel.
export function createSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Logs a playtest marker the verification harness listens for.
export function logMarker(marker) {
  try {
    console.log("[chainbreaker] " + marker);
  } catch (error) {
    // Logging must never break play.
  }
}

// Picks a seed word that keeps the active cards playable.
// Staged scenes may queue scripted seeds; live play uses the seeded rng.
export function pickSeedWord(duel, rng) {
  if (duel.stagedSeedQueue && duel.stagedSeedQueue.length > 0) {
    return duel.stagedSeedQueue.shift();
  }
  const pool = SEED_WORDS.filter((word) => !duel.usedWords.has(word));
  const choices = pool.length > 0 ? pool : SEED_WORDS;
  return choices[Math.floor(rng() * choices.length)];
}

// Appends a seed word to the chain and resets the required letter.
export function appendSeedWord(duel, word) {
  duel.chain.push({
    word: word, by: "seed", points: 0, base: 0, multiplier: 1,
    chainbreakBonus: 0, isTrapEnding: endsInTrapLetter(word)
  });
  duel.usedWords.add(word);
  duel.requiredLetter = word[word.length - 1];
  duel.lastSeedWord = word;
}

// Creates a fresh duel ready for the title screen.
export function createDuel(seed) {
  const rng = createSeededRng(seed);
  const duel = {
    seed: seed,
    rng: rng,
    phase: "title",
    chain: [],
    usedWords: new Set(),
    requiredLetter: "R",
    lastSeedWord: "EMBER",
    activeCards: [],
    deck: createConstraintDeck(rng),
    exchange: 1,
    playerScore: 0,
    wardenScore: 0,
    playerHearts: STARTING_HEARTS,
    wardenHearts: STARTING_HEARTS,
    playerStreak: 0,
    wardenStreak: 0,
    bestStreak: 0,
    playerChainbreaks: 0,
    wardenChainbreaks: 0,
    hintsUsed: 0,
    typedWord: "",
    feedback: "",
    feedbackKind: "info",
    hintWord: "",
    hintMessage: "",
    wardenMood: "calm",
    wardenSpeech: wardenLineFor("opening"),
    fuse: createFuse(1),
    thinkingMs: 0,
    flashMs: 0,
    shakeMs: 0,
    scorePops: [],
    enlargedCardIndex: -1,
    paused: false,
    demoMode: false,
    shotMode: "",
    playerWon: false,
    grade: "C",
    margin: 0,
    longestWord: "",
    endReason: ""
  };
  return duel;
}

// Starts the duel proper: opening card, seed word, first player turn.
export function startDuel(duel, forcedOpeningCard, forcedSeedWord) {
  duel.activeCards = [forcedOpeningCard || openingConstraintCard(duel.rng)];
  logMarker("constraint-draw");
  appendSeedWord(duel, forcedSeedWord || pickSeedWord(duel, duel.rng));
  duel.phase = "playerTurn";
  duel.fuse = createFuse(duel.exchange);
  duel.feedback = "Start with " + duel.requiredLetter + ". Beat the fuse.";
  duel.feedbackKind = "info";
  return duel;
}

// Records a score pop that floats up from the newest tile.
export function pushScorePop(duel, text, byPlayer) {
  duel.scorePops.push({ text: text, byPlayer: byPlayer, ageMs: 0 });
  if (duel.scorePops.length > 4) duel.scorePops.shift();
}

// Chainbreak heart loss: hearts and streak reset, chain continues.
// Returns true when the duel ends from this loss.
export function applyChainbreakHeartLoss(duel, loser) {
  if (loser === "player") {
    duel.playerHearts -= 1;
    duel.playerStreak = 0;
    logMarker("player-heart");
    duel.wardenMood = "smug";
    duel.wardenSpeech = wardenLineFor("wardenChainbreak");
  } else {
    duel.wardenHearts -= 1;
    duel.wardenStreak = 0;
    logMarker("warden-heart");
    duel.wardenMood = "stunned";
    duel.wardenSpeech = wardenLineFor("chainbroken");
  }
  duel.shakeMs = 420;
  if (duel.playerHearts <= 0 || duel.wardenHearts <= 0) {
    finishDuel(duel, duel.wardenHearts <= 0 ? "wardenHearts" : "playerHearts");
    return true;
  }
  return false;
}

// Applies heart loss, streak reset, and chain restart for one duelist.
// Returns true when the duel ends from this loss.
export function applyHeartLoss(duel, loser, reason) {
  if (loser === "player") {
    duel.playerHearts -= 1;
    duel.playerStreak = 0;
    logMarker("player-heart");
    duel.wardenMood = "smug";
    duel.wardenSpeech = wardenLineFor(reason === "timeout" ? "playerStuck" : "wardenChainbreak");
    duel.feedback = "HEART LOST - the chain restarts.";
  } else {
    duel.wardenHearts -= 1;
    duel.wardenStreak = 0;
    logMarker("warden-heart");
    duel.wardenMood = "stunned";
    duel.wardenSpeech = wardenLineFor(reason === "chainbreak" ? "chainbroken" : "wardenStuck");
    duel.feedback = "WARDEN HEART LOST - the chain restarts.";
  }
  duel.feedbackKind = "heart";
  duel.shakeMs = 420;
  duel.typedWord = "";
  duel.hintWord = "";
  duel.hintMessage = "";
  if (duel.playerHearts <= 0 || duel.wardenHearts <= 0) {
    finishDuel(duel, duel.wardenHearts <= 0 ? "wardenHearts" : "playerHearts");
    return true;
  }
  appendSeedWord(duel, pickSeedWord(duel, duel.rng));
  return false;
}

// Scores and appends one duelist word, handling chainbreak heart damage.
// Returns { ended } when the duel finished on this word.
export function playWord(duel, word, byPlayer) {
  const previous = duel.chain[duel.chain.length - 1];
  const breaksTrap = isChainbreakAnswer(word, previous) && previous.by !== "seed" &&
    ((byPlayer && previous.by === "warden") || (!byPlayer && previous.by === "player"));
  if (byPlayer) {
    duel.playerStreak += 1;
    duel.bestStreak = Math.max(duel.bestStreak, duel.playerStreak);
  } else {
    duel.wardenStreak += 1;
  }
  const streakAfter = byPlayer ? duel.playerStreak : duel.wardenStreak;
  const scored = scoreWord(word, {
    streakAfter: streakAfter,
    activeCards: duel.activeCards,
    breaksTrap: breaksTrap
  });
  duel.chain.push({
    word: word,
    by: byPlayer ? "player" : "warden",
    points: scored.total,
    base: scored.base,
    multiplier: scored.multiplier,
    chainbreakBonus: scored.chainbreakBonus,
    isTrapEnding: scored.isTrapEnding
  });
  duel.usedWords.add(word);
  duel.requiredLetter = word[word.length - 1];
  if (word.length > duel.longestWord.length) duel.longestWord = word;
  if (byPlayer) {
    duel.playerScore += scored.total;
    pushScorePop(duel, "+" + scored.total, true);
  } else {
    duel.wardenScore += scored.total;
    pushScorePop(duel, "+" + scored.total, false);
  }
  logMarker("word-submit");
  if (scored.isTrapEnding) logMarker("trap");
  if (breaksTrap) {
    logMarker("chainbreak");
    duel.flashMs = 650;
    if (byPlayer) duel.playerChainbreaks += 1;
    else duel.wardenChainbreaks += 1;
    const loser = byPlayer ? "warden" : "player";
    const ended = applyChainbreakHeartLoss(duel, loser);
    return { ended: ended, scored: scored, breaksTrap: true };
  }
  return { ended: false, scored: scored, breaksTrap: false };
}

// Player submission through the real validation path.
export function submitPlayerWord(duel, rawWord) {
  const verdict = validateSubmission(rawWord, duel);
  if (!verdict.ok) {
    duel.feedback = verdict.message;
    duel.feedbackKind = "error";
    duel.shakeMs = Math.max(duel.shakeMs, 180);
    return { ok: false, message: verdict.message };
  }
  const result = playWord(duel, verdict.word, true);
  duel.typedWord = "";
  duel.hintWord = "";
  duel.hintMessage = "";
  if (result.ended) return { ok: true, ended: true, scored: result.scored };
  if (result.breaksTrap) {
    duel.feedbackKind = "chainbreak";
    // Chain continues from the chainbreak word: LEX answers it next.
    duel.phase = "wardenThinking";
    duel.thinkingMs = duel.demoMode ? 260 : 950;
    duel.feedback = "CHAINBREAK! +" + CHAINBREAK_BONUS + " and the Warden reels. LEX must start with " + duel.requiredLetter + ".";
    return { ok: true, ended: false, scored: result.scored };
  }
  duel.feedback = verdict.word + " lands for +" + result.scored.total + ". LEX thinks...";
  duel.feedbackKind = "good";
  duel.wardenMood = result.scored.isTrapEnding ? "stunned" : "calm";
  duel.phase = "wardenThinking";
  duel.thinkingMs = duel.demoMode ? 260 : 950;
  return { ok: true, ended: false, scored: result.scored };
}

// Warden move through the brain; honest heart loss when no word exists.
// Staged scenes may script the Warden word; it still faces legality checks.
export function playWardenTurn(duel, director) {
  let word = null;
  if (duel.stagedWardenWord) {
    const staged = duel.stagedWardenWord;
    duel.stagedWardenWord = "";
    const legal = legalAnswers(duel);
    word = legal.includes(staged) ? staged : null;
    if (!word) return { ended: false, word: "", stagedRejected: staged };
  } else {
    word = chooseWardenWord(duel, duel.rng, director || {});
  }
  if (!word) {
    const ended = applyHeartLoss(duel, "warden", "stuck");
    if (ended) return { ended: true, word: "" };
    duel.exchange += 1;
    afterExchangeBookkeeping(duel, false);
    if (duel.phase !== "end") {
      duel.phase = "playerTurn";
      duel.fuse = createFuse(duel.exchange);
      duel.feedback = "LEX has no word. New seed " + duel.lastSeedWord + " - start with " + duel.requiredLetter + ".";
      duel.feedbackKind = "good";
    }
    return { ended: duel.phase === "end", word: "" };
  }
  const result = playWord(duel, word, false);
  if (result.ended) return { ended: true, word: word, scored: result.scored };
  if (result.breaksTrap) {
    duel.exchange += 1;
    afterExchangeBookkeeping(duel, false);
    if (duel.phase !== "end") {
      duel.phase = "playerTurn";
      duel.fuse = createFuse(duel.exchange);
      duel.feedback = "LEX breaks your trap with " + word + ". Start with " + duel.requiredLetter + ".";
      duel.feedbackKind = "heart";
    }
    return { ended: duel.phase === "end", word: word, scored: result.scored, breaksTrap: true };
  }
  duel.wardenMood = result.scored.isTrapEnding ? "smug" : "calm";
  duel.wardenSpeech = result.scored.isTrapEnding
    ? wardenLineFor("trap")
    : (duel.wardenScore > duel.playerScore ? wardenLineFor("wardenAhead") : wardenLineFor("calm"));
  duel.exchange += 1;
  afterExchangeBookkeeping(duel, false);
  if (duel.phase !== "end") {
    duel.phase = "playerTurn";
    duel.fuse = createFuse(duel.exchange);
    duel.feedback = result.scored.isTrapEnding
      ? "TRAP! " + word + " ends in " + duel.requiredLetter + ". Answer with 6+ to CHAINBREAK."
      : "LEX plays " + word + ". Start with " + duel.requiredLetter + ".";
    duel.feedbackKind = result.scored.isTrapEnding ? "trap" : "info";
  }
  return { ended: duel.phase === "end", word: word, scored: result.scored };
}

// Constraint draws and the 12-exchange finish, run after each exchange.
export function afterExchangeBookkeeping(duel, skipDraw) {
  if (duel.phase === "end") return;
  const completed = duel.exchange - 1;
  if (!skipDraw && completed >= 2 && completed % 2 === 0 && completed < MAX_EXCHANGES) {
    let card = null;
    if (duel.stagedDrawQueue) {
      card = duel.stagedDrawQueue.length > 0 ? duel.stagedDrawQueue.shift() : null;
    } else {
      card = drawConstraintCard(duel.deck, duel.activeCards);
    }
    if (card) {
      const applied = applyConstraintDraw(duel.activeCards, card);
      duel.activeCards = applied.activeCards;
      logMarker("constraint-draw");
    }
  }
  if (duel.exchange > MAX_EXCHANGES) {
    finishDuel(duel, "exchanges");
  }
}

// Fuse timeout: heart loss, chain restart, Warden plays the new seed.
export function handleFuseTimeout(duel) {
  const ended = applyHeartLoss(duel, "player", "timeout");
  if (ended) return { ended: true };
  duel.exchange += 1;
  afterExchangeBookkeeping(duel, false);
  if (duel.phase !== "end") {
    duel.phase = "wardenThinking";
    duel.thinkingMs = duel.demoMode ? 260 : 850;
    duel.feedback = "The fuse burned out. New seed " + duel.lastSeedWord + " - LEX plays first.";
    duel.feedbackKind = "heart";
  }
  return { ended: duel.phase === "end" };
}

// Hint purchase: 25 points for one valid word, at most three hints.
export function requestHint(duel) {
  if (duel.hintsUsed >= MAX_HINTS) {
    duel.hintMessage = "No hints left. Trust the chain.";
    duel.feedback = duel.hintMessage;
    duel.feedbackKind = "error";
    return { ok: false, message: duel.hintMessage };
  }
  const word = chooseHintWord(duel, duel.rng);
  if (!word) {
    duel.hintMessage = "No word exists. The fuse will break the chain.";
    duel.feedback = duel.hintMessage;
    duel.feedbackKind = "error";
    return { ok: false, message: duel.hintMessage };
  }
  duel.hintsUsed += 1;
  duel.playerScore = Math.max(0, duel.playerScore - HINT_COST);
  duel.hintWord = word;
  duel.hintMessage = "Hint: " + word + " (-" + HINT_COST + ")";
  duel.feedback = duel.hintMessage + ". Type it before the fuse dies.";
  duel.feedbackKind = "hint";
  return { ok: true, word: word };
}

// Ends the duel and computes verdict, margin, and grade.
export function finishDuel(duel, reason) {
  duel.phase = "end";
  duel.endReason = reason;
  duel.margin = duel.playerScore - duel.wardenScore;
  duel.playerWon = duel.wardenHearts <= 0 ||
    (duel.playerHearts > 0 && duel.margin > 0);
  if (duel.playerHearts <= 0) duel.playerWon = false;
  duel.grade = gradeForResult(duel.margin, duel.playerChainbreaks, duel.bestStreak, duel.playerWon);
  duel.wardenMood = duel.playerWon ? "stunned" : "smug";
  duel.wardenSpeech = wardenLineFor(duel.playerWon ? "finalLose" : "finalWin");
  logMarker("end-scored");
}

// Advances timers: fuse burn, Warden thinking, flashes, and score pops.
export function tickDuel(duel, deltaMs, director) {
  for (const pop of duel.scorePops) pop.ageMs += deltaMs;
  duel.scorePops = duel.scorePops.filter((pop) => pop.ageMs < 1400);
  if (duel.flashMs > 0) duel.flashMs -= deltaMs;
  if (duel.shakeMs > 0) duel.shakeMs -= deltaMs;
  if (duel.paused || duel.phase === "title" || duel.phase === "end") return;
  if (duel.phase === "playerTurn") {
    if (tickFuse(duel.fuse, deltaMs / 1000)) handleFuseTimeout(duel);
  } else if (duel.phase === "wardenThinking") {
    duel.thinkingMs -= deltaMs;
    if (duel.thinkingMs <= 0) playWardenTurn(duel, director);
  }
}
