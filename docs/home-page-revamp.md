# Home page revamp: "Today's picture"

> Decided with the owner on 2026-12-24 and 25. Build **after the 1 Jan 2027 launch**, on its own branch.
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

## Decisions (owner, 2026-12-26)

- **A. Unrevealed squares: blurred hint.** The real picture shows heavily blurred under the game logo and
  PLAY, on the home page and on the teaser share card (colours and shapes, not what it is), so people
  want to see the rest.
- **B. Pictures live in the site's hosting** (like the game logos), not Firebase Storage (Storage would
  need SIT on the paid Blaze plan, plus an upload screen and storage rules). Each monthly batch goes out
  with one deploy (owner approval as usual). Files get random names so tomorrow's picture can't be
  guessed; a small list in the site says which picture belongs to which date and its title.
- **C. Personal bests: fastest time + pictures collected.** "Your fastest Sudoku: 6:42" (fastest Daily
  time in one of the player's 4 games, a different game each day; uses the `timeTaken` already saved
  with each score) and "14 pictures collected · 5 this month" (counted from the revamp's first day).
- **D. Pictures: 14 ready before go-live, then a batch of about 30 each month.** The loader warns when
  fewer than 7 days are left; if a day is ever missing, the page reuses a past picture instead of
  breaking.
- Guests' collection is kept with their guest progress; signing up keeps it safe for good (the reason to
  sign up).
