// "Yesterday's picture" posts for the January 2027 plan (docs/marketing-campaigns/january-2027.md): the finished daily
// picture with its name, 1080×1350 (Facebook, Instagram) and 1000×1500 (Pinterest). Never post a picture before its
// own day is over.
//
//   node tools/make-picture-posts.mjs "<daily-pictures folder>" "<output folder>" 1 2 3 ...
//
// The numbers are rows of tools/daily-pictures.json (number 1 = 1 January 2027). Needs Playwright and the system Chrome.
import { chromium } from 'playwright';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [inDir, outDir, ...numbers] = process.argv.slice(2);
if (!numbers.length) { console.error('Usage: node tools/make-picture-posts.mjs <pictures> <output> 1 2 3'); process.exit(1); }
mkdirSync(outDir, { recursive: true });
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(readFileSync(join(root, 'tools/daily-pictures.json'), 'utf8'));
const data = (p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
const html = (title, picture, size) => `<!DOCTYPE html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}
    body{width:100vw;height:100vh;font-family:'Avenir Next',Arial,sans-serif;color:#1C1B3A;background:linear-gradient(160deg,#6A5BD0,#352B86);display:flex;flex-direction:column;padding:44px 44px 36px}
    .card{background:#fff;border-radius:36px;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;padding:24px 30px;text-align:center}
    .card>img{width:${size}px;height:${size}px;border-radius:24px} .small{font-size:32px;font-weight:700;color:#5A4BBF} h1{font-size:54px;line-height:1.12;font-weight:800}
    .foot{display:flex;align-items:center;gap:22px;margin-top:28px;color:#fff;font-size:36px;font-weight:700} .foot small{display:block;font-size:27px;font-weight:600;opacity:.92} .foot img{height:104px;background:#fff;border-radius:18px;padding:6px 10px}
    </style><div class="card"><div><div class="small">A picture from our puzzles</div><h1>${title}</h1></div><img src="${picture}"></div>
    <div class="foot"><img src="${data(join(root, 'src/assets/images/logo-header.png'))}"><div>dailymindchallenge.com<small>Solve 4 puzzles, reveal today's picture</small></div></div>`;
const browser = await chromium.launch({ channel: 'chrome' });
for (const n of numbers.map(Number)) {
    const name = readdirSync(inDir).find((f) => f.startsWith(`${String(n).padStart(2, '0')}-`));
    const { title } = list.find((p) => p.number === n);
    await Promise.all([['', 1080, 1350, 920], ['-pinterest', 1000, 1500, 850]].map(async ([suffix, width, height, size]) => {
        const p = await browser.newPage({ viewport: { width, height } });
        await p.setContent(html(title, data(join(inDir, name)), size), { waitUntil: 'load' });
        await p.screenshot({ path: join(outDir, name.replace('.png', `${suffix}.jpg`)), type: 'jpeg', quality: 92 });
        await p.close();
    }));
    console.log(`${name}: ${title}`);
}
await browser.close();
