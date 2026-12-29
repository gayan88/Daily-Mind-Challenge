/**
 * Central game registry: stable gameId -> display label + every gameScores `gameType` string
 * that counts toward that game's lifetime Points. One logical game writes several distinct
 * gameTypes depending on mode (Daily Challenge, Classic, Tournament, Wordle's Challenge-a-Friend
 * pair) -- see docs/adding-a-new-game.md and src/js/leaderboard/CLAUDE.md's GAME_TYPES note.
 *
 * This is the single source of truth other modules should import from, rather than keeping
 * their own copy of "which gameTypes belong to which game" (leaderboard-data.js used to keep an
 * independent copy of exactly this mapping).
 *
 * `modes` groups a game's scoreTypes into the semantic "modes played" buckets shown on the
 * profile page (progression-service.js#getGameProgressByGame counts *documents*, not points,
 * per bucket) -- deliberately a separate list from `scoreTypes`, not a partition of it.
 * `wordle-challenge-creator` (points a Challenge creator earns when someone else solves their
 * challenge) is in `scoreTypes` because it's real Points this player earned, but left out of
 * `modes.challenges` because it doesn't represent a challenge *this player played*.
 *
 * `logo` is the same tile image already used on the home page's game tiles.
 *
 * `launched` is the hidden-launch switch (docs/next-three-games-plan.md section 2). A new game is
 * added with `launched: false`: its page works at its own address and its Admin section works, so
 * it can be built, tested and loaded with content on the live site, but everything players see
 * skips it -- the home page's "played today" badges, the leaderboard picker and Overall totals,
 * championships, missions, achievements (per-game and "all games") and the "every Daily" checks
 * (Perfect Day etc.). Those read LAUNCHED_GAMES below, not GAMES. Static lists can't read this file,
 * so for an unlaunched game: no home tile in index.html, no sitemap entry, and `noindex` on its page
 * -- tools/launch-switch-test.mjs checks all of that. Launch = set `launched: true`, then add the
 * tile + sitemap entry and remove `noindex` (the test lists what's still missing).
 *
 * `retired: true` (with `launched: false`) is a game players used to have: hidden in the same way, and
 * its address redirects (firebase.json), but the points it gave still count in the Overall totals.
 *
 * `path` is the page's address when it isn't `/<gameId>`; link with gamePath().
 *
 * Adding a new game: add one entry here with its gameId, label, `launched: false`, logo,
 * scoreTypes, and modes. Nothing in progression-service.js needs to change.
 */
export const GAMES = {
    wordle: {
        label: 'Wordle',
        launched: false,
        retired: true, // hidden from 1 January 2027 (owner, 2026-12-29); returns as Splotch on 11 January
        logo: '/assets/images/tile-wordle.png',
        scoreTypes: ['wordle', 'wordle-tournament', 'wordle-challenge', 'wordle-challenge-creator'],
        modes: {
            daily: ['wordle'],
            tournament: ['wordle-tournament'],
            challenges: ['wordle-challenge'],
        },
    },
    sudoku: {
        label: 'Sudoku',
        launched: true,
        logo: '/assets/images/tile-sudoku.png',
        scoreTypes: ['sudoku', 'sudoku-classic', 'sudoku-tournament', 'sudoku-tournament-bonus'],
        modes: {
            daily: ['sudoku'],
            classic: ['sudoku-classic'],
            tournament: ['sudoku-tournament', 'sudoku-tournament-bonus'],
        },
    },
    wordsearch: {
        label: 'Word Search',
        launched: true,
        logo: '/assets/images/tile-wordsearch.png',
        scoreTypes: ['wordsearch', 'wordsearch-classic', 'wordsearch-tournament', 'wordsearch-tournament-bonus'],
        modes: {
            daily: ['wordsearch'],
            classic: ['wordsearch-classic'],
            tournament: ['wordsearch-tournament', 'wordsearch-tournament-bonus'],
        },
    },
    connections: {
        label: 'Skyglow', // the renewed Connections (1 January 2027): same id, new name, board and address
        path: '/skyglow',
        launched: true,
        logo: '/assets/images/tile-connections.png',
        scoreTypes: ['connections', 'connections-classic', 'connections-tournament'],
        modes: {
            daily: ['connections'],
            classic: ['connections-classic'],
            tournament: ['connections-tournament'],
        },
    },
    quilt: {
        label: 'Quilt',
        launched: true,
        logo: '/assets/images/tile-quilt.png',
        scoreTypes: ['quilt', 'quilt-classic', 'quilt-tournament', 'quilt-tournament-bonus'],
        modes: {
            daily: ['quilt'],
            classic: ['quilt-classic'],
            tournament: ['quilt-tournament', 'quilt-tournament-bonus'],
        },
    },
    pounce: {
        label: 'Pounce',
        launched: true,
        logo: '/assets/images/tile-pounce.png',
        scoreTypes: ['pounce', 'pounce-classic', 'pounce-tournament', 'pounce-tournament-bonus'],
        modes: {
            daily: ['pounce'],
            classic: ['pounce-classic'],
            tournament: ['pounce-tournament', 'pounce-tournament-bonus'],
        },
    },
    // Launched 2027-01-01 (docs/seven-games-plan.md section 2).
    waypoint: {
        label: 'Waypoint',
        launched: true,
        logo: '/assets/images/tile-waypoint.png',
        scoreTypes: ['waypoint', 'waypoint-classic', 'waypoint-tournament', 'waypoint-tournament-bonus'],
        modes: {
            daily: ['waypoint'],
            classic: ['waypoint-classic'],
            tournament: ['waypoint-tournament', 'waypoint-tournament-bonus'],
        },
    },
    // Launched 2027-01-01 together with Waypoint (owner, 2026-12-29), docs/seven-games-plan.md section 2.
    tally: {
        label: 'Tally',
        launched: true,
        logo: '/assets/images/tile-tally.png',
        scoreTypes: ['tally', 'tally-classic', 'tally-tournament', 'tally-tournament-bonus'],
        modes: {
            daily: ['tally'],
            classic: ['tally-classic'],
            tournament: ['tally-tournament', 'tally-tournament-bonus'],
        },
    },
    bygone: {
        label: 'Bygone',
        launched: true,
        logo: '/assets/images/tile-bygone.png',
        scoreTypes: ['bygone', 'bygone-classic', 'bygone-tournament', 'bygone-tournament-bonus'],
        modes: {
            daily: ['bygone'],
            classic: ['bygone-classic'],
            tournament: ['bygone-tournament', 'bygone-tournament-bonus'],
        },
    },
};

/** Only the launched games -- what every player-facing list, count and "all games" check uses. */
export const LAUNCHED_GAMES = Object.fromEntries(
    Object.entries(GAMES).filter(([, game]) => game.launched === true)
);

/** The address of a game's page. */
export const gamePath = (gameId) => GAMES[gameId].path ?? `/${gameId}`;

export function isGameLaunched(gameId) {
    return GAMES[gameId]?.launched === true;
}

/** Every gameType belonging to an unlaunched game -- left out of Overall leaderboard totals so test
 * plays of a hidden game don't show up for players. A retired game's points were earned, so they stay. */
export const UNLAUNCHED_SCORE_TYPES = new Set(
    Object.values(GAMES).filter((game) => game.launched !== true && !game.retired).flatMap((game) => game.scoreTypes)
);
