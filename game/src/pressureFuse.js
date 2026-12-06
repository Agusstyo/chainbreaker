// CHAINBREAKER pressure fuse: the burning timer over the player's turn.
// Early exchanges allow 14 seconds of thought, late exchanges only 8.

export const EARLY_FUSE_SECONDS = 14;
export const LATE_FUSE_SECONDS = 8;
export const LATE_EXCHANGE_START = 7;

// Fuse length for an exchange number.
export function fuseSecondsForExchange(exchange) {
  return exchange >= LATE_EXCHANGE_START ? LATE_FUSE_SECONDS : EARLY_FUSE_SECONDS;
}

// Creates fuse state for a fresh player turn.
export function createFuse(exchange) {
  const total = fuseSecondsForExchange(exchange);
  return { totalSeconds: total, remainingSeconds: total, burnedOut: false };
}

// Advances the fuse; returns true on the tick it burns out.
export function tickFuse(fuse, deltaSeconds) {
  if (fuse.burnedOut) return false;
  fuse.remainingSeconds -= deltaSeconds;
  if (fuse.remainingSeconds <= 0) {
    fuse.remainingSeconds = 0;
    fuse.burnedOut = true;
    return true;
  }
  return false;
}

// Fraction burned, 0 fresh to 1 burned out (drives the fuse bar and sparks).
export function fuseBurnFraction(fuse) {
  if (fuse.totalSeconds <= 0) return 1;
  return 1 - fuse.remainingSeconds / fuse.totalSeconds;
}

// Sets the fuse to a staged burn fraction for screenshot scenes.
export function stageFuseFraction(fuse, fraction) {
  fuse.remainingSeconds = fuse.totalSeconds * (1 - fraction);
  fuse.burnedOut = false;
  return fuse;
}

// Danger band for fuse styling: calm, warm, or critical.
export function fuseDangerBand(fuse) {
  const fraction = fuseBurnFraction(fuse);
  if (fraction >= 0.8) return "critical";
  if (fraction >= 0.5) return "warm";
  return "calm";
}

// Whole seconds left, for the fuse label (never below 1 while burning).
export function fuseSecondsLeftLabel(fuse) {
  return Math.max(1, Math.ceil(fuse.remainingSeconds));
}
