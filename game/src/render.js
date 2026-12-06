// CHAINBREAKER renderer: parchment chain tiles on deep ink-indigo,
// cream constraint cards, a burning pressure fuse, and LEX's owl mask.
// All text is ASCII; checks, arrows, hearts, and sparks are geometry.

import {
  cardRuleText, cardShortLabel, hasDistinctLetters, isBonusCard, letterValue,
  previewWordScore, streakMultiplier, wordSatisfiesCard
} from "./chainRules.js";
import { fuseBurnFraction, fuseDangerBand, fuseSecondsLeftLabel } from "./pressureFuse.js";
import { drawWardenPortrait, moodLabel } from "./wardenPortrait.js";
import { LEXICON_WORDS } from "./lexicon.js";

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const PALETTE = {
  inkBackground: "#14102a",
  panelBackground: "#221a42",
  panelBorder: "#3d2f6e",
  parchment: "#e8c877",
  parchmentEdge: "#b98d3e",
  inkText: "#241a08",
  boneText: "#f4ead5",
  mutedText: "#b9aed6",
  tealGlow: "#2ec4b6",
  cardCream: "#f7ecd2",
  cardRed: "#b3271e",
  fuseOrange: "#ff8c42",
  fuseRed: "#e63b2e",
  goodGreen: "#57cc99",
  trapRed: "#ff5d5d"
};

export const FONT_STACK = "Arial, Helvetica, sans-serif";
export const CONDENSED_STACK = "'Arial Narrow', Arial, Helvetica, sans-serif";

// Deterministic grain speckles for the paper background.
const GRAIN_POINTS = (() => {
  const points = [];
  let state = 1234567;
  const next = () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    points.push({ x: next() * VIEW_WIDTH, y: next() * VIEW_HEIGHT, r: 0.6 + next() * 1.4 });
  }
  return points;
})();

// Rounded rectangle path helper.
export function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// Panel with fill and border.
export function drawPanel(ctx, x, y, width, height, fill, border) {
  roundedRect(ctx, x, y, width, height, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Width of a teal tag pill for text at fontSize.
export function tagPillWidth(ctx, text, fontSize) {
  ctx.save();
  ctx.font = "800 " + fontSize + "px " + CONDENSED_STACK;
  const width = Math.ceil(ctx.measureText(text).width) + 26;
  ctx.restore();
  return width;
}

// Teal tag pill with dark centered text.
export function drawTagPill(ctx, leftX, topY, text, fontSize, pillHeight) {
  const pillWidth = tagPillWidth(ctx, text, fontSize);
  ctx.save();
  roundedRect(ctx, leftX, topY, pillWidth, pillHeight, pillHeight / 2);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.fill();
  ctx.fillStyle = "#0c2b28";
  ctx.font = "800 " + fontSize + "px " + CONDENSED_STACK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, leftX + pillWidth / 2, topY + pillHeight / 2 + 1);
  ctx.restore();
  return pillWidth;
}

// Wraps text into lines that fit maxWidth at the current font.
export function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Draws wrapped text and returns the y after the last line.
export function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const lines = wrapTextLines(ctx, text, maxWidth);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

// Background: ink-indigo field, grain, and faint oversized chain links.
export function drawBackground(ctx) {
  ctx.fillStyle = PALETTE.inkBackground;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = "rgba(244,234,213,0.05)";
  for (const point of GRAIN_POINTS) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, point.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(46,196,182,0.07)";
  ctx.lineWidth = 10;
  const links = [[1080, 560, 90], [120, 640, 70], [1180, 120, 60], [640, 680, 55]];
  for (const [x, y, r] of links) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + r * 0.9, y, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// One heart shape (filled when alive, hollow when lost).
export function drawHeart(ctx, cx, cy, size, filled) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.85);
  ctx.bezierCurveTo(cx - size * 1.15, cy + size * 0.1, cx - size * 0.75, cy - size * 0.85, cx, cy - size * 0.25);
  ctx.bezierCurveTo(cx + size * 0.75, cy - size * 0.85, cx + size * 1.15, cy + size * 0.1, cx, cy + size * 0.85);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = "#ff5d73";
    ctx.fill();
  }
  ctx.strokeStyle = "#ff8fa0";
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// Hearts row with an "n/3" numeral beside it.
export function drawHeartsRow(ctx, x, y, hearts, label) {
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "700 15px " + FONT_STACK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, x + 78 + i * 34, y, 13, i < hearts);
  }
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "800 30px " + CONDENSED_STACK;
  ctx.fillText(hearts + "/3", x + 190, y + 1);
}

// Button rectangles shared by rendering and mouse input.
export function getButtonRects(duel) {
  return {
    submit: { x: 892, y: 532, width: 168, height: 62 },
    hint: { x: 1072, y: 532, width: 184, height: 62 },
    newDuel: duel.phase === "end"
      ? { x: 886, y: 458, width: 260, height: 52 }
      : { x: 490, y: 548, width: 300, height: 64 },
    startDuel: { x: 490, y: 548, width: 300, height: 64 }
  };
}

// Constraint card rectangles in the top card row.
export function layoutCardRects(duel) {
  const rects = [];
  const cardWidth = 288;
  const gap = 14;
  duel.activeCards.forEach((card, index) => {
    rects.push({ x: 24 + index * (cardWidth + gap), y: 154, width: cardWidth, height: 90, card: card, index: index });
  });
  return rects;
}

// Chain tile layout: flow rows with snake connectors through tile centers.
export function layoutChainTiles(chain, boardX, boardY, boardWidth, compact) {
  const tiles = [];
  const tileHeight = compact ? 32 : 50;
  const rowGap = 14;
  const tileGap = compact ? 14 : 28;
  const widthFor = (len) => compact
    ? Math.min(210, Math.max(62, len * 13 + 22))
    : Math.min(300, Math.max(90, len * 20 + 32));
  const widths = chain.map((entry) => widthFor(entry.word.length));
  const singleRowWidth = widths.reduce((sum, w) => sum + w, 0) + Math.max(0, widths.length - 1) * tileGap;
  let cursorX = singleRowWidth <= boardWidth - 28
    ? boardX + Math.round((boardWidth - singleRowWidth) / 2)
    : boardX + 16;
  let cursorY = boardY + (compact ? 12 : 14);
  for (const entry of chain) {
    const tileWidth = widthFor(entry.word.length);
    if (cursorX + tileWidth > boardX + boardWidth - 12 && tiles.length > 0) {
      cursorX = boardX + 16;
      cursorY += tileHeight + rowGap;
    }
    tiles.push({
      entry: entry, x: cursorX, y: cursorY, width: tileWidth, height: tileHeight,
      centerX: cursorX + tileWidth / 2, centerY: cursorY + tileHeight / 2
    });
    cursorX += tileWidth + tileGap;
  }
  return tiles;
}

// Tick state for a card against the typed word: ok, broken, or pending.
export function cardTickState(duel, card) {
  const typed = duel.typedWord || "";
  if (!typed) return "pending";
  if (isBonusCard(card)) {
    if (card.kind === "distinctBonus") return hasDistinctLetters(typed) ? "ok" : "broken";
    return typed.length >= 8 ? "ok" : "pending";
  }
  if (card.kind === "minLength") return typed.length >= card.length ? "ok" : "pending";
  if (card.kind === "bannedLetter") return typed.includes(card.letter) ? "broken" : "ok";
  if (card.kind === "mustContain") return typed.includes(card.letter) ? "ok" : "pending";
  if (card.kind === "endVowel") return "AEIOU".includes(typed[typed.length - 1]) ? "ok" : "pending";
  if (card.kind === "doubleLetter") return /(.)\1/.test(typed) ? "ok" : "pending";
  return wordSatisfiesCard(typed, card) ? "ok" : "pending";
}

// Draws a tick, cross, or pending dot as geometry.
export function drawTickMark(ctx, x, y, state) {
  if (state === "ok") {
    ctx.strokeStyle = "#1e7d46";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 1);
    ctx.lineTo(x - 3, y + 8);
    ctx.lineTo(x + 10, y - 8);
    ctx.stroke();
  } else if (state === "broken") {
    ctx.strokeStyle = PALETTE.cardRed;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 8);
    ctx.lineTo(x + 8, y + 8);
    ctx.moveTo(x + 8, y - 8);
    ctx.lineTo(x - 8, y + 8);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#9a8a68";
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One physical constraint card with rule text and live tick.
export function drawConstraintCard(ctx, rect, duel) {
  const card = rect.card;
  roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);
  ctx.fillStyle = PALETTE.cardCream;
  ctx.fill();
  ctx.strokeStyle = "#c9b183";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cardRed;
  ctx.fillRect(rect.x, rect.y, rect.width, 8);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.cardRed;
  ctx.font = "800 24px " + CONDENSED_STACK;
  ctx.fillText(cardShortLabel(card), rect.x + 14, rect.y + 14);
  ctx.fillStyle = "#4a3a20";
  ctx.font = "700 20px " + FONT_STACK;
  drawWrappedText(ctx, cardRuleText(card), rect.x + 14, rect.y + 46, rect.width - 52, 24);
  drawTickMark(ctx, rect.x + rect.width - 24, rect.y + 30, cardTickState(duel, card));
  ctx.fillStyle = "#8a7a55";
  ctx.font = "600 12px " + FONT_STACK;
  ctx.fillText("CLICK TO ENLARGE", rect.x + 14, rect.y + rect.height - 18);
}

// Score panel for one duelist.
export function drawScorePanel(ctx, x, y, width, name, score, hearts, streak, isPlayer) {
  drawPanel(ctx, x, y, width, 100, PALETTE.panelBackground, isPlayer ? PALETTE.tealGlow : PALETTE.panelBorder);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = isPlayer ? PALETTE.tealGlow : PALETTE.mutedText;
  ctx.font = "800 17px " + FONT_STACK;
  ctx.fillText(name, x + 16, y + 10);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "800 46px " + CONDENSED_STACK;
  ctx.fillText(String(score), x + 16, y + 30);
  drawHeartsRow(ctx, x + 132, y + 34, hearts, "HEARTS");
  const multiplier = streakMultiplier(Math.max(1, streak));
  ctx.fillStyle = multiplier >= 3 ? PALETTE.fuseOrange : PALETTE.mutedText;
  ctx.font = "800 19px " + CONDENSED_STACK;
  ctx.fillText(streak > 0 ? "STREAK x" + multiplier + " (" + streak + ")" : "STREAK x1", x + 132, y + 66);
}

// One parchment chain tile with a glowing teal end-letter chip.
export function drawChainTile(ctx, tile, isLast, isSeed, isFirstRow) {
  const entry = tile.entry;
  ctx.save();
  if (isLast) {
    ctx.shadowColor = PALETTE.tealGlow;
    ctx.shadowBlur = 16;
  }
  roundedRect(ctx, tile.x, tile.y, tile.width, tile.height, 10);
  ctx.fillStyle = isSeed ? "#d9e6dd" : PALETTE.parchment;
  ctx.fill();
  ctx.strokeStyle = isLast ? PALETTE.tealGlow : PALETTE.parchmentEdge;
  ctx.lineWidth = isLast ? 3.5 : 2;
  ctx.stroke();
  ctx.restore();
  const word = entry.word;
  const compactTile = tile.height < 44;
  const innerWidth = tile.width - 18;
  const letterSize = Math.min(compactTile ? 19 : 27, Math.floor(innerWidth / word.length) + 6);
  const step = innerWidth / word.length;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < word.length; i++) {
    const lx = tile.x + 9 + step * i + step / 2;
    const isEndChip = i === word.length - 1;
    if (isEndChip) {
      roundedRect(ctx, lx - step / 2 + 2, tile.y + (compactTile ? 4 : 8), step - 4, tile.height - (compactTile ? 8 : 16), 6);
      ctx.fillStyle = PALETTE.tealGlow;
      ctx.fill();
    }
    ctx.fillStyle = isEndChip ? "#0c2b28" : PALETTE.inkText;
    ctx.font = "800 " + letterSize + "px " + CONDENSED_STACK;
    ctx.fillText(word[i], lx, tile.y + tile.height / 2 - (compactTile ? 0 : 4));
    if (!compactTile) {
      ctx.fillStyle = isEndChip ? "#0c2b28" : "#7a5c22";
      ctx.font = "700 11px " + FONT_STACK;
      ctx.fillText(String(letterValue(word[i])), lx, tile.y + tile.height - 10);
    }
  }
  if (compactTile) return;
  if (entry.by === "seed") {
    const seedFont = isFirstRow ? 18 : 12;
    const seedPillHeight = isFirstRow ? 24 : 16;
    const seedPillWidth = tagPillWidth(ctx, "SEED", seedFont);
    drawTagPill(ctx, tile.centerX - seedPillWidth / 2, tile.y - seedPillHeight - 2, "SEED", seedFont, seedPillHeight);
  } else {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = entry.by === "player" ? "#0f6b62" : "#7a2e6d";
    ctx.font = "800 12px " + FONT_STACK;
    const ownerLabel = entry.by === "player" ? "YOU +" + entry.points : "LEX +" + entry.points;
    ctx.fillText(ownerLabel, tile.x + 8, tile.y - 1);
  }
  if (entry.isTrapEnding) {
    ctx.fillStyle = PALETTE.trapRed;
    ctx.font = "800 12px " + FONT_STACK;
    ctx.textAlign = "right";
    ctx.fillText("TRAP", tile.x + tile.width - 8, tile.y - 1);
  }
}

// Chain board: connectors first, then tiles, then floating score pops.
export function drawChainBoard(ctx, duel, boardX, boardY, boardWidth, boardHeight, shortTitle, compact) {
  drawPanel(ctx, boardX, boardY, boardWidth, boardHeight, "rgba(34,26,66,0.72)", PALETTE.panelBorder);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "800 15px " + FONT_STACK;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(shortTitle ? "THE CHAIN" : "THE CHAIN - each word starts with the last letter before it", boardX + 16, boardY + 8);
  if (shortTitle && !compact) {
    drawTagPill(ctx, boardX + 16 + ctx.measureText("THE CHAIN").width + 28, boardY + 5, "CHAIN x" + duel.chain.length, 22, 32);
  }
  const bannerPrevious = duel.chain[duel.chain.length - 1];
  const bannerActive = !compact && duel.phase === "playerTurn" && bannerPrevious &&
    ((bannerPrevious.by === "warden" && bannerPrevious.isTrapEnding) || streakMultiplier(Math.max(1, duel.playerStreak)) >= 3);
  const tiles = layoutChainTiles(duel.chain, boardX, boardY + 22 + (bannerActive ? 12 : (compact ? 0 : 12)), boardWidth, compact);
  ctx.strokeStyle = "rgba(232,200,119,0.65)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let index = 1; index < tiles.length; index++) {
    const prev = tiles[index - 1];
    const tile = tiles[index];
    ctx.beginPath();
    if (tile.y === prev.y) {
      ctx.moveTo(prev.x + prev.width, prev.centerY);
      ctx.lineTo(tile.x, tile.centerY);
    } else {
      const midY = Math.round((prev.y + prev.height + tile.y) / 2);
      ctx.moveTo(prev.centerX, prev.y + prev.height);
      ctx.lineTo(prev.centerX, midY);
      ctx.lineTo(tile.centerX, midY);
      ctx.lineTo(tile.centerX, tile.y);
    }
    ctx.stroke();
  }
  tiles.forEach((tile, index) => {
    drawChainTile(ctx, tile, index === tiles.length - 1, tile.entry.by === "seed", tiles.length > 0 && tile.y === tiles[0].y);
  });
  const lastTile = tiles[tiles.length - 1];
  if (lastTile && duel.phase !== "end") {
    ctx.fillStyle = PALETTE.tealGlow;
    ctx.font = "800 30px " + CONDENSED_STACK;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const labelX = Math.min(boardX + boardWidth - 250, lastTile.x + lastTile.width + 18);
    const labelY = Math.min(boardY + boardHeight - 30, lastTile.centerY + 44);
    ctx.fillText("NEXT: " + duel.requiredLetter, labelX, labelY);
  }
  duel.scorePops.forEach((pop, index) => {
    if (!lastTile) return;
    const rise = pop.ageMs * 0.045;
    const alpha = Math.max(0, 1 - pop.ageMs / 1400);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pop.byPlayer ? PALETTE.tealGlow : "#e39ae0";
    ctx.font = "800 34px " + CONDENSED_STACK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pop.text, lastTile.centerX, lastTile.y - 18 - rise - index * 8);
    ctx.restore();
  });
  return tiles;
}

// Pressure fuse bar with deterministic sparks at the burn point.
export function drawPressureFuse(ctx, duel, x, y, width, tickBucket) {
  const fraction = fuseBurnFraction(duel.fuse);
  const band = fuseDangerBand(duel.fuse);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "800 15px " + FONT_STACK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("PRESSURE FUSE", x, y + 15);
  const barX = x + 150;
  const barWidth = width - 150;
  roundedRect(ctx, barX, y + 4, barWidth, 22, 11);
  ctx.fillStyle = "#2c214f";
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  const burnWidth = Math.max(14, barWidth * (1 - fraction));
  roundedRect(ctx, barX, y + 4, burnWidth, 22, 11);
  ctx.fillStyle = band === "critical" ? PALETTE.fuseRed : PALETTE.fuseOrange;
  ctx.fill();
  const sparkX = barX + burnWidth;
  const sparkY = y + 15;
  ctx.fillStyle = "#ffd166";
  for (let i = 0; i < 7; i++) {
    const seedValue = Math.sin((tickBucket * 7 + i * 13.7) * 12.9898) * 43758.5453;
    const jitter = seedValue - Math.floor(seedValue);
    const angle = jitter * Math.PI * 2;
    const radius = 6 + jitter * 12;
    ctx.beginPath();
    ctx.arc(sparkX + Math.cos(angle) * radius, sparkY + Math.sin(angle) * radius * 0.55, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "800 30px " + CONDENSED_STACK;
  ctx.textAlign = "right";
  ctx.fillText(fuseSecondsLeftLabel(duel.fuse) + "s", barX + barWidth - 8, y + 16);
}

// Typed-word input with per-letter values and live score preview.
export function drawTypedInput(ctx, duel, x, y, width) {
  drawPanel(ctx, x, y, width, 70, "#1d1538", duel.phase === "playerTurn" ? PALETTE.tealGlow : PALETTE.panelBorder);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "800 14px " + FONT_STACK;
  ctx.fillText("YOUR WORD - STARTS WITH " + duel.requiredLetter, x + 14, y + 7);
  const typed = duel.typedWord || "";
  const boxSize = 44;
  const startX = x + 14;
  const boxY = y + 26;
  const maxBoxes = Math.min(14, Math.floor((width - 240) / (boxSize + 5)));
  for (let i = 0; i < maxBoxes; i++) {
    const bx = startX + i * (boxSize + 5);
    roundedRect(ctx, bx, boxY, boxSize, 40, 7);
    ctx.fillStyle = i < typed.length ? PALETTE.parchment : "#2c214f";
    ctx.fill();
    ctx.strokeStyle = i === typed.length && duel.phase === "playerTurn" ? PALETTE.tealGlow : PALETTE.panelBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (i < typed.length) {
      ctx.fillStyle = PALETTE.inkText;
      ctx.font = "800 28px " + CONDENSED_STACK;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(typed[i], bx + boxSize / 2, boxY + 18);
      ctx.font = "700 11px " + FONT_STACK;
      ctx.fillStyle = "#7a5c22";
      ctx.fillText(String(letterValue(typed[i])), bx + boxSize / 2, boxY + 34);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
    }
  }
  const preview = previewWordScore(typed, duel.playerStreak, duel.activeCards);
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "700 15px " + FONT_STACK;
  ctx.fillText("PREVIEW", x + width - 16, y + 8);
  ctx.fillStyle = typed ? PALETTE.tealGlow : PALETTE.mutedText;
  ctx.font = "800 36px " + CONDENSED_STACK;
  ctx.fillText(typed ? "+" + preview.total + " x" + preview.multiplier : "TYPE", x + width - 16, y + 26);
}

// Canvas button with label and sublabel.
export function drawButton(ctx, rect, label, sublabel, primary) {
  roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);
  ctx.fillStyle = primary ? PALETTE.tealGlow : "#2c214f";
  ctx.fill();
  ctx.strokeStyle = primary ? "#0f6b62" : PALETTE.panelBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = primary ? "#0c2b28" : PALETTE.boneText;
  ctx.font = "800 26px " + CONDENSED_STACK;
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 - 8);
  ctx.font = "700 13px " + FONT_STACK;
  ctx.fillStyle = primary ? "#14524c" : PALETTE.mutedText;
  ctx.fillText(sublabel, rect.x + rect.width / 2, rect.y + rect.height / 2 + 16);
}

// Warden portrait panel with mood and speech. Compact height matches the
// other top panels so the race bar sits fully below it with a clean gap.
export function drawWardenPanel(ctx, duel, thinkingDots) {
  drawPanel(ctx, 932, 14, 324, 100, PALETTE.panelBackground, PALETTE.panelBorder);
  drawWardenPortrait(ctx, 976, 64, 82, duel.wardenMood, thinkingDots);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = "800 16px " + FONT_STACK;
  ctx.fillText(moodLabel(duel.wardenMood), 1026, 22);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "600 15px " + FONT_STACK;
  drawWrappedText(ctx, duel.wardenSpeech, 1026, 44, 216, 19);
  const multiplier = streakMultiplier(Math.max(1, duel.wardenStreak));
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "800 15px " + CONDENSED_STACK;
  ctx.fillText("WARDEN STREAK x" + multiplier, 1026, 86);
}

// Streak and trap banners over the chain board.
export function drawBanners(ctx, duel) {
  const multiplier = streakMultiplier(Math.max(1, duel.playerStreak));
  const previous = duel.chain[duel.chain.length - 1];
  const trapActive = duel.phase === "playerTurn" && previous && previous.by === "warden" && previous.isTrapEnding;
  if (trapActive) {
    roundedRect(ctx, 330, 258, 620, 40, 10);
    ctx.fillStyle = "rgba(179,39,30,0.92)";
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 23px " + CONDENSED_STACK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TRAP! ENDS IN " + duel.requiredLetter + " - ANSWER 6+ TO CHAINBREAK", 640, 279);
  } else if (multiplier >= 3 && duel.phase === "playerTurn") {
    roundedRect(ctx, 470, 258, 340, 40, 10);
    ctx.fillStyle = "rgba(255,140,66,0.94)";
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#2b1400";
    ctx.font = "800 30px " + CONDENSED_STACK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("STREAK x3", 640, 279);
  }
  if (duel.flashMs > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.32, duel.flashMs / 2000);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px " + CONDENSED_STACK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CHAINBREAK!", 640, 360);
  }
}

// Feedback line colored by kind.
export function drawFeedback(ctx, duel, x, y) {
  const colors = {
    error: PALETTE.trapRed, good: PALETTE.goodGreen, trap: "#ffb3b3",
    heart: "#ff8fa0", chainbreak: "#ffd166", hint: PALETTE.tealGlow, info: PALETTE.boneText
  };
  ctx.fillStyle = colors[duel.feedbackKind] || PALETTE.boneText;
  ctx.font = "700 20px " + FONT_STACK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(duel.feedback || "", x, y);
}

// Hint panel showing the purchased word or the no-word warning.
export function drawHintPanel(ctx, duel) {
  if (!duel.hintMessage) return;
  drawPanel(ctx, 24, 606, 560, 44, "#123a36", PALETTE.tealGlow);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "700 18px " + FONT_STACK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const text = duel.hintWord
    ? "HINT: " + duel.hintWord + " (-25) - hints left " + (3 - duel.hintsUsed)
    : duel.hintMessage;
  ctx.fillText(text, 40, 629);
}

// Controls footer: every key and mouse action in one readable strip.
export function drawControlsFooter(ctx, duel) {
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "600 15px " + FONT_STACK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("TYPE letters  ENTER submit  BACKSPACE edit  H hint (-25)  P pause  M mute  Click cards to enlarge", 24, 682);
  ctx.textAlign = "right";
  ctx.fillText("EXCHANGE " + Math.min(12, duel.exchange) + "/12", 1256, 682);
}

// Score-race bar: proportional YOU (teal) vs WARDEN (gold) share of the
// combined score, a white center tick at 50 percent, and a big delta chip
// so the leader reads at contact-sheet size.
export function drawRaceBar(ctx, duel) {
  const x = 24;
  const y = 124;
  const width = 1232;
  const height = 22;
  const total = Math.max(1, duel.playerScore + duel.wardenScore);
  const share = duel.playerScore / total;
  const splitX = x + Math.round(width * share);
  roundedRect(ctx, x, y, width, height, 11);
  ctx.fillStyle = PALETTE.parchment;
  ctx.fill();
  ctx.save();
  roundedRect(ctx, x, y, width, height, 11);
  ctx.clip();
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.fillRect(x, y, splitX - x, height);
  ctx.restore();
  roundedRect(ctx, x, y, width, height, 11);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + width / 2 - 3, y - 10, 6, 6);
  ctx.fillRect(x + width / 2 - 3, y + height + 3, 6, 5);
  ctx.textBaseline = "middle";
  ctx.font = "800 15px " + FONT_STACK;
  ctx.fillStyle = "#0c2b28";
  ctx.textAlign = "left";
  ctx.fillText("YOU", x + 14, y + height / 2 + 1);
  ctx.fillStyle = "#4a3a20";
  ctx.textAlign = "right";
  ctx.fillText("WARDEN", x + width - 14, y + height / 2 + 1);
  const delta = duel.playerScore - duel.wardenScore;
  const ahead = delta >= 0;
  const chipWidth = 150;
  const chipX = x + width / 2 - chipWidth / 2;
  roundedRect(ctx, chipX, y - 6, chipWidth, 34, 17);
  ctx.fillStyle = "#14102a";
  ctx.fill();
  ctx.strokeStyle = ahead ? PALETTE.tealGlow : PALETTE.parchment;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = ahead ? PALETTE.tealGlow : PALETTE.parchment;
  ctx.font = "800 30px " + CONDENSED_STACK;
  ctx.textAlign = "center";
  ctx.fillText((ahead ? "+" : "") + delta + " YOU", x + width / 2, y + height / 2 + 1);
  ctx.textBaseline = "top";
}

// Exchange pips: one per exchange, filled when played, current ringed.
export function drawExchangePips(ctx, duel, centerX, cy) {
  const played = Math.min(12, Math.max(0, duel.exchange - 1));
  const spacing = 17;
  const startX = centerX - spacing * 11 / 2;
  for (let i = 0; i < 12; i++) {
    const px = startX + i * spacing;
    ctx.beginPath();
    ctx.arc(px, cy, i === played ? 6.5 : 5, 0, Math.PI * 2);
    if (i < played) {
      ctx.fillStyle = PALETTE.tealGlow;
      ctx.fill();
    } else if (i === played) {
      ctx.fillStyle = PALETTE.parchment;
      ctx.fill();
      ctx.strokeStyle = PALETTE.tealGlow;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = PALETTE.panelBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// Main duel board scene used by live play and the duel/trap screenshots.
export function drawBoardScene(ctx, duel, tickBucket, thinkingDots) {
  drawBackground(ctx);
  drawScorePanel(ctx, 24, 14, 300, "YOU", duel.playerScore, duel.playerHearts, duel.playerStreak, true);
  drawPanel(ctx, 340, 14, 260, 100, PALETTE.panelBackground, PALETTE.panelBorder);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "800 15px " + FONT_STACK;
  ctx.fillText("EXCHANGE " + Math.min(12, duel.exchange) + " OF 12", 470, 19);
  drawExchangePips(ctx, duel, 470, 42);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = "800 40px " + CONDENSED_STACK;
  ctx.fillText(duel.requiredLetter, 470, 50);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "700 12px " + FONT_STACK;
  ctx.fillText("NEXT WORD STARTS HERE", 470, 94);
  drawScorePanel(ctx, 616, 14, 300, "WARDEN", duel.wardenScore, duel.wardenHearts, duel.wardenStreak, false);
  drawWardenPanel(ctx, duel, thinkingDots);
  drawRaceBar(ctx, duel);
  const cardRects = layoutCardRects(duel);
  cardRects.forEach((rect) => drawConstraintCard(ctx, rect, duel));
  if (cardRects.length === 0) {
    drawPanel(ctx, 24, 154, 288, 84, PALETTE.panelBackground, PALETTE.panelBorder);
    ctx.fillStyle = PALETTE.mutedText;
    ctx.font = "700 17px " + FONT_STACK;
    ctx.textAlign = "left";
    ctx.fillText("No constraint cards yet.", 40, 186);
  }
  drawChainBoard(ctx, duel, 24, 252, 1232, 228, true);
  drawBanners(ctx, duel);
  drawPressureFuse(ctx, duel, 24, 492, 852, tickBucket);
  drawTypedInput(ctx, duel, 24, 532, 852);
  const buttons = getButtonRects(duel);
  drawButton(ctx, buttons.submit, "SUBMIT", "ENTER", duel.phase === "playerTurn");
  drawButton(ctx, buttons.hint, "HINT", "H - COSTS 25", false);
  drawFeedback(ctx, duel, 24, 624);
  drawHintPanel(ctx, duel);
  drawControlsFooter(ctx, duel);
  if (duel.phase === "wardenThinking") {
    ctx.fillStyle = PALETTE.boneText;
    ctx.font = "800 24px " + CONDENSED_STACK;
    ctx.textAlign = "center";
    ctx.fillText("LEX IS THINKING" + ".".repeat(Math.max(1, thinkingDots)), 640, 505);
  }
}

// How-to lines shared by the title and cover scenes.
export const HOW_TO_LINES = [
  "CHAIN RULE: start each word with the last letter of the word before it. No repeats.",
  "TWIST 1 - CONSTRAINT STACK: rule cards pile up (max 3). Both duelists obey every card.",
  "TWIST 2 - TRAPS: hard endings X Z Q J U. Answer with 6+ letters to CHAINBREAK (+50, foe loses a heart).",
  "TWIST 3 - PRESSURE FUSE: answer before the fuse burns out or lose a heart.",
  "SCORE: letter values + length bonus, times streak x1 x2 x3. Win on points after 12 exchanges, or take all 3 hearts.",
  "CONTROLS: TYPE + ENTER submit, BACKSPACE edit, H hint (-25, max 3), P pause, M mute. Click SUBMIT, HINT, or a card."
];

// Trap-example strip: ONYX -> XANTHOMA with the chainbreak bonus chip.
export function drawTrapExampleStrip(ctx, x, y) {
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.trapRed;
  ctx.font = "800 15px " + FONT_STACK;
  ctx.fillText("TRAP:", x, y + 19);
  const trapTile = { entry: { word: "ONYX", by: "warden", points: 0, isTrapEnding: true }, x: x + 62, y: y, width: 104, height: 38, centerX: x + 114, centerY: y + 19 };
  drawChainTile(ctx, trapTile, false, false);
  ctx.strokeStyle = PALETTE.parchment;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 172, y + 19);
  ctx.lineTo(x + 196, y + 19);
  ctx.moveTo(x + 188, y + 11);
  ctx.lineTo(x + 198, y + 19);
  ctx.lineTo(x + 188, y + 27);
  ctx.stroke();
  const breakTile = { entry: { word: "XANTHOMA", by: "player", points: 0, isTrapEnding: false }, x: x + 204, y: y, width: 188, height: 38, centerX: x + 298, centerY: y + 19 };
  drawChainTile(ctx, breakTile, true, false);
  roundedRect(ctx, x + 404, y + 2, 192, 34, 17);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.fill();
  ctx.fillStyle = "#0c2b28";
  ctx.font = "800 20px " + CONDENSED_STACK;
  ctx.textAlign = "center";
  ctx.fillText("+50 CHAINBREAK", x + 500, y + 20);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "600 12px " + FONT_STACK;
  ctx.fillText("6+ letters", x + 606, y + 12);
  ctx.fillText("breaks it", x + 606, y + 27);
}

// Cover scene: title, how-to panel, and the live board after exchange one.
export function drawCoverScene(ctx, duel) {
  drawBackground(ctx);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = "800 72px " + CONDENSED_STACK;
  ctx.fillText("CHAINBREAKER", 640, 18);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = "700 20px " + FONT_STACK;
  ctx.fillText("A WORD-CHAIN DUEL AGAINST LEX, THE CHAIN WARDEN", 640, 96);
  drawPanel(ctx, 40, 132, 730, 330, PALETTE.panelBackground, PALETTE.tealGlow);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "800 22px " + CONDENSED_STACK;
  ctx.fillText("HOW TO PLAY", 64, 148);
  drawTagPill(ctx, 64 + ctx.measureText("HOW TO PLAY").width + 18, 144, LEXICON_WORDS.length.toLocaleString("en-US") + "-WORD LEXICON", 22, 32);
  ctx.font = "600 17px " + FONT_STACK;
  const accentColors = [
    PALETTE.tealGlow, PALETTE.parchment, PALETTE.trapRed,
    PALETTE.fuseOrange, PALETTE.goodGreen, PALETTE.mutedText
  ];
  let cursorY = 180;
  HOW_TO_LINES.forEach((line, index) => {
    const groupLines = wrapTextLines(ctx, line, 682).length;
    ctx.fillStyle = accentColors[index % accentColors.length];
    ctx.fillRect(52, cursorY + 1, 7, groupLines * 21 - 2);
    ctx.fillStyle = PALETTE.boneText;
    cursorY = drawWrappedText(ctx, line, 64, cursorY, 682, 21) + 4;
  });
  drawTrapExampleStrip(ctx, 64, Math.min(cursorY + 2, 418));
  drawPanel(ctx, 794, 132, 446, 330, PALETTE.panelBackground, PALETTE.panelBorder);
  drawWardenPortrait(ctx, 882, 224, 146, duel.wardenMood, 0);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = "800 18px " + FONT_STACK;
  ctx.fillText(moodLabel(duel.wardenMood), 978, 152);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "600 17px " + FONT_STACK;
  drawWrappedText(ctx, duel.wardenSpeech, 978, 178, 240, 22);
  drawHeartsRow(ctx, 820, 296, duel.playerHearts, "YOU");
  drawHeartsRow(ctx, 820, 330, duel.wardenHearts, "LEX");
  ctx.font = "800 34px " + CONDENSED_STACK;
  ctx.fillStyle = PALETTE.boneText;
  ctx.fillText("YOU " + duel.playerScore, 1082, 292);
  ctx.fillText("LEX " + duel.wardenScore, 1082, 326);
  const coverCards = layoutCardRects(duel);
  if (coverCards.length > 0) {
    drawConstraintCard(ctx, { x: 820, y: 364, width: 394, height: 92, card: duel.activeCards[0], index: 0 }, duel);
  }
  drawChainBoard(ctx, duel, 24, 468, 1232, 156);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "600 15px " + FONT_STACK;
  ctx.textAlign = "center";
  ctx.fillText("TYPE + ENTER to answer  H hint (-25)  P pause  M mute  Click a card to enlarge its rule", 640, 640);
  const buttons = getButtonRects(duel);
  drawButton(ctx, { x: 490, y: 656, width: 300, height: 52 }, "NEW DUEL", "ENTER", true);
  void buttons;
}

// Title scene before the first duel starts.
export function drawTitleScene(ctx, duel) {
  drawBackground(ctx);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = "800 84px " + CONDENSED_STACK;
  ctx.fillText("CHAINBREAKER", 640, 36);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = "700 21px " + FONT_STACK;
  ctx.fillText("A WORD-CHAIN DUEL AGAINST LEX, THE CHAIN WARDEN", 640, 128);
  drawPanel(ctx, 150, 168, 680, 330, PALETTE.panelBackground, PALETTE.tealGlow);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "800 24px " + CONDENSED_STACK;
  ctx.fillText("HOW TO PLAY", 178, 186);
  ctx.font = "600 17px " + FONT_STACK;
  let cursorY = 224;
  for (const line of HOW_TO_LINES) {
    cursorY = drawWrappedText(ctx, line, 178, cursorY, 624, 22) + 8;
  }
  drawPanel(ctx, 854, 168, 276, 330, PALETTE.panelBackground, PALETTE.panelBorder);
  drawWardenPortrait(ctx, 992, 282, 180, "calm", 0);
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "600 17px " + FONT_STACK;
  drawWrappedText(ctx, "The chain is mine to guard. Break it if you can.", 892, 392, 200, 22);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "700 16px " + FONT_STACK;
  ctx.fillText("Seed word: " + duel.lastSeedWord, 640, 512);
  const buttons = getButtonRects(duel);
  drawButton(ctx, buttons.startDuel, "START DUEL", "ENTER", true);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "600 15px " + FONT_STACK;
  ctx.fillText("Keyboard + mouse. No downloads, no waiting: the fuse is already lit.", 640, 632);
}

// End scene: verdict, final scores, stat tiles, grade ladder, chain ribbon.
export function drawEndScene(ctx, duel) {
  drawBackground(ctx);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = duel.playerWon ? PALETTE.parchment : PALETTE.trapRed;
  ctx.font = "800 76px " + CONDENSED_STACK;
  ctx.fillText(duel.playerWon ? "CHAINBROKEN" : "WARDEN PREVAILS", 640, 22);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "700 20px " + FONT_STACK;
  ctx.fillText(duel.playerWon ? "You broke the chain and outscored LEX." : "The chain held this time. Demand a rematch.", 640, 104);
  drawPanel(ctx, 290, 140, 700, 112, PALETTE.panelBackground, PALETTE.tealGlow);
  ctx.font = "800 22px " + FONT_STACK;
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.fillText("YOU", 470, 154);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.fillText("WARDEN", 810, 154);
  ctx.font = "800 62px " + CONDENSED_STACK;
  ctx.fillStyle = PALETTE.boneText;
  ctx.fillText(String(duel.playerScore), 470, 180);
  ctx.fillText(String(duel.wardenScore), 810, 180);
  roundedRect(ctx, 556, 182, 168, 32, 16);
  ctx.fillStyle = duel.playerWon ? PALETTE.tealGlow : PALETTE.trapRed;
  ctx.fill();
  ctx.fillStyle = duel.playerWon ? "#0c2b28" : "#ffffff";
  ctx.font = "800 19px " + CONDENSED_STACK;
  ctx.textBaseline = "middle";
  ctx.fillText("MARGIN " + (duel.margin >= 0 ? "+" : "") + duel.margin, 640, 199);
  ctx.textBaseline = "top";
  ctx.font = "800 20px " + CONDENSED_STACK;
  ctx.fillStyle = PALETTE.mutedText;
  ctx.fillText("FINAL SCORE", 640, 222);
  const stats = [
    { label: "LONGEST WORD", value: duel.longestWord || "EMBER", sub: (duel.longestWord || "EMBER").length + " LETTERS" },
    { label: "CHAINBREAKS", value: String(duel.playerChainbreaks), sub: "OF " + duel.chain.filter((entry) => entry.by === "warden" && entry.isTrapEnding).length + " TRAPS" },
    { label: "BEST STREAK", value: String(duel.bestStreak), sub: "IN A ROW" },
    { label: "HINTS USED", value: String(duel.hintsUsed), sub: "OF 3" }
  ];
  stats.forEach((stat, index) => {
    const x = 110 + index * 272;
    drawPanel(ctx, x, 272, 252, 104, PALETTE.panelBackground, PALETTE.panelBorder);
    ctx.fillStyle = PALETTE.mutedText;
    ctx.font = "800 15px " + FONT_STACK;
    ctx.fillText(stat.label, x + 126, 286);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "800 " + (stat.value.length > 6 ? 30 : 44) + "px " + CONDENSED_STACK;
    ctx.fillText(stat.value, x + 126, 308);
    ctx.fillStyle = PALETTE.boneText;
    ctx.font = "700 15px " + FONT_STACK;
    ctx.fillText(stat.sub, x + 126, 352);
  });
  drawPanel(ctx, 110, 392, 520, 132, PALETTE.panelBackground, PALETTE.panelBorder);
  ctx.fillStyle = PALETTE.mutedText;
  ctx.font = "800 16px " + FONT_STACK;
  ctx.fillText("YOUR GRADE", 240, 406);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = "800 84px " + CONDENSED_STACK;
  ctx.fillText(duel.grade, 240, 428);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "600 16px " + FONT_STACK;
  ctx.textAlign = "left";
  drawWrappedText(ctx, "Grade blends margin, chainbreaks, and best streak. Margin " + duel.margin + ".", 330, 428, 280, 21);
  ctx.textAlign = "center";
  const ladder = ["S", "A", "B", "C", "D"];
  ladder.forEach((letter, index) => {
    const x = 370 + index * 52;
    const lit = letter === duel.grade;
    roundedRect(ctx, x, 476, 42, 36, 8);
    ctx.fillStyle = lit ? PALETTE.parchment : "#2c214f";
    ctx.fill();
    ctx.strokeStyle = lit ? PALETTE.parchmentEdge : PALETTE.panelBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = lit ? PALETTE.inkText : PALETTE.mutedText;
    ctx.font = "800 26px " + CONDENSED_STACK;
    ctx.fillText(letter, x + 21, 482);
  });
  drawPanel(ctx, 654, 392, 516, 132, PALETTE.panelBackground, PALETTE.panelBorder);
  drawWardenPortrait(ctx, 736, 458, 118, duel.wardenMood, 0);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = "800 17px " + FONT_STACK;
  ctx.fillText(moodLabel(duel.wardenMood), 816, 412);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "600 17px " + FONT_STACK;
  drawWrappedText(ctx, duel.wardenSpeech, 816, 438, 330, 22);
  const buttons = getButtonRects(duel);
  drawButton(ctx, buttons.newDuel, "NEW DUEL", "R OR CLICK", true);
  drawChainBoard(ctx, duel, 24, 540, 1232, 168, true, true);
}

// Enlarged constraint card overlay.
export function drawEnlargedCard(ctx, duel) {
  if (duel.enlargedCardIndex < 0) return;
  const card = duel.activeCards[duel.enlargedCardIndex];
  if (!card) return;
  ctx.fillStyle = "rgba(10,6,24,0.72)";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  roundedRect(ctx, 340, 190, 600, 300, 16);
  ctx.fillStyle = PALETTE.cardCream;
  ctx.fill();
  ctx.strokeStyle = "#c9b183";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cardRed;
  ctx.fillRect(340, 190, 600, 14);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = "800 44px " + CONDENSED_STACK;
  ctx.fillText(cardShortLabel(card), 640, 228);
  ctx.fillStyle = "#4a3a20";
  ctx.font = "600 24px " + FONT_STACK;
  drawWrappedText(ctx, cardRuleText(card), 400, 300, 480, 32);
  ctx.font = "600 16px " + FONT_STACK;
  ctx.fillStyle = "#8a7a55";
  ctx.fillText("Both duelists obey this card while it is active. Click anywhere to close.", 640, 420);
}

// Pause overlay.
export function drawPauseOverlay(ctx) {
  ctx.fillStyle = "rgba(10,6,24,0.66)";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = PALETTE.boneText;
  ctx.font = "800 56px " + CONDENSED_STACK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PAUSED", 640, 330);
  ctx.font = "600 19px " + FONT_STACK;
  ctx.fillText("Press P to resume. The fuse waits with you.", 640, 382);
}

// Master render entry: picks the scene for the duel phase and shot mode.
export function renderDuel(ctx, duel, tickBucket, thinkingDots) {
  ctx.save();
  if (duel.shakeMs > 0 && !duel.shotMode) {
    const offset = Math.sin(duel.shakeMs * 0.09) * 5;
    ctx.translate(offset, 0);
  }
  if (duel.shotMode === "cover") drawCoverScene(ctx, duel);
  else if (duel.phase === "title") drawTitleScene(ctx, duel);
  else if (duel.phase === "end" || duel.shotMode === "end") drawEndScene(ctx, duel);
  else drawBoardScene(ctx, duel, tickBucket, thinkingDots);
  drawEnlargedCard(ctx, duel);
  if (duel.paused) drawPauseOverlay(ctx);
  ctx.restore();
}
