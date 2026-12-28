// Interim art for Skyglow and Underpaint, until their logos are made in ChatGPT: the square and home
// tiles and Skyglow's share image, drawn from code. Run again after a change: node tools/make-interim-tiles.mjs
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { FIGURES } from '../src/js/games/skyglow/skyglow-figures.js';

const images = fileURLToPath(new URL('../src/assets/images/', import.meta.url));
const word = (text, fill, y) => `<text x="200" y="${y}" text-anchor="middle" font-family="Arial Rounded MT Bold" font-size="${text.length > 8 ? 46 : 60}" fill="${fill}" stroke="#fff" stroke-width="16" stroke-linejoin="round" paint-order="stroke" style="filter: drop-shadow(0 5px 0 ${fill}55)">${text}</text>`;
const star = ([x, y], r, c) => `<path transform="translate(${x} ${y}) scale(${r / 44}) translate(-50 -52)" d="${FIGURES.star[0]}" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/>`;
const skyglow = `
    <rect x="70" y="14" width="260" height="222" rx="34" fill="#1B2160" stroke="#fff" stroke-width="8" style="filter: drop-shadow(0 6px 8px #1B216066)"/>
    <path d="M78 190Q140 110 210 150T322 80V200Q322 228 294 228H106Q78 228 78 200Z" fill="#2A3187"/>
    ${[[100, 50], [150, 36], [300, 50], [310, 150], [96, 130], [240, 40], [130, 200]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#C9CFFF"/>`).join('')}
    <path d="M118 88L182 62L226 128L290 100" fill="none" stroke="#FFC22E" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>
    ${star([118, 88], 23, '#FFC22E')}${star([182, 62], 23, '#FFC22E')}${star([226, 128], 27, '#FFC22E')}${star([290, 100], 23, '#FFC22E')}
    ${star([150, 158], 15, '#4FD8C4')}${star([276, 172], 15, '#FF7D6B')}
    ${word('SKYGLOW', '#3F2C9E', 274)}`;
const underpaint = `
    <rect x="70" y="14" width="260" height="214" rx="22" fill="#3A2415" stroke="#fff" stroke-width="8" style="filter: drop-shadow(0 6px 8px #3A241555)"/>
    <clipPath id="c"><rect x="84" y="28" width="232" height="186" rx="10"/></clipPath>
    <g clip-path="url(#c)"><rect x="84" y="28" width="232" height="186" fill="#D9D5CD"/><circle cx="262" cy="74" r="24" fill="#BDB8AE"/><path d="M84 170Q150 110 220 150T316 130V214H84Z" fill="#A9A49A"/><path d="M84 192Q170 160 316 190V214H84Z" fill="#8F8A80"/>
        <path d="M84 28H214Q176 90 206 130Q160 150 178 214H84Z" fill="#8FD0EE"/><path d="M84 170Q140 122 186 138Q168 168 178 214H84Z" fill="#6DB24A"/><path d="M84 192Q130 176 172 178L178 214H84Z" fill="#3F8F3B"/><circle cx="136" cy="72" r="24" fill="#FFC22E"/></g>
    <g transform="translate(236 40) scale(1.25)"><path d="M84 10L92 18L54 62L42 50Z" fill="#F2A33C" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M42 50L54 62Q50 84 14 88Q28 78 26 66Q30 50 42 50Z" fill="#C4501F" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></g>
    ${word('UNDERPAINT', '#9A3A12', 268)}`;
const svg = (art, w, h, view) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}">${art}</svg>`;

const browser = await chromium.launch({ channel: 'chrome' });
async function shot(file, width, height, html) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<body style="margin:0;background:#fff">${html}`);
    await page.screenshot({ path: images + file });
    await page.close();
}
// The game keeps its id, so its tiles keep the file names the pages build from it.
await shot('home-tile-connections.png', 400, 320, svg(skyglow, 400, 320, '20 0 360 288'));
await shot('tile-connections.png', 400, 400, svg(skyglow, 400, 400, '20 -36 360 360'));
await shot('home-tile-underpaint.png', 400, 320, svg(underpaint, 400, 320, '20 0 360 288'));
await shot('fb-share-skyglow.png', 1200, 630, `
    <div style="position:relative;width:1200px;height:630px;background:linear-gradient(#6153CC,#34297F);color:#fff;font-family:'Avenir Next'">
        <div style="position:absolute;left:56px;top:55px;width:561px;height:521px;border-radius:44px;background:#fff;display:grid;place-items:center;box-shadow:0 12px 30px #0005">${svg(skyglow, 540, 432, '20 0 360 288')}</div>
        <div style="position:absolute;left:668px;top:112px;width:490px"><div style="font-size:25px;opacity:.85">FREE DAILY PUZZLE</div>
            <div style="font:54px/66px 'Arial Rounded MT Bold';margin:14px 0">Join the words. Light up the sky.</div>
            <div style="font-size:27px;font-weight:600;line-height:40px;opacity:.9">A new sky every day. Play free in your browser, no download.</div></div>
        <div style="position:absolute;left:668px;top:492px;background:#fff;color:#34297F;border-radius:40px;padding:18px 30px;font-size:25px;font-weight:600">dailymindchallenge.com/skyglow</div>
    </div>`);
await browser.close();
