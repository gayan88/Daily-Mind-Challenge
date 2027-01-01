# Launch tracker — Waypoint, Tally, Bygone

> **LAUNCHED 1 January 2027, 8:35 am Sri Lanka time: 8 games and the new look.** Still open: steps 13 to 15, and Splotch on 11 January.

> **Launch: Friday 1 January 2027**, all three together (owner, 2026-12-23). Status on 2026-12-24:
> all building done, content loaded and play-tested; the three games are live but **hidden** since
> 2026-12-23. Nothing is needed from the owner before 1 January. What's left is below. Claude updates this file as items are cleared. Full history: `docs/next-three-games-plan.md`.

> **Changed by the owner on 2026-12-28: only Waypoint launches on 1 January. Tally follows on 1 February and Bygone on 1 March**, so
> each gets its own launch. Together with Waypoint: the new look and Skyglow, if the owner says go on 31 December at noon
> ([seven-games-plan.md](seven-games-plan.md) section 2). Otherwise Waypoint goes alone from `feature/launch-day`.

## Owner, before launch

| # | Task | By | Status |
|---|---|---|---|
| 1 | Spot-check Bygone batches 2–5 (20 events each; the sample sheets were removed 2026-12-24, in git history). Claude fixes any event before import. | ASAP | ✅ 2026-12-23 — batches 2 and 3 all fine; owner chose to skip 4 and 5 (Claude's checks only) |
| 2 | Load Waypoint and Tally in Admin: 500 Dailies from **01/01/2027**, 100 Classic per level, 30 tournaments (activate one) — [content-loading-checklist.md](content-loading-checklist.md) | 30 Dec | ✅ 2026-12-23 (owner) |
| 3 | Load Bygone in Admin: import **one file**, `content/bygone-import/all-834-events.json` (all five batches combined), then 500 Dailies from 01/01/2027, 100 Classic per level, 30 Odysseys | 30 Dec | ✅ 2026-12-23 (owner) |
| 4 | Play-test all three on phone, desktop and Safari (`/waypoint`, `/tally`, `/bygone`) | 31 Dec | ✅ 2026-12-23 owner played all three |

## Launch of 1 January 2027: Waypoint, Tally, Bygone, Skyglow and the new look (steps rewritten 2026-12-29)

**Owner, 2026-12-29: 8 games on 1 January and Splotch as the 9th on 11 January.** Tally and Bygone go live with the others and are only
*promoted* later (February, March). The version to launch is the branch **`feature/launch-8-games`** (Waypoint, Tally and Bygone on;
**Wordle hidden**, with the Splotch countdown on the home page). Owner, 2026-12-29: hide Wordle completely, delete nothing. `/wordle` forwards
to the home page until 11 January, then to `/splotch`. Players keep every point and badge from Wordle (`retired: true` in `game-registry.js`). First fallback: `feature/launch-1-january`, the same without Tally and
Bygone, and with Wordle still playable. **Never launch from `sit` or `develop`:** they already contain Splotch, which is for 11 January.

| # | Task | Who | Status |
|---|---|---|---|
| 5 | Merge `master` into the launch branch, so the launch is a simple step forward; all launch tests green | Claude | ✅ 2026-12-29 |
| 6 | **31 Dec, morning.** Recheck the live content: Waypoint, Tally and Bygone: Dailies for 30 days, Classic pools and tournaments; `node tools/skyglow-dailies.mjs` and `node tools/daily-pictures.mjs load live --from 2027-01-01` (both only check) | Claude | ✅ 2026-12-31: all 8 games have 31 different Dailies for January, Classic pools and active tournaments; every test passes in Chrome and WebKit; Wordle no longer in the site's share picture. `daily-pictures.mjs load live` refuses until the files are deployed, as it should: check its plan in step 10 before `--write` |
| 7 | **31 Dec, noon. Go or wait?** Wait = Waypoint alone in the current look, see "If the answer is wait" below | Owner | ✅ 2026-12-31: **go**, all 8 games (owner) |
| 8 | **1 Jan. Approve the launch** | Owner | ✅ 2027-01-01, 8:33 am Sri Lanka time ("Launch now") |
| 9 | On `master`: `git merge --ff-only feature/launch-8-games`, then `firebase deploy --only hosting,firestore:rules --project playdailymindchallenge` (pages and rules together: the new pages need the new rules) | Claude | ✅ 2027-01-01, 8:35 am: `master` = `ceeefce`, hosting and rules deployed |
| 10 | Right after the deploy: `node tools/skyglow-dailies.mjs live`, then `node tools/daily-pictures.mjs load live --from 2027-01-01 --write` | Claude | ✅ 2027-01-01: 31 Skyglow Dailies (1 to 31 January) and 14 daily pictures (1 to 14 January) stored |
| 11 | Check the live site on phone and desktop size, Chrome and WebKit: home page and today's picture, Waypoint, Tally, Bygone, Skyglow, `/connections` and `/wordle` forward, no Wordle anywhere, an existing player's points, streak and badges, no console errors | Claude | ✅ 2027-01-01: 44 of 44 page checks pass (11 pages, phone and desktop, Chrome and WebKit), addresses forward, no Wordle, no console errors. Player records unchanged by the launch (read from the database); not checked signed in as an existing player. The checks made 4 guest accounts |
| 12 | IndexNow for `/`, `/waypoint`, `/tally`, `/bygone` and `/skyglow` (deployment document, "IndexNow") | Claude | ✅ 2027-01-01: accepted (HTTP 200) |
| 13 | Google Search Console: Request indexing for `/`, `/waypoint`, `/tally`, `/bygone` and `/skyglow` | Owner | ⬜ |
| 14 | Launch posts (Facebook page and groups, share images); log them in the marketing tracker | Claude writes, owner posts | ⬜ |
| 15 | Bring `sit` and `develop` up to `master`; update the CLAUDE.md files that still say "hidden" for Waypoint, Tally and Bygone | Claude | ✅ 1 Jan (with Splotch and the search words on SIT) |

**If something goes badly wrong after the deploy:** Firebase console, Hosting, Release history, roll back to the release before. The new
database rules can stay, because they only allow more for the new pages. Decide together before rolling back anything else.

**If the answer is wait:** launch Waypoint alone from `feature/launch-day`. Merge `master` into that branch first (the caching setting went
live after it was made), run `node tools/launch-switch-test.mjs`, then steps 8, 9 (with that branch), 11 to 14 for `/waypoint` only. Skyglow
then moves to 11 January and Splotch to 25 January.

**After 1 January:** Splotch 11 January; the old Wordle and Connections files (`src/html/wordle.html`, `archive/`) are deleted some time later, when the owner says so; Tally is promoted in February and Bygone in March ([seven-games-plan.md](seven-games-plan.md) section 2). Daily
pictures reach 14 January only: 17 more are needed before then.

## Things to know

- **Branches restructured 2026-12-26** (see "Branches and release flow" in
  `deployment-and-release-document.md`): `next-three-games` became `master` (= what is live),
  `develop` and `sit` were made from it, and `launch-day` became `feature/launch-day` (rebased onto
  `master`, launch test passes). **Deploy only from `master`.**
- Branch `feature/launch-day` = `master` + one commit that switches the games on (9-game home page,
  sitemap, no `noindex`, site text).
- Firebase project moved to the **Blaze** plan on 2026-12-23 (the free daily read quota ran out while
  loading content, and every game stopped loading until the upgrade).
- Admin fix deployed 2026-12-24 (hosting only, from `next-three-games`): Classic lists start closed in
  every game.
- Cookie banner fix deployed 2026-12-24 (hosting only, from `next-three-games`): on phones the banner covered
  half the screen; now a slim bar (147 px). Now in `master`.
- Docs tidied 2026-12-24: finished spot-check sheets, `tally-options.md` and `game-pipeline.md` removed.
- Also coming up (not launch): Saturday marketing-tracker update 26 Dec; marketing goal review 31 Jan 2027.
