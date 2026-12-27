# src/js/leaderboard

The Leaderboard page (`/leaderboard`), redesigned 2026-12-27: what the players did together this week comes
first, the points table last. Design and rules: `docs/home-page-revamp.md`, "Leaderboard page". Public:
a visitor without an account sees everything except "My week".

## Files

- **`leaderboard-page.js`** — draws the cards and wires the page. A community card that fails to load stays
  hidden; the points still work. `?game=<id>` preselects a game (and lists a hidden one, for testing).
- **`community.js`** — the calculations behind the cards, no Firestore or DOM: `together()` + `weeklyGoal()`,
  `myWeek()`, `starsOfTheWeek()`, `goodNews()`, `dayName()`. Weeks run Monday to Sunday.
- **`leaderboard-data.js`** — the reads.
  - `getRecentScores()`: everyone's scores since last week's Monday, read once per page. The cards use them,
    and so do the "Today" and "Last 7 days" points, so changing between those costs no reads.
  - `getOverallLeaderboard(period, limit)` / `getGameLeaderboard(game, period, limit)`: points summed per
    player. Periods are **rolling** (last 7 / 30 / 365 days), unlike the calendar week of the cards and the
    championships. Month, year and all time are their own queries.
  - `getGameScoresForDateRange()` / `getOverallScoresForDateRange()`: for championships and Admin's Top 10.
  - `getRecentBadges(since)`: for the good news; `getPlayers(uids)`: XP (the rank pictures) and streaks.
  - `getRegisteredUserSummary(uid)`: one player, for the popup.
- **`player-profile-modal.js`** — the popup when a row in the points table is tapped: rank, points, XP,
  streak, level and earned badges. No position among all players.

The champions come from `progression/championship-service.js#getLatestChampions()`.

## Good to know

- Filter on `scoreDate`, never `gameDate`: `gameDate` is also a document key and isn't always a date. Scores
  older than `scoreDate` only count under "All time".
- A game writes several `gameType`s; `GAME_TYPES` comes from `progression/game-registry.js`. Test plays of a
  hidden game don't count on "All games" nor in the cards. Banned players are left out everywhere.
- `aggregateScores()` prefers a player's member-labelled scores, so a guest who signed up has their member name.
- The daily login bonus isn't in these totals.
- "All time" reads every score ever saved. Fine at today's size; a saved summary would be the next step.
- Indexes: `(gameType, scoreDate)` for one game over a period; the rest are single-field.
- Championships are finalized by hand in Admin, never by a visit to this page.
