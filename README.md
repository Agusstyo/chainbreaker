# CHAINBREAKER

[![make.fun competition](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg?ref=hh8nsv3m)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Agusstyo/chainbreaker/rank.svg?ref=hh8nsv3m)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Agusstyo/chainbreaker/reward.svg?ref=hh8nsv3m)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

CHAINBREAKER is a word-chain duel against LEX, the Chain Warden: you trade words where each word must start with the last letter of the word before it, scoring letter values times a streak multiplier while constraint cards pile up, trap endings threaten chainbreaks, and a burning pressure fuse punishes slow thinking. Outscore LEX after 12 exchanges or take all three of its hearts to break the chain.

## How to play

- **Chain rule:** every word starts with the last letter of the previous word (the glowing teal chip shows it). No repeats. Words validate against the built-in lexicon of roughly 4,400 common English words, with specific feedback such as `MUST START WITH X`, `NOT IN LEXICON`, `BREAKS: NO E`, and `ALREADY USED`.
- **Scoring:** letter values (common letters 1, J/Q/X/Z 8-10) plus +2 per letter beyond 4, times your streak multiplier (x1, x2, x3 for consecutive answers without losing a heart). A live preview shows the projected score as you type.
- **Win and lose:** after 12 exchanges the higher score wins; reducing the Warden to 0 hearts wins immediately, and losing all 3 of your hearts ends the duel. The end screen grades S/A/B/C/D from margin, chainbreaks, and best streak.
- **Hints:** press H or click HINT to reveal one valid word for 25 points (max 3 hints). Click the hint panel to fill the word.

## The twist

1. **Constraint stack:** every 2 exchanges a rule card joins the board (max 3 active; a fourth draw expires the oldest) — MIN LENGTH, BANNED LETTER, MUST CONTAIN, END IN A VOWEL, DOUBLE LETTER, a LONG WORD +15 bonus, and a DISTINCT LETTERS +20 bonus for words with no repeated letter. Both duelists obey every card, and ticks light live as your typed word satisfies each rule.
2. **Traps and chainbreaks:** hard endings X, Z, Q, J, U spring traps. Answer a trap with a valid word of 6+ letters for a CHAINBREAK: +50 points and the trapper loses a heart. Fail to answer and the chain restarts from a fresh seed word.
3. **Pressure fuse:** a fuse burns while you think (14 seconds early, 8 seconds late). Submit before it burns out or lose a heart and the turn passes.

LEX escalates across the duel — common short words early, medium words with occasional traps in the middle, high-value words with frequent traps late — and reacts with calm, smug, and stunned owl-mask expressions plus taunt lines.

## Controls

- Type letters, ENTER submits, BACKSPACE edits.
- H = hint (-25), P = pause, M = mute, R = restart on the end screen.
- Mouse: click SUBMIT / HINT / NEW DUEL buttons; click a constraint card to enlarge its rule text.

## Run instructions

Serve the game locally with Node 22 (standard library only, no build step):

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is fully self-contained: canvas rendering, system fonts, WebAudio blips, and no network references.

Useful URL parameters:

- `?seed=42` replays a seeded duel deterministically (same seed, same duel).
- `?demo=1` runs the autopilot through a full duel to the end screen.
- `?shot=cover&seed=1`, `?shot=duel&seed=1`, `?shot=trap&seed=1`, and `?shot=end&seed=1` stage the four entry screenshots at 1280x720.

To produce the make.fun entry output (game, screenshots, and dossier):

```sh
node main.ts
```

This copies `game/` and `screenshots/` to `/output` (set `MAKEFUN_OUTPUT_DIR` to override outside the grader) and writes `dossier.json` with the vendored dossier builder.

<sub>Entered on [make.fun](https://make.fun/?ref=hh8nsv3m&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
