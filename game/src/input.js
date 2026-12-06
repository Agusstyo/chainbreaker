// CHAINBREAKER input: keyboard typing and mouse buttons/cards.
// Keys: letters type, ENTER submits, BACKSPACE edits, H hints,
// P pauses, M mutes, R restarts on the end screen.

import { getButtonRects, layoutCardRects } from "./render.js";

// True when a point falls inside a rectangle.
export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

// Converts a mouse event to logical 1280x720 canvas coordinates.
export function canvasPointFromEvent(event, canvas) {
  const bounds = canvas.getBoundingClientRect();
  const scaleX = canvas.width / bounds.width;
  const scaleY = canvas.height / bounds.height;
  return {
    x: (event.clientX - bounds.left) * scaleX,
    y: (event.clientY - bounds.top) * scaleY
  };
}

// Handles one keydown; actions callbacks keep input free of game logic.
export function handleKeyDown(event, duel, actions) {
  const key = event.key || "";
  if (duel.enlargedCardIndex >= 0) {
    duel.enlargedCardIndex = -1;
    event.preventDefault();
    return;
  }
  if (key === "p" || key === "P") {
    actions.togglePause();
    event.preventDefault();
    return;
  }
  if (key === "m" || key === "M") {
    actions.toggleMute();
    event.preventDefault();
    return;
  }
  if (duel.phase === "title") {
    if (key === "Enter" || key === " ") {
      actions.startDuel();
      event.preventDefault();
    }
    return;
  }
  if (duel.phase === "end") {
    if (key === "r" || key === "R" || key === "Enter") {
      actions.restartDuel();
      event.preventDefault();
    }
    return;
  }
  if (duel.paused) return;
  if (key === "Enter") {
    actions.submitWord();
    event.preventDefault();
    return;
  }
  if (key === "Backspace") {
    duel.typedWord = (duel.typedWord || "").slice(0, -1);
    event.preventDefault();
    return;
  }
  if (key === "h" || key === "H") {
    if (duel.phase === "playerTurn") actions.requestHint();
    event.preventDefault();
    return;
  }
  if (/^[a-zA-Z]$/.test(key) && duel.phase === "playerTurn") {
    if ((duel.typedWord || "").length < 14) {
      duel.typedWord = (duel.typedWord || "") + key.toUpperCase();
    }
    event.preventDefault();
  }
}

// Handles one canvas click: enlarged card close, buttons, cards, hint fill.
export function handleCanvasClick(point, duel, actions) {
  if (duel.enlargedCardIndex >= 0) {
    duel.enlargedCardIndex = -1;
    return;
  }
  const buttons = getButtonRects(duel);
  if (duel.phase === "title") {
    if (pointInRect(point.x, point.y, buttons.startDuel)) actions.startDuel();
    return;
  }
  if (duel.phase === "end") {
    if (pointInRect(point.x, point.y, buttons.newDuel)) actions.restartDuel();
    return;
  }
  if (duel.shotMode === "cover") {
    if (pointInRect(point.x, point.y, { x: 490, y: 656, width: 300, height: 52 })) {
      actions.restartDuel();
      return;
    }
  }
  const cardRects = duel.shotMode === "cover"
    ? [{ x: 820, y: 330, width: 394, height: 84, index: 0 }]
    : layoutCardRects(duel);
  for (const rect of cardRects) {
    if (pointInRect(point.x, point.y, rect)) {
      duel.enlargedCardIndex = rect.index;
      return;
    }
  }
  if (duel.phase !== "playerTurn" || duel.paused) return;
  if (pointInRect(point.x, point.y, buttons.submit)) {
    actions.submitWord();
    return;
  }
  if (pointInRect(point.x, point.y, buttons.hint)) {
    actions.requestHint();
    return;
  }
  if (duel.hintWord && pointInRect(point.x, point.y, { x: 24, y: 606, width: 560, height: 44 })) {
    duel.typedWord = duel.hintWord;
  }
}

// Attaches keyboard and mouse listeners; returns a detach function.
export function attachInput(canvas, duel, actions) {
  const onKeyDown = (event) => {
    actions.noteGesture();
    handleKeyDown(event, duel, actions);
  };
  const onClick = (event) => {
    actions.noteGesture();
    handleCanvasClick(canvasPointFromEvent(event, canvas), duel, actions);
  };
  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("click", onClick);
  return function detachInput() {
    window.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("click", onClick);
  };
}
