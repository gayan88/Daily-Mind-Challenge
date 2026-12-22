# src/js/games/bygone

**Bygone, the 9th game (was "Timeline") -- in build, hidden until launch.** A daily history puzzle:
six events and six dates shown as pins on a timeline; drag each event onto its date, three checks.
Plan: `docs/next-three-games-plan.md` (sessions BY-01 … BY-17); decisions, event format and tickets:
`docs/bygone-backlog.md`. Never call it "Timeline" in the product. Code id `bygone`. Not in `GAMES`
yet (BY-11 adds it with `launched: false`).

## Files so far

- **`bygone-bank.js`** (T-101, BY-02) — pure, no DOM/Firebase. The event format: `{ id, title, detail,
  year (BC negative, no 0), month?, day?, precision, category, region, fame 1–3, source, checked? }`.
  `CATEGORIES` (11, incl. `disasters`), `REGIONS` (7), `ERAS` (ancient < 500 · medieval < 1500 ·
  early modern < 1800 · 1800s · modern), `RECENT_YEARS` 10. `validateEvent(ev, { today })` → readable
  errors (title ≤ 70 with no year, century, decade or BC/AD; detail ≤ 160; precision matches the
  fields; real calendar days); `bankProblems(events)` → `{ errors, warnings }` (duplicate ids and
  titles, same-day pairs, near-identical titles); `bankSpread()`; `formatYear()` ("1903", "AD 79",
  "44 BC"); `centuryLabel()` for the Era Clue ("1800s", "AD 400s", "1st century BC"); `eraOf()`.

## Content

The event bank is text in `content/bygone/*.json` (repo root, not deployed: Hosting serves `src/`).
`pilot.json` (BY-02) has 113 events. Check every batch with
`node tools/bygone-bank-check.mjs --sources` (reads each event's Wikipedia article through the public
API at ~1 request a second; a first run takes about two minutes, then a day's cache in the temp
folder). Unit tests: `node tools/bygone-bank-test.mjs`.

## Lessons so far

- Britannica answers automated requests with 403; Wikipedia's API works with a generic client name,
  and rate-limits (429) bursts -- the checker paces itself and retries.
- A long article can still miss the one date you need (the Edward Jenner article has no 1796); point
  the source at the article about the event itself, or store the event to the year only.
