// Places 16 words on a 4x4 sky: every group is a line of four neighbouring stars (diagonals count)
// and no two lines cross. Pure logic, no DOM: used by the page, tools/skyglow-dailies.mjs and the tests.
// The sky depends only on the words, so everyone sees the same one.

const CELLS = 16;
const rowCol = (cell) => [cell >> 2, cell % 4];

/** Stars next to each other, also diagonally. */
export function areNeighbours(a, b) {
    const [r1, c1] = rowCol(a);
    const [r2, c2] = rowCol(b);
    return a !== b && Math.abs(r1 - r2) < 2 && Math.abs(c1 - c2) < 2;
}

/** Two steps between neighbours only cross when they are the two diagonals of one square. */
export function stepsCross(a, b, c, d) {
    const [[r1, c1], [r2, c2], [r3, c3], [r4, c4]] = [a, b, c, d].map(rowCol);
    return r1 !== r2 && c1 !== c2 && r3 !== r4 && c3 !== c4 && r1 + r2 === r3 + r4 && c1 + c2 === c3 + c4;
}

const linesCross = (p, q) => p.some((cell, i) => i && q.some((other, j) => j && stepsCross(p[i - 1], cell, q[j - 1], other)));

// Every possible line of four stars, by the set of stars it uses ("0,1,4,5" -> its lines).
const LINES = new Map();
(function extend(line) {
    if (line.length === 4) {
        if (line[0] > line[3] || stepsCross(...line)) return;
        const key = [...line].sort((a, b) => a - b).join();
        if (!LINES.has(key)) LINES.set(key, []);
        LINES.get(key).push(line);
        return;
    }
    for (let cell = 0; cell < CELLS; cell++) {
        if (!line.includes(cell) && (!line.length || areNeighbours(line[line.length - 1], cell))) extend([...line, cell]);
    }
}([]));
const SETS = [...LINES.keys()].map((key) => key.split(',').map(Number));

/** A repeatable random number generator (mulberry32) from a text. */
function randomFrom(text) {
    let seed = 2166136261;
    for (const ch of text) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619);
    return () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffled(items, random) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/** Fills the sky with four lines that never cross, or null when this attempt takes too long. */
function fourLines(random) {
    const lines = [];
    let steps = 0;
    const fill = (used) => {
        if (lines.length === 4) return true;
        if (steps++ > 3000) return false;
        let first = 0;
        while (used.has(first)) first++;
        const free = SETS.filter((set) => set.includes(first) && !set.some((cell) => used.has(cell)));
        for (const set of shuffled(free, random)) {
            for (const line of shuffled(LINES.get(set.join()), random)) {
                if (lines.some((other) => linesCross(line, other))) continue;
                lines.push(line);
                if (fill(new Set([...used, ...set]))) return true;
                lines.pop();
            }
        }
        return false;
    };
    return fill(new Set()) ? lines : null;
}

/**
 * `groups`: 4 groups of 4 words. Returns `{ stars, lines }`: `stars[cell]` = { word, group },
 * `lines[group]` = the group's 4 cells in drawing order.
 */
export function makeSky(groups) {
    const random = randomFrom(groups.flatMap((g) => g.words).join('|').toUpperCase());
    let placed = null;
    while (!placed) placed = fourLines(random);
    const lines = shuffled(placed, random);
    const stars = Array(CELLS);
    groups.forEach((g, group) => shuffled(g.words, random).forEach((word, i) => {
        stars[lines[group][i]] = { word: word.toUpperCase(), group };
    }));
    return { stars, lines };
}

/** How many different answers a sky has. `fits[cell]` = every group that star's word belongs to. */
export function countAnswers(fits) {
    const usable = [0, 1, 2, 3].map((g) => SETS.filter((set) => set.every((cell) => fits[cell].includes(g))));
    const answers = new Set();
    const search = (group, used, lines, key) => {
        if (group === 4) { answers.add(key); return; }
        for (const set of usable[group]) {
            if (set.some((cell) => used.has(cell))) continue;
            for (const line of LINES.get(set.join())) {
                if (!lines.some((other) => linesCross(line, other))) search(group + 1, new Set([...used, ...set]), [...lines, line], `${key}|${set}`);
            }
        }
    };
    search(0, new Set(), [], '');
    return answers.size;
}
