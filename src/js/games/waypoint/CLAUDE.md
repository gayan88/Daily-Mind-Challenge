# src/js/games/waypoint

**LIVE since 1 January 2027.** Notes below about being hidden describe the time before the launch.

**Waypoint, the 7th game (was "Trail"), built hidden since 2026-12-06 -- all three modes and Admin
done (WP-11), release-tested in WP-13 (`docs/waypoint-release-notes.md`); badges and share image done
(WP-12, 2026-12-23), WP-14 is the hidden deploy.** Path drawing:
one line through every cell, passing the numbered pins in order. Plan: `docs/next-three-games-plan.md`
(sessions WP-01 … WP-14); tickets and accepted decisions: `docs/waypoint-backlog.md`. Never call it
"Zip" anywhere in the product. Names: hints = **Route Tips**, no-tips bonus = **True North**,
tournament = **Expedition**. Code id `waypoint`. In `GAMES` since WP-08 with **`launched: false`** (see
`progression/CLAUDE.md`): its page, rules and Admin ad forms work, but players don't see it anywhere
(home, leaderboard picker -- only `/leaderboard?game=waypoint` -- achievements, championships, missions,
"any 5 Dailies"). Firestore rules for every Waypoint collection, gameType, share list, the 18
achievement ids and both championship lists are in place (T-304).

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
  **Grader + validator** (T-104, WP-04), for Admin: `gradePuzzle(board)` → `{ checkpoints, walls, nodes }`
  (null if broken or not unique), `validatePuzzle(puzzle, { checkUnique })` → readable errors (empty =
  valid; checks difficulty, structure, duplicate walls, the stored `solution` with `checkLine`, the
  grade's counts, then uniqueness with up to `VALIDATE_STEPS` 2M steps), `puzzleWarnings(puzzle)` →
  soft warnings (pins outside `PIN_BANDS` via `pinBand(difficulty, size)`, unusual size or walls,
  search effort over `PIN_CHECK_STEPS`).

- **`waypoint-hints.js`** (T-103, WP-04) — Route Tips. `routeTip(board, line, { solution })` →
  `{ done }` or `{ keep, cut, cutSentence, stretch, line, sentence, kind, focus }`: keeps the part of
  the player's line that matches the route, cuts back the rest (`cutSentence` says where), adds the
  stretch to the next pin (at most `size` cells) and one sentence on why its first step is forced.
  `kind`: `one-way` (edge / wall / later pin / own line leaves one move), `two-ways` (a cell beside
  the line has two ways in left), `other-ways-fail` (each other move makes a dead end, cuts the board,
  blocks the next pin, or gets stuck within `LOOK_AHEAD` 4 moves), `only-route` (fallback: needs the
  full search). `focus` = the cell the engine should highlight. Pass the stored `solution`; without
  it the board is solved first.

- **`tools/waypoint-soak-test.mjs [per=1000]`** (T-105) — solver vs brute force (500 boards),
  11 broken-board validator cases, 1,000 boards per difficulty + Expedition board 4 (validator,
  seed-stable, timing, pin/effort spread, warnings), Route Tips on every board (empty / correct /
  off-route lines, tips alone finish the board), 10 Expeditions. ~90 s on a Mac.

- **`waypoint-engine.js`** (T-201, T-202, WP-05) — `mountWaypointBoard({ container, puzzle, label,
  onChange, onNudge, onSolved })` → `{ element, getLine, setLine, undo, clear, canUndo, highlight,
  lock, isSolved, destroy }`. Tiles are a CSS grid with `minmax(0, 1fr)` tracks; walls, the line and
  the pins are one SVG (`viewBox` = one unit per cell) over it, `pointer-events: none` -- the board
  maps pointer coordinates to cells itself (`DRAG_INSET` hysteresis so diagonal slips don't count).
  Every move goes through `checkLine`, so nudge texts are the solver's. `onChange` actions: start /
  extend / retract / cut / undo / clear / set. `setLine()` (Route Tips) records an undo step;
  `highlight({ cells, focus })` marks a tip's stretch and its reason cell. Pin colours: 1 green, last
  red, the rest cycle (`pinColour()`).
  **The round** (T-203 – T-205, WP-06): `playWaypointRound({ container, puzzle, mode, timeLimitSeconds,
  roundLabel, onComplete })` → `{ board, destroy }`. Stats bar (Time / Cells / Tips, optional round
  label), message line (rule nudges, fade after 2.6 s), Route Tip panel, Undo / Clear line / 📍 Route
  Tip buttons. daily/classic: stopwatch from the first touch; expedition: countdown from mount, 0 =
  loss. A tip calls `routeTip()` with the stored `solution`, `setLine()`s the result, highlights the
  stretch + reason cell and shows the sentence; the next player move hides it. Motion: pins pop as
  they're reached; on a solve the route draws itself (`pathLength="1"` + dash offset) and the last pin
  drops in, then `onComplete({ won, timedOut, timeTakenSeconds, tips, clears, trueNorth })` once,
  2 s later (1.2 s after a timeout). True North = won, no tips, no Clear (undo doesn't undo a Clear's
  count). Animations sit on `.wp-pin-inner` (a CSS transform on the outer `<g>` would replace its
  translate attribute) and are all off under `prefers-reduced-motion`.
  Styles: `src/css/pages/waypoint.css` (`wp-` prefix), tokens `--color-waypoint-*` in base.css.
  Dev page / play-test sample `tools/waypoint-preview.html?difficulty=hard&mode=expedition&seed=x`
  (serve the repo root on 8123). `node tools/waypoint-browser-test.mjs <shot-dir> [chrome|webkit|both]`
  -- Playwright, system Chrome + WebKit (setup line at the top of the file).

  `staticBoardHtml(puzzle, { line, label, className })` (WP-07) draws a non-interactive board
  (`.wp-static`) with `line` as the route: the already-solved Daily and the How to Play example.

- **`waypoint-scoring.js`** (T-302, WP-07) — Daily `dailyPoints({ timeTakenSeconds, tips, trueNorth })`
  = 10 + `timeBonus` (≤60 s 10 / ≤120 8 / ≤240 6 / else 5) − 3 per Route Tip (min 5) + 5 True North;
  max 25, rules cap `waypoint` 30. `penaltyPoints` is the deduction actually applied. Classic
  `classicPoints({ ..., difficulty })` = the Daily parts × {easy .8, medium 1, hard 1.3}, rounded per
  line (best 20 / 25 / 33; cap `waypoint-classic` 40). Expedition: board 30 solved / 10 timed out
  (cap 30); `expeditionBonusFor(tournament, attempt)` = the admin-set completion bonus once all five
  boards are played, + 25 `CLEAN_EXPEDITION_BONUS` if all five were solved (cap
  `waypoint-tournament-bonus` 2000). Tested by `tools/waypoint-scoring-test.mjs`.

- **`waypoint-classic-data.js`** (T-401, WP-09) — `waypointClassicPuzzles/{id}` (`{ difficulty, ...puzzle }`,
  difficulty easy / medium / hard). `getClassicPuzzle(uid, difficulty, excludeId)` serves boards the
  player hasn't solved first (their `waypoint-classic` `puzzleId`s), else any but the one just played.
  `recordClassicResult()` — unique `gameDate` token + real `scoreDate`, both share flags `false`;
  returns null (logged) if refused.

- **`waypoint-tournament-data.js`** (T-501, WP-09) — Expedition, on Quilt's Patchwork Run shape:
  `waypointTournaments/{id}` (`{ name, active, completionBonus, boards: [5 puzzles from
  buildExpedition()] }`), `waypointTournamentAttempts/{tid}_{uid}` (`currentPuzzleIndex`,
  `puzzlesPassed`, `puzzlesFailed`, `puzzleResults [{ passed, timeTakenSeconds, tips, trueNorth }]`,
  `completed`, `bonusAwarded`; rules allow advancing by one at most). `listActiveWaypointTournaments()`,
  `getAttempt()`, `getOrStartAttempt()` (also resume), `recordBoardResult()` (banks
  `waypoint-tournament` 30 / 10 and advances in one transaction; a retried board is returned as-is),
  `expeditionIsOver()`, `completeTournamentIfNeeded()` (retry-safe; the `waypoint-tournament-bonus`
  doc holds `completionBonus`, `cleanExpedition`, `cleanBonus` and takes the share bonuses),
  `markSharedToFacebook` / `markSharedWithFriends(uid, tournamentId)`. Time per board:
  `config/waypointTournamentSettings` (default 180 s; Admin → Waypoint → Global Configs). Leaving mid-board
  doesn't advance; the board restarts on return.

- **`waypoint-daily-data.js`** (T-302, WP-07) — `waypointDailyPuzzles/{YYYY-MM-DD}` + `_meta` (Pounce's
  scheme) holding `{ challengeNumber, ...puzzle }`; `getTodayChallenge()`; `recordDailyResult()` writes
  gameScores `{uid}_waypoint_{date}` (one solve per day, always `won: true`, `tips`, `clears`,
  `trueNorth`, `timeTakenSeconds`, the points breakdown, both share flags `false`). Returns null if
  already recorded; **throws** if the write is refused, so a rules gap shows as an error, not as
  "already played".

- **`waypoint-page.js`** (T-301, WP-07) — `trySessionOrGuest()` page glue like pounce-page.js: tabs
  Daily / Classic / Expedition (`data-mode` daily / classic / tournament, `?tab=`), one `activeRound`
  destroyed on every switch (a slow Daily load can't mount after a tab switch), Daily flow (record →
  `trackGameCompleted('waypoint')` → XP + streak for registered players → summary popup with both
  share bonuses, WP-08), already-played view (the solved route), How to Play example (a fixed
  generated 5×5). Classic (WP-09): level picker with each level's best score → round → popup →
  "Next … Board" / "Choose another level" (redraws only if that round's mount is still on the page).
  Expedition (WP-10): list (Start / Continue / Finish / Completed, the route once started) →
  `playExpeditionBoard()` (countdown from `config/waypointTournamentSettings`, `routeHtml()` map
  route: a pin per board ✓ / ✕ / current / ahead with its size, a flag that turns red when reached;
  labels for screen readers) → inline result + Next Board → `finishExpedition()` (retry-safe, popup
  with each board + completion bonus + "All five solved", shares on the bonus doc). Leaving
  mid-board (tab switch) drops that round; the board restarts on return.
  Rounds are wrapped in `watchFirstMove()`. **Shared links carry
  `?utm_source=share`** (docs/marketing-plan.md §5 -- Waypoint is the first game to tag them);
  the share text never shows the route (Classic `?tab=classic&utm_source=share`, Expedition
  `?tab=tournament&utm_source=share`). Page: `src/html/waypoint.html` (`noindex`, no sitemap entry while hidden;
  `fb-share-waypoint.png`, made 2026-12-23). Ad slots `waypoint-top` / `waypoint-bottom` are in
  `AD_SLOTS` with their Admin forms.

- **`waypoint-summary-modal.js`** (T-303, WP-08) — `showWaypointSummaryModal()`, adapted from Pounce's:
  breakdown (negative lines show "−n"), optional trophy header, True North badge, the two
  independent share options (+20 community, +10 friends). Styles `waypoint-summary-*` /
  `waypoint-share-*` (+ `.modal-*`) in waypoint.css.

- **Site e2e** — `tools/waypoint-emulator-seed.mjs` (today's Daily on the emulator) +
  `tools/waypoint-e2e-test.mjs <shot-dir> [chrome|webkit|both] [hostingPort=5002]`: signed-out page,
  Play now, a Daily with one tip drawn to the end by mouse, the popup, the gameScores doc, both share
  updates through the rules, the tagged link, already-played view, tabs, and the hidden-game checks
  (not in the leaderboard picker but listed at `?game=waypoint`, profile label, no home tile); 37
  checks per engine. `tools/waypoint-e2e-modes-test.mjs` (WP-09): Classic played in the browser
  (picker, True North, ×0.8 score, +10 share, next board unsolved) and the Expedition data layer
  driven inside the signed-in page, so the real rules apply (banking, retries, a refused skip,
  bonus 100 / 125 clean, shares), then (WP-10) a second guest plays Expedition A through the
  screens with board 2 left to time out (230 + 20 share); 44 checks per engine. The seed adds 3
  Classic boards per level, "Expedition A" / "B" and 20 s per board.
  `tools/waypoint-e2e-admin-test.mjs` (WP-10, WP-11): Admin → Waypoint, 38 checks (Chrome; import,
  Generate 365 Dailies, Classic, Download, Expeditions table + builder, settings); it WIPES the
  local emulator DB, so re-run the seed afterwards. Java: Homebrew openjdk is installed but not on the PATH -- start the
  emulators with `PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:start --only
  firestore,auth,hosting --project playdailymindchallenge` (hosting comes up on 5002).

## Lessons so far

- WebKit on the emulators logs "access control checks" / "Load failed" page errors when a reload or
  navigation cuts off Firestore's long-poll channels (page on 127.0.0.1, emulator on localhost).
  Emulator noise, filtered in the e2e test; Chrome doesn't report it.

- A board sized with `width: 100%` + `aspect-ratio` collapses inside a shrink-to-fit parent (the
  site's `body` is a flex column): give the page's container a real width (the preview's `main`
  needed `width: 100%`).

- Random pins on a random path are rarely unique (2×2 "flips" stay free). Start from a pin on every
  cell and remove pins while the board stays unique: 8×8 boards with 10 walls end with ~8–12 pins.
- As few pins as possible: 5–8 on 5×5, 6–11 on 6×6, 8–14 on 7×7, 7–15 on 8×8 Hard.
- 2–3% of 8×8 boards needed 150,000+ search steps (up to 1.4 s) before the effort caps; 8×8 boards
  with no walls are the slowest and need the most pins, so every 8×8 board gets at least a few walls.
- Route Tips reasons over 79,000 tips (WP-04): one way on 47%, two ways in left 17%, other ways fail
  13%, "only route" 23%. Looking further ahead than 4 moves barely helps (10 moves: 15% left) and
  "stuck within 10 moves" isn't something a player can check, so the fallback sentence stays.
- Soak (1,000 each): pins Easy 8–10, Medium 8–12, Daily 6–15 (median 10), Hard 6–15 (median 10),
  Expedition 8×8 7–17 (median 12); worst board 177 ms on a Mac; a tip takes under 1 ms.
