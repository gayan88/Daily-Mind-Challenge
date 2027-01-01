# src/js/games/bygone

**LIVE since 1 January 2027.** Notes below about being hidden describe the time before the launch.

**Bygone, the 9th game (was "Timeline") -- built hidden: all three modes and Admin done (BY-14), release-tested
in BY-16 (`docs/bygone-release-notes.md`); waits on the event batches (BY-03 – BY-06), and the hidden deploy (BY-17);
badges and share image done (BY-15, 2026-12-23).** A daily history puzzle:
six events and six dates shown as pins on a timeline; drag each event onto its date, three checks.
Plan: `docs/next-three-games-plan.md` (sessions BY-01 … BY-17); decisions, event format and tickets:
`docs/bygone-backlog.md`. Never call it "Timeline" in the product. Code id `bygone`. In `GAMES` since
BY-11 with **`launched: false`**: its page, rules and Admin ad forms work, but players don't see it
anywhere (home, leaderboard picker -- only `/leaderboard?game=bygone` -- achievements, championships,
"any 5 Dailies"). Rules for every Bygone collection (`bygoneDailyPuzzles`, `bygoneClassicSets`,
`bygoneTournaments`, `bygoneTournamentAttempts`, `bygoneEvents` admin-only), gameType, share list,
the 18 achievement ids and both championship lists are in place (BY-11).

## Files so far

- **`bygone-bank.js`** (T-101, BY-02) — pure, no DOM/Firebase. The event format: `{ id, title, detail,
  year (BC negative, no 0), month?, day?, precision, category, region, fame 1–3, source, checked? }`.
  `CATEGORIES` (11, incl. `disasters`), `REGIONS` (7), `ERAS` (ancient < 500 · medieval < 1500 ·
  early modern < 1800 · 1800s · modern), `RECENT_YEARS` 10. `validateEvent(ev, { today })` → readable
  errors (title ≤ 70 with no year, century, decade or BC/AD; detail ≤ 160; precision matches the
  fields; real calendar days); `bankProblems(events)` → `{ errors, warnings }` (duplicate ids and
  titles, same-day pairs, near-identical titles); `bankSpread()`; `formatYear()` ("1903", "AD 79",
  "44 BC"); `centuryLabel()` for the Era Clue ("1800s", "AD 400s", "1st century BC"); `eraOf()`.

- **`bygone-engine.js`** (T-201, T-202, BY-08) — `mountBygoneBoard({ container, set, seed, maxChecks = 3,
  label, onChange, onCheck, onFinished })` → `{ element, check, getOrder, isRight, checksLeft,
  isFinished, lock, highlight, reveal, destroy }`. `set` = `{ events: [{ id, title, detail, year }] }`.
  Dates (sorted years) are pins down a timeline; cards start shuffled (seeded, at most one right) and
  are **swapped**: pointer drag onto another card (targets found from the fixed date rows -- the
  dragged card moves, so it can't be used), tap one then another, or keyboard (Enter/Space picks up,
  Up/Down moves past unlocked cards, Enter/Space/Escape puts down; announced in a live region).
  `check()` locks the cards on their right dates, shakes the rest; solved = all locked; out of checks
  → the answer is shown (`bg-missed` marks the cards that were wrong). `onFinished({ won, correct,
  checksUsed })` once (`correct` = cards locked, for partial credit). `lock()` for a timer,
  `highlight(id)` for the Era Clue, `reveal()` to end a timed-out set. Styles: `src/css/pages/bygone.css`
  (`bg-` prefix), tokens `--color-bygone-*` in base.css. Dev page `tools/bygone-preview.html?seed=x`
  (serve the repo root on 8123); `node tools/bygone-browser-test.mjs <shot-dir> [chrome|webkit|both]`
  (30 checks per engine; it opens the preview with `?board=1`).
  Also `askForCard(cb)` / `isAsking()` (the next tap/Enter on an unlocked card goes to `cb({ id, year,
  slot })`, Escape → `cb(null)`, a check cancels it) and `setClue(id, text)` / `hasClue(id)` (a chip that
  moves with its card).
  **The round** (T-203 – T-205, BY-09): `playBygoneRound({ container, set, seed, mode, timeLimitSeconds,
  roundLabel, maxChecks, onComplete })` → `{ board, destroy }`. Stats bar (Time / Checks / Clues),
  message line, **Era Clue** button (counts `clues`; chip text from `centuryLabel()`), stopwatch from
  the first move (daily/classic) or a countdown from mount ('odyssey'; time up → `board.reveal()`,
  input stops), solve reveal (`.bg-celebrate`: pins light up in turn; off under reduced motion), then
  `onComplete({ won, timedOut, checksUsed, correct, clues, timeTakenSeconds, spotOn })` once (1.7 s
  after a solve, 1.4 s otherwise). Spot On = won on the first check with no clues. Play-test sample
  (O-06): `tools/bygone-preview.html?mode=daily|odyssey&time=60&seed=x`. Test:
  `node tools/bygone-round-test.mjs <shot-dir> [chrome|webkit|both]` (27 checks per engine).

- **`bygone-builder.js`** (T-103, BY-07) — pure, seeded puzzle builder. `buildDailySets(bank, { count,
  seed, repeatDays = 120, history })` → `{ sets: [{ events (snapshots), grade, relaxed }], warnings }`;
  `buildClassicSets(bank, { level | theme, count, seed })`; `buildOdyssey(bank, { seed })` (5 sets,
  `ODYSSEY_LEVELS` Easy → Hard); `gradeSet()` (minGap, fame, eras, categories, sharedCentury, span),
  `setProblems(events, { level, theme })` (hard rules, readable), `snapshot()` (the copy stored in a
  set), `availableThemes(bank, min = 12)`, `LEVELS` (min gaps 10 / 40 / 10 / 2 / theme 5). Soft rules
  (fame mix, shared century) relax before a hard rule fails. Test: `node tools/bygone-builder-test.mjs`
  (18 checks; synthetic 800-event bank + a report on the real bank).

- **`bygone-scoring.js`** (T-302, BY-10) — `dailyPoints({ won, checksUsed, clues, correct, spotOn })`: solved =
  10 + `CHECK_BONUS` (1st 10 / 2nd 6 / 3rd 3) − 3 per clue (min 5) + 5 Spot On (max 25); unsolved = 2
  per event on its right date (max 8). Rules cap `bygone` 30.
- **`bygone-daily-data.js`** (T-302, BY-10) — `bygoneDailyPuzzles/{YYYY-MM-DD}` + `_meta` holding
  `{ challengeNumber, events (snapshots), grade }`; `getTodayChallenge()` → `{ challengeId, set }`;
  `recordDailyResult()` writes `{uid}_bygone_{date}` **solved or not** (one attempt a day) with `won`,
  `checksUsed`, `correct`, `clues`, `spotOn` and the breakdown; throws if the rules refuse it.
- **`bygone-page.js`** (T-301, BY-10/BY-11) — page glue like waypoint-page.js. Daily: save (solved or not) →
  XP + streak for registered players → `showBygoneSummaryModal()` (`bygone-summary-modal.js`, Spot On
  badge) with both share bonuses; share text = how it went (🟩 per event right, checks, clues), never
  the events; link `?utm_source=share`. `staticSetHtml(set)` (engine) draws a solved
  timeline for How to Play and the already-played view. Page: `src/html/bygone.html` (`noindex`).
- **`bygone-classic-data.js`** (T-401, BY-12) — `bygoneClassicSets/{id}` (`{ level: easy|medium|hard|theme,
  theme, events, grade }`); `getClassicSet(uid, { level | theme }, excludeId)` (not played first; a set
  is a theme set only when `level === 'theme'`); `recordClassicResult()` (unique `gameDate` token,
  `classicPoints()` × 0.8 / 1 / 1.3, themes × 1, partial credit scaled).
- **`bygone-tournament-data.js`** (T-501, BY-12) — Odyssey, Waypoint's Expedition shape:
  `bygoneTournaments/{id}` (`{ name, active, completionBonus, sets: [5 × { events, grade, level }] }`),
  attempts `{tid}_{uid}`; `recordSetResult()` banks `bygone-tournament` 30 / 10 and advances in one
  transaction; `completeTournamentIfNeeded()` writes `bygone-tournament-bonus` (completion bonus +
  `allSolved` 25); `odysseyIsOver()`; share bonuses on the bonus doc. Time per set
  `config/bygoneTournamentSettings` (default 120 s). Scoring: `odysseyBonusFor()` in bygone-scoring.js.
  Page: Classic picker (levels + 11 themes) and the Odyssey list → sets with a five-step strip
  (`stripHtml()`) → final popup.
- **Site e2e** — `tools/bygone-emulator-seed.mjs` + `tools/bygone-e2e-test.mjs <shot-dir>
  [chrome|webkit|both]` (29 checks per engine since BY-11; emulators as in waypoint's notes).

## Content

The event bank is text in `content/bygone/*.json` (repo root, not deployed: Hosting serves `src/`).
`pilot.json` (BY-02) has 113 events. Check every batch with
`node tools/bygone-bank-check.mjs --sources` (reads each event's Wikipedia article through the public
API at ~1 request a second; a first run takes about two minutes, then a day's cache in the temp
folder). Unit tests: `node tools/bygone-bank-test.mjs`.

## Lessons so far

- The fame mix sets the bank's shape: two fame-1 events a Daily for 120 days is ~240 well-known
  events, so at least a third of the bank must be fame 1 (the soak test's synthetic bank uses 34%).

- Emulator seeds must write `null` as a real null (`nullValue`), not the text "null": a stray "null" theme
  made an Easy Classic set score as a theme set (BY-12). Classic now trusts only `level === 'theme'`.
- A tap on a locked card is refused, but the next tap then picks up a card: tests (and players) can
  be left holding a card. The browser test puts it down explicitly; the round (BY-09) should show
  clearly which card is picked up.

- Britannica answers automated requests with 403; Wikipedia's API works with a generic client name,
  and rate-limits (429) bursts -- the checker paces itself and retries.
- A long article can still miss the one date you need (the Edward Jenner article has no 1796); point
  the source at the article about the event itself, or store the event to the year only.
