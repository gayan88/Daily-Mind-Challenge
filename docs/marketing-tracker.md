# Marketing tracker

> The numbers behind [marketing-plan.md](marketing-plan.md). **Claude keeps this file up to date**
> (owner's request, 2026-12-08); the plan itself only changes at the monthly review.
> **Goal: 10 people playing on 3+ days a week by 31 Jan 2027.**

## How it is updated

| When | What Claude does |
|---|---|
| **Daily while an ad test runs** (now: to 13 Dec 2026) | All three sources below; new rows in every table |
| **Every Saturday** otherwise (the plan's weekly routine) | All three sources; one row per day since the last update |
| Whenever the owner asks, or a session starts and the last update is older than the cadence above | Same |

Sources, all read-only:

1. **Players (database):** Firebase MCP `firestore_query_collection` on `gameScores`, `gameDate >= <a few
   weeks back>`, limit 1000, then `python3 -I tools/marketing-players.py <saved json>`. One record per
   finished game; days are UTC; the owner's own account is left out.
2. **Ads (Ads Manager):** Claude in Chrome via a nested session (`claude --chrome -p "<read-only task>"
   --allowedTools "mcp__claude-in-chrome__*" --no-session-persistence < /dev/null`, using the newest VS Code
   extension binary: `ls -d ~/.vscode/extensions/anthropic.claude-code-*/resources/native-binary/claude | sort -V | tail -1`;
   the version in the path changes when the extension updates), account 2149964778448495: spend, landing page views, cost per view, per ad.
3. **Visitors (Google Analytics):** same Chrome method, property 551512328: users and engaged sessions
   by source/medium, and from 9 Dec the `game_start` / `game_complete` events (custom dimensions
   "Game" and "Game mode", reportable from about 10 Dec).

**Ads Manager safety:** on 9 Dec a click in Ads Manager opened the "Review and publish" dialog with an unrelated draft ticked; the session pressed Cancel. Every Ads Manager prompt must say: never click anything in the top bar or any Publish / Review and publish button; if a publish dialog opens, press Cancel / close it and report it. Prefer the Facebook Ads Manager connector if it is signed in.

If the Chrome session says "Browser extension is not connected" right after the VS Code extension updated, Chrome still holds a link to the old binary: ask the owner to quit Chrome (⌘Q) and reopen it, or toggle the Claude extension in chrome://extensions.

After each update: also update the campaign record in [marketing-campaigns/](marketing-campaigns/README.md) (the running campaign's file and the README table). Campaign images go in OneDrive `marketing/campaigns/<campaign>/`, never in git. Add a line to the plan's Log only when something changes a decision.

## Next two weeks (10 – 23 Dec 2026)

Only the plan's existing channels (marketing-plan.md section 3). ✅ = done.

| When | Who | Task | Channel |
|---|---|---|---|
| Daily | Claude | Update this tracker and the running campaign's record | – |
| Thu 10 Dec | Owner | `claude auth login` (the Mac sign-in expires 10–13 Dec; checks stop without it) | – |
| Thu 10 Dec | Owner | Send the friends and family message (plan section 8) to 20–30 people | 1 |
| 10–11 Dec | Claude | Build share results with a tagged link for Sudoku, Word Search and Pounce; owner approves the deploy | 3 |
| ✅ 9 Dec | Claude | 14 Facebook Page posts written: [facebook-14-days-2026-12.md](marketing-campaigns/facebook-14-days-2026-12.md) | 4 |
| From Thu 10 Dec | Owner | Post one a day (schedule in Business Suite); Sat 12: invite people who reacted to the DMC test 1 ads to like the Page | 4 |
| Sat 12 Dec | Both | Weekly routine (plan section 4) | – |
| Sun 13 Dec | Claude | Ad test ends: section 7 decision with the game_start figures | 2 |
| 14 Dec | Claude, then owner | **If ≥ 1 in 3 played:** draft "DMC test 2" ($10 a day, Sudoku ad, 55+, US/UK/CA, 7 days), owner publishes. **If not:** improve the Sudoku page's first screen for older visitors first, no new spend | 2 |
| ~15 Dec (after share results are live) | Claude writes, owner posts | Hacker News "Show HN" | 5 |
| Week of 14 Dec | Owner | Join 3–4 Facebook puzzle groups; share only where the rules allow | 6 |
| Week of 14 Dec | Owner | Search Console "Request indexing" for the 6 game pages | 8 |
| Sat 19 Dec | Both | Weekly routine | – |
| Sun 20 – Wed 23 Dec | Both | Keep posting; DMC test 2 results (if running) | 2, 4 |

## Goal

| Checked | People on 3+ days in the last 7 | Played on 2+ days (since 1 Dec) | All players since 1 Dec |
|---|---|---|---|
| 2026-12-08 | **1** of 10 | 8 | 37 |
| 2026-12-09 | **2** of 10 | 10 | 45 |

## Players per day (database, finished games, UTC days)

| Day | Players | First time | Returning | Games finished | Top games |
|---|---|---|---|---|---|
| 2026-12-02 | 1 | 1 | 0 | 1 | connections 1 |
| 2026-12-06 | 9 | 9 | 0 | 10 | sudoku 9, quilt 1 |
| 2026-12-07 | 22 | 20 | 2 | 33 | sudoku 16, quilt 12, wordle 2 |
| 2026-12-08 | 18 | 11 | 7 | 27 | sudoku 18, quilt 5, connections 1 |
| 2026-12-09 *(partial, read 10:50 UTC)* | 7 | 4 | 3 | 9 | sudoku 8, quilt 1 |

## Facebook ad test "DMC test 1" (6–13 Dec, $5 a day)

Totals since the start, as read on each date:

| Read on | Spent | Impressions | Link clicks | CTR | Landing page views | Cost per view | Sudoku ad views | Quilt ad views |
|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | $10.84 | 786 | 113 | 14.4% | 95 | $0.11 | 71 ($0.10) | 24 ($0.14) |
| 2026-12-09 (evening) | $15.36 | 1,116 | 156 | 14.0% | 134 | $0.11 | 103 ($0.11) | 31 ($0.15) |

By day (Ads Manager, read 9 Dec): 6 Dec $0.13 / 1 view; 7 Dec $6.58 / 54; 8 Dec $5.31 / 50; 9 Dec (partial) $3.34 / 29.
Audience on 8 Dec: 81% of views from ages 65+; US 56% of views.

## Visitors (Google Analytics)

| Period | All users | Facebook ad users | Ad sessions engaged | Bing users | Direct users | game_start (ad) | game_complete (ad) |
|---|---|---|---|---|---|---|---|
| 1–8 Dec (read 8 Dec) | 172 | 124 | 37% | 11 | 12 | *not tracked yet* | *not tracked yet* |
| 1–9 Dec (read 9 Dec) | 218 | 162 (Paid Social) | 40.5% | 16 sessions | 26 sessions | 16 starts* | 9 finishes* |

\* Event counts, 8–9 Dec only, and events only began at the deploy (~15:45 UTC on 8 Dec). Same window, all sources: game_start 33 events by 15 users, game_complete 15 events by 10 users; Bing 11 starts from 7 sessions, 0 finishes.

## Section 7 decision check (ad test)

| Read on | Cost per view (< $0.50?) | Ad visitors who played (≥ 1 in 3?) | Coming back? | Reading |
|---|---|---|---|---|
| 2026-12-08 | $0.11 ✅ | ~25–30% (≈30 of 124, database estimate) ⚠️ | 8 people on 2+ days ✅ | Borderline on plays; decide 13 Dec with `game_start` figures |
| 2026-12-09 | $0.11 ✅ | too early: GA events cover only ~1 day (16 starts / 72 ad sessions) | 10 people on 2+ days, 2 on 3+ ✅ | Wait for full days 10–12 Dec |

## Facebook Page (@playdailymindchallenge)

| Read on | Followers | Malaysia share | Last post | Views, last 30 days |
|---|---|---|---|---|
| 2026-12-09 | 123 | 93.5% (114 came from the 31 Aug Malaysia "Page follows" ad, $7.08) | 25 Oct 2026 | 1.2K (96% non-followers, mostly from DMC test 1) |

Earlier ads (before this plan): 31 Aug, Malaysia, 18–54: website ad set $13.78 → 201 landing page views; Page-follows ad $7.08 → 114 follows. 5 Sep / 7 Sep / 2 Oct, Philippines: $7.61 → about 200 landing page views. 18–25 Oct posts were written for Malaysia (Malay phrases, local places/foods) and got 2–16 views each unboosted; reels 218–279 views. No utm tags on any earlier post.
