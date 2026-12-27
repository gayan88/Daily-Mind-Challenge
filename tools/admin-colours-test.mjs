// Admin and Stats in the site's warm colours (body.admin-page), in system Chrome and WebKit against the
// local emulators: every section opened, text readable, no old colours left, and nothing moves compared
// with the page without the class. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/pounce-emulator-seed.mjs && node tools/admin-colours-test.mjs <screenshot-dir>"
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const site = 'http://127.0.0.1:5002';
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const enc = (v) => (v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v });
const put = async (path, data, mask = '') => {
    const res = await fetch(`${fsBase}/${path}${mask}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
};
// Sample players over the last days, so Stats has figures to draw.
for (let back = 0; back < 6; back++) {
    const at = new Date(Date.now() - back * 864e5);
    const date = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
    for (const [p, games] of [['Margaret', ['sudoku', 'wordle', 'pounce-classic']], ['Harold', ['quilt', 'sudoku-classic']], [`Visitor ${back}`, ['wordsearch']]]) {
        for (const gameType of games) await put(`gameScores/${p.replace(' ', '')}_${gameType}_${date}`, { userId: p.replace(' ', ''), displayName: p, isGuest: p !== 'Margaret', gameType, scoreDate: date, gameDate: date, score: 100, createdAt: at });
    }
}

async function run(name, launch) {
    const browser = await launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(() => localStorage.setItem('dmc_cookie_consent', 'rejected'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(e.message); });
    await page.goto(`${site}/about`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#site-footer a');
    const username = `a${name}${Date.now() % 1e8}`;
    const uid = await page.evaluate(async (username) => {
        await (await import('/js/utils/guest-start.js')).startGuestSession();
        const { linkGuestToPassword } = await import('/js/auth/auth.js');
        const { convertGuestToMember } = await import('/js/auth/user-profile.js');
        const linked = await linkGuestToPassword(username, 'Passw0rd1', '');
        await convertGuestToMember(linked.user.uid, { usernameLower: username, displayName: 'Admin', email: null, authEmail: linked.authEmail });
        return linked.user.uid;
    }, username);
    await put(`registeredUsers/${uid}`, { isAdmin: true }, '?updateMask.fieldPaths=isAdmin');

    for (const id of ['admin', 'stats']) {
        await page.goto(`${site}/${id}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector(id === 'admin' ? '#pounce-admin-root #pa-daily-generate-btn' : '#marketing-content .stats-table', { state: 'attached', timeout: 25000 });
        await page.waitForFunction(() => ![...document.querySelectorAll('.content .loading-text')].some((e) => e.checkVisibility()), null, { timeout: 10000 }).catch(() => {});
        await page.addStyleTag({ content: '*{transition:none!important}' });
        await page.evaluate(() => document.querySelectorAll('.admin-section, .admin-subsection').forEach((e) => e.classList.add('open')));
        await page.waitForTimeout(1500);
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 900 });
            const r = await page.evaluate(() => {
                const all = [...document.querySelectorAll('.content, .content *')].filter((e) => e.checkVisibility());
                const boxes = () => all.map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 10)).join(); });
                const now = boxes();
                document.body.classList.remove('admin-page');
                const before = boxes();
                document.body.classList.add('admin-page');
                const rgb = (c) => c.match(/[\d.]+/g).map(Number);
                const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
                const low = new Set(), old = new Set();
                for (const e of all) {
                    const s = getComputedStyle(e);
                    for (const c of [s.backgroundColor, s.borderTopColor, s.color]) if (['rgb(249, 248, 252)', 'rgb(224, 223, 240)', 'rgb(136, 135, 128)', 'rgb(251, 250, 254)'].includes(c)) old.add(e.className || e.tagName);
                    if (e.closest('svg, :disabled') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
                    let p = e, bg = [255, 255, 255];
                    for (; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c[3] !== 0) { bg = c; break; } }
                    const [a, b] = [lum(rgb(s.color)), lum(bg)].sort((x, y) => y - x);
                    const ratio = (a + 0.05) / (b + 0.05);
                    if (ratio < 4.5) low.add(`${e.className || e.tagName} ${s.color} ${ratio.toFixed(1)}`);
                }
                return { n: all.length, moved: now.filter((b, i) => b !== before[i]).length, low: [...low].join(', '), old: [...old].join(', '), bg: getComputedStyle(document.body).backgroundColor };
            });
            check(r.n > 60 && r.moved === 0, `${name} ${id} ${width}: nothing moved (${r.moved} of ${r.n} parts)`);
            check(!r.low, `${name} ${id} ${width}: text is readable ${r.low}`);
            check(!r.old && r.bg === 'rgb(251, 247, 239)', `${name} ${id} ${width}: no old colours ${r.old}`);
            if (id === 'admin') await page.evaluate(() => document.querySelectorAll('.admin-section').forEach((e, i) => e.classList.toggle('open', i === 1)));
            await page.screenshot({ path: `${out}/ac-${name}-${id}-${width}.png`, fullPage: true });
            await page.evaluate(() => document.querySelectorAll('.admin-section').forEach((e) => e.classList.add('open')));
        }
        await page.setViewportSize({ width: 1280, height: 900 });
    }
    check(errors.length === 0, `${name}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await browser.close();
}
await Promise.all([run('chrome', () => chromium.launch({ channel: 'chrome' })), run('webkit', () => webkit.launch())]);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
