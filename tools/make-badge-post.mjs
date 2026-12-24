// Makes a Facebook post image (1080×1350, the 4:5 size that fills the most of a phone feed) for a
// player who earned an achievement badge, plus a ready caption with a tagged link. Players are
// never tagged: a guest is shown by screen name + "Guest player", an account holder by their
// leaderboard screen name only (never a full real name). See docs/marketing-campaigns/badge-posts.md.
//
//   cd tools && node make-badge-post.mjs "<output folder>" <achievement id> "<screen name>" [guest]
//   cd tools && node make-badge-post.mjs "<output folder>" --list <posts.json>
//       posts.json: [{ "id": "quilt-master", "name": "Snappy Panda 322", "guest": true }, ...]
//
// Output goes to OneDrive (marketing/campaigns/badge-posts/), never into git. Uses the full-size
// badge originals from OneDrive badges/<game or site>/<id>.png, falling back to the 240 px site
// copy. Needs Playwright and the system Chrome (setup line in waypoint-browser-test.mjs).
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const ONEDRIVE_BADGES = join(homedir(), 'Library/CloudStorage/OneDrive-Personal/Drive B/Development/Daily Mind Challenge/badges');
const SITE = 'https://dailymindchallenge.com';
const LINK_TAGS = 'utm_source=facebook&utm_medium=group&utm_campaign=badges';

// Display names and page paths; must match src/js/progression/game-registry.js.
const GAMES = {
    wordle: 'Wordle', sudoku: 'Sudoku', wordsearch: 'Word Search', connections: 'Connections', quilt: 'Quilt',
    pounce: 'Pounce', waypoint: 'Waypoint', tally: 'Tally', bygone: 'Bygone',
};
const DAILIES_FOR_FULL_DAY = 5; // progression-service.js
const LEVEL_TIERS = { expert: ['Expert', 25], master: ['Master', 50], grandmaster: ['Grand Master', 100] };
const PERIOD = { daily: ['Daily', 'day', 'on', 'days'], weekly: ['Weekly', 'week', 'in', 'weeks'], monthly: ['Monthly', 'month', 'in', 'months'] };

/** Badge name, one past-tense line saying what the player did, and the game (or null for site badges). */
export function describe(id) {
    let m;
    if ((m = id.match(/^streak-(\d+)$/))) return { label: `${m[1]} Day Streak`, line: `Played ${m[1]} days in a row`, game: null };
    if ((m = id.match(/^([a-z]+)-(expert|master|grandmaster)$/)) && GAMES[m[1]]) {
        const [tier, level] = LEVEL_TIERS[m[2]];
        return { label: `${GAMES[m[1]]} ${tier}`, line: `Reached Level ${level} in ${GAMES[m[1]]}`, game: m[1] };
    }
    if ((m = id.match(/^([a-z]+)-(daily|weekly|monthly)-champion(?:-(\d+))?$/)) && GAMES[m[1]]) {
        const g = GAMES[m[1]], [P, one, prep, many] = PERIOD[m[2]], n = m[3];
        return n
            ? { label: `${g} ${P} Champion × ${n}`, line: `Finished #1 in ${g} ${prep} ${n} different ${many}`, game: m[1] }
            : { label: `${g} ${P} Champion`, line: `Finished #1 in ${g} for the ${one}`, game: m[1] };
    }
    const site = {
        'daily-mind-champion': ['Daily Mind Champion', `Finished ${DAILIES_FOR_FULL_DAY} Daily puzzles in one day`],
        'perfect-day': ['Perfect Day', `Won ${DAILIES_FOR_FULL_DAY} Daily puzzles in one day`],
        'triple-threat': ['Triple Threat', `Won ${DAILIES_FOR_FULL_DAY} Dailies in a day, on 7 different days`],
        'all-rounder': ['All-Rounder', 'Reached Level 2 in every game'],
        'puzzle-enthusiast': ['Puzzle Enthusiast', 'Reached Level 5 in every game'],
        'mind-master': ['Mind Master', 'Reached Level 10 in every game'],
        'puzzle-addict': ['Puzzle Addict', 'Played 100 games'],
        'mind-athlete': ['Mind Athlete', 'Earned 10,000 points'],
    }[id];
    if (site) return { label: site[0], line: site[1], game: null };
    throw new Error(`Unknown achievement id: ${id}`);
}

function badgeFile(id, game) {
    const original = join(ONEDRIVE_BADGES, game || 'site', `${id}.png`);
    return existsSync(original) ? original : join(here, '../src/assets/images/achievements', `${id}.png`);
}

const dataUri = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const logo = dataUri(join(here, '../src/assets/images/logo-header.png'));

// Gold confetti, fixed positions (a seeded walk), so every post looks the same apart from its content.
const confetti = (() => {
    let s = 7, out = '';
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 46; i++) {
        const x = r() * 1080, y = r() * 760, w = 8 + r() * 14, rot = r() * 180;
        const col = ['#FFC22E', '#FFE08A', '#F28C38', '#B9B2FF'][Math.floor(r() * 4)];
        out += `<i style="left:${x}px;top:${y}px;width:${w}px;height:${w * 0.45}px;background:${col};transform:rotate(${rot}deg);opacity:${0.45 + r() * 0.5}"></i>`;
    }
    return out;
})();

function html({ id, name, guest }) {
    const { label, line, game } = describe(id);
    const cta = game ? `Play today's ${GAMES[game]} free` : 'Play free every day';
    const url = game ? `dailymindchallenge.com/${game}` : 'dailymindchallenge.com';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: 1080px; height: 1350px; overflow: hidden; position: relative; color: #fff; text-align: center;
           font-family: 'Avenir Next', 'Helvetica Neue', Arial, sans-serif;
           background: radial-gradient(circle at 50% 36%, #4A3FA0 0%, #2B2363 38%, #15112F 100%); }
    .confetti i { position: absolute; border-radius: 3px; }
    .brand { position: absolute; top: 48px; left: 0; right: 0; display: flex; justify-content: center; align-items: center;
             gap: 16px; font-size: 32px; font-weight: 700; opacity: .95; }
    .brand img { width: 60px; height: 60px; background: #fff; border-radius: 15px; padding: 5px; }
    .kicker { position: absolute; top: 150px; left: 0; right: 0; font-size: 38px; font-weight: 800; letter-spacing: 7px; color: #FFC22E; }
    .glow { position: absolute; top: 200px; left: 240px; width: 600px; height: 600px; border-radius: 50%;
            background: radial-gradient(circle, rgba(255,194,46,.55) 0%, rgba(255,194,46,.12) 45%, rgba(255,194,46,0) 70%); }
    .badge { position: absolute; top: 215px; left: 270px; width: 540px; height: 540px; object-fit: contain;
             filter: drop-shadow(0 18px 30px rgba(0,0,0,.45)); }
    .who { position: absolute; top: 770px; bottom: 150px; left: 40px; right: 40px; display: flex; flex-direction: column;
           justify-content: center; align-items: center; }
    .fit { white-space: nowrap; max-width: 1000px; }
    .name { font-size: 80px; font-weight: 800; line-height: 1.1; }
    .pill { display: inline-block; margin-top: 16px; padding: 8px 26px; border-radius: 999px; font-size: 28px; font-weight: 700;
            background: rgba(255,255,255,.14); border: 2px solid rgba(255,255,255,.35); }
    .earned { margin-top: ${guest ? 18 : 26}px; font-size: 32px; font-weight: 600; opacity: .8; }
    .label { margin-top: 6px; font-size: 64px; font-weight: 800; color: #FFC22E; line-height: 1.1; }
    .line { margin-top: 12px; font-size: 34px; font-weight: 600; opacity: .9; }
    .foot { position: absolute; left: 0; right: 0; bottom: 0; height: 130px; background: #FFC22E; color: #1C1B3A;
            display: flex; flex-direction: column; justify-content: center; }
    .foot b { font-size: 40px; font-weight: 800; } .foot span { font-size: 30px; font-weight: 600; margin-top: 2px; }
    </style></head><body>
    <div class="confetti">${confetti}</div>
    <div class="brand"><img src="${logo}"> Daily Mind Challenge</div>
    <div class="kicker">NEW BADGE UNLOCKED</div>
    <div class="glow"></div>
    <img class="badge" src="${dataUri(badgeFile(id, game))}">
    <div class="who">
      <div class="name fit">${esc(name)}</div>
      ${guest ? '<div class="pill">Guest player</div>' : ''}
      <div class="earned">earned</div>
      <div class="label fit">${esc(label)}</div>
      <div class="line">${esc(line)}</div>
    </div>
    <div class="foot"><b>${esc(cta)} →</b><span>${url} · no download · no sign-up</span></div>
    <script>
      // Shrink any line that is too wide for the post (long screen names, "Word Search Monthly Champion × 12").
      for (const el of document.querySelectorAll('.fit')) {
        let size = parseFloat(getComputedStyle(el).fontSize);
        while (el.scrollWidth > 1000 && size > 30) el.style.fontSize = (size -= 2) + 'px';
      }
    </script>
    </body></html>`;
}

export function caption({ id, name, guest }) {
    const { label, line, game } = describe(id);
    const who = guest ? `${name} (a Guest player)` : name;
    const link = `${SITE}/${game || ''}?${LINK_TAGS}`;
    const play = game ? `Fancy a go? Today's ${GAMES[game]} is free, no download and no sign-up:` : 'Fancy a go? New free puzzles every day, no download and no sign-up:';
    const what = line[0].toLowerCase() + line.slice(1);
    return `🏆 New badge! ${who} just earned ${label}: ${what}. Congratulations! 🎉\n\n${play}\n${link}`;
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
    const [outDir, ...rest] = process.argv.slice(2);
    const posts = rest[0] === '--list'
        ? JSON.parse(readFileSync(rest[1], 'utf8'))
        : rest.length >= 2 ? [{ id: rest[0], name: rest[1], guest: rest[2] === 'guest' }] : null;
    if (!outDir || !posts) {
        console.error('Usage: node make-badge-post.mjs <output folder> <achievement id> "<screen name>" [guest]\n'
            + '       node make-badge-post.mjs <output folder> --list <posts.json>');
        process.exit(1);
    }
    for (const p of posts) describe(p.id); // fail on a bad id before opening the browser
    mkdirSync(outDir, { recursive: true });
    const browser = await chromium.launch({ channel: 'chrome' });
    const tab = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
    const captions = [];
    for (const p of posts) {
        const file = `badge-${p.id}-${slug(p.name)}.png`;
        await tab.setContent(html(p), { waitUntil: 'load' });
        await tab.screenshot({ path: join(outDir, file) });
        captions.push(`## ${file}\n\n${caption(p)}\n`);
        console.log(`${file}\n${caption(p)}\n`);
    }
    writeFileSync(join(outDir, 'captions.md'), captions.join('\n'), { flag: 'a' });
    await browser.close();
}
