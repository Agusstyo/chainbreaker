// CHAINBREAKER Warden portrait: LEX as drawn geometry, an owl mask with
// two eye discs, brow plates, and a beak triangle. Three moods: calm,
// smug after a trap, stunned after a chainbreak. No images, no emoji.

export const WARDEN_TEAL = "#2ec4b6";
export const WARDEN_BONE = "#f4ead5";
export const WARDEN_INK = "#1b1430";

// Draws one brow plate angled by mood.
function drawBrowPlate(ctx, x, y, width, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-width / 2, 6);
  ctx.lineTo(width / 2, 6);
  ctx.lineTo(width / 2 - 8, -8);
  ctx.lineTo(-width / 2 + 8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Draws one eye disc with pupil offset by mood.
function drawEyeDisc(ctx, x, y, radius, mood, side) {
  ctx.fillStyle = WARDEN_BONE;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = WARDEN_TEAL;
  ctx.lineWidth = 4;
  ctx.stroke();
  let pupilX = x;
  let pupilY = y;
  let pupilRadius = radius * 0.38;
  if (mood === "smug") {
    pupilY = y + radius * 0.22;
    pupilRadius = radius * 0.3;
  } else if (mood === "stunned") {
    pupilRadius = radius * 0.2;
    pupilX = x + side * radius * 0.18;
    pupilY = y - radius * 0.15;
  }
  ctx.fillStyle = WARDEN_INK;
  ctx.beginPath();
  ctx.arc(pupilX, pupilY, pupilRadius, 0, Math.PI * 2);
  ctx.fill();
  if (mood === "stunned") {
    ctx.strokeStyle = WARDEN_INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.7, y - radius * 0.7);
    ctx.lineTo(x + radius * 0.7, y + radius * 0.7);
    ctx.moveTo(x + radius * 0.7, y - radius * 0.7);
    ctx.lineTo(x - radius * 0.7, y + radius * 0.7);
    ctx.stroke();
  }
  if (mood === "smug") {
    ctx.fillStyle = WARDEN_TEAL;
    ctx.beginPath();
    ctx.arc(x, y - radius * 0.55, radius, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineTo(x + radius, y - radius * 0.55);
    ctx.closePath();
    ctx.fill();
  }
}

// Draws the beak triangle, open wider when stunned.
function drawBeak(ctx, x, y, size, mood) {
  const open = mood === "stunned" ? size * 0.32 : size * 0.08;
  ctx.fillStyle = "#e8c877";
  ctx.beginPath();
  ctx.moveTo(x - size * 0.5, y);
  ctx.lineTo(x + size * 0.5, y);
  ctx.lineTo(x, y + size * 0.75 + open);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = WARDEN_INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (mood === "smug") {
    ctx.strokeStyle = WARDEN_INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.7, y + size * 0.95);
    ctx.quadraticCurveTo(x, y + size * 1.25, x + size * 0.7, y + size * 0.9);
    ctx.stroke();
  }
}

// Draws the full owl-mask portrait centered at (cx, cy) with the given size.
// thinkingDots 0-3 draws the thinking beat beneath the beak.
export function drawWardenPortrait(ctx, cx, cy, size, mood, thinkingDots) {
  const half = size / 2;
  ctx.save();
  // Mask plate: a tall rounded shield.
  ctx.fillStyle = "#241a45";
  ctx.strokeStyle = WARDEN_TEAL;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - half * 0.82, cy - half * 0.7);
  ctx.quadraticCurveTo(cx, cy - half * 1.05, cx + half * 0.82, cy - half * 0.7);
  ctx.quadraticCurveTo(cx + half * 0.95, cy + half * 0.35, cx, cy + half * 0.95);
  ctx.quadraticCurveTo(cx - half * 0.95, cy + half * 0.35, cx - half * 0.82, cy - half * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Ear tufts.
  ctx.fillStyle = WARDEN_TEAL;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * half * 0.62, cy - half * 0.78);
    ctx.lineTo(cx + side * half * 0.92, cy - half * 1.02);
    ctx.lineTo(cx + side * half * 0.78, cy - half * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  // Brow plates tilt with mood.
  const browAngle = mood === "smug" ? 0.16 : mood === "stunned" ? -0.22 : 0.04;
  drawBrowPlate(ctx, cx - half * 0.38, cy - half * 0.42, half * 0.62, browAngle, WARDEN_TEAL);
  drawBrowPlate(ctx, cx + half * 0.38, cy - half * 0.42, half * 0.62, -browAngle, WARDEN_TEAL);
  // Eyes and beak.
  drawEyeDisc(ctx, cx - half * 0.38, cy - half * 0.08, half * 0.3, mood, -1);
  drawEyeDisc(ctx, cx + half * 0.38, cy - half * 0.08, half * 0.3, mood, 1);
  drawBeak(ctx, cx, cy + half * 0.28, half * 0.52, mood);
  // Cheek chain links.
  ctx.strokeStyle = WARDEN_BONE;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * half * 0.68, cy + half * 0.3, half * 0.11, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Thinking dots.
  if (thinkingDots > 0) {
    ctx.fillStyle = WARDEN_BONE;
    for (let i = 0; i < thinkingDots; i++) {
      ctx.beginPath();
      ctx.arc(cx - half * 0.22 + i * half * 0.22, cy + half * 0.82, half * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Mood label under the portrait (ASCII, readable at contact-sheet size).
export function moodLabel(mood) {
  if (mood === "smug") return "LEX - SMUG";
  if (mood === "stunned") return "LEX - STUNNED";
  return "LEX - CALM";
}
