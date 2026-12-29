# Plan: a new Wordle and a new Connections

> **This is Phase 1 of [seven-games-plan.md](seven-games-plan.md), which holds the dates, the overall progress and the order of the sessions.**
> Created 2026-12-27. Development started 2026-12-28 with Skyglow. The owner wants to keep both games, but with a wow of
> their own, a new look and a new name. Both ideas were chosen by the owner on 2026-12-27 from playable mock-ups (private):
> [living painting](https://claude.ai/artifact/K2MRcZ84w3npzaGRoqwM4n) and
> [constellations](https://claude.ai/artifact/T23NyaC4ddctvkqW4wambv).
> The five new games have their own plan: [next-five-games-plan.md](next-five-games-plan.md).
> **Order (owner, 2026-12-27): these two are developed before the five new games.** Like every game, they keep the site's normal
> game page; only the inside of the board is drawn in the game's own theme (section 2 of that plan).

## 1. What changes

| Today | Becomes | The wow |
|---|---|---|
| **Wordle** | **Living painting.** A painted scene in grey. Today's word is a thing in the painting. Solve it and that part turns to colour. One painting a week, seven words | By Sunday the whole painting is alive |
| **Connections** | **Constellations.** 16 words are stars. Draw a line through four neighbours that belong together; the four lines never cross | Each group lights up as a drawing, and at the end the whole sky does |

**Why the look must change and not only the name:** in 2024 the New York Times sent takedown notices to Wordle look-alikes and
named the word "Wordle", the green and yellow tiles and the 5×6 grid
([NPR](https://www.npr.org/2024/03/13/1238142507/cease-desist-new-york-times-wordle-spin-offs)). So: no green and yellow tiles, no empty 5×6 grid, no
"Wordle" or "Connections" in names, titles or addresses. This is caution, not legal advice.

## 2. What players keep

- **Points, streaks, solved puzzles, badges and leaderboard places all stay.** Inside the code and database the games keep
  their ids `wordle` and `connections`; only what people see changes.
- `/wordle` and `/connections` forward to the new addresses (temporary for four weeks, then for good), so old links and shared results keep working.
- The 18 badges of each game keep their ids and get new pictures.
- A short note on the page for the first month: "Wordle is now NAME. Everything you earned is still here."

**What we lose:** most searches for "daily wordle" (16 clicks on Bing from 1 to 18 December). 3 of the 4 new players from 22 to 26 December came
from search to Wordle, so check new players for four weeks after the change.

## 3. Decisions for the owner (first session of each game)

| # | Decision | Claude's proposal |
|---|---|---|
| N1 | Names | **28 Dec 2026: Underpaint is now called Splotch (owner; stronger for marketing, basic web check found no game with the name).** **Decided by the owner, 27 Dec 2026:** **Underpaint** (living painting; the grey first layer a painter colours over) and **Skyglow** (constellations). No game with either name found. Skyglow: one US software-class trademark from 2011 (Optronic Technologies, serial 85240419), and the word also means light pollution. Ruled out: Easel, Stargaze (live trademarks), Brushwork (puzzle game on Steam, 2026), Sepia, Starline, Asterism, Pigment (games) |
| N2 | Order and dates | **Order decided by the owner, 27 Dec 2026: Phase 1, before the five new games.** Skyglow first, because it brings little search traffic. Dates: seven-games-plan.md section 2 |
| N3 | Living painting: missed days | Earlier days of this week (and last week's painting for one more week) can be played for the picture, not for points or the streak. "Show me" fills a part in |
| N4 | Living painting: not solved in 6 guesses | As Wordle today: the word stays hidden and the player can try again after an hour for full points (changed proposal, 28 Dec 2026) |
| N5 | Living painting: when to show the glow | After the 4th guess, not the 3rd, because the painting already helps |
| N6 | Living painting: modes | Daily, Tournament (themed: one picture, ten words; owner's idea), Challenge a Friend with a plain word. **Owner, 28 Dec 2026: no Gallery tab; finished paintings go to My pictures on the Profile page** |
| N7 | Constellations: Easy / Medium / Hard | Easy: no word fits two groups. Medium: 2 such words. Hard: 4 or more |
| N8 | Current Connections puzzles | **Owner, 29 Dec 2026: no puzzles were copied from the New York Times; the old name and concept were.** So all puzzles can be reused, and the name must go everywhere players see it |

The living painting must also feel different from "Today's picture" on the home page: one lasts a **week** and is about
**words**; the other lasts a **day** and is about playing any four games.

## 4. Sessions

Same rules as in [next-five-games-plan.md](next-five-games-plan.md) section 4. Start with, for example, *"Run session RC-01"*. 24 sessions in all.
Dates: seven-games-plan.md section 2.

### Constellations (Connections)

| Session | Work | Who | Weight | Status |
|---|---|---|---|---|
| **RC-01** Decisions and play-test | N1, N2, N7, N8; two harder skies in the mock-up; check on a real phone that drawing doesn't fight with scrolling | 👤 + 🤖 | 6 | 🔄 |
| **RC-02** Logo (ChatGPT) | Logo in the style of the other games; home tile and card logo | 👤 signs in + picks, 🤖 makes | 4 | ✅ |
| **RC-03** Sky maker and checker | Places 16 words so that every group is a line of neighbours and no lines cross; checks that only one answer works on the board; warns about words that fit two groups | 🤖 | 14 | ✅ |
| **RC-04** Drawings | About 60 line drawings with four star points each (animals, food, tools, music, sport …) and a plain star shape for groups without one | 🤖, 👤 looks | 10 | ✅ |
| **RC-05** Board | Draw or tap, finished lines, "three of these", hints, big drawing on each find, final sky; Chrome and WebKit; keyboard | 🤖 | 14 | ✅ |
| **RC-06** All modes | Daily, Classic and tournament moved to the new board; scoring unchanged; finish popup and share picture of the sky | 🤖 | 12 | ✅ |
| **RC-07** Puzzles | Reuse what may be reused; write the rest: 120 Daily, 40 per Classic level, 10 tournaments; each one checked by the tool and read by a second pass | 🤖, 👤 samples | 14 | 🔄 |
| **RC-08** Admin | Sky preview, drawing picker, import and export, warning below 30 days of Dailies | 🤖 | 7 | 🔄 |
| **RC-09** Achievements (ChatGPT) | 18 badges with new pictures, same ids: night sky scenes | 👤 signs in, 🤖 makes | 5 | ⬜ |
| **RC-10** Rename and page content | Names, texts, questions and answers, share image, forwarding from `/connections`, sitemap, documents, every place that lists the games | 🤖 | 6 | 🔄 |
| **RC-11** Full test | All tests; **an existing player keeps points, streak, badges and history**; old links forward | 🤖 | 5 | 🔄 |
| **RC-12** SIT and switch-over | Owner phone test on SIT; approval; live; Bing by IndexNow; Google indexing and post by the owner | 👤 + 🤖 | 3 | 🔄 |

### Living painting (Wordle)

| Session | Work | Who | Weight | Status |
|---|---|---|---|---|
| **RW-01** Decisions and play-test | N1 to N6; is it too easy? Try a painting with less obvious words | 👤 + 🤖 | 6 | 🔄 |
| **RW-02** Logo (ChatGPT) | Logo in the style of the other games; home tile and card logo | 👤 signs in + picks, 🤖 makes | 4 | ✅ |
| **RW-03** Painting tool | Takes a painting, its seven words and the outline of each part; checks the words (five letters, real, not repeated for a year) and shows how each day will look | 🤖 | 10 | ✅ |
| **RW-04** First 8 paintings (ChatGPT) | Words first, then the painting that contains them. Each checked: all seven things clear, separate and easy to name; outlines made; no text or people | 👤 signs in, 🤖 makes, 👤 approves | 16 | 🔄 |
| **RW-05** Board | Painting, week strip, round letter marks (no green and yellow tiles), keyboard, glow, colour coming in; painting and keyboard both visible on a phone; Chrome and WebKit | 🤖 | 14 | ✅ |
| **RW-06** Daily | Week and day logic, earlier days, word check, scoring, streak, finish popup, share picture without giving the word away | 🤖 | 14 | ✅ |
| **RW-07** Themed tournament, challenge, My pictures | One picture with ten words, colours kept after a miss; Challenge a Friend with a plain word; finished paintings saved to My pictures (database rule shown to the owner first) | 🤖 | 11 | ✅ |
| **RW-08** Admin | Add a painting with its words, plan the weeks, warning below 3 weeks | 🤖 | 6 | ✅ |
| **RW-09** Achievements (ChatGPT) | 18 badges with new pictures, same ids: painter's studio scenes | 👤 signs in, 🤖 makes | 5 | ⬜ |
| **RW-10** Rename and page content | Names, texts, questions and answers, share image, forwarding from `/wordle`, sitemap, documents, every place that lists the games | 🤖 | 6 | ✅ |
| **RW-11** Full test | All tests; **an existing player keeps points, streak, badges and history**; old links forward | 🤖 | 5 | 🔄 |
| **RW-12** SIT and switch-over | Owner phone test on SIT; approval; live; indexing; then watch new players for four weeks | 👤 + 🤖 | 3 | 🔄 |

**After launch:** 4 or 5 new paintings a month, made in the same ChatGPT session as the home page's daily pictures.

### Painting request (ChatGPT)

> A square (1:1) hand-painted storybook illustration, rich in detail, soft golden light, deep colours, visible brush texture. Scene: SCENE. It must
> clearly show these seven things, each easy to recognise, well apart from the others and not hidden: WORD 1 … WORD 7. One of them is large and
> in the middle. Paint right up to the edges. No people, text, letters, numbers, logos, frame or border.

## 5. Progress log

| Date | Session | Result |
|---|---|---|
| 2026-12-27 | Plan | Written after the owner chose both ideas from the mock-ups. No development |
| 2026-12-27 | Names | Owner chose Underpaint (living painting) and Skyglow (constellations). N2 to N8 still open |
| 2026-12-27 | Order | Owner: develop these two before the five new games. First step: both mock-ups moved into the normal game page (RC-01, RW-01) |
| 2026-12-27 | RC-01, RW-01 (half) | Both mock-ups rebuilt in the normal game page: [Skyglow](https://claude.ai/artifact/73jh6vgShUGocbTAfdPbGL) and [Underpaint](https://claude.ai/artifact/R7LbWqHbsQrQ3n6fD8NBht) (private). Skyglow has Easy, Medium and Hard skies; a test board maker found one single answer in over 90% of random layouts, even with five words that fit two groups. Underpaint: painting beside the guesses, full width once solved. Waiting for the owner: play-test on a phone, N2 to N8 |
| 2026-12-28 | Skyglow puzzles | Skyglow uses the same puzzle format as Connections (four groups of four words); the page places the words on the sky itself. So the database, Admin and saved history don't change |
| 2026-12-28 | Splotch built: RW-03, RW-05 to RW-08, RW-10 | On branch `feature/splotch`, not on SIT yet. No database rule change was needed: a painting is finished when its seven days are solved. Paintings are added with `tools/splotch-paintings.mjs`, not in Admin; Admin shows how many weeks are ready. One test painting so far. Left: the first 8 paintings and the Valentine's one (requests ready in `content/splotch/painting-requests.md`), badges (RW-09), phone test |
| 2026-12-29 | RC-12, RW-12 (phone test) | Splotch put on SIT next to Skyglow. **Owner: both games work fine on an iPhone 13.** The 1 January version, without Splotch, is kept on the branch `feature/launch-1-january`; the launch goes out from there, not from `sit`. Left: launch approvals, N8, the paintings, new badges |
