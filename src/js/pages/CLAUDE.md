# src/js/pages

> **Since 2026-11-14 (guest play, `docs/guest-play.md`):** wherever the entries below say a section
> is "for registered players" (status-card rank/level/streak, Daily Missions + Achievements teaser,
> profile hero/rank card/stats/Your Games/missions/achievements), it now shows for **guests too**,
> with real values from their `guests` doc. Guests also get a "save your progress" line (home) /
> banner (profile) linking to `/?save=1`. `home.js` adds: one-tap "Play as Guest" (no name field),
> `/?save=1` (Sign Up in "Save your progress" mode: the same account becomes a member, via
> `auth.js#linkGuestToPassword` + `user-profile.js#convertGuestToMember`), `/?login=1` (Log In for a
> signed-in guest, warning first if their progress would be left behind), and guest-pattern display
> names are refused (also in `profile.js`/`settings.js`). Championship claiming stays members-only.

Page-glue scripts for pages that don't have a dedicated feature folder of their own (compare `src/js/games/*`, `src/js/leaderboard/`, `src/js/admin/`, which keep their page script colocated with their feature's other files instead of living here).

## Files

- **`home.js`** — "Today's picture" home page (since the 2027 revamp, `docs/home-page-revamp.md`) **and** the sign-in surface (no separate login page: the Guest/Log In/Sign Up modal lives here, opened by the header's Login button, `?redirect=`, `?save=1`, `?login=1` or the sign-up box). `index.html` is already a complete page for a new visitor (popular 4 games, a static card linking to every game), so crawlers see real content; `renderVisitorPage()` / `renderPlayerPage()` then personalise it: greeting, streak, XP rank line, the 4 squares, the next-piece button, card labels. The rules and data come from `progression/my-games.js` and `picture-data.js`; one query (`getUserScores()`) feeds the page. It also runs `syncDailyMissions()` (safe to repeat) and `collectPicture()` as a catch-all. No leaderboard or positions here ("every player is a winner"). Tested by `tools/home-page-test.mjs` (Chrome + WebKit, readability rules included).
- **`profile.js`** — the Profile page, for guests and members: me (rank, XP, 3 numbers), pictures (`progression/album.js`), one badge per game, missions, then three folds (special badges, Cat Café, points and recent games). All of the player's scores are read once (`picture-data.js#getUserScores()`) and every number comes from them. `award()` gives the championships, missions and achievements that are due; if it fails the rest of the page still works. The name is edited in Settings. Design: `docs/home-page-revamp.md`, "Profile page".
- **`settings.js`** — registered-users-only (redirects/blocks guests entirely, matching the "guests have no settings page" rule). Display name, recovery email, and password change.

## Retired: the generic "Challenges" feature

`challenges.html`/`challenges.js`/`challenges-data.js` and the `challenges` Firestore collection have been removed — that feature only ever supported Wordle, and Wordle now has its own richer "Challenge a Friend" mode built directly into `wordle.html` (see `src/js/games/wordle/CLAUDE.md`). The nav/footer "Challenges" links and the home page's "Open challenges" preview section were removed along with it.
