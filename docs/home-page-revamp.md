# Home page revamp: "Today's picture"

> Decided with the owner on 2026-12-24. Build **after the 1 Jan 2027 launch**, on its own branch.
> Mockup (private canvas): https://claude.ai/artifact/KFqrmaLFQXSiGeFhzXzQos, row C (A and B are
> the earlier ideas, kept for comparison).

## Why

The current home page lists game logos and an almost empty leaderboard. It doesn't feel like a game and
gives no reason to come back tomorrow. Owner principle: **every player is a winner**, so the page is built
around the player's own progress, not competition.

## The idea

- Every day there is a hidden picture split into **9 squares (3×3)**. This is the core of the page.
- **Each square belongs to one game.** Solving that game's puzzle reveals its square. Today's 9 games
  fill the 9 squares.
- **All games are also listed at the bottom** of the page, to play any of them on its own.
- When we have more than 9 games, the player can **choose which games fill their 9 squares**.
- A completed picture goes into the player's **collection** (a growing album of past days).
- Once revealed, the picture can be **shared** (see Share cards).
- The page also shows the player's own **streak, personal bests and highlights**. No leaderboard on the
  home page; it stays on the Leaderboard page.

## Pictures

- Made in **ChatGPT** from prompts Claude writes: a warm, hand-painted storybook style, square, no text,
  no people, no logos, something interesting in every one of the 9 squares, the most impressive element
  in the centre square. The first test (snowy village on Christmas Eve, 24 Dec) passed every check.
- Made in monthly batches of about 30; themes and seasons (Christmas, spring, harbours, wonders…).
- Claude checks each picture against a 3×3 grid before it is used.
- **Not** Windows Spotlight or Bing wallpapers: those are copyrighted, licensed for wallpaper use only.
  Backup source if we fall behind: Unsplash or Pexels (free licence; avoid recognisable people and logos;
  keep a record of each photo's link and photographer).
- Source pictures go in OneDrive, not git.

## Share cards (1080×1350)

1. **"I revealed today's picture"**: the full picture in a gold frame, its title, "All 9 puzzles solved",
   the streak, and "Reveal yours free → dailymindchallenge.com".
2. **"Can you guess today's picture?"** (teaser): the revealed squares visible, the rest covered with "?",
   "I've revealed 3 of 9 pieces", and "Play free and see it all →".

On phones: one-tap share to WhatsApp or Facebook. Every link is tagged (`utm_source=share`), and a share
event is added so shares can be counted.

## Open questions

- A player who dislikes one game can't finish the picture until more games exist. Accept it for now, or
  add a "swap this square to another game" option from the start?
- Teaser: flat "?" squares or a blurred hint of the picture underneath?
- Where the daily picture is stored and how it is scheduled (like the other daily content).
- Members-only extras: the collection is saved only on the device for guests, which is the reason to sign up.
