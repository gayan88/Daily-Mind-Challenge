# src/js/games/waypoint

**Waypoint, the 7th game (was "Trail"), in build since 2026-12-06 -- hidden until launch.** Path drawing:
one line through every cell, passing the numbered pins in order. Plan: `docs/next-three-games-plan.md`
(sessions WP-01 … WP-14); tickets and accepted decisions: `docs/waypoint-backlog.md`. Never call it
"Zip" anywhere in the product. Names: hints = **Route Tips**, no-tips bonus = **True North**,
tournament = **Expedition**. Code id `waypoint`. Not in `GAMES` yet; when it is (WP-08), it goes in with
`launched: false` (see `progression/CLAUDE.md`).

## Files so far

- **`waypoint-solver.js`** (T-102, WP-02) — pure, no DOM/Firebase. Board `{ size, checkpoints: [{x, y, n}],
  walls: [{x, y, side: 'right'|'down'}] }`; lines are arrays of cell indices `y * size + x`.
  `boardProblem()` (structure, readable sentence or null), `buildGrid()` (adjacency without walled
  edges, pin lookups), `countSolutions(board, { limit, maxSteps })` (DFS from pin 1 with colour-parity,
  dead-end and one-region pruning; `exhausted` = step budget hit, count unknown), `isUnique()`,
  `checkLine(board, line)` → `{ ok, complete, error, at, nextPin }` for the engine (player messages
  such as "Reach 3 before 4." / "A wall blocks that way.").
  Tested by `tools/waypoint-solver-test.mjs [seed]`: agrees with brute force on 300 random 4×4/5×5
  boards; minimised 8×8 Hard boards check in ~2–16 ms on a Mac (target < 200 ms on a phone).

## Lessons so far

- Random pins on a random path are rarely unique (2×2 "flips" stay free). Start from a pin on every
  cell and remove pins while the board stays unique: 8×8 boards with 10 walls end with ~8–12 pins.
