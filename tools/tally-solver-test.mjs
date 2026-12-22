// Tally solver test (ticket T-102, session TA-03). No emulators or browser needed.
// The solver's fewest-joins answer and its count of shortest ways must match a plain brute force
// (no memory, no shortcuts) on random small boards; the join rules (neighbours across gaps, − and ÷
// bigger first, no 0, exact ÷) and replay() are checked on hand-made cases.
//   node tools/tally-solver-test.mjs [boards=300] [seed=1]
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/games/tally');
const S = await import(pathToFileURL(join(dir, 'tally-solver.js')).href);
const { mulberry32 } = await import(pathToFileURL(join(dir, '../../utils/helpers.js')).href);

const BOARDS = Number(process.argv[2] || 300);
const rand = mulberry32(Number(process.argv[3] || 1));
let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    if (!cond || process.env.VERBOSE) console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
    return cond;
};
const say = (cond, msg) => { check(cond, msg); if (cond) console.log(`PASS ${msg}`); };

// ---------- Join rules ----------
say(S.joinValue(3, 8, '−') === 5 && S.joinValue(8, 3, '−') === 5, '− takes the bigger number first');
say(S.joinValue(4, 12, '÷') === 3 && S.joinValue(12, 4, '÷') === 3, '÷ takes the bigger number first');
say(S.joinValue(5, 5, '−') === null && S.joinProblem(5, 5, '−') === 'That would make 0.', 'a join making 0 is refused');
say(S.joinValue(7, 3, '÷') === null && /divide exactly/.test(S.joinProblem(7, 3, '÷')), 'an inexact ÷ is refused');
say(S.joinValue(6, 7, '×') === 42 && S.joinValue(6, 7, '+') === 13, '+ and × as written');

// 3×3:  1 2 3 / 4 5 6 / 7 8 9, then empty the centre.
const grid = [1, 2, 3, 4, 5, 6, 7, 8, 9];
say(JSON.stringify(S.neighboursOf(grid, 3, 4).sort()) === '[1,3,5,7]', 'centre has four neighbours');
say(JSON.stringify(S.neighboursOf(grid, 3, 0).sort()) === '[1,3]', 'corner has two neighbours');
const gap = grid.slice(); gap[4] = null;
say(S.isNeighbour(gap, 3, 1, 7) && S.isNeighbour(gap, 3, 3, 5), 'an empty cell doesn’t block: tiles across it are neighbours');
say(!S.isNeighbour(grid, 3, 0, 4) && !S.isNeighbour(grid, 3, 0, 8), 'diagonals are not neighbours');
say(!S.isNeighbour(grid, 3, 0, 2), 'a tile in between blocks');
const j = S.checkJoin(grid, 3, 0, 1, '+');
const after = S.applyJoin(grid, { from: 0, to: 1, op: '+', value: j.value });
say(j.ok && after[1] === 3 && after[0] === null, 'the answer lands on the second tile, the first cell empties');
say(!S.checkJoin(grid, 3, 0, 8, '+').ok && /neighbour/.test(S.checkJoin(grid, 3, 0, 8, '+').error), 'a far tile is refused with the neighbour sentence');
const board = { size: 3, tiles: grid, target: 45 };
const rp = S.replay(board, [{ from: 0, to: 1, op: '+' }, { from: 1, to: 2, op: '+' }, { from: 2, to: 5, op: '×' }]);
say(rp.ok && rp.solvedAt === -1 && rp.tiles[5] === 36, 'replay applies joins in order');
const rp2 = S.replay({ ...board, target: 36 }, [{ from: 0, to: 1, op: '+' }, { from: 1, to: 2, op: '+' }, { from: 2, to: 5, op: '×' }]);
say(rp2.ok && rp2.solvedAt === 2, 'replay reports the winning join');
say(!S.replay(board, [{ from: 0, to: 4, op: '+' }]).ok, 'replay refuses an illegal join');
say(S.boardProblem({ size: 3, tiles: grid, target: 5 }) !== null, 'a target that is already a tile is a board problem');
say(S.boardProblem({ size: 3, tiles: grid, target: 500 }) === null, 'a good board has no problem');

// ---------- Solver vs brute force ----------
function bruteWays(b, depth) {
    let ways = 0;
    const go = (tiles, d) => {
        for (const jn of S.legalJoins(tiles, b.size)) {
            if (d === 1) { if (jn.value === b.target) ways++; } else if (jn.value !== b.target) go(S.applyJoin(tiles, jn), d - 1);
        }
    };
    go(b.tiles.slice(), depth);
    return ways;
}
let agree = 0; let solvable = 0; let waysAgree = 0;
const depthSeen = {};
for (let n = 0; n < BOARDS; n++) {
    const size = n % 3 === 0 ? 2 : 3;
    const tiles = Array.from({ length: size * size }, () => 1 + Math.floor(rand() * (rand() < 0.2 ? 30 : 9)));
    let target = 2 + Math.floor(rand() * (size === 2 ? 80 : 300));
    while (tiles.includes(target)) target++;
    const b = { size, tiles, target };
    const maxDepth = size === 2 ? 3 : 3;
    const want = S.bruteForceMoves(b, maxDepth);
    const got = S.solve(b, { maxDepth, countWays: true, waysCap: 100000 });
    if (check(got.moves === want, `board ${n} (${size}×${size} → ${target}): solver ${got.moves}, brute force ${want}`)) agree++;
    if (got.moves !== null) {
        solvable++;
        depthSeen[got.moves] = (depthSeen[got.moves] || 0) + 1;
        const r = S.replay(b, got.solution);
        check(r.ok && r.solvedAt === got.solution.length - 1 && got.solution.length === got.moves, `board ${n}: the solution replays to the target in ${got.moves}`);
        const bw = bruteWays(b, got.moves);
        if (check(bw === got.ways, `board ${n}: ways ${got.ways}, brute force ${bw}`)) waysAgree++;
    }
}
console.log(`${agree}/${BOARDS} boards agree on the fewest joins (${solvable} solvable; by joins ${JSON.stringify(depthSeen)}); ${waysAgree}/${solvable} agree on the number of ways`);
check(agree === BOARDS && waysAgree === solvable, 'solver = brute force on every board');
check(solvable > BOARDS / 3 && (depthSeen[3] || 0) > 10, 'the sample includes plenty of 2- and 3-join boards');

// Budget: a tiny step budget is reported as exhausted, not as "no solution".
const tight = S.solve({ size: 3, tiles: [3, 7, 2, 9, 4, 6, 8, 5, 1], target: 997 }, { maxDepth: 6, maxSteps: 50 });
say(tight.exhausted && tight.moves === null, 'running out of steps is reported as exhausted');

console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
