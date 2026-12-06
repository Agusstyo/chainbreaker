// CHAINBREAKER demo pilot and screenshot staging.
// The demo autopilot answers through the real submission path with seeded
// picks. Screenshot scenes play scripted exchanges through the real rules
// (validation, scoring, hearts, streaks) so every visible number is earned.

import { endsInTrapLetter } from "./lexicon.js";
import { legalAnswers } from "./chainRules.js";
import {
  appendSeedWord, createDuel, finishDuel, logMarker, playWardenTurn,
  startDuel, submitPlayerWord
} from "./gameState.js";
import { stageFuseFraction } from "./pressureFuse.js";

// Demo director flags per exchange: scripted drama beats for the markers.
export function demoDirectorFor(duel) {
  return {
    playTrapEnding: duel.exchange === 4,
    forceTrap: duel.exchange === 5 || duel.exchange === 8,
    forceChainbreak: true,
    burnFuse: duel.exchange === 10
  };
}

// True when the demo autopilot should answer now.
export function demoShouldAnswer(duel, waitedMs) {
  return duel.demoMode && duel.phase === "playerTurn" && waitedMs >= 350;
}

// Forces the active card stack for a staged scene and logs the draw.
export function stageCards(duel, cards) {
  duel.activeCards = cards.map((card) => ({ ...card }));
  logMarker("constraint-draw");
}

// Plays one scripted exchange: player word, then scripted Warden word.
// Either word may be empty when a chainbreak restart reshapes the turn.
export function stageExchange(duel, playerWord, wardenWord) {
  if (playerWord) {
    const verdict = submitPlayerWord(duel, playerWord);
    if (!verdict.ok) throw new Error("staged player word rejected: " + playerWord + " (" + verdict.message + ")");
  }
  if (wardenWord) {
    if (duel.phase !== "wardenThinking") {
      throw new Error("staged warden word out of turn: " + wardenWord + " in phase " + duel.phase);
    }
    duel.stagedWardenWord = wardenWord;
    const result = playWardenTurn(duel, {});
    if (!result.word) throw new Error("staged warden word failed: " + wardenWord);
  }
}

// Plays a scripted Warden-only move (after a restart the Warden leads).
export function stageWardenMove(duel, wardenWord) {
  if (duel.phase !== "wardenThinking") {
    throw new Error("staged warden move out of turn: " + wardenWord + " in phase " + duel.phase);
  }
  duel.stagedWardenWord = wardenWord;
  const result = playWardenTurn(duel, {});
  if (!result.word) throw new Error("staged warden move failed: " + wardenWord);
}

// Freezes transient effects so screenshots re-capture byte-identically.
export function freezeForScreenshot(duel) {
  duel.scorePops = [];
  duel.flashMs = 0;
  duel.shakeMs = 0;
  duel.paused = false;
  duel.enlargedCardIndex = -1;
}

// Verifies a staged duel reached its target scores, hearts, and chain size.
export function assertStagedState(duel, expected) {
  const problems = [];
  if (duel.playerScore !== expected.playerScore) problems.push("playerScore " + duel.playerScore + " != " + expected.playerScore);
  if (duel.wardenScore !== expected.wardenScore) problems.push("wardenScore " + duel.wardenScore + " != " + expected.wardenScore);
  if (expected.playerHearts !== undefined && duel.playerHearts !== expected.playerHearts) problems.push("playerHearts " + duel.playerHearts);
  if (expected.wardenHearts !== undefined && duel.wardenHearts !== expected.wardenHearts) problems.push("wardenHearts " + duel.wardenHearts);
  if (expected.chainLength !== undefined && duel.chain.length !== expected.chainLength) problems.push("chain " + duel.chain.length);
  if (problems.length > 0) throw new Error("staged state mismatch: " + problems.join("; "));
}

// Cover scene: exchange one complete, YOU 39 vs LEX 21, chain of three.
export function stageCoverScene(seed) {
  const duel = createDuel(seed);
  duel.shotMode = "cover";
  duel.stagedDrawQueue = [];
  duel.stagedSeedQueue = [];
  startDuel(duel, { kind: "minLength", length: 5 }, "EMBER");
  stageExchange(duel, "REFRIGERATOR", "REFUGE");
  duel.wardenMood = "calm";
  duel.wardenSpeech = "A fair link. Continue.";
  duel.feedback = "Start with " + duel.requiredLetter + ". Beat the fuse.";
  duel.feedbackKind = "info";
  freezeForScreenshot(duel);
  assertStagedState(duel, { playerScore: 39, wardenScore: 21, chainLength: 3 });
  return duel;
}

// Duel scene word script (search-tuned to YOU 412 vs LEX 388).
export const DUEL_SCENE_EXCHANGES = [
  ["RECYCLE", "EARTH"],
  ["HYPERACTIVE", "ENCHANT"],
  ["TRIUMPH", "HIPPOCAMPUS"],
  ["SHAMPOO", "OLYMPIC"],
  ["COMFORT", "TALAQ"]
];

// Duel scene: mid-duel chain, typed QUART, streak x3, fuse at 70 percent.
export function stageDuelScene(seed) {
  const duel = createDuel(seed);
  duel.shotMode = "duel";
  duel.stagedDrawQueue = [{ kind: "bannedLetter", letter: "E" }, null, null];
  duel.stagedSeedQueue = [];
  startDuel(duel, { kind: "minLength", length: 5 }, "EMBER");
  for (const [playerWord, wardenWord] of DUEL_SCENE_EXCHANGES) {
    stageExchange(duel, playerWord, wardenWord);
  }
  duel.typedWord = "QUART";
  stageFuseFraction(duel.fuse, 0.7);
  duel.wardenMood = "smug";
  duel.wardenSpeech = "A trap. Answer THAT.";
  duel.feedback = "TRAP! TALAQ ends in Q. Answer with 6+ to CHAINBREAK.";
  duel.feedbackKind = "trap";
  freezeForScreenshot(duel);
  assertStagedState(duel, { playerScore: 412, wardenScore: 388 });
  return duel;
}

// Trap scene steps (search-tuned to YOU 654 vs LEX 700, hearts 2 and 2).
// Step kinds: exchange, wardenMove, cards, hint.
export const TRAP_SCENE_STEPS = [
  { kind: "exchange", player: "RHYTHMIC", warden: "COMPLEX" },
  { kind: "exchange", player: "XYLOPHONE", warden: "ELEVATOR" },
  { kind: "exchange", player: "RAZZMATAZZ", warden: "ZOOLOGICALLY" },
  { kind: "exchange", player: "YOUTH", warden: "HYPERACTIVE" },
  { kind: "exchange", player: "EXCHANGE", warden: "EXTRAVAGANT" },
  { kind: "exchange", player: "TOBACCO", warden: "ONYX" }
];

// Trap scene: LEX just played ONYX, hint panel open, fuse at 3s of 8s
// (62.5 percent burned) so pressure escalates past the duel scene's 5s.
export function stageTrapScene(seed) {
  const duel = createDuel(seed);
  duel.shotMode = "trap";
  duel.stagedDrawQueue = [null, null, null];
  duel.stagedSeedQueue = ["HARBOR", "LANTERN"];
  startDuel(duel, { kind: "longBonus" }, "EMBER");
  for (const step of TRAP_SCENE_STEPS) {
    if (step.kind === "exchange") stageExchange(duel, step.player, step.warden);
    else if (step.kind === "wardenMove") stageWardenMove(duel, step.warden);
    else if (step.kind === "cards") stageCards(duel, step.cards);
  }
  // Boundary draws for the answer turn: the spec's three-card stack.
  stageCards(duel, [
    { kind: "minLength", length: 6 },
    { kind: "bannedLetter", letter: "E" },
    { kind: "endVowel" }
  ]);
  duel.hintsUsed = 1;
  duel.playerScore = Math.max(0, duel.playerScore - 25);
  duel.hintWord = "XANTHOMA";
  duel.hintMessage = "Hint: XANTHOMA (-25)";
  duel.typedWord = "XANTH";
  stageFuseFraction(duel.fuse, 0.625);
  duel.wardenMood = "smug";
  duel.wardenSpeech = "A trap. Answer THAT.";
  duel.feedback = "TRAP! ONYX ends in X. Hint bought: XANTHOMA (-25).";
  duel.feedbackKind = "trap";
  freezeForScreenshot(duel);
  assertStagedState(duel, {
    playerScore: 654, wardenScore: 700, playerHearts: 2, wardenHearts: 2, chainLength: 13
  });
  return duel;
}

// End scene steps (search-tuned to YOU 1168 vs LEX 1042, grade A).
export const END_SCENE_STEPS = [
  { kind: "exchange", player: "REFORM", warden: "MAXIMUM" },
  { kind: "exchange", player: "MECHANIC", warden: "COMPLEX" },
  { kind: "exchange", player: "XYLOPHONE", warden: "ELEPHANT" },
  { kind: "hint" },
  { kind: "exchange", player: "TOGETHER", warden: "RHYTHMS" },
  { kind: "exchange", player: "SPHINX", warden: "XANTHOMA" },
  { kind: "exchange", player: "APPROACH", warden: "HARBOR" },
  { kind: "exchange", player: "RHAPSODIC", warden: "CORRIDOR" },
  { kind: "exchange", player: "RHYTHMIC", warden: "CLIMAX" },
  { kind: "exchange", player: "XANTHIC", warden: "CYMBAL" },
  { kind: "exchange", player: "LARYNX", warden: "XYLITOL" },
  { kind: "exchange", player: "LUGGAGE", warden: "EXCHANGE" },
  { kind: "exchange", player: "EXAMPLE", warden: "EVIDENCE" }
];

// End scene: full 12-exchange duel finishing CHAINBROKEN with grade A.
export function stageEndScene(seed) {
  const duel = createDuel(seed);
  duel.shotMode = "end";
  duel.stagedDrawQueue = [
    { kind: "longBonus" },
    { kind: "bannedLetter", letter: "E" },
    { kind: "minLength", length: 6 },
    { kind: "bannedLetter", letter: "S" },
    { kind: "endVowel" }
  ];
  duel.stagedSeedQueue = ["HARBOR", "LANTERN", "MEADOW"];
  startDuel(duel, { kind: "minLength", length: 5 }, "EMBER");
  for (const step of END_SCENE_STEPS) {
    if (step.kind === "exchange") stageExchange(duel, step.player, step.warden);
    else if (step.kind === "wardenMove") stageWardenMove(duel, step.warden);
    else if (step.kind === "hint") {
      duel.hintsUsed += 1;
      duel.playerScore = Math.max(0, duel.playerScore - 25);
    }
  }
  if (duel.phase !== "end") finishDuel(duel, "exchanges");
  duel.typedWord = "";
  duel.hintWord = "";
  duel.hintMessage = "";
  freezeForScreenshot(duel);
  assertStagedState(duel, { playerScore: 1168, wardenScore: 1042 });
  if (duel.grade !== "A") throw new Error("staged end grade " + duel.grade + " != A");
  if (duel.playerChainbreaks !== 2) throw new Error("staged chainbreaks " + duel.playerChainbreaks);
  if (duel.bestStreak !== 5) throw new Error("staged best streak " + duel.bestStreak);
  if (duel.longestWord !== "XYLOPHONE") throw new Error("staged longest " + duel.longestWord);
  return duel;
}

// Builds the staged duel for a ?shot= scene name.
export function stageShotScene(shotName, seed) {
  if (shotName === "cover") return stageCoverScene(seed);
  if (shotName === "duel") return stageDuelScene(seed);
  if (shotName === "trap") return stageTrapScene(seed);
  if (shotName === "end") return stageEndScene(seed);
  throw new Error("unknown shot scene: " + shotName);
}

// Sanity helper for staging scripts: legal answers must exist mid-build.
export function stagedLegalCount(duel) {
  return legalAnswers(duel).length;
}

// True when a staged word springs a trap (used by tuning checks).
export function stagedWordIsTrap(word) {
  return endsInTrapLetter(word);
}

// Re-exported for the boot module's scene wiring.
export { appendSeedWord };
