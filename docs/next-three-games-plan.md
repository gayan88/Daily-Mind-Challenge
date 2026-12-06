# Build plan: Waypoint, Tally and Bygone (games 7, 8 and 9)

> Created 2026-12-06. **The one plan for building the next three games**, with weighted tasks so
> progress can be tracked as percentages. Background, names and logos: [game-pipeline.md](game-pipeline.md).
> Waypoint's detailed tickets: [trail-backlog.md](trail-backlog.md) (written when it was called Trail).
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
| Shared work (hidden launch switch, achievements, home page, launch) | 7% | about 6 | 0% | ⬜ |
| Waypoint (7th, path puzzle) | 32% | about 26 | 0% | ⬜ |
| Tally (8th, numbers puzzle) | 27% | about 22 | 0% | ⬜ |
| Bygone (9th, history puzzle) | 34% | about 28 | 0% | ⬜ |
| **Overall** | **100%** | **about 82** | **0%** | ⬜ |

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

## 3. Shared work (7% of the whole)

| ID | Task | Who | Weight | Status |
|---|---|---|---|---|
| S-1 | **Hidden-launch switch** (section 2): registry flag; home grid, menu, leaderboard tabs, sitemap, championships, missions and "every Daily" achievements skip unlaunched games; `noindex` on unlaunched pages; tests | 🤖 | 30 | ⬜ |
| S-2 | **"Every Daily" achievements → "any 5 Dailies in one day"** (Waypoint decision D10) so that 9 games don't make Perfect Day, Daily Mind Champion and Triple Threat nearly impossible; profile/achievement wording | 👤 decides, 🤖 builds | 15 | ⬜ |
| S-3 | **Home page for 9 games:** grid layout (3 rows of 3), the three `home-tile-*.png` tiles made from the logos, site text that lists the games (meta descriptions, About, Terms, privacy, footer share text, README) | 🤖 | 15 | ⬜ |
| S-4 | **Launch release:** switch all three on, deploy, sitemap, IndexNow (Bing), release notes; Google "Request indexing" for the three pages | 🤖 + 👤 | 25 | ⬜ |
| S-5 | **Launch marketing:** Facebook page post and group posts, share images, log in the marketing plan | 👤 posts, 🤖 writes | 15 | ⬜ |
| | **Total** | | **100** | **0%** |

## 4. Waypoint (32% of the whole)

Path drawing: one line through every cell, passing the numbered pins (waypoints) in order. Ticket
numbers T-xxx are the detailed tickets in [trail-backlog.md](trail-backlog.md).

| ID | Phase | Tasks (detail in the backlog) | Who | Weight | Status |
|---|---|---|---|---|---|
| W-1 | Decisions | D2–D10 accepted or changed (D1 name = Waypoint ✅); rename "Trail Tips", "Trailblazer", "Summit Climb" if wanted | 👤 | 3 | ⬜ |
| W-2 | Puzzle core | T-101 path generator, T-102 uniqueness solver, T-103 tips, T-104 grader, T-105 soak test | 🤖 | 15 | ⬜ |
| W-3 | Engine | T-201 to T-206: board, drawing, feedback, tips panel, stats, styles; Safari/WebKit check | 🤖 | 15 | ⬜ |
| W-4 | Daily end-to-end | T-301 page, T-302 data + scoring, T-303 summary + share (with tagged link), T-304 rules, T-305 wiring | 🤖 | 15 | ⬜ |
| W-5 | Classic | T-401 | 🤖 | 7 | ⬜ |
| W-6 | Tournament | T-501, T-502 | 🤖 | 10 | ⬜ |
| W-7 | Admin + generator | T-601, T-602, T-603 | 🤖 | 10 | ⬜ |
| W-8 | Progression + badges | 18 badges made (O-04) 👤, processed and wired (T-701) 🤖, rules allow-list, T-705 Pixel | 👤 + 🤖 | 5 | ⬜ |
| W-9 | Page content | T-702 tiles, T-703 SEO: How to Play, tips, ~20-question FAQ, share image (tagline 👤) | 🤖 | 5 | ⬜ |
| W-10 | Docs | T-704: game CLAUDE.md, content guide, every doc listing the games | 🤖 | 3 | ⬜ |
| W-11 | Tests | T-801 test pass in `tools/`; owner play-tests on phone, desktop and Safari (O-07, O-09) | 🤖 + 👤 | 7 | ⬜ |
| W-12 | Content loaded | Hidden deploy, then Admin → Generate: 365 Daily, 100 per Classic level, 10 tournaments (O-08), checked live | 🤖 + 👤 | 5 | ⬜ |
| | **Total** | | | **100** | **0%** |

## 5. Tally (27% of the whole)

Six numbers and a target; combine them with + − × ÷ to hit the target. Code id `tally`.

| ID | Phase | Tasks | Who | Weight | Status |
|---|---|---|---|---|---|
| TA-1 | Decisions | Full name screen (🤖); the **twist** that makes it ours (not NYT Digits or Nerdle's Targets); exact hits only or partial credit; hints; the three modes; scoring; launch content amounts | 👤 + 🤖 | 5 | ⬜ |
| TA-2 | Puzzle core | Puzzle generator; solver that proves every target is reachable (and grades difficulty by how hard); hint engine; soak test | 🤖 | 12 | ⬜ |
| TA-3 | Engine | Number tiles and operator buttons, step-by-step working shown, undo, keyboard support, stats, styles; Safari check | 🤖 | 15 | ⬜ |
| TA-4 | Daily end-to-end | Page + routing, Daily data + scoring, summary + share (tagged link), rules, site wiring | 🤖 | 15 | ⬜ |
| TA-5 | Classic | Easy / Medium / Hard pools, unsolved first | 🤖 | 7 | ⬜ |
| TA-6 | Tournament | Timed run of puzzles, rules, completion bonus | 🤖 | 10 | ⬜ |
| TA-7 | Admin + generator | Admin section (grouped tables), Generate button, tournament builder | 🤖 | 10 | ⬜ |
| TA-8 | Progression + badges | 18 badges 👤 (list in game-pipeline.md), processed and wired 🤖, rules allow-list, Pixel | 👤 + 🤖 | 5 | ⬜ |
| TA-9 | Page content | Tiles, How to Play, tips, FAQ, share image | 🤖 | 5 | ⬜ |
| TA-10 | Docs | Game CLAUDE.md, content guide, game lists in other docs | 🤖 | 3 | ⬜ |
| TA-11 | Tests | Test pass in `tools/`; owner play-tests | 🤖 + 👤 | 8 | ⬜ |
| TA-12 | Content loaded | Hidden deploy, generate a year of Dailies + Classic pools + tournaments, checked live | 🤖 + 👤 | 5 | ⬜ |
| | **Total** | | | **100** | **0%** |

## 6. Bygone (34% of the whole)

Put historical events in the order they happened; dates revealed after each guess. Code id `bygone`.
Unlike the others, **its content can't be generated by a program**: the events and dates must be
collected and checked. That is why it's the biggest part.

| ID | Phase | Tasks | Who | Weight | Status |
|---|---|---|---|---|---|
| B-1 | Decisions | Events per puzzle, guesses allowed, scoring, hints, the three modes, themes (e.g. science, sport, inventions); how it must differ from the Timeline card game | 👤 + 🤖 | 3 | ⬜ |
| B-2 | **Event bank** | About 800 events with exact dates, category, a short description and a source each; Claude drafts and cross-checks them, the owner spot-checks a sample; duplicate and ambiguous-date checks | 🤖 + 👤 | 20 | ⬜ |
| B-3 | Puzzle builder | Builds each day's set from the bank (spread of eras, no two events too close in date, difficulty grading), with no event repeated within a set period | 🤖 | 8 | ⬜ |
| B-4 | Engine | Drag-to-order cards, reveal animation, stats, styles; works on phone; Safari check | 🤖 | 12 | ⬜ |
| B-5 | Daily end-to-end | Page + routing, Daily data + scoring, summary + share (tagged link), rules, site wiring | 🤖 | 15 | ⬜ |
| B-6 | Classic | Pools by difficulty or theme | 🤖 | 7 | ⬜ |
| B-7 | Tournament | Timed run of sets, rules, completion bonus | 🤖 | 8 | ⬜ |
| B-8 | Admin | Admin section: event bank editor (add/edit/import), Generate sets, tournament builder | 🤖 | 8 | ⬜ |
| B-9 | Progression + badges | 18 badges 👤, processed and wired 🤖, rules allow-list, Pixel | 👤 + 🤖 | 4 | ⬜ |
| B-10 | Page content | Tiles, How to Play, tips, FAQ, share image | 🤖 | 4 | ⬜ |
| B-11 | Docs | Game CLAUDE.md, content guide (event-bank format), game lists | 🤖 | 2 | ⬜ |
| B-12 | Tests + content loaded | Test pass in `tools/`; owner play-tests; hidden deploy; event bank imported and a year of Dailies built and checked live | 🤖 + 👤 | 9 | ⬜ |
| | **Total** | | | **100** | **0%** |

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
| Before starting | Decide D10 ("any 5 Dailies in one day") | S-2 |
| Before each game | Accept or change that game's decisions | W-1, TA-1, B-1 |
| During each game | Make its 18 badges (lists in game-pipeline.md) and give a share-image tagline | W-8, TA-8, B-9, W-9 |
| During Bygone | Spot-check the event bank | B-2 |
| End of each game | Play-test on phone, desktop and Safari; check content on the live (hidden) page | W-11, W-12, TA-11, TA-12, B-12 |
| Launch | Approve launch, Google indexing, launch posts | S-4, S-5 |

## 9. Progress log

| Date | Update | Overall |
|---|---|---|
| 2026-12-06 | Plan created. Names (Waypoint, Tally, Bygone) and logos done; waiting for the start decision. | 0% |
