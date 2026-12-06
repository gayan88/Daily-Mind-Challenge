// Waypoint solver test (ticket T-102, session WP-02). No emulators or browser needed.
//   1. countSolutions() agrees with a brute-force count on 300 random 4x4 / 5x5 boards (with walls).
//   2. checkLine() rules and messages.
//   3. Speed: 8x8 Hard boards (walls, pins removed while still unique, like the generator will do)
//      each check in under 200 ms.
//   node tools/waypoint-solver-test.mjs [seed=1]
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const solverPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/games/waypoint/waypoint-solver.js');
const { countSolutions, isUnique, checkLine, buildGrid, boardProblem } = await import(pathToFileURL(solverPath).href);

let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    if (!cond || !msg.startsWith('·')) console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};

// Seeded random (mulberry32), so a failure can be replayed with the same seed.
let seed = Number(process.argv[2] || 1) >>> 0;
const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randInt = (n) => Math.floor(rand() * n);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** A random path through every cell (random start, fewest-onward-moves first, backtracking). */
function randomPath(size) {
    const n = size * size;
    const nbrs = (i) => {
        const x = i % size, y = (i - x) / size, out = [];
        if (y > 0) out.push(i - size);
        if (x < size - 1) out.push(i + 1);
        if (y < size - 1) out.push(i + size);
        if (x > 0) out.push(i - 1);
        return out;
    };
    for (;;) {
        const used = new Uint8Array(n);
        const path = [randInt(n)];
        used[path[0]] = 1;
        let budget = 20000;
        const go = () => {
            if (path.length === n) return true;
            if (--budget < 0) return false;
            const head = path[path.length - 1];
            const options = shuffle(nbrs(head).filter((j) => !used[j]))
                .map((j) => [j, nbrs(j).filter((k) => !used[k]).length])
                .sort((a, b) => a[1] - b[1]);
            for (const [j] of options) {
                used[j] = 1; path.push(j);
                if (go()) return true;
                path.pop(); used[j] = 0;
            }
            return false;
        };
        if (go()) return path;
    }
}

/** Board from a path: pins on the start, the end and `extra` random cells in between. */
function boardFromPath(size, path, extra, wallCount, wallsMayCut) {
    const n = path.length;
    const positions = new Set([0, n - 1]);
    while (positions.size < Math.min(n, extra + 2)) positions.add(1 + randInt(n - 2));
    const sorted = [...positions].sort((a, b) => a - b);
    const checkpoints = sorted.map((pos, k) => ({ x: path[pos] % size, y: Math.floor(path[pos] / size), n: k + 1 }));
    const used = new Set();
    for (let i = 1; i < n; i++) used.add(`${Math.min(path[i - 1], path[i])},${Math.max(path[i - 1], path[i])}`);
    const walls = [];
    const wallSet = new Set();
    let tries = 0;
    while (walls.length < wallCount && tries++ < 500) {
        const x = randInt(size), y = randInt(size), side = rand() < 0.5 ? 'right' : 'down';
        if ((side === 'right' && x === size - 1) || (side === 'down' && y === size - 1)) continue;
        const a = y * size + x, b = side === 'right' ? a + 1 : a + size;
        const key = `${a},${b}`;
        if (wallSet.has(key) || (!wallsMayCut && used.has(key))) continue;
        wallSet.add(key);
        walls.push({ x, y, side });
    }
    return { size, checkpoints, walls };
}

/** Brute force: every line through every cell from pin 1, kept if checkLine() calls it complete. */
function bruteCount(board) {
    const { n, adj, pinCell } = buildGrid(board);
    const used = new Uint8Array(n);
    const line = [pinCell[1]];
    used[line[0]] = 1;
    let count = 0;
    const go = () => {
        if (line.length === n) { if (checkLine(board, line).complete) count++; return; }
        for (const j of adj[line[line.length - 1]]) {
            if (used[j]) continue;
            used[j] = 1; line.push(j);
            go();
            line.pop(); used[j] = 0;
        }
    };
    go();
    return count;
}

// ---------- 1. Solver vs brute force ----------
let agree = 0, zero = 0, one = 0, many = 0, checkedSolutions = 0;
for (let t = 0; t < 300; t++) {
    const size = t < 150 ? 4 : 5;
    const board = boardFromPath(size, randomPath(size), randInt(size + 2), randInt(5), rand() < 0.3);
    const expected = bruteCount(board);
    const got = countSolutions(board, { limit: Infinity });
    const ok = !got.exhausted && got.count === expected && got.solutions.every((s) => checkLine(board, s).complete);
    checkedSolutions += got.solutions.length;
    if (ok) agree++;
    else check(false, `board ${t} (${size}x${size}): solver ${got.count}${got.exhausted ? ' (exhausted)' : ''}, brute force ${expected} -- ${JSON.stringify(board)}`);
    if (expected === 0) zero++; else if (expected === 1) one++; else many++;
    const capped = countSolutions(board, { limit: 2 });
    if (capped.count !== Math.min(2, expected)) check(false, `board ${t}: limit 2 gave ${capped.count}, expected ${Math.min(2, expected)}`);
    if (isUnique(board) !== (expected === 1)) check(false, `board ${t}: isUnique() wrong`);
}
check(agree === 300, `solver agrees with brute force on ${agree}/300 boards (${zero} with no solution, ${one} unique, ${many} with several; ${checkedSolutions} solutions each pass checkLine)`);

// ---------- 2. checkLine() rules ----------
// 3x3 board, pins 1 at top-left, 2 at the middle, 3 at bottom-right, wall below the top-middle cell.
//   0 1 2
//   3 4 5
//   6 7 8
const small = { size: 3, checkpoints: [{ x: 0, y: 0, n: 1 }, { x: 1, y: 1, n: 2 }, { x: 2, y: 2, n: 3 }], walls: [{ x: 1, y: 0, side: 'down' }] };
const r = (line) => checkLine(small, line);
check(r([]).ok && !r([]).complete && r([]).nextPin === 1, 'empty line is fine, next pin 1');
check(r([1]).error === 'Start the line on 1.', 'must start on 1');
check(r([0, 4]).error === 'Move to a cell next to the end of the line.', 'no diagonal moves');
check(r([0, 1, 4]).error === 'A wall blocks that way.', 'walls block');
check(r([0, 1, 0]).error === 'The line already passes through row 1, column 1.', 'no cell twice');
check(r([0, 3, 6, 7, 8]).error === 'Reach 2 before 3.' && r([0, 3, 6, 7, 8]).at === 4, 'pins in order (with position)');
check(r([0, 3, 4]).ok && r([0, 3, 4]).nextPin === 3, 'passing 2 moves on to 3');
const solved = countSolutions(small, { limit: Infinity });
check(solved.count === bruteCount(small) && solved.solutions.every((s) => checkLine(small, s).complete), `3x3 example: solver and brute force agree (${solved.count} solution(s))`);
check(checkLine(small, [0, 3, 6, 7, 4, 1, 2, 5, 8]).error === 'A wall blocks that way.', 'a full line through a wall is rejected');
const cutCorner = { ...small, walls: [{ x: 1, y: 0, side: 'right' }] };
check(countSolutions(cutCorner).count === 0 && countSolutions(cutCorner).steps === 1, 'a corner cut off by a wall is spotted at once (no solution)');
check(boardProblem({ size: 3, checkpoints: [{ x: 0, y: 0, n: 1 }, { x: 1, y: 1, n: 3 }] }) !== null, 'missing pin number is a board problem');
check(boardProblem({ size: 3, checkpoints: [{ x: 0, y: 0, n: 1 }, { x: 2, y: 2, n: 2 }], walls: [{ x: 2, y: 0, side: 'right' }] }) !== null, 'wall off the edge is a board problem');
check(countSolutions({ size: 2, checkpoints: [] }).error !== null, 'bad board returns an error, not a crash');

// ---------- 3. Speed on 8x8 Hard boards ----------
function minimise(board) {
    // Remove pins (never 1 or the last) one at a time, in random order, while the board stays unique.
    let current = board;
    const middle = shuffle(current.checkpoints.slice(1, -1).map((c) => `${c.x},${c.y}`));
    for (const key of middle) {
        const kept = current.checkpoints.filter((c) => `${c.x},${c.y}` !== key).map((c, k) => ({ ...c, n: k + 1 }));
        const candidate = { ...current, checkpoints: kept };
        if (isUnique(candidate)) current = candidate;
    }
    return current;
}
const times = [];
const pinCounts = [];
for (let t = 0; t < 12; t++) {
    const size = 8;
    const path = randomPath(size);
    const start = boardFromPath(size, path, size * size, 10, false); // a pin on every cell: always unique
    const hard = minimise(start);
    const t0 = performance.now();
    const unique = isUnique(hard);
    times.push(performance.now() - t0);
    pinCounts.push(hard.checkpoints.length);
    check(unique, `· 8x8 board ${t} unique after minimising`);
}
const worst = Math.max(...times);
check(times.length === 12, `${times.length} minimised 8x8 Hard boards made (pins left: ${pinCounts.join(', ')})`);
check(worst < 200, `each checks in under 200 ms (worst ${worst.toFixed(1)} ms, median ${times.sort((a, b) => a - b)[Math.floor(times.length / 2)].toFixed(1)} ms)`);

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
