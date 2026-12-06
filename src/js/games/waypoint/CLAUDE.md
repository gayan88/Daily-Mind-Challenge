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
  dead-end, one-region, pin-order and forced-move pruning; `exhausted` = step budget hit, count unknown), `isUnique()`,
  `checkLine(board, line)` → `{ ok, complete, error, at, nextPin }` for the engine (player messages
  such as "Reach 3 before 4." / "A wall blocks that way.").
  Tested by `tools/waypoint-solver-test.mjs [seed]`: agrees with brute force on 300 random 4×4/5×5
  boards; minimised 8×8 Hard boards check in ~2–16 ms on a Mac (target < 200 ms on a phone).

- **`waypoint-generator.js`** (T-101, WP-03) — pure, seeded (`mulberry32(stringToSeed('waypoint|difficulty|size|seed'))`).
  `randomPath()` (snake + backbite moves, well mixed), Hard walls only on edges the route doesn't use,
  then a pin on every cell and pins removed while still unique. `DIFFICULTIES` (easy 5×5 keeps 8–10
  pins, medium 6×6 8–10, daily 7×7 and hard 8×8 (8–12 walls) as few as possible), `EXPEDITION_BOARDS`
  (5×5, 6×6, 7×7, 8×8 with 4–6 walls, 8×8 Hard), `generatePuzzle({ difficulty, size, walls, seed })` →
  `{ difficulty, size, checkpoints, walls, solution, grade: { checkpoints, walls, nodes } }`,
  `buildExpedition({ seed })`. Search effort is capped in solver steps (`PIN_CHECK_STEPS` 30k per
  check, 150k per board), never in seconds, so a seed gives the same board on every device.
  Tested by `tools/waypoint-generator-test.mjs`: 100 boards per difficulty all valid and unique; worst
  170 ms on a Mac (8×8), median 0–40 ms.

## Lessons so far

- Random pins on a random path are rarely unique (2×2 "flips" stay free). Start from a pin on every
  cell and remove pins while the board stays unique: 8×8 boards with 10 walls end with ~8–12 pins.
- As few pins as possible: 5–8 on 5×5, 6–11 on 6×6, 8–14 on 7×7, 7–15 on 8×8 Hard.
- 2–3% of 8×8 boards needed 150,000+ search steps (up to 1.4 s) before the effort caps; 8×8 boards
  with no walls are the slowest and need the most pins, so every 8×8 board gets at least a few walls.
