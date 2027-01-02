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
0. **Easiest, since 22 Dec 2026: the admin Stats page, https://dailymindchallenge.com/stats** (signed in as
   admin, no Chrome needed). Players, new, returning, games, the goal figure, every player and **where new
   players came from** (`playerSources`, recorded from 22 Dec). It counts each player's own calendar day, so
   its figures can differ slightly from the UTC rows below. Source 1 is still used for this file's rows.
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
| ✅ 20 Dec | Claude (owner approved) | Search Console checked: 9 of 12 sitemap pages indexed (all 6 games + home), no errors, no manual actions. "Request indexing" done for /leaderboard, /about (never crawled) and /wordle (last crawled 19 Nov) | 8 |
| ✅ 20 Dec | Claude | Bing Webmaster Tools checked: all 12 pages indexed, 0 crawl errors; Dec 1–18 43 clicks / 3,813 impressions, mostly /wordle ("daily wordle" 1.9K impressions, 16 clicks, position 6.7). Bing flags: no H1 on any page, 5 meta descriptions over 160 chars, sitemap last read 26 Sep (10 URLs), IndexNow history empty, 2 backlinks (thedailies.net, megadle.org) | 8 |
| ✅ 21 Dec | Claude (owner approved) | Search fixes deployed (main a2dbcb6, hosting only): H1 on all 12 pages, new titles for Home/Sudoku/Word Search/Quilt/Pounce/Leaderboard (Wordle and Connections kept), 5 descriptions cut under 160 chars. All 12 URLs sent via IndexNow (Bing shows them), Bing sitemap re-submitted. Check Bing clicks/CTR at the 2 Jan review | 8 |
| ✅ 1 Jan | Claude (owner approved) | Search words for the puzzle type LIVE on Quilt (Shikaku), Pounce (Star Battle), Waypoint (one line path), Tally (target number), Bygone (history timeline), Skyglow (word grouping): titles, descriptions, line under the name, tips, one question (master 5398ca7). Sent to IndexNow (HTTP 200). Owner: Request indexing for the six pages. Compare impressions per page at each monthly review. Splotch follows on 11 Jan | 8 Google "Request indexing" done 1 Jan for Waypoint, Tally, Bygone and Skyglow (not on Google before) and Quilt and Pounce (last read 10 and 12 Dec). |
| ✅ 1 Jan | Claude (owner approved) | Puzzle guides LIVE: /guides and one guide each for Sudoku, Word Search, Skyglow, Quilt, Pounce, Waypoint, Tally and Bygone (the Splotch guide goes live with the game on 11 Jan); "New here?" cards on the home page; sent to Bing (IndexNow 200). |
| ✅ 2 Jan | Claude (owner approved) | **Speed fix LIVE**: today's puzzle shows in about 1.1 s for a first visit from the US, was 5.5 s (measured on SIT, docs/puzzle-first.md). Stats page shows "Pictures completed" | Compare the share of visitors who start a game before and after 2 Jan (1 Jan: 18 visitors, 5 started) |
| ✅ 2 Jan | Claude | DONE, all 5 accepted: Google "Request indexing" for the 5 guides left over by the daily limit: target-number, word-grouping, history-timeline, sudoku, word-search (done 1 Jan: home page, /guides, shikaku, star-battle, one-line-puzzle). Google last read the sitemap on 27 Dec (12 pages; it has 23 now). |
| ⏳ 1 Jan | Owner | AdSense review REQUESTED 1 Jan 2027, 17:03 (Google: a few days, sometimes 2 to 4 weeks, so up to about 29 Jan). Live before the request: fuller About page, 8 guides, home page answers, ad text removed. Check the status every Saturday. If approved: check the cookie message for the UK and Europe and the ad boxes BEFORE switching ads on. If refused: fix the named reason first, then ask again. |
| Sat 19 Dec | Both | Weekly routine | – |
| ✅ 21 Dec | Claude | Pinterest business account, site claimed, 7 boards; pin 1 live, pins 2–7 scheduled 22–27 Dec ([pinterest.md](marketing-campaigns/pinterest.md)) | new |
| ✅ 21 Dec | Claude | TikTok profile set; 6 How to play videos scheduled 22 Dec – 1 Jan ([tiktok.md](marketing-campaigns/tiktok.md)) | 9 |
| ✅ 21 Dec | Claude | Pinterest video pins (the 6 How to play videos) scheduled 28 Dec – 2 Jan | new |
| ✅ 21 Dec | Claude (owner approved) | Quilt + Pounce submitted to DLES.gg, The Dles, Wordleverse, puzzled.online. **Wordleverse listed both the same day** and sent 3 visits on 21 Dec. Dailies.games: owner can submit by hand ([directories.md](marketing-campaigns/directories.md)) | new |
| ✅ 21 Dec | – | First How to play reel (Sudoku) published 19:00 Colombo on Facebook + Instagram: FB 81 views, 12 of them 3 s+, avg watch 4 s, 1 reaction (read 23:40). Most scroll past the start: make the first 2 s stronger | 9 |
| ✅ 22 Dec | Claude (owner approved) | Admin **Stats page** live (main f975c6c, rules + hosting): see source 0 above. Source tracking from 22 Dec | – |
| Tue 22 Dec | Claude | Check pin 2 (7:30 pm) and the first TikTok (19:00) went out; are TikTok hashtags clickable? | new, 9 |
| ✅ 27 Dec (due 26 Dec) | Claude | Weekly update: players and their sources done. GA, reels, pins and TikTok read the same day | – |
| ✅ 30 Dec | Claude (owner approved) | YouTube channel [@playdailymindchallenge](https://www.youtube.com/@playdailymindchallenge): logo, characters banner and description set | 9 |
| Fri 1 Jan, after the launch | Claude | YouTube: add the profile link `dailymindchallenge.com/yt` | 9 |
| Before Sat 2 Jan | Claude | For the monthly review: read GA again, live site only (Host name = dailymindchallenge.com), and find out why TikTok shows 0 views | – |
| Before 3 Jan | Claude | Next pin batch (campaign `pins2`), 1 a day | new |
| Before 1 Jan | Owner | Watch and listen to the story reels and game guides; OK for the January calendar ([story-reels-2027-01.md](marketing-campaigns/story-reels-2027-01.md), proposed) | 9 |
| Fri 1 Jan, after the launch | Claude (after owner OK) | Schedule part 1, 2–15 Jan (14 stories, 4 guides); part 2 on 15 Jan; decision Sat 30 Jan | 9 |
| Sat 2 Jan | Both | **Monthly review** (plan section 6): reels, Pinterest, TikTok, directories (search each for Quilt/Pounce), Stats page "Where new players came from" | – |
| Sat 2 Jan | Both | **For the review: Puzzle Books** (owner agreed 29 Dec; replaces the mixed-pack printables test; not built). **What:** a free large-print Sudoku PDF for seniors, 20 puzzles, one per page, answers at the back. Each puzzle has an ID (S-001) and its own QR code to a page on the site: play it, get a hint, or see the answer. **On the site:** a "Puzzle Books" page (`/books`), linked from the footer and the Sudoku page only; book puzzle pages (`/p/s001`), separate from the normal Sudoku, no sign-up, no points, streaks or leaderboard. **Order, starting after Splotch is live (11 Jan):** puzzle pages, then the PDF, then the Puzzle Books page. Share on Pinterest, in Facebook groups that allow it, and by email to a few care homes or libraries. **Count** page visits, downloads, scans and people who then play; decide after 8 weeks on a large-print Sudoku paperback on Amazon KDP ($9.99, brand Daily Mind Challenge). **To settle at the review:** final go-ahead; the `/p/s001` address style (can't change once printed); printed sample v3 (green cover, shorter QR message, "How to use this book" page). **Owner checks before then:** Payoneer account active; its bank details match KDP; KDP tax form still valid | new |
| Sat 16 – Sun 17 Jan | Claude, then owner | Ad test for January ([plan section 7a](marketing-plan.md)): Claude picks the two best reels and prepares a draft ($5 a day, 18–24 Jan); owner checks and publishes | 2 |
| Sun 31 Jan | Claude | Count the lasting players from the ad and the cost of each; decide for February | 2 |

## Goal

| Checked | People on 3+ days in the last 7 | Played on 2+ days (since 1 Dec) | All players since 1 Dec |
|---|---|---|---|
| 2026-12-08 | **1** of 10 | 8 | 37 |
| 2026-12-09 | **2** of 10 | 10 | 45 |
| 2026-12-13 (read 10:30 UTC) | **12** of 10 ✅ (7–13 Dec) | 29 | 77 |
| 2026-12-19 (read 03:20 UTC) | **3** of 10 (12–18 Dec) | 31 | 88 |
| 2026-12-22 (read 03:00 UTC) | **3** of 10 (15–21 Dec: Kind Lamb 784, Snappy Panda 322, Linda) | – | – |
| 2026-12-27 (read 07:20 UTC) | **3** of 10 (20–26 Dec: Kind Lamb 784, Snappy Panda 322, Happy Heron 675, each on all 7 days) | 33 | 95 |

## Players per day (database, finished games, UTC days)

| Day | Players | First time | Returning | Games finished | Top games |
|---|---|---|---|---|---|
| 2026-12-02 | 1 | 1 | 0 | 1 | connections 1 |
| 2026-12-06 | 9 | 9 | 0 | 10 | sudoku 9, quilt 1 |
| 2026-12-07 | 22 | 20 | 2 | 33 | sudoku 16, quilt 12, wordle 2 |
| 2026-12-08 | 18 | 11 | 7 | 27 | sudoku 18, quilt 5, connections 1 |
| 2026-12-09 | 23 | 11 | 12 | 32 | sudoku 20, wordle 5, quilt 4 |
| 2026-12-10 | 17 | 7 | 10 | 34 | sudoku 21, pounce 7, quilt 2 |
| 2026-12-11 | 15 | 6 | 9 | 60 | sudoku 46, quilt 10, wordle 2 |
| 2026-12-12 | 17 | 8 | 9 | 24 | sudoku 19, quilt 4, connections 1 |
| 2026-12-13 | 15 | 9 | 6 | 21 | sudoku 13, quilt 7, wordle 1 |
| 2026-12-14 | 3 | 1 | 2 | 14 | pounce 5, sudoku 3, quilt 2 |
| 2026-12-15 | 4 | 1 | 3 | 9 | quilt 3, sudoku 2, wordle 2 |
| 2026-12-16 | 4 | 1 | 3 | 8 | pounce 4, sudoku 2, wordle 1 |
| 2026-12-17 | 6 | 3 | 3 | 14 | quilt 5, wordle 3, sudoku 2 |
| 2026-12-18 | 3 | 0 | 3 | 12 | quilt 6, sudoku 2, connections 1 |
| 2026-12-19 | 3 | 0 | 3 | 6 | quilt 2, sudoku 2, pounce 1 |
| 2026-12-20 | 4 | 2 | 2 | 15 | pounce 5, quilt 5, sudoku 2 |
| 2026-12-21 | 4 | 1 | 3 | 10 | pounce 3, sudoku 2, quilt 2 |
| 2026-12-22 | 4 | 1 | 3 | 9 | sudoku 2, pounce 2, quilt 2 |
| 2026-12-23 | 4 | 1 | 3 | 44 | pounce 24, quilt 15, sudoku 2 |
| 2026-12-24 | 4 | 0 | 4 | 50 | pounce 46, wordle 2, sudoku 1 |
| 2026-12-25 | 4 | 1 | 3 | 40 | pounce 32, sudoku 2, quilt 2 |
| 2026-12-26 | 4 | 1 | 3 | 53 | quilt 33, pounce 14, sudoku 2 |

**Week 20–26 Dec:** 9 players, 7 of them new, 221 games (13–19 Dec, with the ad's last day: 22 players, 15 new, 86 games).
161 of the 187 games on 23–26 Dec are one player, Snappy Panda 322 (Pounce and Quilt, Classic and Runs), so look at
players, not games. Each tournament board counts as a game here; the Stats page counts a whole tournament once.
Of the 7 new players, 2 came back on another day: Happy Heron 675 (daily) and Fuzzy Bear 440. Linda, a regular until 19 Dec,
hasn't played since.

**Where the 4 new players of 22–26 Dec came from** (`playerSources`): Yahoo search 2, Bing search 1 (all three to Wordle),
Wordleverse listing 1 (Pounce). None from the reels, Pinterest or TikTok. The reels' links did open guest accounts on 23
and 25 Dec, two each time, all at 13:31 UTC, within about a minute of the reel going out, and none finished a game: probably Facebook's
own link check, not people.

21 Dec players: Kind Lamb 784 (all 6 games), Snappy Panda 322, Happy Heron 675 (new on 20 Dec, came back, used Share), Kind Lion 174 (new, Pounce; maybe from Wordleverse). Last 7 days (15–21 Dec): 11 players, 8 new, 75 games; the 7 before (ad week): 65 players.

After the ad stopped (13 Dec, 19:34 account time), 8 people played on 14–18 Dec. **3 played every day:**
2 who came from the ad (first played 7 and 8 Dec; one has since made an account) and 1 who started on 14 Dec.
The other 5 played once. So of about 80 people the ad brought, 2 still play daily a week later.

## Facebook ad test "DMC test 1" (6–13 Dec, $5 a day)

Totals since the start, as read on each date:

| Read on | Spent | Impressions | Link clicks | CTR | Landing page views | Cost per view | Sudoku ad views | Quilt ad views |
|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | $10.84 | 786 | 113 | 14.4% | 95 | $0.11 | 71 ($0.10) | 24 ($0.14) |
| 2026-12-09 (evening) | $15.36 | 1,116 | 156 | 14.0% | 134 | $0.11 | 103 ($0.11) | 31 ($0.15) |
| 2026-12-13 (10:30 UTC, last day) | $34.97 | 2,459 | 327 | 13.3% | 284 | $0.12 | 214 ($0.12) | 70 ($0.14) |
| **2026-12-19 (final, Completed)** | **$35.65** | 2,502 | 336 | 13.4% | **293** | **$0.12** | 218 ($0.12) | 75 ($0.13) |

19 Dec: no campaign active, in review or scheduled; $0 spent anywhere since 14 Dec. No DMC test 2 yet. "Review and publish (4)" unchanged; 3 unrelated drafts (The Football Vault - Boosting, New Engagement campaign, Tailored leads campaign 04/10/2025) still unpublished.

By day (Ads Manager, read 13 Dec): 6 Dec $0.13 / 1 view; 7 Dec $6.58 / 54; 8 Dec $5.31 / 50; 9 Dec $4.89 / 40; 10 Dec $4.58 / 38; 11 Dec $4.67 / 34; 12 Dec $4.88 / 36; 13 Dec (partial) $3.93 / 31. Reach 1,180.
Audience: 65+ gave 238 of 284 views (84%) and 79% of spend; 55–64 gave 27 views; under 55 only 19. (8 Dec: US 56% of views.)

## Visitors (Google Analytics)

| Period | All users | Facebook ad users | Ad sessions engaged | Bing users | Direct users | game_start (ad) | game_complete (ad) |
|---|---|---|---|---|---|---|---|
| 1–8 Dec (read 8 Dec) | 172 | 124 | 37% | 11 | 12 | *not tracked yet* | *not tracked yet* |
| 1–9 Dec (read 9 Dec) | 218 | 162 (Paid Social) | 40.5% | 16 sessions | 26 sessions | 16 starts* | 9 finishes* |
| **10–12 Dec** (read 13 Dec) | 107 | 92 (143 sessions) | 58% | 7 | 4 | **50 users** (92 events) | **31 users** (60 events) |
| 6–12 Dec (read 13 Dec) | 250 | 186 (319 sessions) | 52% | – | – | 65 users (129 events) | 42 users (85 events) |
| 13 Dec (read 19 Dec) | 40 | 39 sessions | 79% | 2 sessions | 3 sessions | 26 users all sources (35 events) | 16 users all sources (23 events) |
| **14–18 Dec, no ad** (read 19 Dec) | **16** (5–8 a day) | 11 sessions (2 starters) | 64% | 11 sessions (3 starters) | 17 sessions (2 starters) | 9 users all sources (70 events) | 7 users all sources (53 events) |
| **14–20 Dec, no ad** (read 20 Dec 12:30 UTC) | 67 sessions (38 engaged) | 13 sessions (2 starters) | 69% | 13 sessions (4 starters, 38 starts) | 17 sessions (2 starters) | 10 users all sources (90 events) | 8 users all sources (66 events) |

| **21 Dec** (read 22 Dec 20:30 UTC, nearly complete) | 10 (5 new; US 6, LK 3, UK 1) | 1 session | – | 1 session | 4 sessions | 7 users all sources (14 events) | 6 users all sources (13 events) |

**21–26 Dec (read 27 Dec): totals not usable.** GA shows 237 users, 314 sessions (218 engaged), game_start 339 events / 90 users,
game_complete 488 / 120 users, but the database has 9 players for 20–26 Dec. On GA's Home page 207 of 237 active users
(20–26 Dec) are in Sri Lanka, and 233 sessions are "direct". Very likely cause: Claude's automated tests on the owner's
computer (127.0.0.1), which reported to the live Analytics (SIT doesn't; fixed on 27 Dec, `IS_TEST` in `firebase-config.js`). Earlier rows may include some test visits too.
Sources less likely to be affected, sessions (engaged): google organic 24 (23), pinterest.com referral 25 (14), bing 10 (8),
facebook / paid 7 (6), facebook / page 4 (2), Yahoo 4 (3), wordleverse 4 (3), duckduckgo 1 (0); (not set) 20 (0).
The Pinterest sessions are unexplained: Pinterest itself reports 0 outbound clicks.

## Videos and pins (read 27 Dec)

| Channel | Published | Result |
|---|---|---|
| Facebook reels | 21 Dec Sudoku, 23 Dec Wordle, 25 Dec Connections | 176 / 230 / 250 views; 1 / 0 / 1 reactions; no comments |
| Instagram reels | the same three | 129 / 7 / 43 views; no likes or comments |
| TikTok | 22 Dec Sudoku, 24 Dec Word Search, 26 Dec Quilt (all Public) | **0 views on all three**: check why |
| Pinterest (20–27 Dec) | not every pin could be checked | 5 impressions, 0 saves, 0 outbound clicks |

None of these brought a player who finished a game.

21 Dec sessions (11 in total; a session can show under two sources): (not set) 6, direct 4, **wordleverse / directory 3**, bing 1, google 1, facebook / paid 1, pinterest 1; 35 views.

14–20 Dec sessions: direct 17 (29% engaged), Google organic 14 (79%, 1 starter), Bing 13, facebook / paid 13, facebook / page 5 (all on 19–20 Dec, 1 engaged, 0 s), (not set) 4, chatgpt.com 3, pinterest 1.

14–18 Dec sessions by source: direct 17, Bing 11, facebook / paid 11 (returning ad visitors), **Google organic 11 (new)**, chatgpt.com 3, facebook / page 0. game_start by game: quilt 4 users, wordle 5, pounce 3, sudoku 3, connections 2, wordsearch 2.

GA notes (13 Dec read): one facebook / page user made 36 starts and 36 finishes in a single 3 h 46 m session on 10–12 Dec (probably the owner testing); it is not in the ad row. By game, all sources, 10–12 Dec: sudoku 44 users started, quilt 15, wordle 7, connections 3, pounce 2, wordsearch 2. GA has no Users column in Traffic acquisition here: user figures are "Total users" from the Events report by session source / medium.

\* Event counts, 8–9 Dec only, and events only began at the deploy (~15:45 UTC on 8 Dec). Same window, all sources: game_start 33 events by 15 users, game_complete 15 events by 10 users; Bing 11 starts from 7 sessions, 0 finishes.

## Section 7 decision check (ad test)

| Read on | Cost per view (< $0.50?) | Ad visitors who played (≥ 1 in 3?) | Coming back? | Reading |
|---|---|---|---|---|
| 2026-12-08 | $0.11 ✅ | ~25–30% (≈30 of 124, database estimate) ⚠️ | 8 people on 2+ days ✅ | Borderline on plays; decide 13 Dec with `game_start` figures |
| 2026-12-09 | $0.11 ✅ | too early: GA events cover only ~1 day (16 starts / 72 ad sessions) | 10 people on 2+ days, 2 on 3+ ✅ | Wait for full days 10–12 Dec |
| **2026-12-13** | **$0.12 ✅** | **50 of 92 ad users started a game (54%), 31 finished one (34%) ✅** | **29 on 2+ days, 12 on 3+ days in the last 7 ✅** | **PASS: "the ads work". Next: DMC test 2, $10 a day for the Sudoku ad** |

## Launch day, 1 January 2027 (read 00:35–02:00 on 2 January, may still rise)

| Source | Figures |
|---|---|
| Google Analytics | 18 visitors (12 on 31 Dec), 13 new, 28 sessions; 10 from the US, 5 from Sri Lanka. Home page 40 views; 5 visitors started a game |
| Stats page | 4 players, none new; 19 games finished (52 on 31 Dec). Goal: 3 of 10 regular players. Today's picture completed by 3 (one is the owner), 2 of them with the gold frame |
| Launch video | Facebook 233 views, 3 likes, 6 shares; Instagram 4 views, 1 like; YouTube 48 views, 1 like, 13 s of 24 s on average (from only 4 engaged views) |
| Followers | Facebook 123, Instagram 17, YouTube 2, TikTok 0 (its four videos still at 0 views) |

## Are the first 200 viewers the right people? (2 January 2027)

Every Facebook reel stops at about 200 views: October 218–279, 21 Dec 176, 23 Dec 230, 25 Dec 250, launch video 233 (after
7 hours; 3 likes, 6 shares, **3 seconds watched on average**). YouTube: 48 views, 92.6% swiped away. Facebook doesn't show the
countries for one video at this size, so we don't know whether these are the wrong people or the video is weak.

- **No country restriction on the Page for now.** It only hides the Page, and most followers are in Malaysia, friends in Sri Lanka.
- **The January ad is the test:** the same reels, shown to people aged 55+ in the US, UK, Canada, Australia and New Zealand. If they watch
  much longer, the free viewers are the wrong people; if they also leave after about 3 seconds, the openings are weak.
  Proposed, not decided: spend $10 of the $35 early, on 5–6 January.
- **Proposed, not decided:** show the puzzle and its name in the first second, and new openings for the 15–31 January videos.
- **9 January:** compare average seconds watched (6 or more is a good sign) and how many visitors start a game, not views. Restriction:
  try it for one week only if the viewers turn out to be mostly in Malaysia.

## Facebook Page (@playdailymindchallenge)

| Read on | Followers | Malaysia share | Last post | Views, last 30 days |
|---|---|---|---|---|
| 2026-12-09 | 123 | 93.5% (114 came from the 31 Aug Malaysia "Page follows" ad, $7.08) | 25 Oct 2026 | 1.2K (96% non-followers, mostly from DMC test 1) |

Earlier ads (before this plan): 31 Aug, Malaysia, 18–54: website ad set $13.78 → 201 landing page views; Page-follows ad $7.08 → 114 follows. 5 Sep / 7 Sep / 2 Oct, Philippines: $7.61 → about 200 landing page views. 18–25 Oct posts were written for Malaysia (Malay phrases, local places/foods) and got 2–16 views each unboosted; reels 218–279 views. No utm tags on any earlier post.
