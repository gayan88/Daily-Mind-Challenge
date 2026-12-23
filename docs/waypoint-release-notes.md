# Waypoint — Release Notes & Deploy Steps

> Release: Waypoint, the seventh game, built **hidden** (`launched: false`) on branch
> `next-three-games` (commits `aee6bf2` SH-1 → `6dd8051` WP-11, plus WP-13). Release-tested locally on
> 2026-12-22 (session WP-13). **Not deployed yet**: the hidden deploy is session WP-14 and needs the
> owner's approval (O-10). Waypoint goes **live for players only at the joint launch** with Tally and
> Bygone (SH-4). Plan: `docs/next-three-games-plan.md`; tickets and decisions: `docs/waypoint-backlog.md`.

## What's in this release

**New game — Waypoint** (`/waypoint`, hidden): a path puzzle. Draw one line from pin 1 through every
cell of the grid, passing the numbered map pins in order. Each board has exactly one route.

- **Daily Challenge** — one shared 7×7 board per day. 10 for solving + speed bonus (≤1 min 10 / ≤2 min 8
  / ≤4 min 6 / else 5) − 3 per Route Tip (never below 5) + 5 **True North** (no tips, no Clear line);
  max 25. One scored solve a day; the already-played view shows the finished route.
- **Classic** — Easy 5×5 / Medium 6×6 / Hard 8×8 with walls; unlimited replays, unsolved boards first;
  the Daily formula × 0.8 / 1 / 1.3 (best 20 / 25 / 33).
- **Expedition** (Tournament) — five timed boards (5×5 → 8×8, default 180 s each, admin setting). A
  solved board banks 30, one that runs out of time 10, and the Expedition carries on; finishing adds
  its completion bonus, + 25 if all five were solved. Progress is a **map route**: a pin per board
  (✓ / ✕ / current), a flag at the end.
- **Route Tips** — keep the right part of your line, draw the next stretch and say in one sentence
  why it's forced.
- Points popup with both share bonuses (+20 community, +10 friends); **shared links are tagged
  `?utm_source=share`** (the first game to do this; marketing plan §5). XP and streak via the Daily.
- Hidden wiring: `GAMES` entry with `launched: false`, Firestore rules for every Waypoint collection
  and gameType, the 18 achievement ids, championship lists, profile labels, 2 ad slots, Admin
  activity rows, guest clean-up, tiles from the owner's logo. The page has `noindex` and no sitemap
  entry, home tile or links until launch.

**Admin → Waypoint (hidden until launch)** — no content to write: **Generate** makes Daily / Classic
boards in the browser (365 Dailies in about 6 s), each proven to have exactly one route; preview →
**Add** (all-or-nothing, duplicates refused). Regenerate / Delete per board, JSON import / Download,
Expeditions one at a time or in bulk, and the Expedition settings form. Guide:
`docs/content-creation-guide.md` → Waypoint.

**Shared changes in the same branch (players WILL see these at the hidden deploy):**

- **SH-2: Perfect Day, Daily Mind Champion, Triple Threat and the perfect-day XP bonus now need any 5
  Dailies in one day**, not every Daily (so adding games doesn't make them harder). Worth a line to
  players when it goes out.
- SH-1: the hidden-launch switch itself (no visible change while every launched game is unchanged).

## Release testing (2026-12-22, Firebase emulators; Chrome + WebKit where marked)

| Suite | Script | Result |
|---|---|---|
| Solver vs brute force, rules check | `waypoint-solver-test.mjs` | 16/16 |
| Generator: 100 boards per difficulty valid, unique, seed-stable | `waypoint-generator-test.mjs` | 19/19 |
| Soak: 1,000 boards per difficulty + Expedition boards, validator, Route Tips on every board, 10 Expeditions | `waypoint-soak-test.mjs 1000` | 32/32 (86 s) |
| Scoring (Daily, Classic, Expedition bonus) | `waypoint-scoring-test.mjs` | 14/14 |
| Engine: drawing (mouse, touch, keyboard), tips, round, phone sizes — **Chrome + WebKit** | `waypoint-browser-test.mjs` | 106/106 |
| Daily end to end: signed-out page, guest, tip + solve, score doc, both shares via the rules, already played, tabs, hidden from the leaderboard picker but listed at `?game=waypoint`, profile label, no home tile — **Chrome + WebKit** | `waypoint-e2e-test.mjs` | 74/74 |
| Classic + Expedition data under the rules + an Expedition played through the screens — **Chrome + WebKit** | `waypoint-e2e-modes-test.mjs` | 86/86 |
| Admin on a fresh database: imports, Generate 365, Classic, Download, Expeditions table + builder, settings | `waypoint-e2e-admin-test.mjs` | 38/38 |
| Hidden-launch switch (registry, noindex, sitemap, home tile) | `launch-switch-test.mjs` | 45/45 |
| "Any 5 Dailies" day summary | `daily-day-test.mjs` | 15/15 |
| Regression: Pounce Daily, modes and Admin | `pounce-e2e-*.mjs` | 26/26 · 23/23 · 23/23 |
| Regression smoke: home, every mode tab of the six live games, leaderboard, profile | `site-smoke-test.mjs` | 9/9 |

This test pass found no new problems. Earlier sessions' findings are in the backlog's per-session
notes and `src/js/games/waypoint/CLAUDE.md` → Lessons (e.g. WebKit's emulator channel noise, now
filtered in the tests).

**Not tested yet:** real phones and real Safari (the owner's play-tests O-07 / O-09), production
Firestore. No new composite index is needed (single-field and two-equality queries only).

**Still to do before Waypoint is at 100%:** the owner's play-tests (O-07 / O-09), then WP-14 — the
hidden deploy and content. (WP-12 — badges, share image, Pixel — done 2026-12-23.)

## Hidden deploy (session WP-14, needs the owner's approval)

> **Done 2026-12-23** (owner approved; Waypoint, Tally and Bygone together, hosting + rules from
> `next-three-games` after merging `main` into it). Live check passed. Step 3 (content in Admin) is next.
> Until the branch is merged into `main`, deploy only from `next-three-games`.

Deploying puts Waypoint's page and Admin section live **but hidden**: players can't see it anywhere
(noindex, no home tile, not in the leaderboard picker, not counted in achievements or championships).

1. Right account and project:

   ```bash
   firebase login:use lazyprogrammer88@gmail.com
   ```

2. Deploy hosting and rules **together** from the `next-three-games` branch (the new rules are
   needed by the Waypoint pages; the branch also carries SH-1 / SH-2 above):

   ```bash
   firebase deploy --only hosting,firestore:rules --project playdailymindchallenge
   ```

   No `firestore:indexes` change.

3. Open **Admin → Waypoint (hidden until launch)** and add content (O-08):
   - **Daily Boards:** start date = the planned launch day (before it, testers get #1 as a preview),
     365 → Generate → Add.
   - **Classic Boards:** Easy, Medium, Hard, 100 each → Generate → Add.
   - **Expeditions:** "Create many Expeditions", 10, Inactive → activate one or two.
   - Opening the section once creates `config/waypointTournamentSettings` (180 s).
4. Claude then checks it live: `/waypoint` loads, a Daily can be played by a test account, nothing
   shows on the home page or leaderboard picker, no console errors.

## At the joint launch (SH-4, with Tally and Bygone)

Switch `launched: true` in `game-registry.js`, add the home tile (`home-tile-waypoint.png` is ready)
and the sitemap entry, remove `noindex` — `node tools/launch-switch-test.mjs` lists anything missing —
then deploy, submit `/waypoint` to Bing via IndexNow, and request Google indexing (O-11).

## Rollback

Hosting: Firebase console → Hosting → release history → roll back to the previous release.
Rules: redeploy `main`'s rules — `git show main:firebase/firestore.rules > /tmp/rules.prev`, copy it
over `firebase/firestore.rules` and `firebase deploy --only firestore:rules`. Waypoint content and any
test scores stay in Firestore and reappear if it's redeployed.
