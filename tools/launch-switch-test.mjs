// Hidden-launch switch test (docs/next-three-games-plan.md, section 2 and task S-1). No emulators needed.
//
// Part 1 -- static lists match the registry. For every game in src/js/progression/game-registry.js:
//   launched: true  -> page exists without noindex, rewrite in firebase.json, in sitemap.xml, home tile.
//   launched: false -> page (once it exists) has noindex, rewrite present, NOT in sitemap.xml, no home
//                      tile, and no other page links to it.
//   retired: true   -> as hidden, but its address redirects instead of opening the page.
//   A failure for a game that is being launched doubles as the launch checklist (task S-4).
// Part 2 -- logic, with a made-up hidden game injected into a temporary copy of the registry:
//   it gets no achievements, no profile Level card, doesn't change the "all N games" targets, and its
//   gameTypes are in UNLAUNCHED_SCORE_TYPES (left out of Overall leaderboard totals).
//
//   node tools/launch-switch-test.mjs
import { readFileSync, readdirSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const read = (p) => readFileSync(p, 'utf8');

let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};

// ---------- Part 1: static lists ----------
const registryPath = join(src, 'js/progression/game-registry.js');
const { GAMES, LAUNCHED_GAMES } = await import(pathToFileURL(registryPath).href);

const sitemap = read(join(src, 'sitemap.xml'));
const homeHtml = read(join(src, 'html/index.html'));
const { rewrites, redirects } = JSON.parse(read(join(root, 'firebase.json'))).hosting;
const htmlFiles = [
    ...readdirSync(join(src, 'html')).filter((f) => f.endsWith('.html')).map((f) => join(src, 'html', f)),
    ...readdirSync(join(src, 'partials')).filter((f) => f.endsWith('.html')).map((f) => join(src, 'partials', f)),
    join(src, '404.html'),
];
const NOINDEX = /<meta\s+name="robots"\s+content="[^"]*noindex/i;

check(Object.values(GAMES).every((g) => typeof g.launched === 'boolean'), 'every game in GAMES has a launched true/false switch');

for (const [id, game] of Object.entries(GAMES)) {
    const address = (game.path ?? `/${id}`).slice(1); // Skyglow is the game with the id `connections`
    const pagePath = join(src, 'html', `${address}.html`);
    const pageExists = existsSync(pagePath);
    const page = pageExists ? read(pagePath) : '';
    const inSitemap = sitemap.includes(`<loc>https://dailymindchallenge.com/${address}</loc>`);
    const hasTile = homeHtml.includes(`id="tile-${id}"`);
    const hasRewrite = rewrites.some((r) => r.source === `/${address}`);
    const linkRe = new RegExp(`href="/${address}(["?#/])`);
    const linkedFrom = htmlFiles
        .filter((f) => f !== pagePath && linkRe.test(read(f)))
        .map((f) => f.slice(src.length + 1));

    if (game.launched) {
        check(pageExists, `${id} (launched): page src/html/${address}.html exists`);
        check(!NOINDEX.test(page), `${id} (launched): page has no noindex`);
        check(hasRewrite, `${id} (launched): /${address} rewrite in firebase.json`);
        check(inSitemap, `${id} (launched): in sitemap.xml`);
        check(hasTile, `${id} (launched): home tile id="tile-${id}" in index.html`);
    } else {
        if (pageExists) {
            check(NOINDEX.test(page), `${id} (hidden): page has <meta name="robots" content="noindex">`);
            if (game.retired) check(!hasRewrite && [`/${address}`, `/html/${address}.html`].every((a) => redirects.some((r) => r.source === a)), `${id} (retired): both its addresses redirect`);
            else check(hasRewrite, `${id} (hidden): /${address} rewrite in firebase.json (page works at its address)`);
        } else {
            console.log(`INFO ${id} (hidden): no page yet`);
        }
        check(!inSitemap, `${id} (hidden): not in sitemap.xml`);
        check(!hasTile, `${id} (hidden): no home tile`);
        check(linkedFrom.length === 0, `${id} (hidden): no other page links to it${linkedFrom.length ? ` (found in ${linkedFrom.join(', ')})` : ''}`);
    }
}

// ---------- Part 2: logic with a made-up hidden game ----------
const tmp = mkdtempSync(join(tmpdir(), 'launch-switch-'));
try {
    const HIDDEN = `
    zztest: {
        label: 'Zz Test',
        launched: false,
        logo: '/assets/images/tile-zztest.png',
        scoreTypes: ['zztest', 'zztest-classic'],
        modes: { daily: ['zztest'], classic: ['zztest-classic'] },
    },
};`;
    const registry = read(registryPath);
    const end = registry.indexOf('\n};');
    if (end === -1) throw new Error('Could not find the end of GAMES in game-registry.js');
    writeFileSync(join(tmp, 'game-registry.js'), registry.slice(0, end) + HIDDEN + registry.slice(end + 3));
    for (const f of ['achievement-registry.js', 'progression-service.js']) {
        writeFileSync(join(tmp, f), read(join(src, 'js/progression', f)));
    }

    const reg = await import(pathToFileURL(join(tmp, 'game-registry.js')).href);
    const { ACHIEVEMENTS } = await import(pathToFileURL(join(tmp, 'achievement-registry.js')).href);
    const { getGameProgressByGame } = await import(pathToFileURL(join(tmp, 'progression-service.js')).href);

    const launchedCount = Object.keys(LAUNCHED_GAMES).length;
    check(reg.GAMES.zztest && !reg.LAUNCHED_GAMES.zztest, 'hidden game is in GAMES but not in LAUNCHED_GAMES');
    check(Object.keys(reg.LAUNCHED_GAMES).length === launchedCount, 'adding a hidden game leaves the launched count unchanged');
    check(reg.isGameLaunched('zztest') === false && reg.isGameLaunched('sudoku') === true, 'isGameLaunched()');
    check(reg.UNLAUNCHED_SCORE_TYPES.has('zztest') && reg.UNLAUNCHED_SCORE_TYPES.has('zztest-classic')
        && !reg.UNLAUNCHED_SCORE_TYPES.has('sudoku'), 'UNLAUNCHED_SCORE_TYPES holds only the hidden game\'s gameTypes');
    check(Object.values(GAMES).filter((g) => g.retired).every((g) => !g.launched && g.scoreTypes.every((type) => !reg.UNLAUNCHED_SCORE_TYPES.has(type))), 'points from a retired game still count in the Overall totals');
    check(!ACHIEVEMENTS.some((a) => a.id.startsWith('zztest-')), 'hidden game gets no achievements');

    const allGames = ACHIEVEMENTS.filter((a) => a.family === 'all-games-level');
    check(allGames.length > 0 && allGames.every((a) => a.target === launchedCount
        && a.description.includes(`all ${launchedCount} games`)), `"all games" tiers still count ${launchedCount} games`);

    const allMaxed = Object.fromEntries(Object.keys(LAUNCHED_GAMES).map((id) => [id, { level: 999 }]));
    check(allGames.every((a) => a.evaluate({ gameProgress: allMaxed })), '"all games" tiers can be earned without playing the hidden game');

    const progress = getGameProgressByGame({ zztest: { score: 50000, count: 3 }, sudoku: { score: 100, count: 1 } });
    check(!('zztest' in progress) && 'sudoku' in progress, 'profile Level cards skip the hidden game');
} finally {
    rmSync(tmp, { recursive: true, force: true });
}

// The same checks must also hold for the real registry right now.
check(Object.keys(LAUNCHED_GAMES).length === Object.values(GAMES).filter((g) => g.launched).length, 'LAUNCHED_GAMES matches the launched flags');

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
