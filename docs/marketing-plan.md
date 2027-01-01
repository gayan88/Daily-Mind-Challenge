# Marketing plan: getting players

> Started 2026-12-05. **Why:** six games are live and guests can play instantly, but the site has
> no players yet. This is the one plan we follow. It is **only changed at the monthly review**
> (section 6), based on the numbers, not from week to week.

## 1. The goal

**By 31 January 2027: 10 people playing on at least 3 days a week.**

- Success is measured in **players who come back**, not visitors, clicks or page likes.
- Facebook followers and likes are nice, but they are not the target.

## 2. Fixed rules

1. **No new games or big features** until the goal is met. *(Lifted on 2026-12-06 for games 7 to 9, and on 2026-12-27 for games 10 to 14 and the renewed Wordle and Connections; see the log.)* Bug fixes and
   changes that help players stay (sharing, first-visit experience) are allowed.
2. **Every link we post is tagged** (section 5), so Google Analytics shows where players came from.
3. **No self-promotion from new or low-karma accounts** on Reddit or similar sites. Our first
   Reddit post (2026-12-05, from a brand-new account) got the account banned across Reddit.
4. **Never open a new account to get around a ban.** That counts as ban evasion and can get
   dailymindchallenge.com blocked on that site for everyone.
5. **No fake upvotes, likes, reviews or comments**, from friends' accounts or anyone else.
6. **Ads are created as drafts or paused, and only the owner publishes.**
   - Before publishing, check the number of ads in the ad set. An automated build once created
     6 unwanted copies of each ad.
   - When publishing, tick only the new campaign. The account holds old drafts (The Football
     Vault and others) that must not go live.
7. **One test at a time, with a fixed budget and end date.** No budget increase until the decision
   rules in section 7 say so.

## 3. The channels, in order

| # | Channel | Who | Cost | Status |
|---|---|---|---|---|
| 1 | **Friends and family:** personal WhatsApp or Messenger messages to 20 to 30 people (text in section 8) | Owner | Free | To do |
| 2 | **Facebook test ad:** Sudoku and Quilt ads, $5 a day | Claude builds, owner publishes | $35 | Done 6–13 Dec 2026: passed section 7. Paused 24 Dec (cost too high for ~3 lasting players). **From January 2027: at most $40 a month, one 7-day test** (owner, 29 Dec; section 7a) |
| 3 | **Share results in every game:** emoji results with a tagged link, so each player brings in more. Sudoku, Word Search and Pounce don't have this yet. | Claude | Free | To build |
| 4 | **Facebook page:** one post a day (Claude writes them two weeks at a time); use "Invite friends" once | Owner posts | Free | To do |
| 5 | **Hacker News "Show HN":** one post for the whole site | Owner posts, Claude writes | Free | After channel 3 |
| 6 | **Facebook puzzle groups:** join 3 or 4, and share a game only where the group's rules allow it | Owner | Free | Ongoing |
| 7 | **Reddit:** only if the ban appeal succeeds, and only after weeks of normal use of the account | Owner | Free | On hold (account banned 2026-12-05, appeal sent) |
| 8 | **Search (Google, Bing):** Search Console "Request indexing" for every game page; daily puzzle pages later | Owner and Claude | Free | Slow, months |
| 9 | **Short videos (Reels):** Penny, our cartoon presenter, in 1-minute vertical videos on the Facebook Page and Instagram (YouTube Shorts: channel @playdailymindchallenge exists since 30 Dec 2026). Series and schedule in [marketing-campaigns/videos.md](marketing-campaigns/videos.md#video-plan) | Claude makes and schedules, owner replies to comments | Free | How to play series scheduled 21–31 Dec 2026 |

## 4. Weekly routine (every Saturday, about 30 minutes)

1. **Count real players:** the admin **Stats** page (https://dailymindchallenge.com/stats, since 22 Dec 2026):
   Marketing Stats → 7 days. Note players, new players, the goal figure and "Where new players came from".
2. **Google Analytics:** Reports → Acquisition → Traffic acquisition, last 7 days. Note the
   visitors and engaged sessions for each source.
3. **Ads (while one is running):** Ads Manager → landing page views and cost for each ad.
   **Videos (while a series runs):** views and comments per reel (Business Suite → Content), and the
   `utm_campaign=howto` rows in Google Analytics.
4. **Send the numbers to Claude** and add a line to the log (section 9).
5. **Do the week's channel actions** from section 3. Don't add new channels.

## 5. Tagged links

Add the label to the end of the page address. Google Analytics reads it automatically.

| Where | Ending to add |
|---|---|
| WhatsApp or Messenger to friends | `?utm_source=whatsapp&utm_medium=friends` |
| Facebook page post | `?utm_source=facebook&utm_medium=page` |
| Facebook group post | `?utm_source=facebook&utm_medium=group` |
| Facebook Page video (reel) | `?utm_source=facebook&utm_medium=page&utm_campaign=<series, e.g. howto>` |
| Instagram bio link (captions can't hold links) | `?utm_source=instagram&utm_medium=social&utm_campaign=bio` |
| YouTube video description | `?utm_source=youtube&utm_medium=video&utm_campaign=<series>` |
| Facebook or Instagram ad | `?utm_source=facebook&utm_medium=paid&utm_campaign=<test name>` |
| Players' shared results (built into the games) | `?utm_source=share` |
| Hacker News | `?utm_source=hackernews` |
| Reddit (if ever allowed again) | `?utm_source=reddit&utm_medium=<subreddit>` |

Example: `https://dailymindchallenge.com/quilt?utm_source=facebook&utm_medium=page`

## 6. Monthly review (first Saturday of each month)

This is the only time the plan changes. Look at the last month's numbers and decide:

- which channels to keep, stop or add;
- whether to run another ad test, and with what budget;
- whether the goal has been met. If it has, new work, such as the next game, can restart.

Write the decision in the log.

## 7. Decision rules for the Facebook ad test

The figures come from Ads Manager and from Google Analytics' "facebook / paid" row.

| What we see | What we do |
|---|---|
| Landing page view costs under $0.50, **and** at least 1 in 3 visitors plays a game | The ads work. Next test: $10 a day for the better ad. |
| Cheap visits, but most visitors leave without playing | The first screen is the problem, not the ad. Fix the game page before spending more. |
| People play, but nobody comes back on another day | Work on reasons to return (streak reminders, sharing) before spending more. |
| Landing page view costs over $1 | Try new pictures or text, or cheaper countries, in the next test. Don't just add budget. |

## 7a. Monthly ad budget: at most $40 (owner, 29 Dec 2026)

One strong week a month with reels that already did well, not a little every day. $40 is a limit, not a target:
if the ads don't bring lasting players, the money is not spent. The rules in section 2 still apply (Claude prepares a draft,
only the owner publishes).

**What we know:** DMC test 1 (6 to 13 Dec) cost $35.65: 293 visits, about 80 players, about 3 of them still playing.
That is roughly **$12 for each lasting player**.

| January 2027 | What we do | Cost |
|---|---|---|
| 1–15 Jan | No ads: launch, daily videos, fix problems | $0 |
| 16–17 Jan | Pick the two reels with the best views and watch time; Claude prepares the draft, the owner checks and publishes | $0 |
| 18–24 Jan | One campaign, both reels, $5 a day for 7 days, with an end date | $35 |
| 25–31 Jan | Count how many of the new players still play | $0 |
| Reserve | Tax or small extra charges | $5 |

**Audience:** 55+, US, UK, Canada, Australia, New Zealand (65+ gave 84% of the ad visits in December). **Link:** straight to
the game in the reel, tagged `utm_source=facebook&utm_medium=paid&utm_campaign=<test name>`. **Goal:** landing page views, so the
result can be compared with December.

**Decision,** by the cost of one lasting player (a new player from the ad who plays on 3 or more days in the week after it):

| Cost per lasting player | What we do |
|---|---|
| Under $5 | Spend $40 again on the same kind of ad |
| $5 to $12 | One more try, with a different reel or game |
| Over $12 | Stop, and improve the site first |

**Not paid for:** page likes, the "Boost post" button, cheap clicks from countries where people don't come back.

## 8. Ready-to-use text

**Friends and family message:**

> Hi! I've been building a free daily puzzle website in my spare time: dailymindchallenge.com
>
> There are 6 games, including Sudoku, a word game and a picture-reveal logic puzzle. It's free,
> with no download and no sign-up, and there's a new puzzle every day.
>
> Could you try today's puzzle and tell me honestly what you think? Anything confusing or broken
> helps a lot 🙏

Link: `https://dailymindchallenge.com/?utm_source=whatsapp&utm_medium=friends`

**Facebook test ad 1 (DMC test 1):**

| | Sudoku ad | Quilt ad |
|---|---|---|
| Picture | `fb-share-sudoku.png` | `fb-share-quilt.png` |
| Text | A fresh Sudoku every morning 🧩 Free, no download, no sign-up. Tap and start solving, then see how you rank against other players today. | Solve the puzzle, reveal the picture 🎨 Quilt is a daily logic puzzle where every finished board turns into pixel art. Free, no sign-up. |
| Headline | Today's Sudoku is ready | What's today's hidden picture? |
| Button | Learn more ("Play Game" isn't offered for website ads) | Learn more |

**Audience:** US, UK, Canada, Australia, New Zealand; ages 30 to 65+; all genders. Interests:
Sudoku, Crossword, Word games, Puzzle video games, Puzzles and brainteasers. Facebook and
Instagram feeds only. Goal: landing page views.

For a fuller description of every game, aimed at an agency, see
[facebook-campaign-brief.md](facebook-campaign-brief.md).

## 9. Log

| Date | What happened |
|---|---|
| 2026-12-05 | Plan agreed. |
| 2026-12-05 | Quilt posted on Reddit r/WebGames from a new account: post removed by Reddit's filters, then the account was banned across Reddit. One appeal sent. Reddit is on hold. |
| 2026-12-05 | Facebook test ad "DMC test 1" published: Sudoku and Quilt ads, $5 a day, 6 to 13 Dec, ad account 2149964778448495. 12 accidental ad copies switched off; only the two originals are on. |
| 2026-12-06 | **Owner decision: rule 1 lifted for building the next three games** (Waypoint, Tally, Bygone), following docs/next-three-games-plan.md. They launch hidden and go public together only when all three are finished. The channel work above continues. |
| 2026-12-08 | First ad results check (Ads Manager, lifetime, mid-day): $10.84 spent, 786 impressions, 113 link clicks (CTR 14.4%), **95 landing page views at $0.11 each**. Sudoku ad 71 views at $0.10 (CTR 18%); Quilt 24 at $0.14 (CTR 8%). 81% of views from ages 65+; US gives 56% of views. Only Sudoku + Quilt on; 12 copies off, $0 spent. Cost passes the $0.50 rule; still need GA "facebook / paid" + Admin guest count to see if visitors play. |
| 2026-12-08 | Players (Firestore gameScores, finished games, UTC days, owner excluded): 36 new guests 6–8 Dec (9 / 20 / 7 so far) vs 95 ad visitors, so about 38% finished a game. Returned on a later day: 4 of 9 from 6 Dec, 4 of 20 from 7 Dec (8 Dec still in progress). One guest has played all 3 days. Sudoku is 2/3 of games played. |
| 2026-12-08 | Google Analytics, 1–8 Dec: 172 users, 205 sessions. **facebook / paid (test1): 124 users, 146 sessions, 37% engaged, 47 s average**; plus 14 m.facebook.com referral sessions with 0 engagement. Bing organic 11 users (4 m 36 s average). 7 of the paid users came back. Pages: /sudoku 88 users, /quilt 55. **GA records no game events** (only page_view etc.), so plays can only be counted from the database. With 124 paid users and at most ~36 finishing a game, about 1 in 4 to 1 in 3 played: borderline on the section 7 rule. |
| 2026-12-13 | **Section 7 check on DMC test 1: PASS.** $34.97 spent, 284 landing page views at $0.12 (Sudoku 214 at $0.12, Quilt 70 at $0.14); 84% of views from 65+. GA facebook / paid, 10–12 Dec: 92 users, **50 started a game (54%), 31 finished (34%)**. Database: 77 players since 1 Dec, 29 on 2+ days, **12 on 3+ days in 7–13 Dec**. Next per the rule: DMC test 2, $10 a day for the Sudoku ad (55+, US/UK/CA, 7 days), draft by Claude, owner publishes. |
| 2026-12-19 | **Owner decision: short videos added as channel 9** (outside the monthly review, at the owner's request). Six "How to play" reels, one per game, presented by Penny, scheduled on the Facebook Page and Instagram for 21, 23, 25, 27, 29 and 31 Dec at 8:30 am US Eastern ([how-to-play-reels.md](marketing-campaigns/how-to-play-reels.md)). Next series: daily playing videos (not started). Not boosted; ads stay in Ads Manager. |
| 2026-12-20 | Players, the 24 newest accounts (13–20 Dec, owner excluded): 13 never finished a game, 7 played once and left, 2 played several games in one visit, 2 regulars (Linda, Daily Sudoku 7 of 7 days; Snappy Panda 322, 6 days, mostly Quilt). Biggest leak: visitors who never finish a first game. Regulars play 14:00–16:00 UTC. |
| 2026-12-21 | **Owner decision: DMC test 2 on hold; free channels first.** Find sites where the owner can post daily for free traffic (plus game directories, a blog on the site, Medium copies). Judge at the 2 Jan review using tagged links. |
| 2026-12-21 | **Pinterest started** as a free channel: business account, site claimed, 7 boards, 1 pin a day for 21–27 Dec ([pinterest.md](marketing-campaigns/pinterest.md)). Claude posts without a review step (owner). Judge at the 2 Jan review: `utm_source=pinterest` visits and pin clicks. |
| 2026-12-21 | **TikTok added** for the How to play videos (owner): all 6 scheduled, 22 Dec – 1 Jan, 19:00 Sri Lanka ([tiktok.md](marketing-campaigns/tiktok.md)). Reuse only, no special content. |
| 2026-12-21 | **Pinterest video pins:** the 6 How to play videos scheduled 28 Dec – 2 Jan, one a day (`utm_source=pinterest`, `utm_campaign=howto`). **Game directories:** 9 checked and listed with ready text ([directories.md](marketing-campaigns/directories.md)); Quilt and Pounce submitted to DLES.gg, The Dles, Wordleverse and puzzled.online (owner approved; dailydle skipped). |
| 2026-12-22 | **Admin Stats page live** (/stats): players, new, regulars and where new players came from, straight from the database (sources recorded from 22 Dec). Replaces the Guest Clean-up count in the weekly routine. Wordleverse listed Quilt and Pounce on 21 Dec and sent 3 visits that day. 21 Dec: 4 players, 1 new, 10 games; goal 3 of 10. |
| 2026-12-24 | **Owner decision: no paid ads for now** (not only DMC test 2). Reason: about $40 spent, but only about 3 of the ~80 ad players still play. Work only on free channels and on keeping the players who do come (most new players never finish a first game). Revisit only if the owner raises it. |
| 2026-12-27 | **Owner decision: rule 1 lifted for games 10 to 14** (Skerry, Guyline, Plumage, Fleece, Stipple), following docs/next-five-games-plan.md. One new game goes live on the 1st of each month from 1 February to 1 June 2027, and each launch is that month's marketing theme. No paid ads. The goal and its review on 31 January stay as they are. |
| 2026-12-27 | **Owner decision: the renewed Wordle (Underpaint) and Connections (Skyglow) come first**, as Phase 1 of docs/seven-games-plan.md; rule 1 is lifted for them too. The five new games follow as Phase 2. Their first launch therefore moves from 1 February to 1 March (proposed dates, in that plan). |
| 2026-12-28 | **Owner decision: one launch at a time.** Waypoint and Skyglow on 1 January, Underpaint on 11 January (countdown on the home page), Tally on 1 February, Bygone on 1 March, then the five new games from 1 April to 1 August. Dates in docs/seven-games-plan.md section 2. |
| 2026-12-29 | **Owner decision: ads allowed again, at most $40 a month** (section 7a). This replaces "no paid ads" of 24 December. First test 18–24 January with the two best reels, $5 a day. |
| 2026-12-31 | **January plan written** ([january-2027.md](marketing-campaigns/january-2027.md)), at the owner's request: one video and one photo a day, one Medium article a week, TikTok only after a test. **Approved by the owner.** |
| 2027-01-02 | *Due:* first monthly review. Judge the How to play reels (views, `utm_campaign=howto` visits, new players those days) and decide whether the video channel and the daily playing series continue. |
