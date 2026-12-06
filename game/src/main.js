// CHAINBREAKER boot: canvas setup, seeded duel wiring, demo autopilot,
// screenshot staging, and the render loop. No network, no external assets.

import {
  createDuel, handleFuseTimeout, logMarker, requestHint, startDuel,
  submitPlayerWord, tickDuel
} from "./gameState.js";
import { chooseDemoWord } from "./wardenBrain.js";
import { demoDirectorFor, demoShouldAnswer, stageShotScene } from "./demoPilot.js";
import { renderDuel, VIEW_HEIGHT, VIEW_WIDTH } from "./render.js";
import { attachInput } from "./input.js";
import {
  markAudioGesture, playCardTick, playChainbreakFanfare, playHeartThud,
  playRejectBuzz, playSubmitChime, playTrapSting, playVerdictChord, toggleMute
} from "./audio.js";

// Reads ?seed=, ?demo=1, and ?shot= from the page URL.
export function readBootParams() {
  const params = new URLSearchParams(window.location.search);
  const seedRaw = Number(params.get("seed"));
  const seed = Number.isInteger(seedRaw) && seedRaw > 0 ? seedRaw : 42;
  return {
    seed: seed,
    demoMode: params.get("demo") === "1",
    shotName: params.get("shot") || ""
  };
}

// Sizes the canvas backing store to the fixed logical resolution.
export function setupCanvas(canvas) {
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  return canvas.getContext("2d");
}

// Builds the starting duel for live, demo, or screenshot mode.
export function buildInitialDuel(boot) {
  if (boot.shotName) {
    const staged = stageShotScene(boot.shotName, boot.seed);
    staged.demoMode = false;
    return staged;
  }
  const duel = createDuel(boot.seed);
  duel.demoMode = boot.demoMode;
  if (boot.demoMode) startDuel(duel);
  return duel;
}

// Boots the game and starts the frame loop.
export function bootChainbreaker() {
  const boot = readBootParams();
  if (boot.shotName) document.body.classList.add("shot-mode");
  const canvas = document.getElementById("chainbreaker-canvas");
  const ctx = setupCanvas(canvas);
  let duel = buildInitialDuel(boot);
  logMarker("boot");
  let demoWaitMs = 0;
  let lastTimestamp = 0;
  let tickBucket = 0;
  let gestureSeen = false;
  let verdictPlayed = false;

  function currentDirector() {
    return duel.demoMode ? demoDirectorFor(duel) : {};
  }

  function restartDuel() {
    const fresh = createDuel(boot.seed + Math.floor(Math.random() * 100000));
    fresh.demoMode = duel.demoMode;
    Object.assign(duel, fresh);
    startDuel(duel);
    demoWaitMs = 0;
    verdictPlayed = false;
  }

  const actions = {
    noteGesture() {
      if (!gestureSeen) {
        gestureSeen = true;
        markAudioGesture();
      }
    },
    startDuel() {
      if (duel.phase === "title") startDuel(duel);
    },
    restartDuel() {
      restartDuel();
    },
    submitWord() {
      if (duel.phase !== "playerTurn" || duel.paused) return;
      const beforeHearts = duel.playerHearts + duel.wardenHearts;
      const verdict = submitPlayerWord(duel, duel.typedWord);
      if (!verdict.ok) {
        playRejectBuzz();
        return;
      }
      playSubmitChime(verdict.scored ? verdict.scored.multiplier : 1);
      if (duel.feedbackKind === "chainbreak") playChainbreakFanfare();
      if (duel.playerHearts + duel.wardenHearts < beforeHearts) playHeartThud();
    },
    requestHint() {
      if (duel.phase !== "playerTurn" || duel.paused) return;
      const result = requestHint(duel);
      if (result.ok) playCardTick();
      else playRejectBuzz();
    },
    togglePause() {
      if (duel.phase === "playerTurn" || duel.phase === "wardenThinking") {
        duel.paused = !duel.paused;
      }
    },
    toggleMute() {
      const nowMuted = toggleMute();
      duel.feedback = nowMuted ? "Sound muted. Press M to unmute." : "Sound on.";
      duel.feedbackKind = "info";
    }
  };

  attachInput(canvas, duel, actions);
  // Input handlers close over the first duel; rebind on restart via proxy.
  const liveActions = actions;

  function thinkingDots() {
    if (duel.phase !== "wardenThinking") return 0;
    return 1 + (Math.floor(tickBucket / 18) % 3);
  }

  function frame(timestamp) {
    const deltaMs = lastTimestamp ? Math.min(100, timestamp - lastTimestamp) : 16;
    lastTimestamp = timestamp;
    tickBucket += 1;
    const heartsBefore = duel.playerHearts + duel.wardenHearts;
    const cardsBefore = duel.activeCards.length;
    tickDuel(duel, deltaMs, currentDirector());
    if (duel.activeCards.length !== cardsBefore) playCardTick();
    if (duel.playerHearts + duel.wardenHearts < heartsBefore) playHeartThud();
    if (duel.phase === "playerTurn") {
      const previous = duel.chain[duel.chain.length - 1];
      if (previous && previous.by === "warden" && previous.isTrapEnding && !duel.trapStingPlayed) {
        duel.trapStingPlayed = true;
        playTrapSting();
      }
    } else {
      duel.trapStingPlayed = false;
    }
    if (duel.phase === "end" && !verdictPlayed) {
      verdictPlayed = true;
      playVerdictChord(duel.playerWon);
    }
    if (duel.demoMode && duel.phase === "playerTurn") {
      demoWaitMs += deltaMs;
      if (demoShouldAnswer(duel, demoWaitMs)) {
        demoWaitMs = 0;
        const director = demoDirectorFor(duel);
        if (director.burnFuse && !duel.demoFuseBurned) {
          duel.demoFuseBurned = true;
          handleFuseTimeout(duel);
          renderDuel(ctx, duel, tickBucket, thinkingDots());
          if (!boot.shotName) requestAnimationFrame(frame);
          return;
        }
        const word = chooseDemoWord(duel, duel.rng, director);
        if (word) {
          duel.typedWord = word;
          liveActions.submitWord();
        } else {
          handleFuseTimeout(duel);
        }
      }
    } else {
      demoWaitMs = 0;
    }
    renderDuel(ctx, duel, tickBucket, thinkingDots());
    if (!boot.shotName) requestAnimationFrame(frame);
  }

  if (boot.shotName) {
    renderDuel(ctx, duel, 7, 0);
    window.__shotReady = true;
    window.__duelState = {
      playerScore: duel.playerScore,
      wardenScore: duel.wardenScore,
      playerHearts: duel.playerHearts,
      wardenHearts: duel.wardenHearts,
      chainLength: duel.chain.length,
      phase: duel.phase,
      grade: duel.grade
    };
  } else {
    requestAnimationFrame(frame);
  }
  window.__chainbreaker = { getDuel: () => duel };
  return duel;
}

bootChainbreaker();
