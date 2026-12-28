// Interim home tile for the "Soon" card of Wordle's successor, until its name is final and its logo is made
// in ChatGPT. Run again after a change: node tools/make-interim-tiles.mjs
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const images = fileURLToPath(new URL('../src/assets/images/', import.meta.url));
const word = (text, fill, y) => `<text x="200" y="${y}" text-anchor="middle" font-family="Arial Rounded MT Bold" font-size="${text.length > 8 ? 46 : 60}" fill="${fill}" stroke="#fff" stroke-width="16" stroke-linejoin="round" paint-order="stroke" style="filter: drop-shadow(0 5px 0 ${fill}55)">${text}</text>`;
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
await shot('home-tile-underpaint.png', 400, 320, svg(underpaint, 400, 320, '20 0 360 288'));
await browser.close();
