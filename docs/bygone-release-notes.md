# Bygone — Release Notes & Deploy Steps

> Release: Bygone, the ninth game, built **hidden** (`launched: false`) on branch `next-three-games`
> (sessions BY-01 → BY-14, plus this test pass, BY-16). Release-tested locally on 2026-12-22.
> **Not deployed yet**: the hidden deploy is session BY-17 and needs the owner's approval. Bygone goes
> **live for players only at the joint launch** with Waypoint and Tally (SH-4). Plan:
> `docs/next-three-games-plan.md`; decisions, event format and tickets: `docs/bygone-backlog.md`.

## What's in this release

**New game — Bygone** (`/bygone`, hidden): a daily history puzzle. Six events and six dates shown as
pins down a timeline; put each event on its date by swapping the cards (drag, tap-tap or keyboard).
Three checks: each locks the events on their right dates.

- **Daily Challenge** — one shared set a day, mixing eras and topics; one attempt a day, solved or not.
  Solved: 10 + check bonus (1st 10 / 2nd 6 / 3rd 3) − 3 per Era Clue (never below 5) + 5 **Spot On**
  (first check, no clues); max 25. Not solved: 2 points per event on its right date. The already-played
  view shows the solved timeline.
- **Classic** — pick a level (Easy: dates ≥ 40 years apart, well-known events · Medium · Hard: dates
  close together) or a theme (11 categories); unplayed sets first; the Daily formula × 0.8 / 1 / 1.3
  (themes × 1), partial credit scaled.
- **Odyssey** (Tournament) — five timed sets, Easy → Hard (default 120 s each, admin setting). Solved 30,
  not solved 10, the run continues; finishing adds the completion bonus, + 25 if all five were solved.
  A five-step progress strip shows ✓ / ✕ / current.
- **Era Clue** — pick a card to see its century ("1800s", "1st century BC"); −3 each in scored modes.
- Points popup with both share bonuses; share text shows how it went (🟩 per event right, checks,
  clues), never the events; **links tagged `?utm_source=share`**. XP and streak via the Daily.
- Hidden wiring: `GAMES` entry with `launched: false`, Firestore rules for every Bygone collection
  (incl. the admin-only event bank) and gameType, the 18 achievement ids, championship lists, profile
  labels, 2 ad slots, Admin activity rows, guest clean-up, tiles from the owner's logo. The page has
  `noindex` and no sitemap entry, home tile or links until launch.

**Admin → Bygone (hidden until launch)** — the **event bank** (table by category, search, each event's
Daily use, Edit / Delete with the checker's reasons, an Add form, all-or-nothing JSON import, Download)
and **sets made from it**: Daily (start date, the 120-day no-repeat rule across scheduled Dailies,
preview, Add, Regenerate), Classic by level or theme, Odysseys (one or many) and the Odyssey settings.
Guide: `docs/content-creation-guide.md` → Bygone.

**Content today:** the pilot batch of **113 checked events** (`content/bygone/pilot.json`). That's
enough to play and test every mode, but **not for a year of Dailies**: the 120-day rule needs about 720
different events, so with the pilot bank Admin makes about two weeks of Dailies and then says it has
run out. The bank grows to ~800 in sessions BY-03 – BY-06 (after the owner's pilot spot-check, O-02),
with at least a third well-known (fame 1) events.

**Shared changes in the same branch:** SH-1 (hidden-launch switch) and SH-2 ("any 5 Dailies" for
Perfect Day, Daily Mind Champion and Triple Threat — **live players will notice this one**), as noted in
`docs/waypoint-release-notes.md`.

## Release testing (2026-12-22, Firebase emulators; Chrome + WebKit where marked)

| Suite | Script | Result |
|---|---|---|
| Event bank: format, duplicates, spread (pilot, 113 events); `--sources` reads each Wikipedia article (113 of 113 years found, BY-02) | `bygone-bank-check.mjs` | all pass |
| Event checker rules and year helpers | `bygone-bank-test.mjs` | 20/20 |
| Puzzle builder: a year from a synthetic 800-event bank keeping every rule, Classic levels and themes, Odysseys, a report on the real bank | `bygone-builder-test.mjs` | 18/18 |
| Scoring: Daily, Classic, Odyssey bonus | `bygone-scoring-test.mjs` | 12/12 |
| Board: tap / drag / touch / keyboard swaps, checks, locking, solve, out of checks, 360 px phone — **Chrome + WebKit** | `bygone-browser-test.mjs` | 60/60 |
| Round: clock, Era Clue, reveal, Spot On, partial result, Odyssey timeout, reduced motion — **Chrome + WebKit** | `bygone-round-test.mjs` | 55/55 |
| Daily end to end: page, guest, clue + solve (13), popup, both shares via the rules (43), tagged link, already played, hidden from the leaderboard picker but listed at `?game=bygone`, profile, no home tile, unsolved partial credit — **Chrome + WebKit** | `bygone-e2e-test.mjs` | 58/58 |
| Classic (Spot On 20, share, next unplayed, a theme, Hard unsolved × 1.3) + Odyssey through the screens (230 + 20), skip refused — **Chrome + WebKit** | `bygone-e2e-modes-test.mjs` | 36/36 |
| Admin on a fresh database: bank import / edit / add / delete / Daily use / Download; Daily, Classic and Odyssey generation; settings | `bygone-e2e-admin-test.mjs` | 37/37 |
| Hidden-launch switch, "any 5 Dailies" | `launch-switch-test.mjs`, `daily-day-test.mjs` | 50/50 · 15/15 |
| Regression: Waypoint Daily (Chrome + WebKit), site smoke over the six live games | `waypoint-e2e-test.mjs`, `site-smoke-test.mjs` | 74/74 · 9/9 |

Found and fixed during the build (recorded in `src/js/games/bygone/CLAUDE.md` → Lessons): the board's
drag target used the moving card (BY-08); a seed stored a missing theme as the text "null", which made an
Easy Classic set score as a theme set -- Classic now trusts only `level === 'theme'` (BY-12). In this
test pass WebKit logged Firebase Analytics failing to load in the test browser (no network to Google);
the e2e tests now ignore that message, like the other ad/analytics noise.

**Not tested yet:** real phones and real Safari (the owner's play-test O-06, then the final one),
production Firestore. No new composite index is needed.

## Hidden deploy (session BY-17, needs the owner's approval)

> **Done 2026-12-23** (owner approved; Waypoint, Tally and Bygone together, hosting + rules from
> `next-three-games` after merging `main` into it). Live check passed. Step 3 (content in Admin) is next.
> Until the branch is merged into `main`, deploy only from `next-three-games`.

1. `firebase login:use lazyprogrammer88@gmail.com`
2. From the `next-three-games` branch, deploy hosting and rules together:
   `firebase deploy --only hosting,firestore:rules --project playdailymindchallenge` (no index change).
3. Admin → Bygone (hidden until launch): import the event bank (all batches in `content/bygone/`), then
   Daily Sets from the planned launch date (as many as the bank allows; a year once the bank is ~800),
   Classic sets per level and theme, 10 Odysseys (Inactive, activate a few). Opening the section creates
   `config/bygoneTournamentSettings` (120 s).
4. Claude checks it live: `/bygone` loads, a test account can play the Daily, nothing shows on the home
   page or leaderboard picker, no console errors.

## At the joint launch (SH-4)

Switch `launched: true`, add the home tile (`home-tile-bygone.png` is ready) and the sitemap entry,
remove `noindex` (`node tools/launch-switch-test.mjs` lists anything missing), deploy, submit `/bygone`
to Bing via IndexNow and request Google indexing.

## Rollback

Hosting: Firebase console → Hosting → release history. Rules: redeploy `main`'s rules
(`git show main:firebase/firestore.rules`). Bygone content and test scores stay in Firestore.
