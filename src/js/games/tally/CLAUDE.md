# src/js/games/tally

**LIVE since 1 January 2027.** Notes below about being hidden describe the time before the launch.

**Tally, the 8th game, built hidden since 2026-12-22 -- all three modes and Admin done (TA-11), badges wired (TA-12), release-tested in TA-13 (`docs/tally-release-notes.md`), share image made 2026-12-23; TA-14 is the hidden deploy.** A numbers puzzle with the **Neighbours** twist
(owner's choice, TA-02): number tiles on a 3×3 grid (4×4 on Hard), a gold target; join a tile with a
**neighbour** (the first tile straight up, down, left or right -- empty cells don't block) using
+ − × ÷; the answer lands on the second tile and the first cell empties; the first join that makes
the target solves the board. − and ÷ always take the bigger number first; no 0, ÷ must be exact.
In `GAMES` since TA-08 with **`launched: false`**: its page, rules and Admin ad forms work, but
players don't see it anywhere (home, leaderboard picker -- only `/leaderboard?game=tally` --
achievements, championships, missions, "any 5 Dailies"). Firestore rules for every Tally collection,
gameType, share list, the 18 achievement ids and both championship lists are in place (T-304).
Plan: `docs/next-three-games-plan.md` (sessions TA-01 … TA-14); tickets and decisions:
`docs/tally-backlog.md`. Names (confirmed by the owner 2026-12-23): hints = **Nudge**, no-hints bonus = **Bullseye**,
tournament = **Number Run**. Code id `tally`. Never describe it as Digits, Nerdle or Countdown.

## Files so far

- **`tally-solver.js`** (T-102, TA-03) — pure, no DOM/Firebase. Board `{ size, tiles, target }`,
  `tiles` row-major with `null` for an empty cell; a join `{ from, to, op, value }` (lands on `to`).
  Rules: `joinValue()`, `joinProblem()` (player sentence), `neighbourInDirection()`, `neighboursOf()`,
  `isNeighbour()`, `legalJoins()` (fixed order, answers over `VALUE_CAP` 9999 skipped), `applyJoin()`,
  `checkJoin()` → `{ ok, value, error }` (the engine's check), `replay(board, joins)` →
  `{ ok, tiles, solvedAt, error }`, `boardProblem()` (tiles 1–100, target not a tile),
  `cellLabel()`, `joinText()`. `solve(board, { maxDepth, maxSteps, countWays, waysCap, tiles })` →
  `{ moves, solution, ways, steps, exhausted }`: iterative deepening with a table of boards proven to
  fail; after each join only the pairs that join touched can newly win (`winAfter`), which cuts the
  work 10–50×. Effort counted in steps (boards looked at), never time. `ways` = shortest join
  sequences (both landings of a winning pair count). `bruteForceMoves()` = the test reference.
  Tested by `tools/tally-solver-test.mjs [boards] [seed]`: rules cases + agrees with brute force
  (moves and ways) on 300 random 2×2/3×3 boards.

- **`tally-generator.js`** (T-101, TA-03) — pure, seeded (`mulberry32(stringToSeed('tally|difficulty|seed'))`).
  Tiles (3×3: seven 1–9, one of 10–25, one of 25–100; 4×4: twelve, two, two), a random chain of
  joins mostly building on the last answer (no ×1/÷1, ≤ 999), its last answer = target, then the
  solver must agree the board sits in the band: `DIFFICULTIES` easy 3×3 targets 20–100 in 2–3
  joins; medium 3×3 101–500 in 3–4 needing × or ÷; daily 3×3 100–999 in 3–4, ≤ 24 ways; hard 4×4
  200–999 in exactly 3, ≤ 8 ways (4-join 4×4 proofs cost up to 1.4 s, so Hard is "few ways among 16
  tiles"). `RUN_BOARDS` easy, medium, daily, hard, hard. `generatePuzzle({ difficulty, seed })` →
  `{ difficulty, size, tiles, target, solution, grade: { moves, ways, nodes } }`; `buildRun({ seed })`;
  `gradePuzzle(board)`; `needsTimesOrDivide()`. `GEN_STEPS` 1.5M per candidate.
  Tested by `tools/tally-generator-test.mjs [per=100]`: 100 boards per level valid, shortest,
  in band, seed-stable, all different; worst ~120 ms on a Mac (Hard), Daily median 1 ms.
  **Grader + validator** (T-104, TA-04), for Admin: `validatePuzzle(puzzle, { checkSolve })` →
  readable errors (empty = valid: difficulty and size, `boardProblem`, the stored solution replays
  with legal joins and makes the target on its last join, the grade's numbers, then the solver
  agrees it's a shortest one and the ways match, up to `VALIDATE_STEPS` 20M); `puzzleWarnings()` →
  soft warnings (joins, ways or target outside the level's band, + and − alone enough, hard to check).

- **`tally-hints.js`** (T-103, TA-04) — Nudges (D7). `nudge(board, joins)` works from the player's
  **current** board: `{ kind: 'next', keep, from, to, op, value, remaining, sentence }` (the next join
  of a shortest solution, `from` = the tile to tap first), or `{ kind: 'back', keep, …, proven }` when
  the current board can't reach the target (`proven`: every possible number of joins was searched)
  or has no way within `NUDGE_DEPTH` 5 joins / `NUDGE_STEPS` 1.5M steps ("There's no short way…"):
  undo to the board after `keep` joins, then make that join; or `{ kind: 'done' }`. From the start it
  uses the stored solution. Sentences: "4 × 25 = 100: that's the target! (tap the 4, then ×, then the
  25)", "399 is 57 × 7: make 7 first with 8 − 1 (…)", "742 is 7 × 106. Start with … (…)".

- **`tools/tally-soak-test.mjs [per=1000]`** (T-105) — solver vs brute force (500 boards), 11
  broken-board validator cases, 1,000 boards per level (validator clean, no warnings, seed-stable,
  timing), Nudges alone solve every board in its shortest number of joins, a Nudge from a random
  part-played board is legal, keeps the target one join closer, and "can't" is only said when true;
  10 Number Runs. ~50 s on a Mac; a Nudge takes ≤ 255 ms (4×4), median 0–1 ms.

- **`tally-engine.js`** (T-201, T-202, TA-05) — `mountTallyBoard({ container, puzzle, label, onChange,
  onNudge, onSelect, onSolved })` → `{ element, getJoins, getTiles, join, setJoins, undo, restart,
  canUndo, getSelection, highlight, lock, isSolved, destroy }`. Markup: gold target, a grid of tile
  buttons with `minmax(0, 1fr)` tracks (empty cells = outlined spans), four operator keys, the
  working (`<ol>`, one "25 × 4 = 100" per join), a polite live region. Input: tap a tile (lifts; tap
  again drops; another tile moves the lift), an operator (neighbours `.ta-near`, the rest `.ta-far`),
  a neighbour (join). Keyboard: roving tab stop; arrows move to the neighbouring tile that way
  (`neighbourInDirection`, so gaps are skipped), Enter/Space taps, + − * x / (and the signs) pick
  the operator, Backspace or Ctrl/⌘+Z undo, Escape drops. Every join goes through `checkJoin`; a
  refusal calls `onNudge(sentence, cell)` and shakes the tile, keeping the selection. **Safari
  doesn't focus a clicked button**, so the click handlers focus the tile/key themselves (else the
  keys stop reaching the board after a tap). An answer keeps the colour of the tile it lands on
  (`TILE_COLOURS` by starting cell); the winning tile turns gold (`.ta-hit`) and the board locks.
  `setJoins()` (a Nudge going back) replays from the start as one undo step; Restart is undoable.
  `staticBoardHtml(puzzle, { tiles, hit })` draws a board that can't be played.
  Styles: `src/css/pages/tally.css` (`ta-` prefix), tokens `--color-tally-*` in base.css. Dev page
  `tools/tally-preview.html?difficulty=hard&seed=x` (`&board=1` = the bare board; serve the repo
  root on 8123). `node tools/tally-browser-test.mjs <shot-dir> [chrome|webkit|both]`: 66 checks per
  engine (render, select, refusals, joins across gaps, undo, solve by mouse, keyboard, touch on a
  360 px phone with 4×4 tiles at 73 px; the round below).
  **The round** (T-203 – T-205, TA-06): `playTallyRound({ container, puzzle, mode, timeLimitSeconds,
  roundLabel, onComplete })` → `{ board, elapsedSeconds, destroy }`. Stats bar (Time / Joins /
  Nudges, optional round label), message line (refusal sentences fade after 2.6 s; the end message
  stays), Nudge panel, Undo / Restart / 💡 Nudge buttons. daily/classic: stopwatch from the first tap
  (a selection counts); `run`: countdown from mount, 0 = loss ("Time's up!"). A Nudge calls
  `tally-hints.js#nudge` with the board's joins; a "back" Nudge `setJoins()` to `keep` joins (Undo
  returns to the stuck board); then `highlight({ from, to, op })` (`.ta-hint-from/-to`, `.ta-op.ta-hint`)
  and the sentence; the next change hides both. Motion: an answer pops in (`.ta-pop`), on a solve the
  target badge pulses and the winning tile turns gold; all off under `prefers-reduced-motion`.
  `onComplete({ won, timedOut, timeTakenSeconds, joins, nudges, restarts, bullseye })` once, 1.8 s
  after a solve (1.2 s after a timeout). **Bullseye** = solved with no Nudge and no Restart (Undo is
  fine). Play-test sample for the owner (O-07): `tools/tally-preview.html`.

- **`tally-scoring.js`** (T-302, TA-07) — Daily `dailyPoints({ timeTakenSeconds, nudges, bullseye })`
  = 10 + `timeBonus` (≤60 s 10 / ≤120 8 / ≤240 6 / else 5) − 3 per Nudge (min 5) + 5 Bullseye; max
  25, rules cap `tally` 30. `penaltyPoints` is the deduction actually applied. Classic
  `classicPoints({ ..., difficulty })` = the Daily parts × {easy .8, medium 1, hard 1.3}, rounded per
  line (best 20 / 25 / 33). Number Run: board 30 solved / 10 timed out; `runBonusFor(tournament,
  attempt)` = completion bonus once all five are played + 25 `CLEAN_RUN_BONUS` if all five were
  solved. Tested by `tools/tally-scoring-test.mjs`.

- **`tally-daily-data.js`** (T-302, TA-07) — `tallyDailyPuzzles/{YYYY-MM-DD}` + `_meta` (Waypoint's
  scheme) holding `{ challengeNumber, ...puzzle }`; `getTodayChallenge()` → `{ challengeId, puzzle:
  { difficulty, size, tiles, target, solution, grade } }`; `recordDailyResult()` writes gameScores
  `{uid}_tally_{date}` (one solve per day, `won: true`, `joins`, `nudges`, `restarts`, `bullseye`,
  `timeTakenSeconds`, the points breakdown incl. `bullseyePoints`, both share flags `false`). Returns
  null if already recorded; **throws** if the write is refused.

- **`tally-page.js`** (T-301, TA-07) — `trySessionOrGuest()` page glue like waypoint-page.js: tabs
  Daily / Classic / Number Run (`data-mode` daily / classic / tournament, `?tab=`), one `activeRound`
  destroyed on every switch, Daily flow (record → `trackGameCompleted('tally')` → XP + streak for
  registered players → summary popup with both share bonuses, TA-08; share text "Made 289 in 3
  joins · 1:02 · 0 Nudges", never the working; link tagged `?utm_source=share`), already-played view (the board as the stored solution leaves
  it, target tile gold), How to Play example (a fixed Easy board, before → after: 6 + 3 = 9, then
  9 × 9 = 81; `.htp-visual` is hidden on phones site-wide). Page: `src/html/tally.html` (`noindex`, no
  sitemap entry while hidden, 21-question FAQ, Tips & Strategy). Classic (TA-09): level picker with
  each level's best score → round → popup (shares tagged `?tab=classic&utm_source=share`) →
  "Next … Board" / "Choose another level" (redraws only if that round's mount is still on the
  page). Number Run (TA-10): list of active runs (boards, time each, bonus, Start / Continue /
  Finish / Completed, the progress row once started) → `playRunBoard()` (countdown from
  `config/tallyTournamentSettings`, `progressHtml()`: a tile badge per board ✓ / ✕ / current /
  ahead with its size, then a finish flag that turns gold; labels for screen readers) → inline
  result + Next Board → `finishRun()` (retry-safe, popup with each board + completion bonus + "All
  five solved", shares on the bonus doc, `?tab=tournament&utm_source=share`). Leaving mid-board drops
  that round; the board restarts on return.

- **`tally-classic-data.js`** (T-401, TA-09) — `tallyClassicPuzzles/{id}` (`{ difficulty, ...puzzle }`,
  easy / medium / hard). `getClassicPuzzle(uid, difficulty, excludeId)` serves boards the player
  hasn't solved first (their `tally-classic` `puzzleId`s), else any but the one just played.
  `recordClassicResult()` — unique `gameDate` token + real `scoreDate`, both share flags `false`;
  returns null (logged) if refused.

- **`tally-tournament-data.js`** (T-501, TA-09) — Number Run, on Waypoint's Expedition shape:
  `tallyTournaments/{id}` (`{ name, active, completionBonus, boards: [5 puzzles from buildRun()] }`),
  `tallyTournamentAttempts/{tid}_{uid}` (`currentPuzzleIndex`, `puzzlesPassed`, `puzzlesFailed`,
  `puzzleResults [{ passed, timeTakenSeconds, nudges, joins, bullseye }]`, `completed`,
  `bonusAwarded`; rules allow advancing by one at most). `listActiveTallyTournaments()`,
  `getAttempt()`, `getOrStartAttempt()` (also resume), `recordBoardResult()` (banks `tally-tournament`
  30 / 10 and advances in one transaction; a retried board is returned as-is), `runIsOver()`,
  `completeTournamentIfNeeded()` (retry-safe; the `tally-tournament-bonus` doc holds
  `completionBonus`, `cleanRun`, `cleanBonus` and takes the share bonuses),
  `markSharedToFacebook` / `markSharedWithFriends(uid, tournamentId)`. Time per board:
  `config/tallyTournamentSettings` (default 180 s, `utils/config.js`). Leaving mid-board doesn't
  advance; the board restarts on return.

- **`tally-summary-modal.js`** (T-303, TA-08) — `showTallySummaryModal()`, copied from Waypoint's:
  breakdown (negative lines "−n"), optional trophy header, Bullseye badge, the two independent share
  options (+20 community, +10 friends). Styles `tally-summary-*` / `tally-share-*` (+ `.modal-*`) in
  tally.css.

- **Wiring (T-305, TA-08)** — `tally` in `GAMES` (between Waypoint and Bygone), profile labels (Tally /
  Tally Classic / Number Run Board / Number Run Bonus), ad slots `tally-top` / `tally-bottom` + Admin
  forms ("Tally (hidden until launch)"), Daily Activity rows, guest clean-up (`tallyTournamentAttempts`).
  Tiles: `tile-tally.png` (How to Play banner, profile) and `home-tile-tally.png` (home grid at launch).

- **Modes e2e** — `tools/tally-e2e-modes-test.mjs <shot-dir> [chrome|webkit|both]`: Classic played in the
  browser (picker, Easy board with a Bullseye, popup, doc, +10 share, next board not solved yet);
  the Number Run data layer driven inside the signed-in page so the real rules apply (start,
  resume, 30 / 10 banked, a retry not scored twice, a skip refused, bonus once, clean +25, shares);
  Number Run A played through the screens as a second guest (board 2 left to time out; total 230,
  +20 share). 44 checks per engine.

- **Admin** — `src/js/admin/tally-admin.js` + `tally-admin-page.js` (see `src/js/admin/CLAUDE.md`);
  Generate in the browser (365 Dailies ≈ 4 s), the Number Run builder and the
  `tallyTournamentSettings` form since TA-11. End-to-end test `tools/tally-e2e-admin-test.mjs`
  (39 checks; wipes the local emulator DB, re-seed after).

- **Site e2e** — `tools/tally-emulator-seed.mjs` (today's Daily, 9 Classic boards, Number Runs A and B,
  20 s per board on the emulator) +
  `tools/tally-e2e-test.mjs <shot-dir> [chrome|webkit|both] [hostingPort=5002]`: signed-out page
  (noindex, logo, example, FAQ, tabs), Play now, a Daily with one Nudge then solved by mouse, the
  popup, the gameScores doc and its score, both share updates through the rules, the tagged link,
  already-played view, tabs, `?tab=`, and the hidden-game checks (leaderboard picker, `?game=tally`,
  profile label, no home tile). 39 checks per engine.

- **Badges + Pixel (T-701, T-705, TA-12)** — the 18 `tally-*` badges are in
  `src/assets/images/achievements/` and `CUSTOM_IMAGES` (achievement-registry.js); they show once
  Tally launches (hidden games get no achievements). The Meta Pixel's `GameCompleted` needs no
  Tally code: every save calls `utils/game-events.js#trackGameCompleted('tally' | 'tally-classic' |
  'tally-tournament')`, which fires it. Share image `fb-share-tally.png` (2026-12-23, tagline "Join the tiles,
  hit the target.", made with `tools/make-share-image.py`), referenced by the page's og/twitter tags.

## Lessons

- **Safari doesn't focus a clicked button** (TA-05): the board focuses the tapped tile / operator key
  itself, or Escape and the operator keys stop working after a mouse or touch tap in WebKit.
- **"Can't" must be proven** (TA-04): a Nudge only says the board can't make the target any more
  when every possible number of joins was searched; after a depth- or step-capped search it says
  "There's no short way from here". The full soak test found two 6-join boards the 5-deep search
  had called impossible.
- **Grade by what is cheap to prove** (TA-03): a 4-join minimum on a 4×4 cost up to 1.4 s a board to
  prove, so Hard is "exactly 3 joins, ≤ 8 ways among 16 tiles" (≤ 120 ms a board).
- After a join only pairs touching the two changed cells can newly make the target (`winAfter`),
  which cuts the solver's work 10–50×; the brute-force comparison in the tests covers both moves and
  ways, so keep it when changing the search.
- The admin thumbnails reuse admin.css's `.wa-thumb` / `.wa-expedition-boards` (game-neutral sizing).
