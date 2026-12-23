# Tally — Release Notes & Deploy Steps

> Release: Tally, the eighth game, built **hidden** (`launched: false`) on branch `next-three-games`
> (commits `13d0643` TA-02 → `cc2c3d3` TA-12, plus TA-13). Release-tested locally on 2026-12-22
> (session TA-13). **Not deployed yet**: the hidden deploy is session TA-14 and needs the owner's
> approval (O-10). Tally goes **live for players only at the joint launch** with Waypoint and Bygone
> (SH-4). Plan: `docs/next-three-games-plan.md`; tickets and decisions: `docs/tally-backlog.md`.

## What's in this release

**New game — Tally** (`/tally`, hidden): a numbers puzzle with the **Neighbours** twist. Number tiles
sit on a grid with a gold target; join a tile with a **neighbour** (the next tile straight up, down,
left or right; empty cells don't block) using + − × ÷. The answer lands where the second tile was and
the first cell empties, so where you build matters. The first join that makes the target wins.
− and ÷ always use the bigger number first; no 0; ÷ must be exact.

- **Daily Challenge** — one shared 3×3 board per day (target 100–999, 3–4 joins at best). 10 for
  solving + speed bonus (≤1 min 10 / ≤2 min 8 / ≤4 min 6 / else 5) − 3 per Nudge (never below 5) + 5
  **Bullseye** (no Nudges, no Restart); max 25. One scored solve a day; the already-played view shows
  a solved board.
- **Classic** — Easy 3×3 (targets up to 100) / Medium 3×3 (up to 500, needs × or ÷) / Hard 4×4
  (exactly 3 joins, few ways); unlimited replays, unsolved boards first; the Daily formula × 0.8 / 1 /
  1.3 (best 20 / 25 / 33).
- **Number Run** (Tournament) — five timed boards (three 3×3, two 4×4; default 180 s each, admin
  setting). A solved board banks 30, one that runs out of time 10, and the run carries on; finishing
  adds its completion bonus, + 25 if all five were solved. Progress is a row of tile badges
  (✓ / ✕ / current) and a finish flag.
- **Nudges** — work from the player's current board: mark the next two tiles and the operator of a
  shortest way that still reaches the target, with one sentence ("399 is 57 × 7: make 7 first with
  8 − 1"). If the board can't make the target any more, the Nudge goes back to the last board that can.
- Points popup with both share bonuses (+20 community, +10 friends); shared links tagged
  `?utm_source=share`; share text shows the target, joins, time and Nudges, never the working. XP and
  streak via the Daily.
- Hidden wiring: `GAMES` entry with `launched: false`, Firestore rules for every Tally collection and
  gameType, the 18 achievement ids, championship lists, profile labels, 2 ad slots, Admin activity
  rows, guest clean-up, tiles from the owner's logo, the 18 badges (shown from launch). The page has
  `noindex` and no sitemap entry, home tile or links until launch.

**Admin → Tally (hidden until launch)** — no content to write: **Generate** makes Daily / Classic
boards in the browser (365 Dailies in about 4 s), each checked by the solver; preview → **Add**
(all-or-nothing, duplicates refused). Regenerate / Delete per board, JSON import (checked by the
solver) / Download, Number Runs one at a time or in bulk, and the Number Run settings form. Guide:
`docs/content-creation-guide.md` → Tally.

**Shared changes in the same branch:** as listed in `docs/waypoint-release-notes.md` (SH-1 hidden-launch
switch; SH-2 "any 5 Dailies in one day" for Perfect Day, Daily Mind Champion and Triple Threat).

## Release testing (2026-12-22, Firebase emulators; Chrome + WebKit where marked)

| Suite | Script | Result |
|---|---|---|
| Join rules, solver vs brute force (fewest joins and number of ways, 300 boards) | `tally-solver-test.mjs` | 18/18 |
| Generator: 100 boards per level valid, shortest, in band, seed-stable; 10 Number Runs | `tally-generator-test.mjs` | 14/14 |
| Soak: solver vs brute force (500), 11 broken boards, 1,000 boards per level, Nudges alone solve every board, Nudges from part-played boards, 10 Number Runs | `tally-soak-test.mjs 1000` | 27/27 (52 s) |
| Scoring (Daily, Classic, Number Run bonus) | `tally-scoring-test.mjs` | 14/14 |
| Engine: board, joins, refusals, keyboard, touch on a 360 px phone, round, Nudges (incl. going back), Bullseye, Restart, countdown, reduced motion — **Chrome + WebKit** | `tally-browser-test.mjs` | 132/132 |
| Daily end to end: signed-out page, guest, Nudge + solve, score doc, both shares via the rules, already played, tabs, hidden from the leaderboard picker but listed at `?game=tally`, profile label, no home tile — **Chrome + WebKit** | `tally-e2e-test.mjs` | 78/78 |
| Classic + Number Run data under the rules + a Number Run played through the screens — **Chrome + WebKit** | `tally-e2e-modes-test.mjs` | 88/88 |
| Admin on a fresh database: imports (solver-checked), Generate 365, Classic + Hard, Download, Number Runs table + builder, settings | `tally-e2e-admin-test.mjs` | 39/39 |
| Hidden-launch switch (registry, noindex, sitemap, home tile) for all three hidden games | `launch-switch-test.mjs` | 55/55 |
| "Any 5 Dailies" day summary | `daily-day-test.mjs` | 15/15 |
| Regression: Waypoint Daily (Chrome + WebKit), Bygone Daily (Chrome) | `waypoint-e2e-test.mjs`, `bygone-e2e-test.mjs` | 74/74 · 29/29 |
| Regression smoke: home, every mode tab of the six live games, leaderboard, profile | `site-smoke-test.mjs` | 9/9 |

**592 checks, all pass.** Problems found while building and fixed (details in
`src/js/games/tally/CLAUDE.md` → Lessons): Safari didn't send keys to the board after a tap (TA-05);
a Nudge called two solvable boards impossible after a capped search (TA-04).

**Not tested yet:** real phones and real Safari (the owner's play-tests O-07 / O-09; the sample is
`tools/tally-preview.html`), production Firestore. No new composite index is needed (single-field and
two-equality queries only).

**Still to do before Tally is at 100%:** the owner's play-tests (O-07 / O-09), then TA-14 — the hidden
deploy and content. (The share image `fb-share-tally.png` was made 2026-12-23.)

## Hidden deploy (session TA-14, needs the owner's approval)

> **Done 2026-12-23** (owner approved; Waypoint, Tally and Bygone together, hosting + rules from
> `next-three-games` after merging `main` into it). Live check passed. Step 3 (content in Admin) is next.
> Until the branch is merged into `main`, deploy only from `next-three-games`.

Deploying puts Tally's page and Admin section live **but hidden**: players can't see it anywhere
(noindex, no home tile, not in the leaderboard picker, not counted in achievements or championships).
It can go out together with Waypoint's and Bygone's hidden deploys (WP-14, BY-17): one deploy from this
branch carries all three.

1. Right account and project:

   ```bash
   firebase login:use lazyprogrammer88@gmail.com
   ```

2. Deploy hosting and rules **together** from the `next-three-games` branch:

   ```bash
   firebase deploy --only hosting,firestore:rules --project playdailymindchallenge
   ```

   No `firestore:indexes` change.

3. Open **Admin → Tally (hidden until launch)** and add content (O-08):
   - **Daily Boards:** start date = the planned launch day (before it, testers get #1 as a preview),
     365 → Generate → Add.
   - **Classic Boards:** Easy, Medium, Hard, 100 each → Generate → Add.
   - **Number Runs:** "Create many Number Runs", 10, Inactive → activate one or two.
   - Opening the section once creates `config/tallyTournamentSettings` (180 s).
4. Claude then checks it live: `/tally` loads, a Daily can be played by a test account, nothing shows
   on the home page or leaderboard picker, no console errors.

## At the joint launch (SH-4, with Waypoint and Bygone)

Switch `launched: true` in `game-registry.js`, add the home tile (`home-tile-tally.png` is ready) and
the sitemap entry, remove `noindex` — `node tools/launch-switch-test.mjs` lists anything missing — then
deploy, submit `/tally` to Bing via IndexNow, and request Google indexing (O-11). The 18 badges appear
by themselves once the game is launched.

## Rollback

Hosting: Firebase console → Hosting → release history → roll back to the previous release.
Rules: redeploy `main`'s rules — `git show main:firebase/firestore.rules > /tmp/rules.prev`, copy it
over `firebase/firestore.rules` and `firebase deploy --only firestore:rules`. Tally content and any test
scores stay in Firestore and reappear if it's redeployed.
