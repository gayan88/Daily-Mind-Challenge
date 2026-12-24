# Tally — Development Backlog

> **Created 2026-12-22 (session TA-02)** as part of `docs/next-three-games-plan.md` (Tally is TA-1 … TA-12
> there; Claude Code sessions TA-01 … TA-14 in its section 9). Built **hidden** (`launched: false`) and
> launched together with Waypoint and Bygone. Code id `tally`.
>
> **Source of truth for Tally, the 8th game.** It follows `docs/adding-a-new-game.md` and reuses the
> Waypoint/Pounce patterns (generated content, Admin "Generate", tests in `tools/`). Name screen and the
> three twist options: `tally-options.md` (removed 2026-12-24; in git history). Playable sample of the chosen twist:
> https://claude.ai/artifact/Mfw4JvahxN8eTa158JdELd (tab "A · Neighbours").
>
> **Owner decisions (2026-12-22):** the name stays **Tally**; the twist is **A · Neighbours**; D3–D10 as
> proposed in tally-options.md (the owner gave no changes).

**Status key:** ⬜ to do · 🔄 in progress · ✅ done · ⏸ blocked
**Size:** S ≈ under half a day · M ≈ 1 day · L ≈ 2–3 days
**Owner:** 🤖 Claude (implementation) · 👤 you

---

## 1. What Tally is

A daily numbers puzzle. **Number tiles sit on a square grid** (3×3, or 4×4 on Hard) with a gold
**target** above it. The player joins two tiles with + − × ÷ to make a new number, again and again,
until a join makes the target exactly.

**The twist that makes it ours (Neighbours):** a tile can only join a **neighbour**: the next tile
straight up, down, left or right. Empty cells don't block: the neighbour is the first tile in that
direction. The answer lands **where the second tile was**, and the first tile's cell empties. So the
layout is part of the puzzle: *where* you build matters as much as *what* you build.

**How it differs from the target-number games** (NYT Digits, Nerdle Targets, the Google Play "Tally:
Daily Number Puzzle" app, the Countdown numbers round): in those any number joins any other. In Tally
the grid decides which numbers can meet, and every join changes who is next to whom.

| Rule | Detail |
|---|---|
| A join | Tap a tile, an operator, then a neighbouring tile (keyboard: arrows + keys, §E2) |
| + and × | As written |
| − | Always the bigger number minus the smaller one; a join that would make 0 is refused |
| ÷ | Always the bigger number divided by the smaller one; it must divide exactly |
| Where it lands | On the second tile's cell; the first tile's cell becomes empty |
| Win | Any join that makes the target. No partial credit (exact hits only, D4) |
| Undo / Restart | Unlimited, no fail state (like Pounce and Waypoint) |

Taking the bigger number first for − and ÷ (a small change from the sample, where the wrong order
was refused) means the player never gets an "order" error. The only thing the tap order decides is
**where the answer lands**, which is the point of the twist.

| Mode | Shape |
|---|---|
| **Daily** | One 3×3 board per day, the same for everyone. |
| **Classic** | Easy 3×3 (targets up to 100) · Medium 3×3 (targets up to 500, needs × or ÷) · Hard 4×4. Unsolved boards first. |
| **Number Run** (Tournament) | 5 timed boards, 3 min each (3×3 → 4×4). A solved board banks 30; a board that runs out of time banks 10 and the run continues. Completion bonus at the end, + 25 if all five were solved. |

Names (proposed in TA-02, confirmed by the owner 2026-12-23): hints = **Nudge**, the no-hints bonus =
**Bullseye**, the tournament = **Number Run** (Quilt has Patchwork Runs, Pounce Nine Lives Runs).

**Content is generated, not written** (Pounce's and Waypoint's model): Admin → Tally → Generate makes a
year of Dailies in the browser, each proven solvable and graded by the solver.

### Data shape (one board ≈ 250 bytes)

```json
{
  "difficulty": "daily", "size": 3,
  "tiles": [7, 3, 25, 8, 2, 100, 4, 6, 9],
  "target": 742,
  "solution": [{ "from": 4, "to": 1, "op": "+", "value": 5 }, "..."],
  "grade": { "moves": 4, "ways": 3, "nodes": 18000 }
}
```

`tiles` are row-major (`y * size + x`). `solution` is one shortest solution (the generator's, checked
by the solver); `grade.moves` is the fewest joins that make the target, `grade.ways` how many
different shortest solutions there are (capped), `grade.nodes` the solver's effort.

gameTypes: `tally` · `tally-classic` · `tally-tournament` · `tally-tournament-bonus`. gameId `tally`,
URL `/tally`. Collections: `tallyDailyPuzzles` (+ `_meta`), `tallyClassicPuzzles`, `tallyTournaments`,
`tallyTournamentAttempts`.

---

## 2. Decisions (owner, 2026-12-22)

| # | Decision | Accepted | Affects |
|---|---|---|---|
| D1 | Name | ✅ **Tally** (kept; it ships with the Neighbours twist so it isn't the Google Play app's game) | — |
| D2 | Twist | ✅ **A · Neighbours** | T-101 onwards |
| D3 | Sizes | Daily 3×3 · Easy 3×3 (targets ≤ ~100) · Medium 3×3 (≤ ~500, needs × or ÷) · Hard 4×4 · Number Run 3×3 → 4×4 | T-101, T-401 |
| D4 | Exact hits only | **Yes**. Unlimited undo, no fail state; no partial credit | T-205 |
| D5 | Daily scoring | 10 + time bonus (≤1 min 10 / ≤2 min 8 / ≤4 min 6 / else 5) − 3 per Nudge (never below 5) + 5 **Bullseye** (no Nudges, no Restart); max 25, cap 30 | T-302 |
| D6 | Classic scoring | Daily × 0.8 / 1 / 1.3 (max 33), unsolved boards first | T-401 |
| D7 | Nudges | Unlimited, −3 each: highlight the next two tiles and the operator of a solution that still works from the player's **current** board (the solver works it out live), with one sentence ("742 is 7 × 106: build 106 first"). If the board can no longer reach the target, the Nudge says so and undoes back to the last board that can | T-103, T-204 |
| D8 | Number Run | 5 boards · 3 min each · 30 solved / 10 timed out · admin-set completion bonus + 25 if all five solved (Waypoint's Expedition shape) | T-501 |
| D9 | Launch content | 365 Daily · 100 per Classic level · 10 Number Runs (all generated) | O-08 |
| D10 | Daily replay | One scored solve per day | T-302 |

---

## Summary

| Epic | Tickets | Claude days (approx.) | Status |
|---|---|---|---|
| E1 Puzzle core | T-101 – T-105 | 5 | ✅ |
| E2 Engine | T-201 – T-206 | 4.5 | ✅ |
| E3 Daily end-to-end | T-301 – T-305 | 3.5 | ✅ |
| E4 Classic | T-401 | 1 | ✅ |
| E5 Number Run | T-501 – T-502 | 2.5 | ✅ |
| E6 Admin | T-601 – T-603 | 3 | ✅ |
| E7 Progression, SEO, docs | T-701 – T-705 | 2 | 🔄 |
| E8 Test & release | T-801 – T-802 | 1.5 | ✅ |
| **Total** | **28 tickets** | **~23 working days** | |
| Owner (you) | O-01 – O-11 | — | 4 of 11 done |

---

## E1 — Puzzle core (no UI) · sessions TA-03, TA-04

**T-101 · Board generator** · M · 🤖 · ✅ 2026-12-22 (TA-03: 100 boards per level valid, shortest and in band; worst ~120 ms on a Mac. Hard is exactly 3 joins with ≤ 8 ways among 16 tiles, since 4-join 4×4 proofs cost up to 1.4 s)
`src/js/games/tally/tally-generator.js`, seeded (`mulberry32(stringToSeed('tally|difficulty|seed'))`).
- Tiles: 3×3 = seven small (1–9), one middle (10, 12, 15, 20, 25), one large (25, 50, 75, 100),
  shuffled; 4×4 = twelve small, two middle, two large.
- Walk a random chain of joins (mostly building on the last answer, as in the sample) and take the
  last answer as the target, inside the difficulty's band (`DIFFICULTIES`: target range, joins).
- Refuse a board whose target is already a tile, is reachable in fewer joins than the difficulty's
  floor, or needs no × / ÷ on Medium.
- **Done when:** 100 boards per difficulty generate, all solvable and graded, seed-stable.

**T-102 · Solver** · L · 🤖 · ✅ 2026-12-22 (TA-03: agrees with brute force on 300 boards, moves and ways; a 4×4 Hard grades in ≤ 70 ms)
`tally-solver.js`: pure. `legalJoins(board)`, `applyJoin()`, `neighbourOf()` (the first tile straight
each way), `solve(board, { maxDepth, maxSteps, countWays })` → shortest solution + how many different
shortest solutions, by iterative deepening with a table of boards already proven to fail at that depth.
Search effort is capped in **steps**, never seconds, so a seed gives the same board on every device.
**Done when:** it agrees with a plain brute force on 300 small boards, and a 4×4 Hard board grades in
< 500 ms on a Mac.

**T-103 · Nudge engine** · M · 🤖 · ✅ 2026-12-22 (TA-04: Nudges alone solve all 4,000 soak boards in their shortest number of joins; ≤ 255 ms on a 4×4. "Can't make it any more" only when proven; otherwise "There's no short way from here")
`tally-hints.js`: `nudge(board, history)` → the next join of a shortest solution from the current
board (`{ from, op, to, value, sentence }`), or, if the target can't be reached any more, the latest
earlier board that can (`{ undoTo, sentence }`). One sentence, e.g. "4 × 25 makes 100: that's the
target." / "742 is 7 × 106: build 106 first."

**T-104 · Grader + validator** · S · 🤖 · ✅ 2026-12-22 (TA-04: 11 broken-board cases caught)
`validatePuzzle(puzzle)` (size, tile values 1–100, target not a tile, the stored solution replays to
the target with legal joins, grade matches) with readable errors for Admin; `puzzleWarnings()` for
grades outside the difficulty band.

**T-105 · Soak test** · S · 🤖 · ✅ 2026-12-22 (TA-04: `node tools/tally-soak-test.mjs`, ~50 s, all green)
`tools/tally-soak-test.mjs`: solver vs brute force, 1000 boards per difficulty (valid, seed-stable,
timing, grade spread), Nudges from random part-played boards (each Nudge keeps the board solvable;
Nudges alone solve every board), 10 Number Runs.

---

## E2 — Engine · sessions TA-05, TA-06

**T-201 · Board render** · M · 🤖 · ✅ 2026-12-22 (TA-05: 4×4 tiles 73 px on a 360 px phone)
`tally-engine.js` `mountTallyBoard()`: the grid of tiles (fixed equal tracks, `minmax(0, 1fr)`, the
Pounce Safari lesson), empty cells as outlines, the gold target, the four operator keys.

**T-202 · Input** · M · 🤖 · ✅ 2026-12-22 (TA-05: mouse, touch, keyboard checked in Chrome and WebKit by `tools/tally-browser-test.mjs`)
Tap a tile → it lifts; tap an operator → the tile's neighbours glow and the rest dim; tap a
neighbour → the join. Tapping the lifted tile again drops it; tapping another tile before an operator
moves the selection. Keyboard: arrows move a focus ring, Enter/Space picks, + − * / (and x) pick the
operator, Backspace or ⌘/Ctrl+Z undoes, Escape drops the selection; every join announced for screen
readers. Undo and Restart.

**T-203 · Feedback + motion** · S · 🤖 · ✅ 2026-12-22 (TA-06)
Gentle nudge text when a join is refused ("Only a neighbour can join…", "That doesn't divide
exactly.", "That would make 0."); the answer pops in on its tile; on a solve the target tile turns
gold and the target badge pulses. Respects `prefers-reduced-motion`.

**T-204 · Working + Nudge panel** · S · 🤖 · ✅ 2026-12-22 (TA-06)
The player's working, one line per join ("25 × 4 = 100"); Nudge button → highlights the two tiles and
the operator and shows the sentence; counts Nudges.

**T-205 · Stats + lifecycle** · S · 🤖 · ✅ 2026-12-22 (TA-06: `onComplete({ won, timedOut, timeTakenSeconds, joins, nudges, restarts, bullseye })`)
Time (stopwatch from the first tap; countdown for Number Run), joins, Nudges; Bullseye tracking;
one `onComplete({ won, timedOut, timeTakenSeconds, nudges, restarts, bullseye })` + `destroy()`.

**T-206 · Styles** · S · 🤖 · ✅ 2026-12-22 (TA-06: browser test 66 checks pass in Chrome and WebKit)
`src/css/pages/tally.css` (`ta-` prefix) with `--color-tally-*` tokens in `base.css`, colours from the
logo (coloured tiles, gold target). 4×4 readable on a 360 px phone. **Chrome + WebKit** check.

---

## E3 — Daily end-to-end · sessions TA-07, TA-08

**T-301 · Page + routing** · M · 🤖 · ✅ 2026-12-22 (TA-07: `noindex`, no sitemap entry while hidden)
`src/html/tally.html` (`noindex` while hidden, no sitemap entry; 3 tabs Daily / Classic / Number Run,
ad slots, How to Play with a worked example, Tips & Strategy, ~20-question FAQ, meta/og tags),
`tally-page.js` (`trySessionOrGuest()`, one `activeRound`, `?tab=`), `firebase.json` rewrite.

**T-302 · Daily data + scoring** · M · 🤖 · ✅ 2026-12-22 (TA-07; XP/streak in TA-08) · *D5, D10*
`tally-daily-data.js` + `tally-scoring.js`. `gameDate` **and** `scoreDate`; both share flags `false`.

**T-303 · Summary + share** · S · 🤖 · ✅ 2026-12-22 (TA-08: share link tagged `?utm_source=share`)
Summary popup (adapted from Waypoint's), share text without the working, e.g.
`🎯 Daily Tally #12 — Bullseye! · 1:42 · 4 joins`, link tagged `?utm_source=share`, +20 / +10 bonuses.

**T-304 · Firestore rules** · M · 🤖 · ✅ 2026-12-22 (TA-08)
The four collections + attempts; caps for all four gameTypes; share lists; all 18 achievement ids and
both championship `gameId` lists, at the same time as `tally` goes into `GAMES`.

**T-305 · Site wiring** · S · 🤖 · ✅ 2026-12-22 (TA-08; hidden: the home tile goes into index.html at launch, SH-3)
`GAMES` (`launched: false`), `GAME_LABELS`, `AD_SLOTS` + Admin ad forms, Daily Activity rows, guest
clean-up, tiles from the logo (`tile-tally.png`, `home-tile-tally.png`; the home tile goes in at
launch, SH-3). **Done when:** the e2e test shows a Daily solve saved, scored and shared.

---

## E4 — Classic · session TA-09

**T-401 · Classic** · M · 🤖 · ✅ 2026-12-22 (TA-09) · *D3, D6*
`tally-classic-data.js`: Easy / Medium / Hard picker, unsolved boards first, scoring × 0.8 / 1 / 1.3.

---

## E5 — Number Run · sessions TA-09, TA-10

**T-501 · Number Run data** · L · 🤖 · ✅ 2026-12-22 (TA-09; per-board time `config/tallyTournamentSettings`, default 180 s) · *D8*
`tally-tournament-data.js` on Waypoint's Expedition shape: list / start / continue, per-board
countdown (`config/tallyTournamentSettings`, default 180 s), 30 / 10 banked per board in one
transaction, completion bonus + 25 for a clean run, retry-safe finish.

**T-502 · Number Run UI** · S · 🤖 · ✅ 2026-12-22 (TA-10)
Progress as five target badges (✓ / ✕ / current), summary popup.

---

## E6 — Admin · sessions TA-10, TA-11

**T-601 · Admin section** · M · 🤖 · ✅ 2026-12-22 (TA-10; the Generate flow, builder and settings form are T-602 / T-603)
`tally-admin.js` + `tally-admin-page.js` (the two-module pattern): Daily (year → month) and Classic (by
level) tables with View / Regenerate (+ Delete for Classic), JSON import/export.

**T-602 · Generate in the browser** · M · 🤖 · ✅ 2026-12-22 (TA-11; 365 Dailies in ~4 s)
Count + level (+ start date for #1) → Generate with progress → preview (grade spread, warnings,
sample boards) → Add, all-or-nothing, duplicates refused.

**T-603 · Number Run builder + settings** · S · 🤖 · ✅ 2026-12-22 (TA-11; completion bonus capped at 1975)
One or many runs, Active / Inactive, completion bonus ≤ 1975; `tallyTournamentSettings` form.

---

## E7 — Progression, SEO, docs · sessions TA-12, TA-13

**T-701 · Badges** · S · 🤖 · ✅ 2026-12-22 (TA-12: art from OneDrive `badges/tally/`, backgrounds removed, 240 px, `CUSTOM_IMAGES`; checked on dark and light)
18 badges → `tools/process-badges.py` → 240 px → `CUSTOM_IMAGES`; checked on dark and light.

**T-702 · Tiles** · S · 🤖 · ✅ 2026-12-22 (TA-08; copies in OneDrive `logos/tiles/`)
`tile-tally.png` and `home-tile-tally.png` from `logos/tally.png` (done in TA-08 with T-305).

**T-703 · SEO + share image** · S · 🤖 · ✅ 2026-12-23 (TA-07 / TA-12: How to Play, Tips & Strategy, 21-question FAQ, og/twitter tags, share image) · needs O-05
Tips & Strategy, FAQ, og/twitter tags, `fb-share-tally.png` from the logo (needs a tagline).

**T-704 · Docs** · S · 🤖 · ✅ 2026-12-22 (TA-13: game CLAUDE.md with Lessons, content guide → Tally, `src/js/CLAUDE.md` layout, `adding-a-new-game.md` lessons; the docs that list the live games change at the joint launch, SH-3)
`src/js/games/tally/CLAUDE.md`, content guide section, `src/js/CLAUDE.md` layout, admin CLAUDE.md.

**T-705 · Meta Pixel** · S · 🤖 · ✅ 2026-12-22 (TA-12: already covered — every save calls `trackGameCompleted()`, which fires `GameCompleted` with the gameType)
`GameCompleted` for `tally` / `tally-classic` / `tally-tournament`.

---

## E8 — Test & release · session TA-13

**T-801 · Test pass** · M · 🤖 · ✅ 2026-12-22 (TA-13: 13 suites, 592 checks, all pass — see `docs/tally-release-notes.md`)
Soak 1000, engine browser test (**Chrome + WebKit**), e2e Daily / modes / admin on the emulators,
site smoke.

**T-802 · Release notes** · S · 🤖 · ✅ 2026-12-22 (`docs/tally-release-notes.md`)
`docs/tally-release-notes.md`: deploy order (deploy → Admin Generate + Add), rollback.

---

## Owner backlog (you)

| ID | Task | Needed by | Status |
|---|---|---|---|
| O-01 | Choose the twist and accept or change D3–D10 | before E1 | ✅ 2026-12-22 — Neighbours, D3–D10 as proposed |
| O-02 | Name | — | ✅ 2026-12-22 — **Tally** kept |
| O-03 | Logo | T-702 | ✅ `logos/tally.png` in OneDrive (tiles cut from it in TA-08) |
| O-04 | 18 achievement badges | T-701 | ✅ 2026-12-22 — made in the ChatGPT chat, in OneDrive `badges/tally/` |
| O-05 | A share-image tagline (Claude makes the image from the logo) | T-703 | ✅ 2026-12-23 — "Join the tiles, hit the target." |
| O-06 | Feature names: Nudge, Bullseye, Number Run (accept or change) | before TA-08 | ✅ 2026-12-23 — kept as proposed |
| O-07 | Play-test the engine sample on your phone and in Safari | after E2 | ⬜ **ready 2026-12-22:** `tools/tally-preview.html` (see the TA-06 notes in `src/js/games/tally/CLAUDE.md`) |
| O-08 | Generate content in Admin → Tally (365 Daily, 100 per Classic level, 10 Number Runs) | after deploy | ⬜ |
| O-09 | Final play-test (phone, desktop, Safari) | after T-801 | ⬜ ready: `tools/tally-preview.html` now, or the hidden live page after TA-14 |
| O-10 | Approve the hidden deploy | after T-802 | ⬜ |
| O-11 | Launch: Google indexing for `/tally`, launch post | launch | ⬜ |
