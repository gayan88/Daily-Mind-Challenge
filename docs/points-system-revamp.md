# Points system revamp (note, not planned in detail yet)

> Owner, 2026-12-27: "We will revamp the whole points system." This is the list to start from. Nothing
> here is built, and the numbers marked *proposal* are not decided.

## Why

- A game Level needs 5,000 points and a Daily gives about 100 at most (Sudoku: 25 + 25 + 50), so one
  level is about 50 Dailies.
- (Before 2026-12-27, still so on live.) The 3 badges of each game are out of reach with the Daily alone: Expert = Level 25 (120,000 points,
  about 1,200 perfect Daily Sudokus), Master = Level 50 (245,000), Grand Master = Level 100 (495,000).
- The badge art is ready for all 9 games and hardly anyone sees it. The owner wants the game pages to
  focus on these badges: **current badge with a progress bar.**

## To decide

- ~~How the 3 badges are earned.~~ **Decided 2026-12-27: puzzles solved in any mode, 25 / 100 / 300.** Built
  for all 9 games (SIT, 2026-12-27). A badge gives 250 XP, so 750 per game at most.
- What points, XP, Level and Rank are each for, and whether players need all four.
- The "all games" badges, which use the same levels (`ALL_GAMES_TIERS`).

## Rules to keep

- Every player is a winner: progress only goes up, no positions against others outside the Leaderboard.
- Nobody loses a badge they have. Past puzzles count.
- Check what XP a badge gives before changing how it is earned, so ranks don't jump.
- Guests earn the same as members.

## Guest XP bug: fixed 2026-12-27

All 9 game pages gave Daily XP and the streak only to members. Fixed on `feature/home-revamp` (SIT) with one
shared call, `progression/daily-rewards.js#rewardDailyCompletion()`. The live site still has the bug until the
revamp goes live. Days guests played before the fix are not given back.

## Where it lives

`progression/progression-service.js` (Level), `progression/achievement-registry.js` (`ALL_GAMES_TIERS`), `progression/xp-service.js`, `progression/rank-service.js`, each game's
`*-scoring.js` / `*-data.js`, and the score limits in the Firestore rules.
