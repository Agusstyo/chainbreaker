// CHAINBREAKER sound: small WebAudio blips, fully guarded for headless runs.
// Audio starts only after a user gesture; demo and screenshot modes stay silent.

let audioContext = null;
let muted = false;
let gestureSeen = false;

// True when sound is muted with the M key.
export function isMuted() {
  return muted;
}

// Toggles mute and returns the new state.
export function toggleMute() {
  muted = !muted;
  return muted;
}

// Marks a real user gesture; only then may a context be created.
export function markAudioGesture() {
  gestureSeen = true;
  return ensureAudio();
}

// Lazily creates the context after a user gesture; safe to call anywhere.
// Before any gesture (demo, headless, screenshots) it stays silent so the
// browser never logs an autoplay warning.
export function ensureAudio() {
  if (!gestureSeen) return null;
  if (audioContext) return audioContext;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
    return audioContext;
  } catch (error) {
    return null;
  }
}

// Plays one short tone with a soft envelope.
function playTone(frequency, seconds, delaySeconds, gainValue, waveType) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    const start = ctx.currentTime + (delaySeconds || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveType || "sine";
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue || 0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch (error) {
    // Sound must never break the duel.
  }
}

// Submit chime; pitch rises with the streak multiplier.
export function playSubmitChime(multiplier) {
  const base = 440 + (multiplier - 1) * 110;
  playTone(base, 0.12, 0, 0.07, "triangle");
  playTone(base * 1.5, 0.14, 0.05, 0.05, "triangle");
}

// Low buzz for an invalid submission.
export function playRejectBuzz() {
  playTone(140, 0.16, 0, 0.06, "sawtooth");
}

// Trap sting when the Warden springs a hard ending.
export function playTrapSting() {
  playTone(880, 0.1, 0, 0.06, "square");
  playTone(587, 0.16, 0.07, 0.06, "square");
}

// Chainbreak fanfare: a rising three-note break.
export function playChainbreakFanfare() {
  playTone(523, 0.12, 0, 0.07, "triangle");
  playTone(659, 0.12, 0.08, 0.07, "triangle");
  playTone(784, 0.22, 0.16, 0.08, "triangle");
  playTone(1046, 0.28, 0.24, 0.06, "sine");
}

// Heart-loss thud.
export function playHeartThud() {
  playTone(90, 0.22, 0, 0.09, "sine");
  playTone(65, 0.26, 0.06, 0.07, "sine");
}

// Constraint-draw tick.
export function playCardTick() {
  playTone(720, 0.06, 0, 0.04, "square");
}

// End-screen verdict chord, bright for a win and low for a loss.
export function playVerdictChord(playerWon) {
  if (playerWon) {
    playTone(392, 0.3, 0, 0.06, "triangle");
    playTone(523, 0.3, 0.06, 0.06, "triangle");
    playTone(659, 0.4, 0.12, 0.06, "triangle");
  } else {
    playTone(196, 0.35, 0, 0.06, "triangle");
    playTone(147, 0.45, 0.08, 0.06, "triangle");
  }
}
