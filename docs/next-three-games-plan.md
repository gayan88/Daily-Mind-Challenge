# Build plan: Waypoint, Tally and Bygone (games 7, 8 and 9)

> Created 2026-12-06. **The one plan for building the next three games**, with weighted tasks so
> progress can be tracked as percentages. Background, names and logos: [game-pipeline.md](game-pipeline.md).
> Waypoint's detailed tickets: [waypoint-backlog.md](waypoint-backlog.md) (was trail-backlog.md).
> Every game also follows [adding-a-new-game.md](adding-a-new-game.md).

## 0. Start condition and launch rule

- **Start:** [marketing-plan.md](marketing-plan.md) rule 1 says no new games until the player goal is
  met. Building starts when the owner lifts that rule (at a monthly review, or by an explicit decision
  recorded in the marketing plan's log).
- **Launch rule (owner, 2026-12-06):** a game appears on the **home page only when it is fully developed
  and its content is loaded**. Until then it is built and tested on the live site but hidden (section 2).
  All three launch together in one release (section 7), which also makes one "3 new games" marketing
  moment.

## 1. Progress at a glance

**How percentages are counted:** every task has a weight. ⬜ to do = 0% of its weight, 🔄 in progress =
half, ✅ done = all of it. A game's % is the sum over its tasks (each game's weights add up to 100). The
overall % weights each part by its size.

| Part | Share of the whole | Size (Claude days) | Progress | Status |
|---|---|---|---|---|
| Shared work (hidden launch switch, achievements, home page, launch) | 7% | about 6 | 45% | 🔄 |
| Waypoint (7th, path puzzle) | 32% | about 26 | 94% | 🔄 |
| Tally (8th, numbers puzzle) | 27% | about 22 | 93.5% | 🔄 |
| Bygone (9th, history puzzle) | 34% | about 28 | 85.5% | 🔄 |
| **Overall** | **100%** | **about 82** | **87.5%** | 🔄 |

Overall % = 0.07 × Shared + 0.32 × Waypoint + 0.27 × Tally + 0.34 × Bygone.
Claude updates this table at the end of every work session.

**Order:** Shared S-1 first, then Waypoint → Tally → Bygone. Bygone's fact list (B-2) is the slowest
part and the owner checks it, so it starts in parallel as soon as Waypoint's engine is done.

## 2. How a game stays hidden until launch

Built once in the shared work (S-1), then used by all three games:

- Each game in `game-registry.js` gets a **`launched: false`** switch.
- While it's off, the game's page works at its address (e.g. `/waypoint`) for testing, but:
  - it is **not** on the home page, the header menu, the leaderboard tabs or the sitemap;
  - the page has `noindex`, so Google doesn't list it;
  - it is **not** counted in "every Daily" / "all games" achievements, championships or missions,
    so existing players aren't affected;
  - its Admin section works, so content can be generated and checked on the live site.
- Launch = switching it to `true` and deploying (S-4).

**How it was built (S-1, 2026-12-06):** `game-registry.js` has `launched` on every game, plus
`LAUNCHED_GAMES`, `isGameLaunched()` and `UNLAUNCHED_SCORE_TYPES`. Achievements, profile Level cards,
championships, missions, `checkPlayedTodayAll()` (Perfect Day etc.), the home page's "played today"
badges, the leaderboard picker (a hidden game shows only via `/leaderboard?game=<id>`), Overall
leaderboard totals and Admin's marketing Top 10 all read the launched games only. Admin's own
sections still see every game. The site has no header game menu. The static lists (home tile in
`index.html`, `sitemap.xml`) and `noindex` can't read the registry, so
**`node tools/launch-switch-test.mjs`** checks them against it: for a hidden game, no tile, no
sitemap entry, no links from other pages, and `noindex` on its page; for a launched game, the
opposite. At launch its failures are the to-do list.

## 3. Shared work (7% of the whole)

| ID | Task | Who | Weight | Status |
|---|---|---|---|---|
| S-1 | **Hidden-launch switch** (section 2): registry flag; home grid, menu, leaderboard tabs, sitemap, championships, missions and "every Daily" achievements skip unlaunched games; `noindex` on unlaunched pages; tests | 🤖 | 30 | ✅ |
| S-2 | **"Every Daily" achievements → "any 5 Dailies in one day"** (Waypoint decision D10) so that 9 games don't make Perfect Day, Daily Mind Champion and Triple Threat nearly impossible; profile/achievement wording | 👤 decides, 🤖 builds | 15 | ✅ |
| S-3 | **Home page for 9 games:** grid layout (3 rows of 3), the three `home-tile-*.png` tiles made from the logos, site text that lists the games (meta descriptions, About, Terms, privacy, footer share text, README) | 🤖 | 15 | ⬜ |
| S-4 | **Launch release:** switch all three on, deploy, sitemap, IndexNow (Bing), release notes; Google "Request indexing" for the three pages | 🤖 + 👤 | 25 | ⬜ |
| S-5 | **Launch marketing:** Facebook page post and group posts, share images, log in the marketing plan | 👤 posts, 🤖 writes | 15 | ⬜ |
| | **Total** | | **100** | **45%** |

## 4. Waypoint (32% of the whole)

Path drawing: one line through every cell, passing the numbered pins (waypoints) in order. Ticket
numbers T-xxx are the detailed tickets in [waypoint-backlog.md](waypoint-backlog.md).

| ID | Phase | Tasks (detail in the backlog) | Who | Weight | Status |
|---|---|---|---|---|---|
| W-1 | Decisions | D2–D10 accepted or changed (D1 name = Waypoint ✅); renamed: Route Tips, True North, Expedition | 👤 | 3 | ✅ |
| W-2 | Puzzle core | T-101 path generator, T-102 uniqueness solver, T-103 tips, T-104 grader, T-105 soak test | 🤖 | 15 | ✅ |
| W-3 | Engine | T-201 to T-206: board, drawing, feedback, tips panel, stats, styles; Safari/WebKit check | 🤖 | 15 | ✅ |
| W-4 | Daily end-to-end | T-301 page, T-302 data + scoring, T-303 summary + share (with tagged link), T-304 rules, T-305 wiring | 🤖 | 15 | ✅ |
| W-5 | Classic | T-401 | 🤖 | 7 | ✅ |
| W-6 | Tournament | T-501, T-502 | 🤖 | 10 | ✅ |
| W-7 | Admin + generator | T-601, T-602, T-603 | 🤖 | 10 | ✅ |
| W-8 | Progression + badges | 18 badges made (O-04) 👤, processed and wired (T-701) 🤖, rules allow-list, T-705 Pixel | 👤 + 🤖 | 5 | ✅ |
| W-9 | Page content | T-702 tiles, T-703 SEO: How to Play, tips, ~20-question FAQ, share image (tagline 👤) | 🤖 | 5 | ✅ |
| W-10 | Docs | T-704: game CLAUDE.md, content guide, every doc listing the games | 🤖 | 3 | ✅ |
| W-11 | Tests | T-801 test pass in `tools/`; owner play-tests on phone, desktop and Safari (O-07, O-09) | 🤖 + 👤 | 7 | 🔄 |
| W-12 | Content loaded | Hidden deploy, then Admin → Generate: 365 Daily, 100 per Classic level, 10 tournaments (O-08), checked live | 🤖 + 👤 | 5 | 🔄 deployed hidden 2026-12-23; content to add in Admin |
| | **Total** | | | **100** | **94%** |

## 5. Tally (27% of the whole)

Six numbers and a target; combine them with + − × ÷ to hit the target. Code id `tally`.

| ID | Phase | Tasks | Who | Weight | Status |
|---|---|---|---|---|---|
| TA-1 | Decisions | Full name screen (🤖); the **twist** that makes it ours (not NYT Digits or Nerdle's Targets); exact hits only or partial credit; hints; the three modes; scoring; launch content amounts | 👤 + 🤖 | 5 | ✅ |
| TA-2 | Puzzle core | Puzzle generator; solver that proves every target is reachable (and grades difficulty by how hard); hint engine; soak test | 🤖 | 12 | ✅ |
| TA-3 | Engine | Number tiles and operator buttons, step-by-step working shown, undo, keyboard support, stats, styles; Safari check | 🤖 | 15 | ✅ |
| TA-4 | Daily end-to-end | Page + routing, Daily data + scoring, summary + share (tagged link), rules, site wiring | 🤖 | 15 | ✅ |
| TA-5 | Classic | Easy / Medium / Hard pools, unsolved first | 🤖 | 7 | ✅ |
| TA-6 | Tournament | Timed run of puzzles, rules, completion bonus | 🤖 | 10 | ✅ |
| TA-7 | Admin + generator | Admin section (grouped tables), Generate button, tournament builder | 🤖 | 10 | ✅ |
| TA-8 | Progression + badges | 18 badges 👤 (list in game-pipeline.md), processed and wired 🤖, rules allow-list, Pixel | 👤 + 🤖 | 5 | ✅ |
| TA-9 | Page content | Tiles, How to Play, tips, FAQ, share image | 🤖 | 5 | ✅ |
| TA-10 | Docs | Game CLAUDE.md, content guide, game lists in other docs | 🤖 | 3 | ✅ 2026-12-22 |
| TA-11 | Tests | Test pass in `tools/`; owner play-tests | 🤖 + 👤 | 8 | 🔄 test pass ✅ 2026-12-22; owner play-tests open |
| TA-12 | Content loaded | Hidden deploy, generate a year of Dailies + Classic pools + tournaments, checked live | 🤖 + 👤 | 5 | 🔄 deployed hidden 2026-12-23; content to add in Admin |
| | **Total** | | | **100** | **93.5%** |

## 6. Bygone (34% of the whole)

Put historical events in the order they happened; dates revealed after each guess. Code id `bygone`.
Unlike the others, **its content can't be generated by a program**: the events and dates must be
collected and checked. That is why it's the biggest part.

| ID | Phase | Tasks | Who | Weight | Status |
|---|---|---|---|---|---|
| B-1 | Decisions | Events per puzzle, guesses allowed, scoring, hints, the three modes, themes (e.g. science, sport, inventions); how it must differ from the Timeline card game | 👤 + 🤖 | 3 | ✅ |
| B-2 | **Event bank** | About 800 events with exact dates, category, a short description and a source each; Claude drafts and cross-checks them, the owner spot-checks a sample; duplicate and ambiguous-date checks | 🤖 + 👤 | 20 | 🔄 |
| B-3 | Puzzle builder | Builds each day's set from the bank (spread of eras, no two events too close in date, difficulty grading), with no event repeated within a set period | 🤖 | 8 | ✅ |
| B-4 | Engine | Drag-to-order cards, reveal animation, stats, styles; works on phone; Safari check | 🤖 | 12 | ✅ |
| B-5 | Daily end-to-end | Page + routing, Daily data + scoring, summary + share (tagged link), rules, site wiring | 🤖 | 15 | ✅ |
| B-6 | Classic | Pools by difficulty or theme | 🤖 | 7 | ✅ |
| B-7 | Tournament | Timed run of sets, rules, completion bonus | 🤖 | 8 | ✅ |
| B-8 | Admin | Admin section: event bank editor (add/edit/import), Generate sets, tournament builder | 🤖 | 8 | ✅ |
| B-9 | Progression + badges | 18 badges 👤, processed and wired 🤖, rules allow-list, Pixel | 👤 + 🤖 | 4 | ✅ |
| B-10 | Page content | Tiles, How to Play, tips, FAQ, share image | 🤖 | 4 | ✅ |
| B-11 | Docs | Game CLAUDE.md, content guide (event-bank format), game lists | 🤖 | 2 | ✅ |
| B-12 | Tests + content loaded | Test pass in `tools/`; owner play-tests; hidden deploy; event bank imported and a year of Dailies built and checked live | 🤖 + 👤 | 9 | 🔄 |
| | **Total** | | | **100** | **85.5%** |

## 7. Launch checklist (all three together)

Launch happens only when **Shared S-1 to S-3, Waypoint, Tally and Bygone are all at 100%**.

1. Final check of each game live while hidden: Daily for the next 30 days present, Classic pools and
   tournaments present, badges showing, no console errors (🤖), and a last play-test on phone (👤).
2. Owner approves the launch.
3. S-4: switch all three on, deploy, confirm the home page shows 9 games, sitemap + IndexNow (🤖);
   Google "Request indexing" for `/waypoint`, `/tally`, `/bygone` (👤).
4. S-5: launch posts and the marketing-plan log entry.
5. Back up the OneDrive reference folder (dated zip), as after every new game.

## 8. Owner tasks in one list

| When | Task | Plan IDs |
|---|---|---|
| Before starting | Decide to lift the marketing plan's "no new games" rule | Section 0 |
| Before starting | ~~Decide D10 ("any 5 Dailies in one day")~~ ✅ accepted 2026-12-06 | S-2 |
| Before each game | Accept or change that game's decisions | W-1, TA-1, B-1 |
| During each game | Make its 18 badges (lists in game-pipeline.md) and give a share-image tagline | W-8, TA-8, B-9, W-9 |
| During Bygone | Spot-check the event bank | B-2 |
| End of each game | Play-test on phone, desktop and Safari; check content on the live (hidden) page | W-11, W-12, TA-11, TA-12, B-12 |
| Launch | Approve launch, Google indexing, launch posts | S-4, S-5 |

## 9. Work sessions (Claude Code)

The tasks above, split into **sessions**: each one is a single Claude Code sitting with one clear
result. Start a session by saying, for example, *"Run session WP-03 from next-three-games-plan.md"*.

**Rules for every session**
1. Read this plan, [adding-a-new-game.md](adding-a-new-game.md) and the game's `CLAUDE.md` (once it exists).
2. Do only that session's work. If something blocks it (a missing owner decision or badge), stop and say so.
3. End with the tests passing (`tools/`), the session marked ✅ below, the % tables (sections 1, 3–6)
   and the progress log updated, and the changes ready to commit. Claude commits only when the owner asks.
4. Never deploy, or switch a game to `launched: true`, without the owner's approval.
5. Engine sessions are checked in **WebKit as well as Chrome** (the Pounce Safari lesson).

Sessions in one table don't need to run back to back: the recommended order is at the end of this section.

### Shared

| Session | Covers | Work | Needs from owner first | Ends with | Status |
|---|---|---|---|---|---|
| SH-1 | S-1 | Hidden-launch switch: `launched` flag in the registry; home grid, menu, leaderboard tabs, sitemap, championships, missions and "every Daily" achievements skip unlaunched games; `noindex`; tests | Start decision (section 0) | An unlaunched test game is invisible everywhere except its own address and Admin | ✅ 2026-12-06 |
| SH-2 | S-2 (T-706) | "Any 5 Dailies in one day" for Perfect Day, Daily Mind Champion, Triple Threat: copy, `xp-service.js`, `mission-service.js`, profile progress, player note | D10 decision | Tests show 5 of 6 Dailies earns the badge | ✅ 2026-12-06 |
| SH-3 | S-3 | Home page for 9 games (3×3 grid), site text listing the games (meta, About, Terms, privacy, footer share text, README) | All three games at 100% | Home page and text correct with the 3 games still hidden (preview with the switch on locally) | ⬜ |
| SH-4 | S-4, S-5 (text) | Launch: final live check (section 7, step 1), switch on, deploy, sitemap, IndexNow, release notes; write the launch posts and share images | Launch approval | 9 games live; owner does Google indexing and posts | ⬜ |

### Waypoint (14 sessions)

| Session | Covers | Work | Needs from owner first | Ends with | Status |
|---|---|---|---|---|---|
| WP-01 | W-1 | Present D2–D10 with the Trail names replaced (Waypoint Tips, a new name for Trailblazer and Summit Climb); record the answers; rename `trail` → `waypoint` throughout the backlog | — (owner answers in the session) | Decisions recorded in waypoint-backlog.md | ✅ 2026-12-06 |
| WP-02 | T-102 | Uniqueness solver + `checkLine` with readable errors | WP-01 | Agrees with brute force on 300 small boards; 8×8 Hard < 200 ms | ✅ 2026-12-06 |
| WP-03 | T-101 | Seeded path generator, checkpoint minimising, walls on Hard | — | 100 boards per size, each < 1 s, all unique | ✅ 2026-12-06 |
| WP-04 | T-103, T-104, T-105 | Tips engine (forced stretch + reason), grader/validator, soak test | — | Soak test green: 1000 boards per difficulty | ✅ 2026-12-06 |
| WP-05 | T-201, T-202 | Board render (SVG line, pins, walls), drawing input (touch, mouse, keyboard), undo/clear | — | Playable board in a test page | ✅ 2026-12-06 |
| WP-06 | T-203 – T-206 | Feedback and motion, tips panel, stats and lifecycle, `waypoint.css`; Chrome + WebKit check | — | Engine sample the owner can play-test (O-07) | ✅ 2026-12-07 |
| WP-07 | T-301, T-302 | Page with 3 tabs + routing, Daily data + scoring | O-07 play-test notes | Daily playable on the emulators (not yet scored to the site) | ✅ 2026-12-22 |
| WP-08 | T-303, T-304, T-305, T-702 | Summary + share (tagged link), Firestore rules, site wiring (hidden by SH-1), tiles from the logo | Logo file from OneDrive | **Daily works end to end** (e2e: leaderboard, profile, XP) | ✅ 2026-12-22 |
| WP-09 | T-401, T-501 | Classic (3 levels, unsolved first), tournament data (per-board countdown, banked points, bonus) | — | Classic and tournament logic pass tests | ✅ 2026-12-22 |
| WP-10 | T-502, T-601 | Tournament UI; Admin section (Daily/Classic tables, View/Regenerate/Delete, JSON import/export) | — | Tournament playable; Admin lists content | ✅ 2026-12-22 |
| WP-11 | T-602, T-603 | Generate in the browser (progress, preview, all-or-nothing Add), tournament builder, settings form | — | All content can be made from Admin on the emulators | ✅ 2026-12-22 |
| WP-12 | T-701, T-703, T-705 | Badges processed and wired, SEO (How to Play, tips, FAQ), share image, Meta Pixel | 18 badges (O-04) + share tagline | Badges show on dark and light; page content done | ✅ 2026-12-23 |
| WP-13 | T-704, T-801, T-802 | Docs (game CLAUDE.md, content guide, game lists), full test pass, release notes | — | All tests green; owner final play-test (O-09) | ✅ 2026-12-22 |
| WP-14 | W-12 | Hidden deploy; owner generates content in Admin; Claude checks it live (365 Daily, Classic pools, 10 tournaments, no console errors) | Deploy approval; O-08 | **Waypoint at 100%**, hidden on the live site | 🔄 deployed 2026-12-23; content to add |

### Tally (14 sessions)

| Session | Covers | Work | Needs from owner first | Ends with | Status |
|---|---|---|---|---|---|
| TA-01 | TA-1 | Full name screen (stores, trademarks); 2–3 twist options with a playable sample each; proposals for scoring, hints, modes, content amounts | — | Options ready for the owner to choose | ✅ 2026-12-22 |
| TA-02 | TA-1 | Write `docs/tally-backlog.md` from the owner's choices (tickets in the Waypoint style) | Owner's choices from TA-01 | Backlog committed-ready; sessions below adjusted if needed | ✅ 2026-12-22 |
| TA-03 | TA-2 | Seeded puzzle generator + exhaustive solver (proves the target is reachable, counts solutions, grades difficulty) | — | Every generated puzzle solvable and graded | ✅ 2026-12-22 |
| TA-04 | TA-2 | Hint engine, validator, soak test | — | Soak test green | ✅ 2026-12-22 |
| TA-05 | TA-3 | Engine: number tiles, operator buttons, step-by-step working, undo, keyboard | — | Playable puzzle in a test page | ✅ 2026-12-22 |
| TA-06 | TA-3 | Feedback, the twist's UI, stats and lifecycle, `tally.css`; Chrome + WebKit check | — | Engine sample for the owner to play-test | ✅ 2026-12-22 |
| TA-07 | TA-4 | Page + routing, Daily data + scoring | Play-test notes | Daily playable on the emulators | ✅ 2026-12-22 |
| TA-08 | TA-4, TA-9 (tiles) | Summary + share, Firestore rules, site wiring (hidden), tiles from the logo | — | **Daily works end to end** | ✅ 2026-12-22 |
| TA-09 | TA-5, TA-6 | Classic pools; tournament data | — | Classic and tournament logic pass tests | ✅ 2026-12-22 |
| TA-10 | TA-6, TA-7 | Tournament UI; Admin section | — | Tournament playable; Admin lists content | ⬜ |
| TA-11 | TA-7 | Generate in the browser, tournament builder | — | All content can be made from Admin | ⬜ |
| TA-12 | TA-8, TA-9 | Badges, Pixel, SEO page content, share image | 18 badges + tagline | Page content done | ✅ 2026-12-23 |
| TA-13 | TA-10, TA-11 | Docs, full test pass, release notes | — | Tests green; owner play-test | ✅ 2026-12-22 |
| TA-14 | TA-12 | Hidden deploy, content generated and checked live | Deploy approval; content generation | **Tally at 100%**, hidden | 🔄 deployed 2026-12-23; content to add |

### Bygone (17 sessions)

| Session | Covers | Work | Needs from owner first | Ends with | Status |
|---|---|---|---|---|---|
| BY-01 | B-1 | Proposals: events per puzzle, guesses, scoring, hints, modes, themes, and how it differs from the Timeline card game; then `docs/bygone-backlog.md` from the answers | — (owner answers in the session) | Decisions + backlog written | ✅ 2026-12-22 |
| BY-02 | B-2 | Event-bank format (date, precision, category, description, source), checker tool (duplicates, ambiguous dates, missing sources), **pilot batch of ~100 events** | BY-01 | Checker green; pilot ready for owner spot-check | ✅ 2026-12-22 |
| BY-03 | B-2 | Batch 2: ~175 events (e.g. ancient and medieval) with sources, cross-checked | Pilot spot-check OK | Checker green; 20-event sample for the owner | ⬜ |
| BY-04 | B-2 | Batch 3: ~175 events (e.g. science and inventions) | — | Same | ⬜ |
| BY-05 | B-2 | Batch 4: ~175 events (e.g. exploration, space, politics) | — | Same | ⬜ |
| BY-06 | B-2 | Batch 5: ~175 events (e.g. sport, arts, culture); final bank-wide check | Owner samples of batches 2–5 | **~800 checked events** | ⬜ |
| BY-07 | B-3 | Puzzle builder (spread of eras, minimum date gap, difficulty grading, no repeats within the set period), soak test | BY-02 bank format | A year of sets builds from the bank | ✅ 2026-12-22 |
| BY-08 | B-4 | Engine: drag-to-order cards (touch + mouse + keyboard), reveal animation | — | Playable set in a test page | ✅ 2026-12-22 |
| BY-09 | B-4 | Stats and lifecycle, `bygone.css`, phone layout; Chrome + WebKit check | — | Engine sample for the owner to play-test | ✅ 2026-12-22 |
| BY-10 | B-5 | Page + routing, Daily data + scoring | Play-test notes | Daily playable on the emulators | ✅ 2026-12-22 |
| BY-11 | B-5, B-10 (tiles) | Summary + share, Firestore rules, site wiring (hidden), tiles from the logo | — | **Daily works end to end** | ✅ 2026-12-22 |
| BY-12 | B-6, B-7 | Classic pools (by difficulty or theme); tournament data + UI | — | Classic and tournament playable | ✅ 2026-12-22 |
| BY-13 | B-8 | Admin: event-bank editor (add, edit, import) | — | Bank editable from Admin | ✅ 2026-12-22 |
| BY-14 | B-8 | Admin: Generate sets, tournament builder | — | All content can be made from Admin | ✅ 2026-12-22 |
| BY-15 | B-9, B-10 | Badges, Pixel, SEO page content, share image | 18 badges + tagline | Page content done | ✅ 2026-12-23 |
| BY-16 | B-11, B-12 (tests) | Docs (incl. event-bank format), full test pass, release notes | — | Tests green; owner play-test | ✅ 2026-12-22 |
| BY-17 | B-12 (content) | Hidden deploy, bank imported, a year of Dailies built and checked live | Deploy approval | **Bygone at 100%**, hidden | 🔄 deployed 2026-12-23; content to add |

### Recommended order

49 sessions in all. The event bank is the slowest part and needs owner checks, so it runs alongside
Waypoint and Tally instead of waiting for them.

1. **SH-1, SH-2** (before anything is wired into the site).
2. **WP-01 → WP-06** (Waypoint core and engine).
3. **BY-01, BY-02** (Bygone decisions and pilot events), so the owner's spot-checks can start.
4. **WP-07 → WP-14**, with one bank batch (**BY-03 → BY-06**) slotted in after every two Waypoint sessions.
5. **TA-01 → TA-14** (Tally).
6. **BY-07 → BY-17** (Bygone build, bank already done).
7. **SH-3, SH-4** (home page and the joint launch).

## 10. Progress log

| Date | Update | Overall |
|---|---|---|
| 2026-12-06 | Plan created. Names (Waypoint, Tally, Bygone) and logos done; waiting for the start decision. | 0% |
| 2026-12-06 | Section 9 added: the plan split into 49 Claude Code sessions (SH, WP, TA, BY ids). | 0% |
| 2026-12-06 | Owner started development (marketing-plan rule 1 lifted for this build). **SH-1 done:** hidden-launch switch + `tools/launch-switch-test.mjs` (40 checks pass). Emulator smoke test not run (no Java on this Mac); every changed module checked loading in Chrome. Next: SH-2 (needs the D10 decision). | 2% |
| 2026-12-06 | Owner accepted D10 by starting SH-2. **SH-2 done:** Daily Mind Champion, Perfect Day, Triple Threat and the perfect-day XP bonus now need any 5 Dailies in a day (`DAILIES_FOR_FULL_DAY` in progression-service.js; a day can turn flawless on a later Daily); new `tools/daily-day-test.mjs`. Next: WP-01 (Waypoint decisions D2–D9). | 3% |
| 2026-12-06 | **WP-01 done:** D2–D9 accepted as recommended; names Route Tips (hints), True North (no-tips bonus), Expedition (tournament, map route with 5 pins). Backlog renamed to waypoint-backlog.md with every Trail name replaced. Next: WP-02 (uniqueness solver). | 4% |
| 2026-12-06 | **WP-02 done:** `waypoint-solver.js` (solution counter with pruning, `checkLine` with player messages) + `tools/waypoint-solver-test.mjs`: agrees with brute force on 300 random 4×4/5×5 boards; minimised 8×8 Hard boards check in 16 ms at worst (target 200 ms). W-2 now in progress (T-102 of T-101–T-105). Next: WP-03 (path generator). | 6.5% |
| 2026-12-06 | **WP-03 done:** `waypoint-generator.js` (well-mixed random routes, walls off the route on Hard, pins removed while unique; search effort capped in solver steps) + `tools/waypoint-generator-test.mjs`: 100 boards per difficulty valid, unique, seed-stable; worst 170 ms on a Mac. Solver gained pin-order and forced-move shortcuts (typical boards ~2× faster). Daily 7×7 now keeps as few pins as possible (8–14); Expedition board 4 (8×8) gets 4–6 walls. W-2 still in progress (T-103–T-105 left). Next: WP-04. | 6.5% |
| 2026-12-06 | **WP-04 done — puzzle core (W-2) complete.** `waypoint-hints.js` (Route Tips: keeps the correct part of the line, cuts back a line that left the route, draws the next stretch up to the next pin (at most `size` cells) and gives one sentence on why its first step is forced: only one way on, a cell with two ways in left, what goes wrong on every other way (dead end, board cut in two, next pin blocked, stuck within 4 moves), else "the only route that fills every cell"). Grader + validator in `waypoint-generator.js` (`gradePuzzle`, `validatePuzzle` with readable Admin errors, `puzzleWarnings`, `PIN_BANDS`). `tools/waypoint-soak-test.mjs`: solver = brute force on 500 boards, 11 broken-board cases caught, 1000 boards per difficulty + Expedition board 4 all valid and unique, worst 177 ms on a Mac, 79,000 tips each under 1 ms; 10 Expeditions pass. Next: WP-05 (board render + drawing). | 8.9% |
| 2026-12-06 | **WP-05 done:** `waypoint-engine.js` `mountWaypointBoard()` — cream tiles on a fixed equal grid, one SVG layer for walls, the golden line and numbered map pins (1 green, last red); pointer drawing (mouse, touch, pen: drag from 1 or the line's end, drag back to retract, tap the line to cut back, fast straight drags fill skipped cells), keyboard (Enter, arrows, Backspace, ⌘/Ctrl+Z, moves announced), undo + Clear, every move checked by `checkLine` with its player messages; `waypoint.css` (board part) and `--color-waypoint-*` tokens. Dev page `tools/waypoint-preview.html`; `tools/waypoint-browser-test.mjs`: 36 checks in Chrome (desktop + phone touch, 5×5–10×10) all pass. W-3 in progress. Next: WP-06 (feedback, tips panel, stats, Safari check). | 11.3% |
| 2026-12-07 | **WP-06 done — engine (W-3) complete.** `playWaypointRound()` in `waypoint-engine.js`: stats bar (time, cells, tips, round label), stopwatch from the first touch / Expedition countdown, rule nudges, Route Tip panel (cuts back an off-route line, draws the next stretch, highlights it and the reason cell, shows the sentence), Undo / Clear line / Route Tip, True North tracking, one `onComplete`; pins pop when reached, the route draws itself and the last pin drops in on a solve, all off under reduced motion. `waypoint.css` round styles; 8×8 tiles 39 px on a 360 px phone. `tools/waypoint-browser-test.mjs` moved to Playwright: 53 checks each in Chrome **and WebKit**, all pass. **Owner: O-07 play-test is ready** (`tools/waypoint-preview.html`). Next: WP-07 (page + Daily data/scoring). | 13.7% |
| 2026-12-22 | Owner resumed the build after the marketing hold (8 Dec) and chose to run WP-07 without the O-07 play-test notes (O-07 stays open; fixes come later). **WP-07 done:** `src/html/waypoint.html` (`noindex` while hidden; Daily / Classic / Expedition tabs, ad slots, How to Play with a solved 5×5 example, Tips & Strategy, 20-question FAQ, meta/og tags), `waypoint-page.js` (`trySessionOrGuest()`, one `activeRound`, `?tab=`, Daily flow with a plain result panel; Classic and Expedition tabs say "coming soon"), `waypoint-daily-data.js` + `waypoint-scoring.js` (D4: 10 + speed − 3/tip, min 5, + 5 True North, max 25; `gameDate` + `scoreDate`, both share flags `false`), `staticBoardHtml()` in the engine, `/waypoint` rewrite, rules: `waypointDailyPuzzles` read + `waypoint` score cap 30 (the rest in WP-08). No sitemap entry (hidden). Tests: `tools/waypoint-scoring-test.mjs`; `tools/waypoint-e2e-test.mjs` + `waypoint-emulator-seed.mjs` on the emulators, 26 checks each in Chrome **and WebKit**, all pass; engine browser test still 53 + 53. Java was on the Mac all along (Homebrew openjdk 27, just not on the PATH). Next: WP-08 (summary + share, rules, site wiring, tiles). | 16.9% |
| 2026-12-22 | **WP-08 done — Daily end to end (W-4) complete.** `waypoint-summary-modal.js` (adapted from Pounce's: breakdown, True North badge, "Copy Result & Share with Community" +20 and "Share with Friends" +10); Daily now saves → XP + streak (registered) → popup; share text without the route, link tagged `?utm_source=share` (marketing plan §5; Waypoint is the first game with it). Rules (T-304): `waypointClassicPuzzles`, `waypointTournaments`, `waypointTournamentAttempts` (Quilt's shape), caps for all four gameTypes, both share lists, the 18 achievement ids, both championship `gameId` lists. Wiring (T-305): `waypoint` in `GAMES` with `launched: false`, profile labels, ad slots + Admin ad forms, Daily Activity rows, guest clean-up. Tiles (T-702): `tile-waypoint.png` (How to Play banner) and `home-tile-waypoint.png` from the OneDrive logo (copies in OneDrive `logos/tiles/`); the home tile goes into index.html at launch (SH-3), not while hidden. Tests: `waypoint-e2e-test.mjs` now 41 checks per engine (popup, both share updates through the rules, tagged link, hidden from the leaderboard picker but listed at `?game=waypoint`, profile label, no home tile), all pass in Chrome and WebKit; site smoke test 9/9, Pounce e2e 26/26, launch-switch, daily-day, scoring and engine tests pass. Next: WP-09 (Classic + Expedition data). | 19.3% |
| 2026-12-22 | **WP-09 done — Classic (W-5) complete, Expedition data done.** Classic (T-401): `waypoint-classic-data.js` (unsolved boards first, unique `gameDate` token + real `scoreDate`), `classicPoints()` (D5: Daily parts × 0.8 / 1 / 1.3, best 20 / 25 / 33), the Classic tab (level picker with best scores → round → popup + shares tagged `?tab=classic&utm_source=share` → "Next … Board" / "Choose another level"). Expedition data (T-501): `waypoint-tournament-data.js` on Quilt's Patchwork Run shape (start / resume, 30 / 10 banked per board in one transaction, retry-safe board and finish, bonus doc = completion bonus + 25 clean expedition, share bonuses on it), `expeditionBonusFor()`, `config/waypointTournamentSettings` default 180 s per board. Tests: scoring test 14 checks; new `tools/waypoint-e2e-modes-test.mjs` (Classic played in the browser; the Expedition data layer driven inside the signed-in page so the real rules apply, incl. a refused board skip): 27 checks each in Chrome and WebKit, all pass; Daily e2e 37 + 37, site smoke 9/9, launch-switch and daily-day pass. Next: WP-10 (Expedition screens + Admin section). | 23.2% |
| 2026-12-22 | **WP-10 done — Expedition (W-6) complete; Admin section started.** Expedition screens (T-502) in `waypoint-page.js`: list of active Expeditions (boards, time each, bonus, Start / Continue / Finish / Completed, the route once started) → each board on the countdown with the **map route** (five pins: ✓ solved, ✕ out of time, current highlighted, sizes underneath, a flag at the end that turns red when reached) → inline result + Next Board → final popup (each board, completion bonus, +25 all five solved) with shares tagged `?tab=tournament&utm_source=share`; retry-safe finish screen. Admin (T-601): `waypoint-admin.js` (Firestore layer incl. generate/regenerate, all-or-nothing adds with duplicate refusal, Daily must be 7×7 `daily`, Classic easy/medium/hard, JSON import with grade worked out, Expedition create/activate/delete) + `waypoint-admin-page.js` (Admin → "Waypoint (hidden until launch)": Daily year → month and Classic by level tables with View (SVG thumbnail) / Regenerate (+ Delete), JSON import → preview → Add, Download, Expeditions table with View / Activate / Delete). Tests: `waypoint-e2e-modes-test.mjs` now also plays Expedition A through the screens (one board left to time out; total 230, +20 share) — 44 checks per engine, Chrome + WebKit pass; new `tools/waypoint-e2e-admin-test.mjs` 22 checks pass (wipes the local emulator DB, re-seed after); Daily e2e 37 + 37, Pounce Admin 23, site smoke 9, launch-switch and scoring pass. Next: WP-11 (Generate in Admin, Expedition builder, settings form). | 26.4% |
| 2026-12-22 | **WP-11 done — Admin + generator (W-7) complete.** Admin → Waypoint now generates content in the browser (T-602): count + level → Generate with progress → preview (pin spread, warnings, 12 sample boards) → all-or-nothing Add, duplicates refused; 365 Dailies take ~6 s on a Mac. Expedition builder (T-603): one (Generate & Preview → Create, active) or many ("<name> 1…N", Active or Inactive, kept in order), completion bonus capped at 1975 so the bonus doc stays under the rules cap; `waypointTournamentSettings` form (seconds per board, default 180) in the section's Global Configs. Activity-summary rows were added in WP-08. Tests: `waypoint-e2e-admin-test.mjs` 38 checks pass (generate 365 → 368 Dailies to 2028-01-03, 20 Hard Classic boards with walls, builder one + three, a too-big bonus refused, settings saved); Pounce Admin 23, Waypoint modes 44 + 44 and Daily 37 + 37 (Chrome + WebKit), site smoke 9, launch-switch pass. Next: WP-12 (badges, SEO, share image, Pixel) — needs the 18 badges (O-04) and a share tagline. | 28.0% |
| 2026-12-22 | **TA-01 done — options ready for the owner** ([tally-options.md](tally-options.md)). **Name: "Tally" is blocked** — Google Play's "Tally: Daily Number Puzzle" (updated Nov 2026) has the same name and mechanic; screened alternatives: Sumrise and Totup clean, Reckon / Cairn out, Tote / Abacus weak. Three twists built as a playable page (https://claude.ai/artifact/Mfw4JvahxN8eTa158JdELd): A Neighbours (3×3 grid, only neighbouring tiles combine), B Relay (three targets in a row from one pool), C Full hand (use every number and every operator card); Claude recommends A. Proposals D3–D10 (sizes, exact hits only, scoring as the other games, live-solver hints, Expedition-shaped tournament, generated content). Owner to choose the twist and name; the logo needs new lettering. Next: TA-02 once the owner answers. | 28.6% |
| 2026-12-22 | **BY-01 done — Bygone decisions made, backlog written** ([bygone-backlog.md](bygone-backlog.md)). Genre check: plain "sort events with 3 tries" already exists (Almanac's Timeline Daily, History Timeline Game, Historic Firsts, Order It, Timdle), so the owner chose **Date match**: six dates shown as pins, drag each event onto its date; **6 events, 3 checks**; mixed Daily, Classic by theme or level; hint = reveal one event's century (−3); partial credit when unsolved (2 per right event, max 8; solved max 25 incl. Spot On); tournament = 5 timed sets (Expedition shape); no Daily repeat of an event within 120 days (fits the ~800 bank). Names proposed: Era Clue, Spot On, Odyssey (O-05). "Bygone" re-screened: still clean. Next: BY-02 (bank format, checker, pilot of ~100 events). | 29.6% |
| 2026-12-22 | **BY-02 done — event format, checker and a pilot of 113 events.** `src/js/games/bygone/bygone-bank.js` (format + `validateEvent` / `bankProblems` / `bankSpread`, `formatYear`, `centuryLabel` for the Era Clue, eras); format additions: a `disasters` category and a `region` field. `tools/bygone-bank-check.mjs [--sources]`: format, duplicates, spread, and with `--sources` it reads each event's Wikipedia article (Britannica refuses automated requests, so Wikipedia is the checked source) and confirms the year — and the day for day-precision events — is in it; politely paced (~1 request/s). `content/bygone/pilot.json`: 113 events, 22% before 1500, 21% outside Europe and the Americas, fame 29 / 63 / 21; all pass, 113 of 113 years found in their articles (two days no article confirmed were dropped to year-only). `tools/bygone-bank-test.mjs` 20 checks pass. **Owner: O-02 spot-check ready** ([bygone-pilot-spot-check.md](bygone-pilot-spot-check.md)). Counting rule: B-2 (weight 20) is now 🔄 = half, though the pilot is ~1/8 of the bank. Next: BY-03 (batch 2, ancient + medieval) once the spot-check is OK. | 33.0% |
| 2026-12-22 | **Owner decision: the names stay Waypoint, Tally and Bygone** (all checked when chosen, logos made). Tally is kept despite the TA-01 screen; it will ship with one of the TA-01 twists so it isn't the same game as the Google Play "Tally" app. Still needed for TA-02: the twist (A, B or C) and D3–D10. | 33.0% |
| 2026-12-22 | **BY-08 done — Bygone board (T-201, T-202).** `src/js/games/bygone/bygone-engine.js` `mountBygoneBoard()`: the six dates as pins on a timeline running down the screen (gold rail, years on the left, in order not to scale), the six cards start shuffled across the dates (at most one already right) and are **swapped** by drag (mouse/touch/pen), tap-then-tap or keyboard (Enter picks up, arrows move, Enter puts down; moves announced); Check locks the cards on their right dates (green stamp) and shakes the rest; after the 3rd check without a solve the answer is shown with the wrong cards marked; detail lines at the end. `src/css/pages/bygone.css` + `--color-bygone-*` tokens (from the logo). Dev page `tools/bygone-preview.html` (6 events from the pilot bank); `tools/bygone-browser-test.mjs`: 30 checks each in Chrome **and WebKit**, all pass (incl. touch drag and the 360 px phone layout). Next: BY-09 (round: stats, Era Clue, motion, timer) — no owner input needed. | 35.1% |
| 2026-12-22 | **BY-09 done — Bygone engine (B-4) complete.** `playBygoneRound()` in `bygone-engine.js`: stats bar (time, checks, clues, optional set label), message line, **Era Clue** (tap the button, then a card: its century appears on the card and moves with it; −3 each in scored modes later; a card isn't charged twice; locked cards refused; Escape or the button again cancels), stopwatch from the first move or an Odyssey countdown from mount (time up reveals the answer and stops input), solve reveal (pins light up earliest to latest; off under reduced motion), one `onComplete({ won, timedOut, checksUsed, correct, clues, timeTakenSeconds, spotOn })` after the reveal. The board gained `askForCard()` / `setClue()`. `tools/bygone-preview.html` now plays the whole round (`?mode=odyssey&time=60`, `?board=1` for the bare board). Tests: new `tools/bygone-round-test.mjs` 27 checks + board test 30 checks, each in Chrome **and WebKit**, all pass. **Owner: O-06 play-test ready.** Next unblocked: BY-07 (builder) or WP-13. | 37.1% |
| 2026-12-22 | **BY-07 done — Bygone puzzle builder (B-3).** `src/js/games/bygone/bygone-builder.js` (pure, seeded): `buildDailySets()` (6 events, years ≥ 10 apart, ≥ 3 categories and eras, fame mix 1-1-2-2-2-3, two pins in one century where possible, no event within 120 days; continues from existing Dailies via `history`; soft rules relaxed before failing; readable error when the bank is too small), `buildClassicSets()` by level (Easy ≥ 40 yrs apart / Medium ≥ 10 / Hard ≥ 2, fame per level, never the same six twice) or theme, `buildOdyssey()` (5 sets Easy → Hard, no repeats), `gradeSet()`, `setProblems()`, `availableThemes()`. `tools/bygone-builder-test.mjs` (18 checks pass): a synthetic 800-event bank builds a year of Dailies in < 0.1 s keeping every rule, 100 Classic sets per level, theme sets for all 11 themes, 10 Odysseys. Finding: the bank needs **at least a third fame-1 events** (two per Daily → ~240 in 120 days); recorded in T-102. Real bank today (113): ~15 Dailies under the 120-day rule. Next: WP-13. | 39.8% |
| 2026-12-22 | **WP-13 done — Waypoint docs, full test pass, release notes.** Test pass (14 suites, **526 checks, all pass**): solver 16, generator 19, soak at 1,000 boards per difficulty 32 (86 s), scoring 14, engine browser 106 (Chrome + WebKit), Daily e2e 74, modes e2e 86, Admin e2e 38, launch-switch 45, daily-day 15, Pounce regression 26 + 23 + 23, site smoke 9. Docs: content guide → Waypoint, `src/js/CLAUDE.md` layout, `adding-a-new-game.md` lessons, game CLAUDE.md status; the docs that list the *live* games change at launch (SH-3). `docs/waypoint-release-notes.md`: what's in, the results, the hidden deploy steps (WP-14) and rollback — **note: the hidden deploy also ships SH-2 ("any 5 Dailies" for Perfect Day etc.), which live players will notice**. W-11 stays 🔄 until the owner's play-tests (O-07, O-09). Waypoint now waits on WP-12 (18 badges + share tagline) and WP-14 (deploy approval). | 41.9% |
| 2026-12-22 | **BY-10 done — Bygone page + Daily.** `src/html/bygone.html` (`noindex`; Daily / Classic / Odyssey tabs, ad slots, How to Play with a solved six-event example, Tips & Strategy, 20-question FAQ), `bygone-page.js` (`trySessionOrGuest()`, one `activeRound`, `?tab=`, Daily: one attempt a day, saved solved or not, plain result panel; Classic and Odyssey say "coming soon"), `bygone-daily-data.js` + `bygone-scoring.js` (D6: solved 10 + check bonus 10/6/3 − 3 per clue, min 5, + 5 Spot On, max 25; unsolved 2 per event on its right date), `staticSetHtml()` in the engine, `/bygone` rewrite, rules: `bygoneDailyPuzzles` read + `bygone` cap 30 (the rest in BY-11). `tools/bygone-emulator-seed.mjs` (today's set from the real bank via the builder) + `tools/bygone-e2e-test.mjs`: 20 checks each in Chrome **and WebKit**, all pass (solve = 13 with one clue on check 2; unsolved = partial points; one attempt a day). Played without the owner's O-06 notes (soft dependency, as WP-07). Next: BY-11. | 45.2% |
| 2026-12-22 | **BY-11 done — Bygone Daily end to end (B-5) complete.** `bygone-summary-modal.js` (adapted from Waypoint's, Spot On badge); the Daily now saves → XP + streak (registered) → popup with both share bonuses; share text gives how it went (🟩 per event right, checks, clues), never the events; link tagged `?utm_source=share`. Rules (T-304): `bygoneClassicSets`, `bygoneTournaments`, `bygoneTournamentAttempts` (advance-by-one), `bygoneEvents` (admin only), caps bygone-classic 40 / bygone-tournament 30 / bygone-tournament-bonus 2000, both share lists, the 18 achievement ids, both championship lists. Wiring (T-305): `bygone` in `GAMES` with `launched: false`, profile labels, ad slots + Admin forms, activity rows, guest clean-up; tiles from the OneDrive logo (`tile-bygone.png` in How to Play, `home-tile-bygone.png` for launch; copies in OneDrive `logos/tiles/`). Tests: `bygone-e2e-test.mjs` 29 checks each in Chrome and WebKit (popup, shares 13 → 43 through the rules, tagged link, hidden from the leaderboard picker but listed at `?game=bygone`, profile label, no home tile, unsolved partial credit), launch-switch, Waypoint Daily e2e and site smoke 9/9 all pass. Next: BY-12 (Classic + Odyssey). | 47.7% |
| 2026-12-22 | **BY-12 done — Bygone Classic + Odyssey (B-6, B-7).** Classic: `bygone-classic-data.js` (by level or theme, sets not played first, unique `gameDate` token), `classicPoints()` (Daily parts × 0.8 / 1 / 1.3, themes × 1, partial credit scaled; best 20 / 25 / 33), the picker (3 levels with best scores + 11 themes) → set → popup + tagged shares → Next / Choose another. Odyssey: `bygone-tournament-data.js` (Waypoint's Expedition shape: 30 / 10 per set in one transaction, retry-safe finish, completion bonus + 25 all solved), `odysseyBonusFor()`, `config/bygoneTournamentSettings` 120 s, the list → sets on the clock with a five-step progress strip → final popup + shares. Found and fixed: the seed wrote a missing theme as the text "null", which made an Easy set score as a theme set; Classic now treats a set as a theme set only when its level says so. Tests: `bygone-scoring-test.mjs` 12, new `bygone-e2e-modes-test.mjs` 18 each in Chrome and WebKit (Spot On 20, share, next unplayed, Science theme, Hard unsolved × 1.3, Odyssey 230 + 20, skip refused), Daily e2e 29 + 29, builder, launch-switch, site smoke 9/9. Next: BY-13 (Admin event-bank editor). | 52.8% |
| 2026-12-22 | **BY-13 done — Admin → Bygone: the event bank.** `src/js/admin/bygone-admin.js` (`listBygoneEvents`, `saveBygoneEvent` through `validateEvent` with duplicate id/title refusal, `deleteBygoneEvent`, `previewImport` + all-or-nothing `importBygoneEvents`, `eventsToJson`, `dailyUsage`) + `bygone-admin-page.js` (Admin → "Bygone (hidden until launch)": spread summary incl. the fame-1 share, search + category filter, table by category with each event's Daily use, Edit / Delete, an Add form showing the checker's errors, JSON import with a preview, Download in the `content/bygone/` format). New `tools/bygone-e2e-admin-test.mjs` 18 checks pass (pilot import of 113, a broken batch refused whole, duplicates refused, search/filter, edit + add errors, delete, Daily use, Download); Waypoint and Pounce Admin tests still pass. Next: BY-14 (Generate sets, Odyssey builder, settings). | 54.2% |
| 2026-12-22 | **BY-14 done — Admin → Bygone makes all content (B-8 complete).** Daily sets: start date for #1, Generate (bygone-builder.js with the 120-day rule carried across the scheduled Dailies) → preview (count, dates, shared-century share, 3 sample sets) → all-or-nothing Add, year → month table with View / Regenerate (keeps date and number, no event within 120 days either side). Classic sets by level or theme (none the same six as an existing set), View / Regenerate / Delete. `bygoneTournamentSettings` form (seconds per set, default 120). Odysseys: one (preview, active) or many (Active / Inactive), View / Activate / Delete; completion bonus 0–1975. With today's 113-event bank a 365-day batch is refused with the builder's message ("not enough events…"); a year waits for the full bank (BY-03 – BY-06). `tools/bygone-e2e-admin-test.mjs` now 37 checks pass; Waypoint + Pounce Admin, Bygone Daily + modes e2e (Chrome + WebKit) and site smoke still pass. Bygone's remaining sessions: BY-03 – BY-06 (event batches, after the owner's pilot spot-check), BY-15 (badges + tagline), BY-16 (docs + test pass), BY-17 (hidden deploy). | 55.5% |
| 2026-12-22 | **BY-16 done — Bygone docs, full test pass, release notes.** Test pass (13 suites, **425 checks, all pass**): bank checker + 20 unit, builder 18, scoring 12, board 60 and round 55 (Chrome + WebKit), Daily e2e 58, modes e2e 36, Admin e2e 37, launch-switch 50, daily-day 15, Waypoint Daily regression 74, site smoke 9. WebKit's "@firebase/analytics: Load failed" (no network to Google in the test browser) is now ignored like the other analytics noise. Docs: content guide → Bygone (the event format, adding a batch, making sets), game CLAUDE.md status; `docs/bygone-release-notes.md` (what's in, results, hidden deploy BY-17, launch, rollback; **content today = 113 pilot events, about two weeks of Dailies**). B-12 stays 🔄 until the owner's play-tests and the live content check (BY-17). **Every session that needs nothing from the owner is now done**: next steps wait on the Bygone pilot spot-check (BY-03 – BY-06), Tally's twist (TA-02 →), badges + taglines (WP-12, BY-15) and deploy approval (WP-14, BY-17). | 57.7% |
| 2026-12-22 | **Owner chose twist A · Neighbours for Tally; D3–D10 as proposed. TA-02 done:** `docs/tally-backlog.md` (28 tickets T-101 … T-802 in the Waypoint style, mapped to TA-03 … TA-14; owner list O-01 … O-11). Design detail settled in the backlog: − and ÷ always take the bigger number first (no order errors; the tap order only decides where the answer lands), a join can't make 0, ÷ must be exact. Feature names proposed: **Nudge** (hint), **Bullseye** (no-hints bonus), **Number Run** (tournament). TA-1 ✅. Next: TA-03 (generator + solver). | 58.4% |
| 2026-12-22 | **TA-03 done:** `tally-solver.js` (the Neighbours rules, `checkJoin` with player sentences, `replay`, and `solve()`: iterative deepening + failed-board table + a last-join shortcut that only checks pairs the previous join touched, 10–50× less work; effort in steps, not time) and `tally-generator.js` (seeded tiles, a random chain of joins → target, kept only if the solver puts it in the level's band). Levels: Easy 3×3 targets 20–100 in 2–3 joins; Medium 3×3 101–500 in 3–4 needing × or ÷; Daily 3×3 100–999 in 3–4 with ≤ 24 ways; **Hard 4×4 in exactly 3 joins with ≤ 8 ways** (proving a 4×4 needs 4 joins cost up to 1.4 s a board, so Hard is "few ways among 16 tiles"). Tests: `tools/tally-solver-test.mjs` (17 rule cases; agrees with brute force on 300 boards, fewest joins and number of ways) and `tools/tally-generator-test.mjs` (100 boards per level valid, shortest, in band, seed-stable; worst ~120 ms on a Mac; 10 Number Runs). TA-2 in progress. Next: TA-04 (Nudges, validator, soak test). | 60.0% |
| 2026-12-22 | **TA-04 done — Tally puzzle core (TA-2) complete.** `tally-hints.js` (Nudges from the player's current board: the next join of a shortest solution in tap order with one sentence, e.g. "399 is 57 × 7: make 7 first with 8 − 1"; if the board is stuck, back to the latest board that can still make the target), `validatePuzzle()` / `puzzleWarnings()` for Admin. `tools/tally-soak-test.mjs`: solver = brute force on 500 boards, 11 broken-board cases, 1,000 boards per level valid with no warnings, Nudges alone solve every board in its shortest number of joins, Nudges from random part-played boards legal and correct; ≤ 255 ms per Nudge. The full run caught one wording bug ("can't make it any more" said after a 5-join search when a 6-join way existed): now said only when proven, else "There's no short way from here". Next: TA-05 (engine). | 61.7% |
| 2026-12-22 | **TA-05 done:** `tally-engine.js` `mountTallyBoard()` — gold target, coloured tiles on a fixed equal grid (empty cells outlined), white operator keys, the working as chips ("25 × 4 = 100"); tap a tile, an operator (its neighbours glow, the rest dim), a neighbour; refusals use the solver's sentences and shake the tile; keyboard (arrows move to the neighbouring tile, skipping gaps; Enter; + − * x /; Backspace / ⌘Z undo; Escape), joins announced; undo, restart, `setJoins` for Nudges; `staticBoardHtml()`. `tally.css` (board part) + `--color-tally-*` tokens from the logo. Dev page `tools/tally-preview.html`; `tools/tally-browser-test.mjs`: 36 checks each in Chrome **and WebKit**, all pass (WebKit caught that Safari doesn't focus a clicked button, so Escape and the operator keys stopped working after a tap; the board now focuses the tapped tile itself). Next: TA-06 (the round: timer, Nudge panel, motion, Bullseye). | 63.7% |
| 2026-12-22 | **TA-06 done — Tally engine (TA-3) complete.** `playTallyRound()`: stats bar (time, joins, Nudges, round label), stopwatch from the first tap / Number Run countdown, refusal messages, 💡 Nudge panel (marks the two tiles and the operator, shows the sentence; a stuck board goes back first, and Undo returns to it), Undo / Restart, **Bullseye** (no Nudge, no Restart), answer pop + target pulse (off under reduced motion), one `onComplete`. `tally.css` round styles. `tools/tally-browser-test.mjs` now 66 checks each in Chrome **and WebKit**, all pass. **Owner: the O-07 play-test is ready** (`tools/tally-preview.html`). Next: TA-07 (page + Daily data/scoring). | 65.7% |
| 2026-12-22 | **TA-07 done** (run without the O-07 play-test notes, as for WP-07; O-07 stays open). `src/html/tally.html` (`noindex` while hidden; Daily / Classic / Number Run tabs, ad slots, How to Play with a before → after example (6 + 3 = 9, then 9 × 9 = 81), Tips & Strategy, 21-question FAQ, meta/og tags), `tally-page.js` (`trySessionOrGuest()`, one `activeRound`, `?tab=`, Daily flow with a plain result panel; Classic and Number Run "coming soon"), `tally-daily-data.js` + `tally-scoring.js` (D5: 10 + speed − 3 per Nudge, min 5, + 5 Bullseye, max 25; Classic × 0.8 / 1 / 1.3; Number Run 30 / 10 + bonus + 25 clean), `/tally` rewrite, rules: `tallyDailyPuzzles` read + `tally` score cap 30. Tests: `tools/tally-scoring-test.mjs`; `tools/tally-e2e-test.mjs` + `tally-emulator-seed.mjs` on the emulators, 27 checks each in Chrome **and WebKit**, all pass. Next: TA-08 (summary + share, rules, site wiring, tiles). | 67.7% |
| 2026-12-22 | **TA-08 done — Tally Daily end to end (TA-4) complete.** `tally-summary-modal.js` (Bullseye badge, "Copy Result & Share with Community" +20 and "Share with Friends" +10); Daily now saves → XP + streak (registered) → popup; share text "Made 289 in 3 joins", never the working, link tagged `?utm_source=share`. Rules (T-304): `tallyClassicPuzzles`, `tallyTournaments`, `tallyTournamentAttempts`, caps for all four gameTypes, both share lists, the 18 achievement ids, both championship `gameId` lists. Wiring (T-305): `tally` in `GAMES` with `launched: false` (between Waypoint and Bygone), profile labels, ad slots + Admin ad forms, Daily Activity rows, guest clean-up. Tiles (T-702): `tile-tally.png` and `home-tile-tally.png` from the OneDrive logo, sized like the other games' (copies in OneDrive `logos/tiles/`). Tests: `tally-e2e-test.mjs` now 40 checks per engine (popup, both share updates through the rules, tagged link, hidden from the leaderboard picker but listed at `?game=tally`, profile label, no home tile), all pass in Chrome and WebKit; launch-switch (Tally checked as hidden), daily-day, site smoke 9/9 and Waypoint Daily e2e pass. Next: TA-09 (Classic + Number Run data). | 70.4% |
| 2026-12-22 | **TA-09 done — Classic (TA-5) complete, Number Run data done.** Classic (T-401): `tally-classic-data.js` (unsolved boards first, unique `gameDate` token + real `scoreDate`), the Classic tab (level picker with best scores Easy 20 / Medium 25 / Hard 33 → round → popup + shares tagged `?tab=classic&utm_source=share` → "Next … Board" / "Choose another level"). Number Run data (T-501): `tally-tournament-data.js` on Waypoint's Expedition shape (start / resume, 30 / 10 banked per board in one transaction, retry-safe board and finish, bonus doc = completion bonus + 25 clean run, share bonuses on it), `config/tallyTournamentSettings` default 180 s per board. Tests: new `tools/tally-e2e-modes-test.mjs` (Classic played in the browser; the Number Run data layer driven inside the signed-in page so the real rules apply, incl. a refused board skip): 32 checks each in Chrome and WebKit, all pass; Daily e2e 40 + 40 and scoring pass. Next: TA-10 (Number Run screens + Admin section). | 73.7% |
| 2026-12-22 | **TA-10 done — Number Run (TA-6) complete; Admin section started.** Number Run screens (T-502) in `tally-page.js`: list of active runs (boards, time each, bonus, Start / Continue / Finish / Completed, the progress row once started) → each board on the countdown with the **progress row** (five tile badges ✓ / ✕ / current / ahead with their sizes, a finish flag that turns gold) → inline result + Next Board → final popup (each board, completion bonus, +25 all five solved) with shares tagged `?tab=tournament&utm_source=share`; retry-safe finish. Admin (T-601): `tally-admin.js` (Firestore layer incl. generate/regenerate, all-or-nothing adds with duplicate refusal, Daily must be the 3×3 `daily` level, JSON import checked by the solver — a missing or non-shortest solution is replaced by the solver's, the grade always worked out — Number Run create/activate/delete) + `tally-admin-page.js` (Admin → "Tally (hidden until launch)": Daily year → month and Classic by level tables with View (SVG thumbnail: target over the coloured tiles) / Regenerate (+ Delete), JSON import → preview → Add, Download, Number Runs table with View / Activate / Delete). Tests: `tally-e2e-modes-test.mjs` now also plays Number Run A through the screens (board 2 left to time out; total 230, +20 share), all pass in Chrome and WebKit; new `tools/tally-e2e-admin-test.mjs` 23 checks pass (wipes the local emulator DB, re-seed after). Next: TA-11 (Generate in Admin, Number Run builder, settings form). | 76.4% |
| 2026-12-22 | **TA-11 done — Tally Admin + generator (TA-7) complete.** Admin → Tally now generates content in the browser (T-602): count + level → Generate with progress → preview (joins spread, ways and target ranges, warnings, 12 sample boards) → all-or-nothing Add, duplicates refused; 365 Dailies take ~4 s on a Mac. Number Run builder (T-603): one (Generate & Preview → Create, active) or many ("<name> 1…N", Active or Inactive, kept in order), completion bonus capped at 1975; `tallyTournamentSettings` form (seconds per board, default 180) in the section's Global Configs. Tests: `tally-e2e-admin-test.mjs` 40 checks pass (generate 365 → 368 Dailies to 2028-01-03, 20 Hard 4×4 Classic boards in 3 joins with ≤ 8 ways, builder one + three, a too-big bonus refused, settings saved); Waypoint Admin regression passes. Next: TA-12 (badges, Pixel, SEO, share image) — the 18 badges are made; still needs a share-image tagline. | 77.7% |
| 2026-12-22 | **TA-12 mostly done — Tally progression + badges (TA-8) complete.** The 18 badges (made in the owner's ChatGPT chat) processed with `tools/process-badges.py` (white backgrounds removed, 240 px, originals in OneDrive left as they are), checked on dark and light, wired in `CUSTOM_IMAGES`; they show once Tally launches. Meta Pixel: nothing new needed (`trackGameCompleted()` already fires `GameCompleted` for all three Tally gameTypes). Page content (How to Play, Tips & Strategy, FAQ, og tags) was done in TA-07. **Still open: the share image `fb-share-tally.png` — needs the owner's tagline** (TA-9 stays 🔄). Next: TA-13 (docs, full test pass, release notes). | 79.1% |
| 2026-12-22 | **TA-13 done — Tally docs, full test pass, release notes.** Test pass (13 suites, **592 checks, all pass**): solver 18, generator 14, scoring 14, soak 27 (1,000 boards per level, 52 s), engine 132 (Chrome + WebKit), Daily e2e 78, modes e2e 88, Admin e2e 39, launch-switch 55, daily-day 15, Waypoint Daily regression 74, Bygone Daily regression 29, site smoke 9. (Corrects earlier per-engine counts in this log: the Daily e2e is 39 per engine and the Admin e2e 39, not 40 — the count had included the "ALL PASS" line.) Docs: content guide → Tally (Generate, Number Runs, the JSON format), game CLAUDE.md status + Lessons, `src/js/CLAUDE.md` layout, `adding-a-new-game.md` lessons; `docs/tally-release-notes.md` (what's in, results, hidden deploy TA-14, launch, rollback). TA-11 stays 🔄 until the owner's play-tests (O-07 / O-09). **Tally now waits only on the owner:** a share-image tagline (TA-12), the play-tests, and deploy approval (TA-14). | 81.0% |
| 2026-12-23 | **Owner confirmed the Tally names** Nudge (hint), Bullseye (no-hints bonus) and Number Run (tournament); O-06 ✅. No code change. | 81.0% |
| 2026-12-23 | **WP-12, TA-12 and BY-15 done — share images and the last badges.** Owner chose the taglines: Waypoint "Draw one line through every square.", Tally "Join the tiles, hit the target.", Bygone "Put six moments on the timeline." `fb-share-waypoint/tally/bygone.png` (1200×630) made with `tools/make-share-image.py` (the pages' og/twitter tags already pointed at them; copies in OneDrive `share-images/`). Waypoint's and Bygone's 18 badges each (made in the owner's ChatGPT chat) processed with `tools/process-badges.py` (240 px, white removed, checked on dark and light, each badge's text matches its id; OneDrive originals left as they are) and wired in `CUSTOM_IMAGES` (175 badges, every path checked); rules already listed their ids. Page content (How to Play, tips, 20-question FAQ) was already done and the Meta Pixel fires for every save through `trackGameCompleted()`, so W-8/W-9, TA-9 and B-9/B-10 are ✅. Launch-switch test 55 checks pass (the new badges stay hidden until launch). Tally table corrected: TA-11 back to 🔄 (owner play-tests open) and TA-12 'Content loaded' to ⬜ (it's the deploy) — the 88.5% had already counted them that way. Waypoint 91.5%, Tally 91%, Bygone 85.5%. | 86.1% |
| 2026-12-23 | **Owner confirmed the Bygone names** Era Clue (hint), Spot On (no-hints bonus) and Odyssey (tournament); O-05 ✅. No code change. | 86.1% |
| 2026-12-23 | **Hidden deploy of all three games (owner approved).** `main` had 4 commits the branch lacked (admin Stats page, Pinterest tag, search fixes, GA game events), so `main` was merged into `next-three-games` first (16a05c1): the old Daily Activity file is gone (moved to Stats on main), so the Waypoint / Tally / Bygone rows went into `stats/stats-calc.js#ACTIVITY_ROWS`. Re-tested after the merge: 11 Node suites, the three Admin e2e, the three Daily e2e, Bygone modes (both engines), site smoke — all pass. One real Bygone bug found and fixed (432bf0f): an unsolved Daily with 0 right hid the "0 of 6 on the right date" line, so the popup showed just +0. `firebase deploy --only hosting,firestore:rules` from the branch. Live check: `/waypoint`, `/tally`, `/bygone` 200 + `noindex`, share images and badges served, nothing on the home page, leaderboard picker or sitemap, `/stats` and `/admin` fine, no console errors. **Until this branch is merged into `main`, deploy only from `next-three-games`** (a deploy from `main` would take the three pages and their rules away). Next: the owner adds content in Admin (O-08); Bygone needs its event bank (only the pilot so far). | 87.5% |
