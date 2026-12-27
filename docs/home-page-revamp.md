# Home page revamp: "Today's picture"

> Decided with the owner on 2026-12-24 to 26. Built in sessions HR-01 to HR-11 (see Build sessions) on
> branch `feature/home-revamp`; started 2026-12-26 (owner), before the 1 Jan 2027 launch. **Goes live after that launch.**
> Mockup (private canvas): https://claude.ai/artifact/KFqrmaLFQXSiGeFhzXzQos. **Row D (Option 1) is the final
> layout** (phone and desktop). Rows A, B and C are earlier ideas, kept for comparison; the share cards
> are on row C.

## Why

The current home page lists game logos and an almost empty leaderboard. It doesn't feel like a game and
gives no reason to come back tomorrow. Owner principle: **every player is a winner**, so the page is built
around the player's own progress, not competition.

## The idea

- Every day there is a hidden picture split into **4 squares (2×2)**. This is the core of the page.
- **Each square belongs to one of the player's 4 games ("My 4 games").** Solving that game's Daily
  reveals its square.
- Why 4, not 9: players finish about 3 games a day (marketing tracker, 15–21 Dec). With 9 squares almost
  nobody would finish the picture; with 4, finishing is the normal result (~15–20 minutes).
- **Starting 4 games** (owner, 2026-12-25): picked from the games the player has already played, most
  played first (last 30 days, finished games). Fewer than 4 played: the rest come from the most popular
  games (Sudoku, Quilt, Pounce, Wordle, in that order). A brand-new visitor gets those 4. The player can
  change them (see Changing games), which also covers disliked games and future new games.
- **All games are listed** below, to play any of them on their own.
- A completed picture goes into the player's **collection** (a growing album of past days). Playing more
  than the 4 is a bonus (for example a gold frame on that day's picture), never a requirement.
- Once revealed, the picture can be **shared** (see Share cards).
- The page also shows the player's own **streak, personal bests and highlights**. No leaderboard on the
  home page; it stays on the Leaderboard page.

## Page layout (top to bottom)

1. Greeting: date, "Good morning, <name>" (new visitors: "Reveal today's picture"), and a small **XP
   rank line**: rank badge, "Apprentice III" and an XP bar ("1,240 / 2,000 XP").
2. **Today's picture**: the 2×2 picture (revealed squares show the picture; the others show the game logo
   and PLAY), "2 of 4 pieces" progress, the main button "Reveal the next piece: <game> →", and
   "Your picture uses your starred games".
3. **Facebook bar** (thin, one row, Facebook blue): "Join us on Facebook" and a "Like" button (opens the
   Page; no Facebook plugin). The players' group link is in the footer.
4. **Ad 1** (home-1).
5. **All games**: every game as a card (logo, name, one-liner, time) with its star; NEW tag for new games.
6. **Ad 2** (home-2).
7. **Your collection** and two personal bests.
8. **Ad 3** (home-3).
9. **"Keep your collection safe"**: sign-up box for guests.
10. Footer: Leaderboard, Facebook Group, Instagram, About, Privacy, Terms.

Desktop: picture on the left, greeting, rank and progress on the right; ads 1 and 2 as wide banners
(728×90) between sections, ad 3 as a 300×250 box beside "Your collection" and the sign-up box; "All games"
also in the top menu.

**Ads:** the same 3 AdSense slots as today (home-1, home-2, home-3), as responsive units (a 300×250 square
on phones, a wide banner on computers). Each is labelled "Advertisement" and kept away from the picture
and the game buttons, so nobody taps one by mistake (AdSense rules on accidental clicks).

**Rank:** the home page shows only the player's own **XP rank** (Novice … Legend), as personal progress.
Leaderboard positions ("Today's rank #3", "Overall rank") move off the home page to the Leaderboard page,
following the "every player is a winner" principle.

## Look and readability (decided 2026-12-26)

- **Option 1, warm cream and purple, light only.** Most players are older (84% of the Facebook ad
  visitors were 65+) and play in the daytime; light text on dark blurs for many older eyes. Options 2
  (dark navy) and 3 (compact mint tiles, small text) stay on the canvas only as a record. A dark mode
  could come later as an optional setting.
- **Text:** nothing people need to read below 16px; main text 17px and up. Only the "ADVERTISEMENT" and
  "NEW" labels are smaller (13px bold).
- **Tap targets:** every button and link at least 48px tall (stars, Like, replace buttons, footer links).
- **Contrast:** every text colour at least 4.5:1 on its background (checked 2026-12-26: lowest 5.2:1,
  the ad label); star outlines (graphics) at least 3:1.

## Changing games: stars on the "All games" cards

Decided 2026-12-25 (a separate picker screen was tried and dropped: it repeated the game list and
cluttered the page).

- **Every card in "All games" has a star.** A starred game is in the picture (gold star, gold card
  border, "In your picture"). The cards stay the only list of games on the page.
- **Star a game while 4 are starred:** a small box above the cards asks "Put Tally in your picture
  instead of:" with a button for each starred game **not yet revealed today**, and Cancel. Revealed
  games stay until tomorrow (the box says so).
- **Unstar a game not revealed today:** its square becomes "Star a game below" until another is starred.
  Unstarring a game already revealed today: "stays until tomorrow".
- **After finishing a game that isn't starred:** "Enjoyed Tally? Star it to put it in your picture,
  instead of: …" (only games not yet revealed today), or "Not now".
- **Saved** with the player's progress (guests too, so it carries over when a guest signs up) and
  **loaded every visit** until the player changes it. A short "Saved" note confirms each change.
- **New visitors** start with the popular 4 already starred. After their first revealed piece: one
  gentle hint that the stars choose the picture's games (shown once).
- The stars never change by themselves: it is the player's choice.
- Mockup: canvas row D, the final phone and desktop designs (the stars work there; try them).

## Pictures

- Made in **ChatGPT** from prompts Claude writes: a warm, hand-painted storybook style, square, no text,
  no people, no logos, **something interesting in each quarter**, the most impressive element in the
  middle where the 4 squares meet. The first test (snowy village on Christmas Eve, 24 Dec) passed.
- Made in monthly batches of about 30; themes and seasons (Christmas, spring, harbours, wonders…).
- Claude checks each picture against a 2×2 grid before it is used.
- **Not** Windows Spotlight or Bing wallpapers: those are copyrighted, licensed for wallpaper use only.
  Backup source if we fall behind: Unsplash or Pexels (free licence; avoid recognisable people and logos;
  keep a record of each photo's link and photographer).
- Source pictures go in OneDrive, not git.

## Share cards (1080×1350)

1. **"I revealed today's picture"**: the full picture in a gold frame, its title, "All 4 puzzles solved",
   the streak, and "Reveal yours free → dailymindchallenge.com".
2. **"Can you guess today's picture?"** (teaser): the revealed squares visible, the rest covered with "?",
   "I've revealed 2 of 4 pieces", and "Play free and see it all →".

The row C mockups still show 9 squares; the layout carries over to 4. On phones: one-tap share to
WhatsApp or Facebook. Every link is tagged (`utm_source=share`), and a share event is added so shares can
be counted.

Built (HR-08, `src/js/progression/share-card.js`): the home button opens a popup with the finished card.
On phones, "Share with friends" opens the phone's own share sheet (WhatsApp, Facebook and the rest) with
the picture and link; where there is no such sheet, WhatsApp and Facebook buttons share the link, and
"Save the card" always works. Complete = full card; 1 to 3 pieces = teaser ("Ask a friend: can you guess
it?"). Links also carry `utm_campaign=picture_full` or `picture_teaser`. Analytics events:
`picture_completed`, `share`, `star_changed` (see `utils/game-events.js`).

## Game pages (owner, 2026-12-26)

The game pages get the home page's look and lead back to the picture. **All 9 have it on SIT** (Sudoku
first, the other 8 on 2026-12-27). They go live after the home page, as a separate step. Shared code:
`progression/game-page.js` + `picture-step.js`, styles in `components.css` ("Game pages"); each page has
`<body class="game-page">` and keeps only its own board, texts and sizes in `css/pages/<game>.css`.

- **While playing** (owner's design, 2026-12-27; it replaced a strip with the small picture): cream
  background; a **badge bar** on top: the badge the player holds, a progress bar and the next badge
  ("Your first badge, 25 to Expert"; "Sudoku Expert, 70 to Master"); name, number and "How to play" on one
  row; Daily / Classic / Tournament on one row; the whole board on the first screen of a common phone.
- **The card** under the puzzle (beside it on a computer), always there: This week (seven circles, any
  mode) and My Sudoku: puzzles solved, without mistakes, fastest **Daily** (Classic doesn't count, an
  easy one would nearly always win). A new player sees an invitation instead of zeros.
- **Badges by puzzles solved:** 25 / 100 / 300, any mode, past ones included, the same on the profile
  page, for every game (`progression-service.js#PUZZLE_BADGES`). `isSolvedPuzzle()` there says what counts:
  not run bonuses, unsolved puzzles, or points for a friend trying your Wordle challenge.
- **The card's middle number** is each game's own good result (`game-journey.js#HIGHLIGHTS`), left out while
  it is 0: without mistakes (Sudoku, Connections), in 3 tries or less (Wordle), words found (Word Search),
  Perfect Stitch, Purrfect, True North, Bullseye, Spot On.
- **Sizes:** text at least 16 px and buttons 48 px on every screen, and each board with its buttons fits a
  390x844 phone. Connections makes only the words that are too long for a tile smaller.
- **Popup after the Daily:** the picture with the new piece, "Next piece: Quilt" as the one main button,
  "See your picture"; points and the two share bonuses are folded under one line each. Classic and
  Tournament keep their old popup.
- **Praise in the popup** (`progression/game-journey.js`): one good, true line. In this order: the first
  puzzle, a new badge ("You're now a Sudoku Expert!"), a round number ("Your 10th Sudoku. Well done!"),
  "Your fastest Daily yet!", what was good about this round ("No mistakes!", passed by the page as
  `feat`), else "That's your 12th Sudoku!". Nothing is said about a slower day.
- **Daily tab once finished:** the picture, the next game, "Play Classic Sudoku" and "New Sudoku in
  5h 20m"; the card stays below it. Quilt, Pounce, Waypoint, Tally and Bygone also have the solved puzzle,
  folded under one line. The popup keeps Quilt's finished picture and Pounce's cat.
- **Ads:** the former top ad is now under the puzzle, the other one between How to play and the FAQ.
- **For search engines** (owner, 2026-12-27; all in the static HTML): "More daily puzzles" after the FAQ,
  linking every other launched game (the page had no such link before; add a new game to it at launch),
  real headings ("How to play Sudoku", each FAQ question), and game information (JSON-LD: free browser
  game, breadcrumb). Next ideas: yesterday's solution, then a beginner's guide per game.
- **Guests** (all 9 games, 2026-12-27): the "Keep your pictures and points" sign-up popup comes after the
  finish popup is closed, a small "Already have an account? Log in" line replaces the "You're playing as…"
  bar, and Dailies now give guests XP and a streak. See `guest-play.md`.

Tested by `tools/game-page-test.mjs` (Sudoku and the shared parts) and `tools/game-looks-test.mjs` (every screen of the
other 8).

## Other pages (owner, 2026-12-27)

Settings, About, Privacy Policy, Terms, Cookie Consent and the 404 page have the same look through
`<body class="plain-page">` (`components.css`, "Plain pages"); a guest who opens Settings gets "Save my
progress". Tested by `tools/plain-pages-test.mjs`. Admin and Stats have the new colours only, through
`<body class="admin-page">` (top of `admin.css`); their layout and sizes are unchanged. Tested by `tools/admin-colours-test.mjs`.

## Leaderboard page (owner, 2026-12-27)

What the players did together comes first, the points last. A card with nothing to show stays hidden.

1. **Solved together this week:** everyone's solved puzzles against a goal, a round number just above last week's.
2. **My week** (players only): puzzles solved, days played, the best Daily time in their most solved game, and "N
   more puzzles than last week!" only when true. With one puzzle or none: a friendly line and the next puzzle.
3. **Stars of the week:** most days played, most games tried, fastest Sudoku (Daily), most puzzles solved. With enough
   players each gets one star at most; when someone gives way for that, the card says "One star per player".
   Until every star has someone, last week's stars are shown. Medal icons: `src/assets/images/stars/`.
4. **Good news:** badges earned since last Monday (one line per player and day) and running streaks of 3 days or
   more. Reaching a rank isn't listed: its date isn't saved.
5. **Points:** the last 7 days first, by game and period, each player with the picture of their rank. Top 5, then top 10. A player below that sees their own
   points and no position; the player popup shows none either.
6. **Champions:** the newest finalized day, week and month.

Admin's "Leaderboard Page Size" setting is gone with the long list. Calculations: `src/js/leaderboard/community.js`
(tested by `tools/leaderboard-test.mjs`); the page: `tools/leaderboard-page-test.mjs`. Idea for later: a "Well done"
button (needs new database rules and protection against misuse).

## Profile page (owner, 2026-12-27)

Order, the same for guests and members (`src/js/pages/profile.js`, `src/css/pages/profile.css`):

1. **Me:** rank picture, name, XP to the next rank; puzzles solved, day streak and pictures (guests see these
   three from their 2nd solved puzzle). Members get "Edit" (opens Settings), guests "Save my progress".
   "See all ranks" unfolds the 10 ranks.
2. **My pictures:** the home page's album (`progression/album.js`, shared): the 4 newest, "See all". Until
   today's picture is finished it comes first, with the button to its next piece.
3. **My badges:** one per game, 25 / 100 / 300 solved, most solved first; each opens its game.
4. **Today's missions:** 3, "See all 5".
5. Closed until tapped: **Special badges** (earned, then "Next to earn"), **Cat Café**, **Points and recent games**.

Layout only: the points, XP, rank and badge rules did not change. A visit still gives missions, badges and
championships that are due, now one at a time: together, their XP writes to the same profile could fail each
other, and a badge's 250 XP was then lost. Test: `tools/profile-page-test.mjs`.

## Changes from the SIT test

- 2026-12-26 (owner: empty bars look like a fault to a first-time player): the rank line is hidden until the
  player has XP; the picture bar became 4 numbered steps, ticked from the left as pieces are revealed; a
  first-timer's greeting line is "A new picture is hidden here every day."
- 2026-12-26 (owner's layout): the 4 steps fill the row with "1 of 4" at the end, purple when done; both buttons
  are full width: "Play <game> to reveal the next piece →" and "Ask a friend: Can you guess the picture?"; the
  note reads "Your daily picture uses your favourite games."; the rank line moved below the note.
- 2026-12-26 (owner chose from 3 mock-ups): hidden squares are a softer blur under a lavender tint, and the next
  game's square has a purple outline. Check the tint against the real pictures in HR-11.
- 2026-12-26 (owner: an empty collection doesn't look good): until 4 pictures are collected, the row shows today's
  picture as far as it is revealed ("Today") and dashed "?" places to fill; no fastest time on the page, neither here nor on
  the game cards (owner; replaces that half of decision C).
- 2026-12-26 (owner: an automatic name means nothing to a guest): guests get a headline that follows the picture,
  from "Reveal today's picture" to "You did it!"; members keep "Good afternoon, <name>!".
- 2026-12-26 (owner: the loose links above the footer don't match): Leaderboard, Facebook Group and Instagram moved
  into the shared footer, so every page has them (phones hide the top menu, so this is their way to the Leaderboard).
- 2026-12-26 (owner): a guest sees the sign-up box only once they have played; without it (and with ad 3
  off), the collection has the whole row on computers, its pictures beside its text.

- 2026-12-26: caching setting in `firebase.json`, so returning players never get the new page with the old code
  (deployment document, "headers"). **It must be live at least an hour before HR-11's go-live.**

## Decisions (owner, 2026-12-26)

- **A. Unrevealed squares: blurred hint.** The real picture shows heavily blurred under the game logo and
  PLAY, on the home page and on the teaser share card (colours and shapes, not what it is), so people
  want to see the rest.
- **B. Pictures live in the site's hosting** (like the game logos), not Firebase Storage (Storage would
  need SIT on the paid Blaze plan, plus an upload screen and storage rules). Each monthly batch goes out
  with one deploy (owner approval as usual). Files get random names so tomorrow's picture can't be
  guessed; which file belongs to which date (and its title) is kept in the database, readable only from
  that date (session HR-01).
- **C. Personal bests: fastest time + pictures collected.** "Your fastest Sudoku: 6:42" (fastest Daily
  time in one of the player's 4 games, a different game each day; uses the `timeTaken` already saved
  with each score) and "14 pictures collected · 5 this month" (counted from the revamp's first day).
  *Fastest time dropped by the owner after the SIT test, 2026-12-26.*
- **D. Pictures: 14 ready before go-live, then a batch of about 30 each month.** The loader warns when
  fewer than 7 days are left; if a day is ever missing, the page reuses a past picture instead of
  breaking.
- **Settled while building HR-02 (2026-12-26):** a *finished* Daily reveals its square, solved or not
  (Bygone allows one try a day, so an unsolved one would otherwise make the picture impossible). Squares
  keep their places: unstarring leaves that square empty and the others don't move. A visitor's stars are
  kept in the browser and move to their profile with their first game. A missing day reuses the picture
  from 4, 3, 2 or 1 weeks earlier, else the nearest past one.
- Guests' collection is kept with their guest progress; signing up keeps it safe for good (the reason to
  sign up).

## Build sessions (Claude Code)

Split on 2026-12-26. Each session is one Claude Code sitting with one clear result. Start one by saying,
for example, *"Run session HR-03 from home-page-revamp.md"*. Building started on
2026-12-26, on its own branch, so the 1 Jan 2027 launch is not affected. The real pictures are **parked until the end** (HR-11): until then the page uses placeholder
pictures (the Christmas test picture and plain test images, never shown on live).

**Rules for every session**
1. Read this plan and the folder `CLAUDE.md` files for the code being changed.
2. Work on branch `feature/home-revamp` (made from `develop` in HR-01). Do only that session's work; if
   something blocks it (an owner decision), stop and say so.
3. End with the tests passing (`tools/`), the session marked ✅ below and the change committed on
   `feature/home-revamp` (sessions run back to back, see memory). Nothing goes to `develop`, SIT or live
   until HR-10 / HR-11, with the owner's approval.
4. Check phone (390 px) and desktop (1440 px), in Chrome **and WebKit**, against the canvas row D designs
   and the readability rules (16 px text, 48 px targets, 4.5:1 contrast).
5. Every 9-game list comes from `game-registry.js`. The one exception is the All games cards: they stay
   written out in `index.html` so Google sees every link, so a 10th game needs its card there
   (`launch-switch-test.mjs` checks it) and its card art.

| Session | Work | Needs first | Ends with | Status |
|---|---|---|---|---|
| HR-01 | **Data and rules.** Branch `feature/home-revamp`. `myGames` (4 game ids) on `guests` and `registeredUsers`; `playerPictures/{uid}_{date}` (own uid: date, the 4 games, gold frame; create-only, up to 7 days late, but the gold frame can be added later because it is earned after the 4th piece); `dailyPictures/{date}` (file, title; readable only from its own date, so future pictures can't be found; admin-only writes). Sign-up keeps `myGames` (the uid stays the same, so collection docs carry over). Database design doc updated | — | Rules tests on the emulators: own-only writes, no future-picture reads, field limits (`tools/home-pictures-rules-test.mjs`) | ✅ 2026-12-26 |
| HR-02 | **Logic, no screens.** `my-games` service: starting 4 (most played Dailies, last 30 days, then Sudoku, Quilt, Pounce, Wordle), star and replace rules (revealed-today games locked), save and load. Reveal state from today's Dailies. Picture of the day with fallback to a past picture. Collection record when the 4th piece is revealed. Bests: fastest `timeTaken` in one of the 4 (a different game each day), pictures collected (total and this month) | HR-01 | Unit tests for each rule, including new visitor, fewer than 4 played, unlaunched games, a missing picture day (`tools/my-games-test.mjs`, `tools/picture-data-e2e-test.mjs`) | ✅ 2026-12-26 |
| HR-03 | **Page frame.** New `index.html` and `home.js` in Option 1 order: greeting with XP rank line, picture area (placeholder), thin Facebook bar, ads home-1/2/3 relabelled "Advertisement" and kept away from buttons, All games area, collection area, sign-up box, new footer. Leaderboard preview and rank tiles removed. H1, title, meta and plain links to every game kept for Google. `launch-switch-test.mjs` still finds every card by its `tile-<game>` id | HR-02 | Page renders for a new visitor, a guest and a member (`tools/home-page-test.mjs`); launch test passes | ✅ 2026-12-26 |
| HR-04 | **Today's picture.** 2×2 squares: revealed shows the picture, unrevealed shows the **blurred hint** under the game logo and PLAY. "2 of 4 pieces", "Reveal the next piece: <game> →", completed state, gold frame when more than the 4 were played | HR-03 | Every state on phone and desktop (0–4 revealed, completed, gold frame, missing picture) | ✅ 2026-12-26 |
| HR-05 | **Stars on the All games cards.** Every card with logo, name, one-liner, time, NEW tag and star. The "Put Tally in your picture instead of:" box, unstar ("Star a game below"), revealed-today locks, "Saved" note, one-time hint after the first piece. "All games" in the desktop top menu | HR-04 | Star flows work and survive a reload; 48 px stars | ✅ 2026-12-26 |
| HR-06 | **Collection and personal bests.** Album of past pictures (newest first, gold frames), "14 pictures collected · 5 this month", "Your fastest Sudoku: 6:42". Guests see the sign-up box ("Keep your collection safe") | HR-05 | Collection and bests correct for test accounts with history | ✅ 2026-12-26 |
| HR-07 | **Game pages (all 9).** After finishing a game that isn't starred: "Enjoyed Tally? Star it to put it in your picture, instead of: …" or "Not now". After solving a Daily: "Back to your picture" link. Shared component, one line per game page | HR-05 | Works on all 9 game pages; nothing changes for Classic or tournaments | ✅ 2026-12-26 |
| HR-08 | **Share cards.** "I revealed today's picture" and "Can you guess today's picture?" (blurred hint), 1080×1350, made in the browser. One-tap share to WhatsApp and Facebook on phones; links tagged `utm_source=share`. Analytics events: picture completed, share, star changed | HR-06 | Both cards correct; share works on iPhone and Android sizes | ✅ 2026-12-26 |
| HR-09 | **Finish and check.** Desktop layout pass (picture left, wide ad banners, 300×250 beside the collection), readability pass, full run as new visitor, guest, guest who signs up, and member, across all 9 games. Remove the old home page's unused styles from `components.css`. Docs: functional spec, database design, `adding-a-new-game.md` (home card and star) | HR-08 | All checks pass; before/after screenshots | ✅ 2026-12-26 |
| HR-10 | **SIT.** Merge `feature/home-revamp` into `develop` and `sit`, copy placeholder pictures to SIT, deploy SIT. Owner tests on their phone; fixes from the feedback | HR-09, owner approval | Owner happy with the SIT version | 🔄 on SIT 2026-12-26, owner phone test open |
| HR-11 | **Pictures and go-live (parked until here).** Claude writes 14 prompts; owner makes them in ChatGPT; Claude checks each against the 2×2 grid, sizes them, gives them random names and loads `dailyPictures` with a tool that warns when fewer than 7 days are left. Delete the placeholders (`src/assets/pictures/placeholder-*.webp`, `tools/load-sit-placeholder-pictures.mjs`). **Pictures done 2026-12-27** (`picture-prompts.md`, `tools/daily-pictures.mjs`; placeholders removed). Copy to SIT for a last look, then `sit` into `master` and deploy live (owner approval). After that: a batch of about 30 each month | HR-10; owner makes the 14 pictures | Revamp live with 14 days of pictures; monthly routine written down | ⬜ |

Order: HR-01 to HR-11 in sequence (HR-07 may run before HR-06).
