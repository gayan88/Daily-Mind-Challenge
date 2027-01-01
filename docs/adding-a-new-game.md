# Adding a New Game

> Connections (the fourth game) followed this checklist end to end -- see `src/js/games/connections/CLAUDE.md` for a worked example, including the extra touchpoints it surfaced: achievement/mission copy that said "all 3", the `.game-grid` layout rule, and `firestore.rules`' championship `gameId` lists.

> Quilt (the fifth game) followed it too -- see `docs/quilt-development-plan.md` (its per-phase
> notes) and `src/js/games/quilt/CLAUDE.md`. Touchpoints it surfaced beyond this list:
> - `firestore.rules` `championshipWinTallies` / `periodResults` `gameId` lists must include the new
>   game *as soon as it's in `GAMES`* (championship finalization iterates `GAMES`), not later.
> - Create **both** share flags (`sharedToFacebook: false`, `sharedWithFriends: false`) on every new
>   scored doc. (The rules now read them with `get(..., false)`, after it turned out Sudoku/Word
>   Search Daily + Classic docs never set `sharedWithFriends`, silently blocking that +10.)
> - Site-wide copy that *lists* the games (meta descriptions, About, Terms, privacy policy, the
>   footer share text in `app.js`, README) -- grep for the previous game list.
> - Adding a game makes every "all games" achievement (All-Rounder, Mind Master) harder for existing
>   players -- worth telling them. (Perfect Day, Daily Mind Champion and Triple Threat need **any 5**
>   Dailies since 2026-12-06, `DAILIES_FOR_FULL_DAY` in progression-service.js, so new games don't affect them.)
> - `admin.html` needs both the game's admin section *and* its ad-slot subsection; a tournament
>   settings form goes in `CONFIG_FORMS` + `gameSectionConfigIds` and is rendered into the game's section.

> Pounce (the sixth game) followed it as well -- see `docs/pounce-backlog.md` (per-sprint notes) and
> `src/js/games/pounce/CLAUDE.md`. What it added to the lessons:
> - **Keep the test scripts in `tools/`** from the start (soak, browser, e2e vs. emulators, admin) --
>   Quilt's were lost with the session. The e2e tests need Java for the Firestore emulator.
> - **Generated content** beats authored content when the format allows it: the admin "Generate"
>   button took content off the launch critical path entirely.
> - The cookie banner covers a phone's lower screen until answered: e2e tests must decline it
>   **via the element** (a positional click lands on the sign-in modal's backdrop and closes it),
>   and accepting it loads ad/analytics scripts that freeze headless Chrome on localhost.
> - On the emulators, pages after the home page load ~25 s slowly and a restored session can come
>   back signed out -- a known emulator quirk (Quilt too), not a game bug.
> - Launch order matters once the game is in `GAMES`: Perfect Day / "every Daily" need its Daily,
>   so deploy → add content straight away → announce.
> - Board/theme colours go in `base.css` tokens (`--color-<game>-*`), not hard-coded in the page CSS.

> Waypoint (the seventh game, built hidden in December 2026) followed it as well -- see
> `docs/waypoint-backlog.md` and `src/js/games/waypoint/CLAUDE.md`. What it added:
> - **Java is on this Mac** (Homebrew openjdk, not on the PATH): start the emulators with
>   `PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:start --only firestore,auth,hosting`
>   (hosting comes up on 5002). The e2e tests use Playwright and run in **Chrome and WebKit**; WebKit
>   logs emulator long-poll noise ("access control checks") on reload, which the tests filter.
> - Tag the link in shared results with `?utm_source=share` (docs/marketing-plan.md §5).
> - Make the score write **throw** when the rules refuse it, so a rules gap shows as an error rather than
>   as "already played".
> - Copy a test's page state into fresh contexts for each guest; an Admin e2e test that wipes the local
>   database must say so in its header (re-seed afterwards).

> Tally (the eighth, built hidden in December 2026 from Waypoint's session commits as templates) added:
> - **Safari doesn't focus a button on click.** If a game takes keys after a tap (operators, Escape,
>   undo), focus the tapped element yourself, or the keys stop reaching the board in Safari.
> - Hints that say a position is hopeless must only say so when the search was exhaustive; after a
>   capped search say "no short way" instead (Tally's soak test caught this).
> - Grade by what is cheap to prove: Tally's Hard 4×4 is "few ways in 3 joins", because proving a
>   4-join minimum on 16 tiles cost up to 1.4 s a board.

> **Hidden launch (since 2026-12-06, for Waypoint, Tally and Bygone):** add the game to `GAMES` with
> `launched: false` from the start. Its page and Admin section then work, but players don't see it
> anywhere (achievements, missions, championships, Perfect Day, leaderboard, home badges all read
> `LAUNCHED_GAMES`). While hidden: give the page `<meta name="robots" content="noindex">`, and add **no**
> home tile, sitemap entry or links from other pages. `node tools/launch-switch-test.mjs` checks this.
> To launch: set `launched: true`, then add the tile and sitemap entry and remove `noindex` until the
> test passes. See docs/next-three-games-plan.md section 2.

A checklist of everything that needs to be built or updated to add a new game (originally written
for the fourth), based on how
Wordle, Sudoku, and Word Search are each actually wired into the app.

**The main thing to know upfront: there is no central "list of games" registry in this codebase.**
Each of the touchpoints below hardcodes the three existing games independently, in its own file.
Adding a game means updating each of these separately, not registering it once somewhere.

## 1. Core gameplay

- A new engine (`src/js/games/<game>/<game>-engine.js`) — the actual playable mechanic,
  mode-agnostic, with its own live stats bar and a single `onComplete()` callback.
- Per-mode data files (Daily / Classic / Tournament, as applicable) — Firestore reads/writes,
  points formulas, share bonuses.
- A summary modal — each existing game keeps its own copy of this popup rather than sharing one,
  by established convention; a new game should follow the same pattern.

## 2. Page & routing

- `src/html/<game>.html` — mode tabs, ad slots, the "How to Play" static section, meta tags
  (`name="description"`, canonical, `og:*`/`twitter:*`).
- `src/js/games/<game>/<game>-page.js` — session handling via `trySession()` (not `initShell()`,
  so the page stays crawlable when signed out — see `src/js/CLAUDE.md`), mode-tab wiring with a
  single `activeRound` handle that gets `.destroy()`'d on every tab switch.
- A new entry in `firebase.json`'s `hosting.rewrites` (`/<game>` → its `.html` file).
- A page-specific CSS file (`src/css/pages/<game>.css`).

## 3. Firestore schema & security rules

- New collections for Daily/Classic/Tournament content plus Tournament attempt-progress docs.
- `firebase/firestore.rules` needs:
  - Read/write rules for each new collection (public read, admin-only write for content;
    bounded create/update rules for Tournament attempts, mirroring the existing pattern).
  - The new gameTypes added to `maxCreateScore()`'s point caps.
  - The new gameTypes added to the share-bonus allow-lists (`isCommunityShareUpdate()` /
    `isFriendsShareUpdate()`).
- Every score write needs **both** `gameDate` (its doc-ID-key role) **and** `scoreDate` (always a
  real calendar date, regardless of mode) — this is the exact bug that had to be fixed twice this
  session (once for the leaderboard's date filtering, once for its per-game `gameType` filtering).
  A new game built without `scoreDate` from day one would hit the identical "invisible on the
  leaderboard" problem.

## 4. Progression + Leaderboard

- Add one entry to `GAMES` in `src/js/progression/game-registry.js` — `gameId`, display `label`,
  and the full list of `gameType`s the new game can score under. This single entry now feeds
  both the profile page's per-game Level/Points display (`progression-service.js`) **and**
  `leaderboard-data.js`'s `GAME_TYPES`, which derives from this registry instead of keeping its
  own copy. Forgetting this means the new game's Tournament/Classic scores silently don't count
  on its own leaderboard tab (only on "Overall", which has no `gameType` filter at all) **and**
  don't show up in its own Level/progress on the profile page.
- The Leaderboard page needs nothing: its game list and cards read this registry.

## 4.5. Achievements

- **Per-game Level tiers** (Expert/Master/Grand Master) and **Championship tiers** (Daily/Weekly/
  Monthly win-count milestones) in `src/js/progression/achievement-registry.js` are already
  generic -- they're built by iterating `GAMES` (`Object.entries(GAMES).flatMap(...)`), so adding
  the new game to `game-registry.js` (step 4 above) is enough to generate all of its achievement
  *definitions* automatically, with generic ids/labels/descriptions derived from `game.label`. No
  hand-written achievement entries needed for these two categories.
- **But `firebase/firestore.rules`' `playerAchievements` `allow create` allow-list does NOT
  auto-generate** -- it's a hand-maintained array of every valid achievement id (rules can't
  import JS). Forgetting to add the new game's ~18 ids (3 Level tiers + 15 Championship tiers)
  there means every one of its achievements is silently rejected on create -- the player would see
  them stuck at "Not Started"/"In Progress" forever, never actually earnable. This is the single
  easiest achievement-related step to miss.
- **Custom badge art**: all 67 current achievements have illustrated badges (`CUSTOM_IMAGES` in
  `achievement-registry.js`, files in `src/assets/images/achievements/`). A new game's ~18
  achievements will render with the generic per-category emoji fallback
  (`profile.js`'s `ACHIEVEMENT_CATEGORY_ICON`) until matching art (`{gameId}-expert`, `-master`,
  `-grandmaster`, and the Daily/Weekly/Monthly champion tiers) is added and listed in `CUSTOM_IMAGES`.
- The "all 3 games at once" tiers (All-Rounder/Puzzle Enthusiast/Mind Master, `ALL_GAMES_TIERS`)
  and `puzzle-addict`/`mind-athlete` (total games played / total points) already read from
  `context.gameProgress`/`totalGamesPlayed`/`totalPoints`, which are assembled generically across
  every entry in `GAMES` -- nothing to add there either, a fourth game just makes them harder.

## 5. Home page and Today's picture

Since the home page revamp (`docs/home-page-revamp.md`):

- **Card:** a static `.game-card#tile-<game>` with `data-game="<game>"` in `src/html/index.html` (copy an
  existing one: logo, one-line description, "About N min", and the NEW tag with its `data-new-until`
  date), plus `tile-<game>.png` and the home logo `home-tile-<game>.png`: 400×320 on white, the logo
  trimmed and scaled to the same visual area as the others (see `src/assets/CLAUDE.md`).
- **Star:** nothing to add. `home.js` puts a star on every card, and any launched game in
  `progression/game-registry.js` can be starred, revealed and counted for the gold frame.
- **Rules:** nothing to add, as long as the id is 2 to 20 lowercase letters (`isGameId()` in
  `firebase/firestore.rules`).
- **Game page:** copy the markup of `tally.html` (`<body class="game-page">`, badge bar, card, "More daily puzzles"
  here and on the other pages). In the page script: `initGamePage()` from `progression/game-page.js`, its
  `setLabel()`, `refresh()` and `renderDailyDone()` (the already-played screen), and
  `showPictureStep(uid, '<game>', { feat })` from `picture-step.js` right after
  the **Daily** summary popup opens (not Classic, tournaments or challenges). Add the game's own number to
  `game-journey.js#HIGHLIGHTS`. The popup must keep the usual names (`<x>-summary-modal`,
  `<x>-summary-breakdown`), which is how the shared part finds its place.
- **Tests:** add the game to `tools/game-looks-test.mjs`, `tools/picture-step-test.mjs` and `tools/picture-journey-test.mjs`, and update
  the number of cards in `tools/home-page-test.mjs` and `tools/site-smoke-test.mjs`.

## 6. Admin panel

- A whole new collapsible section: Daily content (add/edit/import/export, grouped by year then
  month), Classic content if applicable (same, grouped by difficulty), Tournament management
  (create/list/activate/delete).
  - **This grouping is easy to build as a flat, ungrouped list and only notice the gap once a
    real content-sized pool makes it unusable** — that's exactly what happened building
    Connections' admin section, and it had to be retrofitted afterward. Import the *existing*
    `monthLabel()` / `groupWordsByMonth()` / `groupMonthsByYear()` / `groupByDifficulty()` /
    `wireCollapsibleToggles()` helpers from `src/js/admin/admin-table-grouping.js` from the very
    first draft of the new game's Daily/Classic tables, rather than shipping a flat list and
    circling back — see that file's own doc comment, and `src/js/admin/CLAUDE.md`'s entry for it.
- A new `src/js/admin/<game>-admin.js` Firestore layer, mirroring the existing three.
- New ad slot IDs registered in `AD_SLOTS` (`src/js/utils/ads.js`).
- New rows in the Stats page's `ACTIVITY_ROWS` map
  (`src/js/stats/stats-calc.js`) — with the same care already taken there: count only
  the one-shot Tournament *completion* doc, never the per-puzzle docs, or the count gets wildly
  inflated.
- If the game has a Tournament mode with global settings, a new `CONFIG_FORMS` entry plus a
  matching `CONFIG_DEFAULTS` entry (`src/js/utils/config.js`, `src/js/admin/admin-page.js`).

## 7. Profile page

- The `GAME_LABELS` map in `src/js/pages/profile.js` needs the new game's gameTypes added too, or
  its Recent Activity rows fall into the same "raw gameType string, missing date, literal
  'undefined'" display bug that was just fixed there for the existing three games.

## 7b. SEO / AdSense

- Add the new game page to `src/sitemap.xml` and a rewrite to `firebase.json`.
- **Search words** (owner, 2027-01-01): nobody searches for a new game's name, so the title, description, the `.game-kind` line under the name, the tips heading ("How to solve a ...") and one "What is a ...?" question use the words people type for that kind of puzzle (Shikaku, Star Battle, one line puzzle...). Title up to 60 characters, description up to 160, the same description in the `ld+json` block. No other company's game name in a title.
- Give the page a Tips & Strategy row and a ~20-question FAQ (`.faq-card`) like the existing three -- thin pages were the cause of an AdSense "Low value content" rejection.
- Add a `Disallow` in `robots.txt` only for session-gated pages.
- **Social-share image (`fb-share-<game>.png`, 1200×630) -- generated, no art needed** (since 2026-11-13).
  All six games use one template: `python3 tools/make-share-image.py <game> "<tagline>" src/assets/images/fb-share-<game>.png`
  builds it from the game's logo in the OneDrive reference folder (`logos/<game>.png`): brand purple,
  the logo on a white card, "FREE DAILY PUZZLE", a one-line tagline and the link. The owner only
  approves the tagline. Then wire `og:image` + `og:image:width` (1200) + `og:image:height` (630) +
  `twitter:image` in `<game>.html` like the other games, and copy the PNG to the reference folder's
  `share-images/`.
- **Get the new page indexed once it's live** -- the sitemap gets it discovered eventually, but a
  nudge gets it crawled sooner:
  - **Bing (Claude does this):** submit the URL through IndexNow with the site's key file -- the
    exact command is in `docs/deployment-and-release-document.md` → "Search engine verification files".
  - **Google (owner):** Search Console → **URL inspection** → paste
    `https://dailymindchallenge.com/<game>` → **Request Indexing**. Google has no API for this.
  - Both properties are verified and the sitemap is submitted in both.
- **Name check (Claude):** when suggesting a game name, Claude runs a basic trademark/app-store
  screen itself; there is no separate owner trademark task. No How to Play banner image is needed
  either -- the How to Play card uses the logo/tile.
- **Source art goes to the OneDrive reference folder, not the repo** (logo → `logos/<game>.png`,
  badges → `badges/<game>/`); see the root `README.md` → "Source art and backups".

## 8. Documentation

- A new `CLAUDE.md` for the game's own folder.
- Updates to every other `CLAUDE.md` that lists "the three games" by name: `src/js/CLAUDE.md`'s
  layout table, `src/html/CLAUDE.md`'s pages table, `src/js/admin/CLAUDE.md`,
  `src/js/leaderboard/CLAUDE.md`.
- A new game/mode section in `docs/content-creation-guide.md` -- the exact file format, field
  rules, and duplicate-checking behavior for each of its admin-importable content types (Daily/
  Classic/Tournament, as applicable), so puzzle content for it can be generated by any AI the same
  way the other games' content can.

## Suggested build order

Following the same order the original Word Search revamp used:

1. Engine.
2. Daily mode end-to-end — including the leaderboard, profile, and home-page touchpoints, tested
   early specifically to catch the two known gotchas (`scoreDate`, `GAME_TYPES`) before they
   propagate into Classic/Tournament work.
3. Classic.
4. Tournament.
5. Admin panel, last.
