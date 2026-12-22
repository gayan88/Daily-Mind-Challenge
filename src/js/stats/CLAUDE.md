# src/js/stats

The admin **Stats** page (`src/html/stats.html`, `/stats`, since 2026-12-22): read-only figures about players, kept apart from `/admin`, which changes things. Admins only (`initShell()` + `profile.isAdmin`); the header shows a "Stats" link to admins next to "Admin". It is `noindex` and disallowed in `robots.txt`. Note that `gameScores` is publicly readable (leaderboards need it), so the admin check hides the page, not the scores; `playerSources` is the only thing it reads that rules restrict to admins.

## Files

- **`stats-calc.js`** — pure calculations, no Firestore or DOM (tested by `tools/stats-calc-test.mjs`, which can also print the real figures from a `gameScores` export). Defines what the page means by a *player* (any score that day), a *finished game* (`ACTIVITY_ROWS` only: a Tournament/Run counts once, by its completion doc; Challenge a Friend's creator reward not at all -- the rules the old Admin Daily Activity Summary used), *new* (first-ever score that day), *regular* (3+ different days of the 7 ending on the day) and which saved source counts as a player's *first visit* (`sourceIsFirstVisit`: captured no later than the day after their first game).
- **`stats-data.js`** — the reads: scores since a date (one `scoreDate >=` query), each shown player's whole history (`userId ==`, cached), their `playerSources` doc (cached), and the accounts to leave out (all admins + `config/statsSettings.excludedUsernames` + the viewer).
- **`stats-page.js`** — rendering and controls. **Daily Summary**: Today / Yesterday / any date; five cards compared with the day before (for today: yesterday *by this time*), who played, finishes per hour (viewer's time), game-by-game breakdown; today refreshes every minute (today's scores only). **Marketing Stats**: Today / 7 / 14 / 30 days; cards vs the period before, the regular-players goal (`statsSettings.goalRegulars` / `goalDate`), players-per-day chart (at least 14 days), day-by-day rows, every player in the period (20 shown, then "Show all") with where they came from, and "Where new players came from".

Days are each player's own calendar day (`scoreDate`), the same as the games use.

## Where players came from

`utils/traffic-source.js` notes the first visit in a browser (utm tags; else `fbclid` = facebook; else the referring site's name, with well-known ones named, e.g. google/organic; else direct) and `auth/player-source.js` saves it once as `playerSources/{uid}` (create-only, admin-read, see `firebase/firestore.rules`). Nothing is kept or saved when the visitor declined cookies. Players from before 22 Dec 2026, or whose saved source is from a later visit, show as "Not recorded" / "—". Guest Clean-up deletes the doc with the guest.
