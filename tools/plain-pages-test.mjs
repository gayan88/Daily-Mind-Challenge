// The plain pages in the revamp look (Settings, About, Privacy Policy, Terms, Cookie Consent, 404), in
// system Chrome and WebKit against the local emulators: readable at every width, and Settings works for a
// guest and a member. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/plain-pages-test.mjs <screenshot-dir>"
import { chromium, webkit } from 'playwright';
import { outdatedPages } from './preload-lines.mjs';

const out = process.argv[2] ?? '.';
const site = 'http://127.0.0.1:5002';
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };

const outdated = outdatedPages();
check(!outdated.length, `the game pages name all their scripts (else: node tools/preload-lines.mjs) ${outdated.join(', ')}`);

async function run(name, launch) {
    const browser = await launch();
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => localStorage.setItem('dmc_cookie_consent', 'rejected'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(e.message); });
    const look = async (id) => {
        for (const width of [1280, 768, 320, 390]) {
            await page.setViewportSize({ width, height: 844 });
            const bad = await page.evaluate(() => {
                const list = [];
                for (const e of document.querySelectorAll('.content *')) {
                    const r = e.getBoundingClientRect();
                    if (!e.checkVisibility() || !r.width) continue;
                    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16) list.push(`text ${e.className || e.tagName}`);
                    if (e.matches('button, input, a.btn') && r.height < 47.5) list.push(`tap ${e.id || e.className} ${r.height}`);
                    if (r.right > innerWidth + 1) list.push(`wide ${e.className || e.tagName}`);
                }
                if (document.documentElement.scrollWidth > innerWidth) list.push('page scrolls sideways');
                if (getComputedStyle(document.body).backgroundColor !== 'rgb(251, 247, 239)') list.push('old background');
                if (document.querySelectorAll('h1').length !== 1) list.push('not one h1');
                return [...new Set(list)].join(', ');
            });
            check(!bad, `${name} ${id}: readable at ${width} px ${bad}`);
            if (width === 1280 || width === 390) await page.screenshot({ path: `${out}/plain-${name}-${id.replace('/', '-')}-${width}.png` });
        }
    };
    const textPages = ['about', 'privacy-policy', 'terms-of-service', 'cookie-consent', 'guides', 'guides/sudoku', 'guides/word-search', 'guides/word-grouping', 'guides/five-letter-words', 'guides/shikaku', 'guides/star-battle', 'guides/one-line-puzzle', 'guides/target-number', 'guides/history-timeline', 'no-such-page'];
    // The header: who is playing (or a Login button), with the menu in the middle on a computer.
    const header = async (id, who) => {
        await page.setViewportSize({ width: 1280, height: 844 });
        await page.waitForSelector(who ? '#user-trigger' : '#header-login-btn', { timeout: 45000 }).catch(() => {});
        const seen = await page.evaluate(() => {
            const nav = document.querySelector('.header-nav').getBoundingClientRect();
            const shown = (s) => !!document.querySelector(s)?.checkVisibility();
            return { off: Math.abs(nav.left + nav.width / 2 - document.documentElement.clientWidth / 2), login: shown('#header-login-btn'),
                name: shown('#user-trigger') ? document.querySelector('#user-trigger .user-name-text').textContent : '', guest: shown('#user-trigger .user-guest-badge') };
        });
        check(seen.off <= 1 && seen.login === !who && (who === 'guest' ? seen.guest && !!seen.name : seen.name === (who || '') && !seen.guest), `${name} ${id}: header for ${who || 'a visitor'} ${JSON.stringify(seen)}`);
    };
    for (const id of textPages) {
        const res = await page.goto(`${site}/${id}`, { waitUntil: 'domcontentloaded' });
        check(res.status() === (id === 'no-such-page' ? 404 : 200), `${name} ${id}: status ${res.status()}`);
        await page.waitForSelector('#site-footer a');
        await look(id);
        await header(id, '');
    }
    check(await page.$$eval('.notfound-actions a', (e) => e.map((a) => a.getAttribute('href')).join()) === '/,/#all-games', `${name} 404: links to the picture and all games`);
    for (const [id, back] of [['no-such-page', '/'], ['guides/sudoku', '/guides/sudoku']]) {
        await page.goto(`${site}/${id}`, { waitUntil: 'domcontentloaded' });
        await page.click('#header-login-btn');
        await page.waitForURL((u) => u.pathname === '/' && u.searchParams.get('redirect') === back, { timeout: 15000 }).catch(() => {});
        check(new URL(page.url()).searchParams.get('redirect') === back, `${name} ${id}: Login comes back to ${back}`);
    }

    await page.evaluate(async () => { await (await import('/js/utils/guest-start.js')).startGuestSession(); });
    await page.goto(`${site}/settings`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('a.btn[href="/?save=1"]', { timeout: 45000 });
    check(!await page.$('#display-name-input'), `${name} settings: a guest gets the way to save their progress`);
    await look('settings-guest');

    await page.goto(`${site}/guides/sudoku`, { waitUntil: 'domcontentloaded' });
    await header('guides/sudoku', 'guest');

    const username = `p${name}${Date.now() % 1e8}`;
    await page.evaluate(async (username) => {
        const { linkGuestToPassword } = await import('/js/auth/auth.js');
        const { convertGuestToMember } = await import('/js/auth/user-profile.js');
        const linked = await linkGuestToPassword(username, 'Passw0rd1', '');
        await convertGuestToMember(linked.user.uid, { usernameLower: username, displayName: 'Margaret', email: null, authEmail: linked.authEmail });
    }, username);
    const open = async () => {
        await page.goto(`${site}/settings`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.getElementById('display-name-input')?.value, null, { timeout: 45000 });
    };
    const toast = (text) => page.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 15000 }).then(() => true, () => false);
    await open();
    await look('settings');
    await page.fill('#display-name-input', 'Maggie');
    await page.click('#save-account-btn');
    check(await toast('Account updated'), `${name} settings: saving says so`);
    await open();
    check(await page.inputValue('#display-name-input') === 'Maggie', `${name} settings: the new name is kept`);
    for (const id of textPages) {
        await page.goto(`${site}/${id}`, { waitUntil: 'domcontentloaded' });
        await header(id, 'Maggie');
    }
    await open();
    await page.fill('#new-password-input', 'short');
    await page.click('#change-password-btn');
    check(await toast('Password needs at least 8'), `${name} settings: a weak password is refused`);
    await page.fill('#new-password-input', 'NewPassw0rd');
    await page.click('#change-password-btn');
    check(await toast('Password changed'), `${name} settings: the password changes`);
    check(errors.length === 0, `${name}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await browser.close();
}
// The files themselves: every ad box starts empty and hidden, so nobody sees an unused one (utils/ads.js).
for (const id of ['', 'sudoku', 'wordsearch', 'skyglow', 'quilt', 'pounce', 'waypoint', 'tally', 'bygone', 'splotch']) {
    const res = await fetch(`${site}/${id}`);
    if (id === 'splotch' && res.status === 404) continue; // live before 11 January 2027
    const html = await res.text();
    const boxes = html.match(/<div class="ad-space"[^>]*>[^<]*<\/div>/g) ?? [];
    check(boxes.length >= 2 && boxes.every((b) => / hidden><\/div>$/.test(b)) && !/<div class="ad-block"(?![^>]* hidden>)/.test(html) && !/Ad Space/i.test(html), `${id || 'home'}: ${boxes.length} ad boxes start empty and hidden`);
}
await Promise.all([run('chrome', () => chromium.launch({ channel: 'chrome' })), run('webkit', () => webkit.launch())]);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
