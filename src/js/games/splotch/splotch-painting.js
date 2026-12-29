// The painting of a Splotch week: grey at first, one part per word turns to colour. No Firestore here.
//
// A part is `{ shape, at: [x, y] }` in percent of the square painting. `shape` holds polygons and circles, separated by
// ";": "10,20 30,20 20,40; c 50,50,8". Only numbers are read from it, so it can't bring in markup.
import { escapeHtml } from '../../utils/helpers.js';

export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SPARKS = ['#FFD23F', '#fff', '#FF8A5C'];
let boards = 0; // makes the mask ids of two paintings on one page different

/** "2027-01-13" -> the Monday of its week, "2027-01-11". */
export function mondayOf(dateString) {
    const [y, m, d] = dateString.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
}

/** The seven dates of the week that starts on `monday`. */
export function datesOfWeek(monday) {
    const start = Date.parse(`${monday}T00:00:00Z`);
    return WEEK_DAYS.map((_, i) => new Date(start + i * 86400000).toISOString().slice(0, 10));
}

const numbers = (text) => (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

/** [{ circle: [x, y, r] } | { points: [[x, y], ...] }] of a part's shape. */
export function parseShape(shape) {
    return String(shape ?? '').split(';').map((piece) => piece.trim()).filter(Boolean).map((piece) => {
        const n = numbers(piece);
        if (piece.startsWith('c')) return { circle: n.slice(0, 3) };
        return { points: Array.from({ length: Math.floor(n.length / 2) }, (_, i) => [n[i * 2], n[i * 2 + 1]]) };
    }).filter(({ circle, points }) => (circle ? circle.length === 3 : points.length > 2));
}

function shapeSvg(shape) {
    return parseShape(shape).map(({ circle, points }) => (circle
        ? `<circle cx="${circle[0]}" cy="${circle[1]}" r="${circle[2]}"/>`
        : `<polygon points="${points.map((p) => p.join(',')).join(' ')}"/>`)).join('');
}

export const paintingSrc = (file) => `/assets/paintings/${encodeURIComponent(file)}`;

/**
 * The painting as HTML. `scene` = { file, title, parts: [{ shape, at, painted }] }; when every part of `count` is
 * painted the whole painting is in colour. Use paintPart() and glowPart() on the element afterwards.
 */
export function paintingHtml({ file, title, parts }, count = parts.length) {
    const id = `sp${++boards}`;
    const src = paintingSrc(file);
    const painted = parts.filter((p) => p.painted).length;
    const full = painted >= count;
    const image = `href="${src}" width="100" height="100"`;
    return `
        <div class="sp-painting" data-count="${count}" role="img" aria-label="${escapeHtml(full ? title : `${title}. ${painted} of ${count} parts are in colour, the rest is grey.`)}">
            <img src="${src}" alt="" class="sp-grey">
            <svg viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                    <filter id="${id}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.7"/></filter>
                    <filter id="${id}-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
                    ${parts.map((p, i) => `<mask id="${id}-${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><g fill="#fff" filter="url(#${id}-soft)">${shapeSvg(p.shape)}</g></mask>`).join('')}
                </defs>
                ${parts.map((p, i) => `<image class="sp-colour${p.painted ? ' sp-on' : ''}" data-part="${i}" ${image} mask="url(#${id}-${i})"/>`).join('')}
                <image class="sp-colour${full ? ' sp-on' : ''}" data-all ${image}/>
                ${parts.map((p, i) => `<circle class="sp-glow" data-glow="${i}" cx="${Number(p.at?.[0]) || 50}" cy="${Number(p.at?.[1]) || 50}" r="13" fill="#FFB45A" filter="url(#${id}-glow)"/>`).join('')}
                <g data-sparks></g>
            </svg>
        </div>`;
}

/** Lets the painting glow where part `index` is (a hint). */
export function glowPart(root, index) {
    root.querySelector(`[data-glow="${index}"]`)?.classList.add('sp-on');
}

/** Turns part `index` to colour, with a small splash; the whole painting when it was the last part. */
export function paintPart(root, index) {
    const painting = root.querySelector('.sp-painting');
    painting.querySelectorAll('.sp-glow').forEach((el) => el.classList.remove('sp-on'));
    painting.querySelector(`[data-part="${index}"]`).classList.add('sp-on', 'sp-fresh');
    const full = painting.querySelectorAll('[data-part].sp-on').length >= Number(painting.dataset.count);
    if (full) painting.querySelector('[data-all]').classList.add('sp-on', 'sp-fresh');
    const glow = painting.querySelector(`[data-glow="${index}"]`);
    painting.querySelector('[data-sparks]').innerHTML = Array.from({ length: full ? 46 : 22 }, (_, i) => {
        const reach = 8 + (i % 5) * (full ? 11 : 5);
        return `<circle class="sp-spark" cx="${glow.getAttribute('cx')}" cy="${glow.getAttribute('cy')}" r="${0.6 + (i % 3) * 0.35}" fill="${SPARKS[i % 3]}" style="--x:${(Math.cos(i * 2.4) * reach).toFixed(1)}px;--y:${(Math.sin(i * 2.4) * reach).toFixed(1)}px"/>`;
    }).join('');
    return full;
}
