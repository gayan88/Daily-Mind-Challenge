# Launch tracker — Waypoint, Tally, Bygone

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

## Launch (31 Dec – 1 Jan)

| # | Task | Who | Status |
|---|---|---|---|
| 5 | Final live check: Dailies for the next 30 days, Classic pools, tournaments, badges, no console errors | Claude, once items 2–3 are done | ✅ content 2026-12-23 (after Blaze upgrade): each game has 1,000 Dailies 2027-01-01 → 2029-09-26 (1 and 31 Jan checked), Classic pools (Waypoint 1,500, Tally 1,500, Bygone 1,100 docs), 5 active tournaments each. Quota errors cleared and tournament names fixed 2026-12-24 (0 of 12 reads failed); quick recheck 31 Dec |
| 6 | Approve the launch | Owner | ⬜ |
| 7 | On `master`: `git merge --ff-only feature/launch-day` (rebase `feature/launch-day` first if `master` moved), then bring `develop` and `sit` up to `master`, `firebase deploy --only hosting,firestore:rules`, IndexNow for the three pages, confirm 9 games on the home page | Claude | ⬜ |
| 8 | Google Search Console → Request indexing for `/waypoint`, `/tally`, `/bygone` | Owner | ⬜ |
| 9 | Launch posts (Facebook page + groups, using the share images); log in the marketing plan | Claude writes, owner posts | ⬜ |
| 10 | Update the folder CLAUDE.md files that still say "hidden" | Claude | ⬜ |
| 11 | Back up the OneDrive reference folder (only if the owner asks) | Claude | ⬜ |
| 12 | Tidy docs: move the useful steps of `content-loading-checklist.md` into `content-creation-guide.md`, then delete it and this tracker (update `docs/README.md`) | Claude, after launch | ⬜ |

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
