# Development plan: 7 games in 2 phases

> Created 2026-12-27 at the owner's request. **This is the main plan: phases, order, dates, progress and open decisions live only
> here.** The step-by-step sessions, art requests and badge lists are in two detail documents:
> - Phase 1: [wordle-connections-plan.md](wordle-connections-plan.md) (sessions RC and RW)
> - Phase 2: [next-five-games-plan.md](next-five-games-plan.md) (sessions NF, SK, GL, PL, FL and ST)
>
> Skyglow is being built since 28 December 2026, on the branch `feature/word-games`.

## 1. The phases

| Phase | Games | What it is |
|---|---|---|
| **1. Renew** | **Skyglow** (was Connections), **Splotch** (was Wordle) | Two existing games get a new form, look and name. Players keep everything they earned |
| **2. Add** | **Skerry, Guyline, Plumage, Fleece, Stipple** | Five new games, one launch a month |

**Why this order:** the two word games carry the risk of the New York Times' names and look, and Wordle is where new visitors from
search arrive. Renewing them first also means Phase 2 can be stopped after any game without leaving something half done.

**The same for all seven (decided by the owner):** the site's normal game page stays as it is, and only the inside of the board
is drawn in the game's own theme. One-word names. No paid ads. Nothing is pushed, deployed or launched without the owner's approval.

| Game | How it plays | Playable mock-up (private) |
|---|---|---|
| Skyglow | 16 words are stars; draw lines through the four groups | [page](https://claude.ai/artifact/73jh6vgShUGocbTAfdPbGL), waiting for the owner's play-test |
| Splotch | Today's word is something in a grey painting; solving it colours that part; one painting a week | [page](https://claude.ai/artifact/R7LbWqHbsQrQ3n6fD8NBht), waiting for the owner's play-test |
| Skerry | Join the islands with bridges | [page](https://claude.ai/artifact/Jisrwbu6aeNVcQ6AVc72zR), **approved 27 Dec 2026** |
| Guyline | Find a pitch for every tent, tied to its tree | [old mock-up](https://claude.ai/artifact/4UousAaC8Q76eNYK9UqVsN), to be rebuilt in the normal page with the ropes (GL-01) |
| Plumage | Robins, blue tits and one cuckoo in every line | Same, with the cuckoo (PL-01) |
| Fleece | One closed fence around the sheep | Same (FL-01). Claude now advises against the sheepdog rule: one extra piece, like Skerry's ferry |
| Stipple | Numbers reveal a picture; name it early for a bonus | Same, with the guess (ST-01) |

## 2. Timetable

> **Changed by the owner on 29 December 2026:** Tally and Bygone go live on **1 January** together with Waypoint, Skyglow and the new look
> (8 games), and Splotch follows on 11 January as the 9th. February and March are for promoting Tally and Bygone, not for launching them.

**Decided by the owner on 28 December 2026.** Waypoint, Tally and Bygone no longer launch together, so that every launch is
its own news.

| When | What goes live | Owner does |
|---|---|---|
| 28 to 30 Dec | (building Skyglow; on SIT by 30 Dec) | Play the mock-up; pick the logo; **phone test on SIT on 30 Dec** |
| **Thu 31 Dec, noon** | **Go or wait?** | Decide |
| **Fri 1 Jan** | (Wordle is hidden from this day, owner 29 Dec: `/wordle` forwards to the home page; points and badges stay) **Waypoint**, the **new look** (home page and game pages) and **Skyglow** (`/connections` forwards to it). The home page shows Splotch with a countdown to 11 January | Approve; indexing; post |
| **Mon 11 Jan** | **Splotch** (`/wordle` forwards to it). A Monday, because every painting starts on Monday | Phone test by 9 Jan; approve; indexing; post |
| Sun 31 Jan | Review of the marketing goal | Decide with the numbers |
| **Mon 1 Feb** | **Tally** (finished, hidden on live) | Approve; post |
| 8 to 14 Feb | First themed tournament in Splotch: Valentine's (proposal) | Approve the picture |
| **Mon 1 Mar** | **Bygone** (finished, hidden on live) | Approve; post |
| **Thu 1 Apr** | **Skerry** (hidden on live a week before, like all that follow). April Fools' Day: make clear it is real | Approve; post |
| **Sat 1 May** | **Guyline** | Approve; post |
| **Tue 1 Jun** | **Plumage** | Approve; post |
| **Thu 1 Jul** | **Fleece** | Approve; post |
| **Sun 1 Aug** | **Stipple** | Approve; post |

- **Safety net for 1 January:** if Skyglow or the new look isn't right at noon on 31 December, **Waypoint goes out alone in the
  current look** (branch `feature/launch-day`), Skyglow moves to 11 January and Splotch to 25 January.
- To fit the time, Skyglow starts with the current Connections badge pictures; the new ones follow in January.
- **Not ready a week before its date?** A Phase 2 game waits for the next 1st or swaps places.

## 3. Progress

⬜ to do = 0%, 🔄 in progress = half, ✅ done = all of a session's weight. Claude updates this table at the end of every session.

| Part | Share of the whole | Sessions | Progress |
|---|---|---|---|
| **Phase 1** | **30%** | **24** | **3%** |
| Skyglow | 14% | 12 | 3% |
| Splotch | 16% | 12 | 3% |
| **Phase 2** | **70%** | **80** | **1%** |
| Shared work | 6% | 5 | 0% |
| Skerry | 12% | 14 | 6% |
| Guyline | 13% | 14 | 0% |
| Plumage | 11% | 14 | 0% |
| Fleece | 13% | 14 | 0% |
| Stipple | 15% | 19 | 0% |
| **All seven** | **100%** | **104** | **2%** |

## 4. Decisions

### Needed now, for Phase 1

| # | Question | Claude's proposal | Blocks |
|---|---|---|---|
| D1 | Dates | **Decided 28 Dec 2026**, section 2 | |
| D2 | Are both game pages right? Is Splotch too easy with the painting in view? | Owner's play-test decides | RC-05, RW-04 |
| D3 | **Were any current Connections puzzles copied from the New York Times?** | **Answered 29 Dec 2026: no, only the name and concept.** All puzzles can be reused | RC-07 |
| D4 | Skyglow's levels | Easy: every word fits one group. Medium: 2 words fit two groups. Hard: 4 or more | RC-03 |
| D5 | Splotch: not solved in 6 guesses | **Changed proposal 28 Dec:** keep today's Wordle rule: the word stays hidden and the player can try again after an hour for full points | RW-06 |
| D6 | Splotch: earlier days of the same week | Can be played for the painting, not for points or the streak; "Show me" fills the part in. Last week's painting can be finished for one more week | RW-06 |
| D7 | Splotch: the glow | After the 4th guess | RW-05 |
| D8 | Splotch: tabs | Daily, Tournament, Challenge a Friend (plain word), as Wordle today. **Owner, 28 Dec: no Gallery tab; finished paintings go to My pictures on the Profile page** (needs a small database rule, shown to the owner first) | RW-07 |
| D9 | Splotch: themed tournaments (owner's idea, 28 Dec) | One picture with ten words, open 7 to 10 days, about one a month; a missed word is tried again without losing the colours. Our own scenes that suit what people talk about. Claude advises against film names, logos or characters (trademark and copyright). First: Valentine's; "The Last Hour" (a city under a comet) kept ready | RW-07 |

### Needed later, for Phase 2

S4 to S8 in [next-five-games-plan.md](next-five-games-plan.md) section 3 (scoring, "all games" badges, names inside the games, amount of
content, name the picture), and one play-test for each of Guyline, Plumage, Fleece and Stipple. Asked in session NF-01. Good to
settle before SK-07: the [points system revamp](points-system-revamp.md).

## 5. Phase 1: order of work

| Step | Sessions | Result | Who |
|---|---|---|---|
| 1 | RC-01, RW-01 | Decisions D2 to D8 made; both mock-ups played on a phone | 👤 |
| 2 | RC-03, RC-05 | Skyglow's board maker, checker and board | 🤖 |
| 3 | RC-02, RW-02 | Both logos, in one ChatGPT sign-in | 👤 signs in and picks, 🤖 |
| 4 | RC-04, RC-06 | Drawings; Daily, Classic and tournament | 🤖, 👤 looks |
| 5 | RC-07, RC-08 | Puzzles written and checked; Admin | 🤖, 👤 samples |
| 6 | RC-09, RC-10, RC-11 | Badges, texts and rename, full test | 👤 signs in, 🤖 |
| 7 | **RC-12** | **Skyglow on SIT, then live** | 👤 approves |
| 8 | RW-03, RW-04 | Painting tool; first 8 paintings, in the same ChatGPT sign-in as the badges when possible | 👤 signs in and approves, 🤖 |
| 9 | RW-05, RW-06, RW-07, RW-08 | Board, Daily, the other tabs, Admin | 🤖 |
| 10 | RW-09, RW-10, RW-11 | Badges, texts and rename, full test | 👤 signs in, 🤖 |
| 11 | **RW-12** | **Splotch on SIT, then live on a Monday** | 👤 approves |

**How the change stays safe for players**

1. Work happens on a new branch, `feature/word-games`, made from the newest home page work. The live site keeps today's Wordle and
   Connections until the day of the change.
2. The new pages are built at `/skyglow` and `/splotch`, hidden, next to the old ones. The internal ids `connections` and `wordle` stay,
   so points, streaks, badges and leaderboard places carry over without moving any data.
3. New puzzles are stored beside the old ones. Nothing is deleted without asking.
4. A test proves it: a player with history opens the new game and finds the same points, streak, badges and past results, and
   can't score twice on the day of the change.
5. On the day, old addresses forward to the new ones. For the first four weeks the forwarding is temporary, so going back is one
   deploy; after that it becomes permanent, which also tells search engines to move.

**Phase 1 is done when** both games are live, old links forward, no existing player has lost anything, and four weeks of numbers
have been compared with the four weeks before. Phase 2 launches don't have to wait for the last point.

## 6. Phase 2: order of work

| Step | Sessions | Result | Who |
|---|---|---|---|
| 1 | GL-01, PL-01, FL-01, ST-01 | The other four in the normal game page, played and decided together. Can run during Phase 1 | 🤖, 👤 plays |
| 2 | NF-01 to NF-04 | Decisions, shared parts, site ready for 14 games, art requests tested | 👤 + 🤖 |
| 3 | SK-02 to SK-14 | **Skerry** | 🤖, 👤 logo, SIT, launch |
| 4 | GL-02 to GL-14 | **Guyline** | same |
| 5 | PL-02 to PL-14 | **Plumage** | same |
| 6 | FL-02 to FL-14 | **Fleece** | same |
| 7 | ST-02 to ST-14, ST-P1 to P5 | **Stipple**, with its picture bank | same |
| 8 | NF-05 | Wrap-up: documents, lessons, backup (asks first) | 🤖 |

**Phase 2 starts** when Splotch is on SIT and NF-01's decisions are made. **Before each launch** Claude shows the numbers of the
one before, and the owner says go on, wait or stop.

## 7. Needed from ChatGPT (owner signs in, Claude makes)

| | Logos | Badges | Pictures |
|---|---|---|---|
| Phase 1 | 2 | 36 | 8 paintings at the start, then 4 or 5 a month |
| Phase 2 | 5 | 90 | none (Claude draws Stipple's pixel pictures) |
| **Total** | **7** | **126** | |

## 8. Main risks

| Risk | What we do |
|---|---|
| Fewer visitors from search after "Wordle" is gone | Skyglow goes first, because it brings little search traffic; Splotch's page still explains itself as a daily five-letter word game; watch four weeks |
| Regular players dislike the change | Everything they earned stays; a short note on the page for a month; going back is one deploy |
| The paintings run out | 8 weeks ready at launch; Admin warns below 3 weeks |
| Splotch is too easy | Settled in the play-test, before any painting is made |
| 1 January is full: Waypoint, the new look and Skyglow on one day | Go or wait on 31 December at noon; Waypoint can go alone |
| 14 games are too many choices | One launch a month, numbers in between, stop when it doesn't help |
| Names: basic checks only, not legal clearance | Checked again just before each logo is made |

## 9. Progress log

| Date | Step | Result |
|---|---|---|
| 2026-12-27 | Plan | Owner: Skyglow and Underpaint are Phase 1, the other five Phase 2. Skerry's design approved; mock-ups of both Phase 1 games made in the normal game page |
| 2026-12-28 | Dates and Underpaint | Owner: Waypoint and Skyglow on 1 January, Underpaint on 11 January with a countdown on the home page, Tally in February, Bygone in March. Gallery becomes part of My pictures; themed tournaments added |
| 2026-12-28 | Skyglow built | RC-03 to RC-08 and RC-10 done with interim logo; all automatic tests passed in Chrome and WebKit; put on SIT for the owner's phone test. Left: logo (RC-02), badges (RC-09), phone test, live approval |
| 2026-12-28 | Skyglow logo; Underpaint renamed | Skyglow's logo made in ChatGPT and on SIT. Owner: Underpaint is weak for marketing; the game is now called **Splotch** (basic web check: no game with this name found) |
| 2026-12-28 | Splotch built | On branch `feature/splotch`; details in wordle-connections-plan.md. Waiting for the paintings from ChatGPT |
