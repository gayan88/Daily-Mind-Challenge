# Launch tracker — Waypoint, Tally, Bygone

> **Launch: Friday 1 January 2027**, all three together (owner, 2026-12-23). Status on 2026-12-23:
> all building done (88.6%); the three games are live but **hidden** since 2026-12-23. What's left is
> below. Claude updates this file as items are cleared. Full history: `docs/next-three-games-plan.md`.

## Owner, before launch

| # | Task | By | Status |
|---|---|---|---|
| 1 | Spot-check Bygone batches 2–5 (20 events each; reply "all fine" or the numbers to fix): [2](bygone-batch-2-spot-check.md), [3](bygone-batch-3-spot-check.md), [4](bygone-batch-4-spot-check.md), [5](bygone-batch-5-spot-check.md). Claude fixes any event before import. | ASAP | ✅ 2026-12-23 — batches 2 and 3 all fine; owner chose to skip 4 and 5 (Claude's checks only) |
| 2 | Load Waypoint and Tally in Admin: 500 Dailies from **01/01/2027**, 100 Classic per level, 30 tournaments (activate one) — [content-loading-checklist.md](content-loading-checklist.md) | 30 Dec | ✅ 2026-12-23 (owner) |
| 3 | Load Bygone in Admin: import **one file**, `content/bygone-import/all-834-events.json` (all five batches combined), then 500 Dailies from 01/01/2027, 100 Classic per level, 30 Odysseys | 30 Dec | ✅ 2026-12-23 (owner) |
| 4 | Play-test all three on phone, desktop and Safari (`/waypoint`, `/tally`, `/bygone`) | 31 Dec | ✅ 2026-12-23 owner played all three |

## Launch (31 Dec – 1 Jan)

| # | Task | Who | Status |
|---|---|---|---|
| 5 | Final live check: Dailies for the next 30 days, Classic pools, tournaments, badges, no console errors | Claude, once items 2–3 are done | ✅ content 2026-12-23 (after Blaze upgrade): each game has 1,000 Dailies 2027-01-01 → 2029-09-26 (1 and 31 Jan checked), Classic pools (Waypoint 1,500, Tally 1,500, Bygone 1,100 docs), 5 active tournaments each. Quota errors cleared and tournament names fixed 2026-12-24 (0 of 12 reads failed); quick recheck 31 Dec |
| 6 | Approve the launch | Owner | ⬜ |
| 7 | On `next-three-games`: `git merge --ff-only launch-day` (rebase `launch-day` first if `next-three-games` moved), `firebase deploy --only hosting,firestore:rules`, IndexNow for the three pages, confirm 9 games on the home page | Claude | ⬜ |
| 8 | Google Search Console → Request indexing for `/waypoint`, `/tally`, `/bygone` | Owner | ⬜ |
| 9 | Launch posts (Facebook page + groups, using the share images); log in the marketing plan | Claude writes, owner posts | ⬜ |
| 10 | Merge `next-three-games` into `main`; update the folder CLAUDE.md files that still say "hidden" | Claude | ⬜ |
| 11 | Back up the OneDrive reference folder (only if the owner asks) | Claude | ⬜ |

## Things to know

- **Deploy only from `next-three-games`** until it's merged into `main` (a deploy from `main` would remove
  the three games and their rules). Nothing is pushed to GitHub yet.
- Branch `launch-day` = `next-three-games` + one commit that switches the games on (9-game home page,
  sitemap, no `noindex`, site text). Tests pass on both branches.
- If item 1 is late, Bygone has no Dailies on 1 January.
