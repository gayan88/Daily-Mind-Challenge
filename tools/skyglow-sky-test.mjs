// Skyglow's sky maker (src/js/games/skyglow/skyglow-sky.js) and drawings: no emulators needed.
//   node tools/skyglow-sky-test.mjs
import { areNeighbours, countAnswers, makeSky, stepsCross } from '../src/js/games/skyglow/skyglow-sky.js';
import { FIGURES, figuresFor } from '../src/js/games/skyglow/skyglow-figures.js';

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const sample = (n) => [0, 1, 2, 3].map((g) => ({ name: `Group ${g}`, words: [0, 1, 2, 3].map((w) => `W${n}-${g}${w}`) }));

check(areNeighbours(0, 5) && areNeighbours(0, 1) && !areNeighbours(3, 4) && !areNeighbours(0, 2) && !areNeighbours(5, 5), 'neighbours: also diagonal, never around the edge');
check(stepsCross(0, 5, 1, 4) && !stepsCross(0, 1, 4, 5) && !stepsCross(0, 5, 2, 7), 'only the two diagonals of one square cross');

let good = 0;
let slowest = 0;
const RUNS = 2000;
for (let n = 0; n < RUNS; n++) {
    const groups = sample(n);
    const t = performance.now();
    const { stars, lines } = makeSky(groups);
    slowest = Math.max(slowest, performance.now() - t);
    const all = lines.flat();
    const steps = lines.map((l) => l.slice(1).map((c, i) => [l[i], c]));
    const connected = steps.flat().every(([a, b]) => areNeighbours(a, b));
    const flat = steps.flat();
    const crossing = flat.some(([a, b], i) => flat.slice(i + 1).some(([c, d]) => stepsCross(a, b, c, d)));
    const right = lines.every((l, g) => l.every((c) => stars[c].group === g && groups[g].words.includes(stars[c].word)));
    if (new Set(all).size === 16 && connected && !crossing && right && countAnswers(stars.map((s) => [s.group])) === 1) good++;
}
check(good === RUNS, `${good} of ${RUNS} skies: 16 stars, neighbours only, no crossing, one answer`);
check(slowest < 250, `slowest sky took ${slowest.toFixed(1)} ms`);
check(JSON.stringify(makeSky(sample(1))) === JSON.stringify(makeSky(sample(1))), 'the same words give everyone the same sky');

for (const [id, [path, places]] of Object.entries(FIGURES)) {
    if (!path || places.length !== 4 || places.flat().some((v) => v < 0 || v > 100)) check(false, `drawing ${id} has a path and four places`);
}
const names = (list) => figuresFor(list.map((name) => ({ name })));
check(!names(["Words that can follow 'side'", 'Strings', 'a street', 'x']).some((f) => ['hat', 'ring', 'tree'].includes(f)), 'a drawing is not picked from the middle of a word');
check(names(['Types of fruit', 'Garden flowers', 'Things with keys', 'Birds']).join() === 'apple,flower,key,bird', 'drawings follow the group names');
check(new Set(names(['Category', 'Category', 'Category', 'Category'])).size === 4, 'four different drawings, also without a match');
check(new Set(names(['Fruits', 'Types of fruit', 'Words after "berry"', 'Fruits'])).size === 4, 'four different drawings when names repeat');
check(figuresFor([{ name: 'Fruit', figure: 'boat' }, { name: 'Birds' }, { name: 'x' }, { name: 'y' }])[0] === 'boat', 'a puzzle can choose its own drawing');
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
