import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    getDocs,
    collection,
    serverTimestamp,
    writeBatch,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { addDaysToDateString } from '../utils/helpers.js';
import {
    generatePuzzle, buildRun, validatePuzzle, puzzleWarnings, DIFFICULTIES, RUN_BOARDS,
} from '../games/tally/tally-generator.js';
import { solve, boardProblem, joinValue } from '../games/tally/tally-solver.js';

const DAILY_COLLECTION = 'tallyDailyPuzzles';
const CLASSIC_COLLECTION = 'tallyClassicPuzzles';
const TOURNAMENTS_COLLECTION = 'tallyTournaments';
/** Classic levels (the Daily has its own 3×3 'daily' difficulty, decision D3). */
export const CLASSIC_DIFFICULTIES = ['easy', 'medium', 'hard'];
export const DAILY_DIFFICULTY = 'daily';
// Firestore caps a batch at 500 writes -- one slot per batch is left for the trailing _meta update.
const BATCH_LIMIT = 500;

/**
 * Tally admin Firestore layer (T-601 – T-603; same shape as waypoint-admin.js). Admins supply no
 * content: boards are generated in the browser by tally-generator.js (each proven solvable and
 * graded by the solver). Hand-made boards can be imported as JSON and go through the full validator
 * (structure, the stored solution, shortest, grade); a missing solution or grade is worked out on
 * import. Stored docs are `{ difficulty, size, tiles, target, solution, grade }` (+ `challengeNumber`
 * for Daily).
 */

/* ------------------------------- Boards ------------------------------- */

/** Same size + tiles in the same places + target = the same board. */
export function signature(p) {
    return `${p.size}|${(p.tiles || []).join(',')}|${p.target}`;
}

function boardFields(p) {
    const errors = validatePuzzle(p, { checkSolve: false });
    if (errors.length) throw new Error(errors[0]);
    const { difficulty, size, tiles, target, solution, grade } = p;
    return {
        difficulty,
        size,
        tiles: [...tiles],
        target,
        solution: solution.map(({ from, to, op, value }) => ({ from, to, op, value })),
        grade: { moves: grade.moves, ways: grade.ways, nodes: grade.nodes ?? 0 },
    };
}

/**
 * Generates `count` distinct boards for `difficulty`, yielding to the browser every 10 boards
 * (`onProgress(done)`) so a year of Dailies doesn't freeze the tab. `avoid` is a Set of signatures
 * already in the pool. Never throws for one bad seed -- it moves on to the next seed.
 */
export async function generateBoards(difficulty, count, { avoid = new Set(), onProgress, seedPrefix = `${Date.now()}` } = {}) {
    const boards = [];
    const seen = new Set(avoid);
    let failures = 0;
    for (let i = 0; boards.length < count && failures < count + 50; i++) {
        try {
            const puzzle = generatePuzzle({ difficulty, seed: `${seedPrefix}-${difficulty}-${i}` });
            const sig = signature(puzzle);
            if (seen.has(sig)) { failures++; continue; }
            seen.add(sig);
            boards.push(puzzle);
        } catch {
            failures++;
        }
        if (boards.length % 10 === 0) {
            onProgress?.(boards.length);
            await new Promise((r) => setTimeout(r, 0));
        }
    }
    if (boards.length < count) throw new Error(`Only ${boards.length} of ${count} boards could be generated -- try again.`);
    return boards;
}

const spread = (values) => {
    const v = [...values].sort((a, b) => a - b);
    return { min: v[0], max: v[v.length - 1], median: v[Math.floor(v.length / 2)] };
};

/**
 * Grade spread + warnings for a preview: `{ joins: { 2: n, 3: n, … }, ways: { min, max, median },
 * targets: { min, max, median }, warnings: [...] }`.
 */
export function summarise(boards) {
    const joins = {};
    boards.forEach((b) => { joins[b.grade.moves] = (joins[b.grade.moves] || 0) + 1; });
    const warnings = [];
    boards.forEach((b, i) => puzzleWarnings(b).forEach((w) => warnings.push(`Board ${i + 1}: ${w}`)));
    return { joins, ways: spread(boards.map((b) => b.grade.ways)), targets: spread(boards.map((b) => b.target)), warnings };
}

/**
 * Hand-made boards: a JSON array (or one object) of `{ difficulty, size, tiles: [row by row],
 * target, solution?: [{ from, to, op }] }`, each fully validated. The solver works out the grade
 * (and a shortest solution when none is given, or when the given one isn't shortest). Returns one
 * `{ puzzle, error, label }` per entry so every problem shows at once.
 */
export function boardsFromJson(text, fallbackDifficulty) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (err) {
        throw new Error(`That isn't valid JSON (${err.message}).`);
    }
    const list = Array.isArray(data) ? data : [data];
    return list.map((raw, i) => {
        const label = `Board ${i + 1}`;
        if (!raw || typeof raw !== 'object') return { puzzle: null, error: 'Each board must be an object.', label };
        const puzzle = { ...raw, difficulty: raw.difficulty || fallbackDifficulty };
        delete puzzle.grade; // never trust an imported grade -- work it out
        const problem = boardProblem(puzzle);
        if (problem) return { puzzle: null, error: problem, label };
        const res = solve(puzzle, { maxDepth: 5, maxSteps: IMPORT_STEPS, countWays: true, waysCap: 50 });
        if (res.moves === null) {
            return { puzzle: null, error: res.exhausted ? 'The board is too big to check.' : 'The target can’t be made in 5 joins or fewer.', label };
        }
        const grade = { moves: res.moves, ways: res.ways, nodes: res.steps };
        // Keep the author's solution if it is a shortest one that works, else use the solver's.
        const own = Array.isArray(puzzle.solution) ? withValues(puzzle.tiles, puzzle.solution) : null;
        const ownOk = own && own.length === res.moves && validatePuzzle({ ...puzzle, solution: own, grade }, { checkSolve: false }).length === 0;
        const full = { ...puzzle, solution: ownOk ? own : res.solution.map(({ from, to, op, value }) => ({ from, to, op, value })), grade };
        const errors = validatePuzzle(full, { checkSolve: false });
        if (errors.length) return { puzzle: null, error: errors[0], label };
        return { puzzle: full, error: null, label };
    });
}

/** Solver budget for one imported board. */
const IMPORT_STEPS = 20_000_000;

/** A solution's joins with their values filled in (the author may leave them out); null if a join can't be made. */
function withValues(tiles, solution) {
    let cur = tiles.slice();
    const out = [];
    for (const j of solution) {
        if (!j || !Number.isInteger(j.from) || !Number.isInteger(j.to)) return null;
        const a = cur[j.from];
        const b = cur[j.to];
        const value = a == null || b == null ? null : joinValue(a, b, j.op);
        if (value === null) return null;
        out.push({ from: j.from, to: j.to, op: j.op, value });
        cur = cur.slice(); cur[j.to] = value; cur[j.from] = null;
    }
    return out;
}

/** Stored boards -> the JSON import format (Download). */
export function boardsToJson(boards) {
    return JSON.stringify(boards.map(({ difficulty, size, tiles, target, solution }) => ({
        difficulty, size, tiles, target, solution: solution.map(({ from, to, op }) => ({ from, to, op })),
    })), null, 2);
}

function checkNoDuplicates(boards, existing, poolName) {
    const seen = new Set();
    boards.forEach((b, i) => {
        const sig = signature(b);
        if (seen.has(sig)) throw new Error(`Board ${i + 1} appears more than once in the batch.`);
        if (existing.has(sig)) throw new Error(`Board ${i + 1} is already in the ${poolName} pool.`);
        seen.add(sig);
    });
}

function fieldsOrThrow(boards, check) {
    return boards.map((b, i) => {
        try {
            check?.(b);
            return boardFields(b);
        } catch (err) {
            throw new Error(`Board ${i + 1}: ${err.message}`);
        }
    });
}

/* ----------------------------------- Daily ----------------------------------- */

/** Every seeded Daily board, ordered by date (which also matches challengeNumber order). */
export async function listDailyTallyBoards() {
    const snap = await getDocs(collection(db, DAILY_COLLECTION));
    return snap.docs
        .filter((d) => d.id !== '_meta')
        .map((d) => ({ date: d.id, ...d.data() }))
        .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Appends boards to the end of the calendar and bumps `_meta` (read by
 * tally-daily-data.js#getTodayChallenge) -- the date-keyed, add-only scheme of every other game:
 * the very first board needs `startDate` (Challenge #1), every later one is dated the day after the
 * previous one. All-or-nothing: an invalid, non-Daily or duplicate board rejects the whole batch
 * before a single write.
 */
export async function addDailyTallyBoards(boards, startDate) {
    if (boards.length === 0) throw new Error('No boards to add');
    const fields = fieldsOrThrow(boards, (b) => {
        if (b.difficulty !== DAILY_DIFFICULTY) throw new Error(`Daily boards must be difficulty "${DAILY_DIFFICULTY}" (3×3), not "${b.difficulty}".`);
    });
    checkNoDuplicates(fields, new Set((await listDailyTallyBoards()).map(signature)), 'Daily');

    const metaRef = doc(db, DAILY_COLLECTION, '_meta');
    const metaSnap = await getDoc(metaRef);
    const existingTotal = metaSnap.exists() ? (metaSnap.data().totalCount || 0) : 0;
    if (existingTotal === 0 && !startDate) throw new Error('Pick a start date for the very first board (Challenge #1)');

    let cursorDate = existingTotal === 0 ? startDate : metaSnap.data().lastDate;
    const assignments = fields.map((f, i) => {
        const dateString = existingTotal === 0 && i === 0 ? cursorDate : addDaysToDateString(cursorDate, 1);
        cursorDate = dateString;
        return { dateString, fields: f, challengeNumber: existingTotal + i + 1 };
    });
    const firstDate = existingTotal === 0 ? assignments[0].dateString : metaSnap.data().firstDate;
    const lastDate = assignments[assignments.length - 1].dateString;

    for (let i = 0; i < assignments.length; i += BATCH_LIMIT - 1) {
        const chunk = assignments.slice(i, i + BATCH_LIMIT - 1);
        const batch = writeBatch(db);
        chunk.forEach(({ dateString, fields: f, challengeNumber }) => {
            batch.set(doc(db, DAILY_COLLECTION, dateString), { challengeNumber, ...f, createdAt: serverTimestamp() });
        });
        if (i + chunk.length >= assignments.length) {
            batch.set(metaRef, { totalCount: existingTotal + assignments.length, firstDate, lastDate, updatedAt: serverTimestamp() });
        }
        await batch.commit();
    }
    return { count: assignments.length, firstDate: assignments[0].dateString, lastDate };
}

/** Swaps a Daily board for a freshly generated one; its date and number never change. */
export async function regenerateDailyTallyBoard(date) {
    const existing = new Set((await listDailyTallyBoards()).map(signature));
    const [board] = await generateBoards(DAILY_DIFFICULTY, 1, { avoid: existing, seedPrefix: `regen-${date}-${Date.now()}` });
    await setDoc(doc(db, DAILY_COLLECTION, date), { ...boardFields(board), updatedAt: serverTimestamp() }, { merge: true });
}

/* ----------------------------------- Classic ----------------------------------- */

/** Every Classic board across all levels, by numeric id. */
export async function listClassicTallyBoards() {
    const snap = await getDocs(collection(db, CLASSIC_COLLECTION));
    return snap.docs
        .filter((d) => d.id !== '_meta')
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (Number(a.id) - Number(b.id)) || a.id.localeCompare(b.id));
}

/** Appends Classic boards under one shared numeric id counter (`_meta.totalCount`), all-or-nothing. */
export async function addClassicTallyBoards(boards) {
    if (boards.length === 0) throw new Error('No boards to add');
    const fields = fieldsOrThrow(boards, (b) => {
        if (!CLASSIC_DIFFICULTIES.includes(b.difficulty)) throw new Error(`Classic boards must be easy, medium or hard, not "${b.difficulty}".`);
    });
    checkNoDuplicates(fields, new Set((await listClassicTallyBoards()).map(signature)), 'Classic');

    const metaRef = doc(db, CLASSIC_COLLECTION, '_meta');
    const metaSnap = await getDoc(metaRef);
    const existingTotal = metaSnap.exists() ? (metaSnap.data().totalCount || 0) : 0;

    const assignments = fields.map((f, i) => ({ id: existingTotal + i + 1, fields: f }));
    for (let i = 0; i < assignments.length; i += BATCH_LIMIT - 1) {
        const chunk = assignments.slice(i, i + BATCH_LIMIT - 1);
        const batch = writeBatch(db);
        chunk.forEach(({ id, fields: f }) => batch.set(doc(db, CLASSIC_COLLECTION, String(id)), { ...f, createdAt: serverTimestamp() }));
        if (i + chunk.length >= assignments.length) {
            batch.set(metaRef, { totalCount: existingTotal + assignments.length, updatedAt: serverTimestamp() });
        }
        await batch.commit();
    }
    return { count: assignments.length };
}

/** Swaps a Classic board for a freshly generated one of the same level, keeping its id. */
export async function regenerateClassicTallyBoard(id, difficulty) {
    const existing = new Set((await listClassicTallyBoards()).map(signature));
    const [board] = await generateBoards(difficulty, 1, { avoid: existing, seedPrefix: `regen-${id}-${Date.now()}` });
    await setDoc(doc(db, CLASSIC_COLLECTION, String(id)), { ...boardFields(board), updatedAt: serverTimestamp() }, { merge: true });
}

/** Removes a Classic board (players who solved it keep their points; it just stops being served). */
export async function deleteClassicTallyBoard(id) {
    await deleteDoc(doc(db, CLASSIC_COLLECTION, String(id)));
}

/* --------------------------------- Number Runs --------------------------------- */

/** All Number Runs (active and inactive), newest first (bulk-created ones keep their order). */
export async function listTallyTournaments() {
    const snap = await getDocs(collection(db, TOURNAMENTS_COLLECTION));
    return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => ((b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)) || ((a.importOrder ?? 0) - (b.importOrder ?? 0)));
}

/** Builds a Number Run's 5 boards (tally-generator.js#buildRun: three 3×3, two 4×4) for preview. */
export function prepareRun(seed = `${Date.now()}`) {
    return buildRun({ seed });
}

/**
 * Creates Number Runs: `runs` is `[{ name, boards }]` (each from prepareRun()), all sharing
 * `completionBonus` and starting `active` or not. All-or-nothing; written in batches. The bonus is
 * capped at 1975 so the bonus doc (+ 25 clean, + 30 shares) stays under the rules cap of 2000.
 */
export async function createTallyTournaments(runs, { completionBonus, active }) {
    if (runs.length === 0) throw new Error('No Number Runs to create');
    if (!(completionBonus >= 0 && completionBonus <= 1975)) throw new Error('Completion bonus must be between 0 and 1975.');
    const prepared = runs.map(({ name, boards }) => {
        if (!name.trim()) throw new Error('Every Number Run needs a name.');
        if (boards.length !== RUN_BOARDS.length) throw new Error(`${name}: a Number Run needs ${RUN_BOARDS.length} boards.`);
        return {
            name: name.trim(),
            boards: boards.map((b, k) => {
                try { return boardFields(b); } catch (err) { throw new Error(`${name} board ${k + 1}: ${err.message}`); }
            }),
        };
    });
    for (let i = 0; i < prepared.length; i += BATCH_LIMIT - 1) {
        const batch = writeBatch(db);
        prepared.slice(i, i + BATCH_LIMIT - 1).forEach(({ name, boards }, j) => {
            batch.set(doc(collection(db, TOURNAMENTS_COLLECTION)), {
                name,
                boards,
                completionBonus,
                active,
                importOrder: i + j, // same createdAt for a whole batch, so keep the order explicitly
                createdAt: serverTimestamp(),
            });
        });
        await batch.commit();
    }
    return { count: prepared.length };
}

export async function setTallyTournamentActive(id, active) {
    await updateDoc(doc(db, TOURNAMENTS_COLLECTION, id), { active });
}

export async function deleteTallyTournament(id) {
    await deleteDoc(doc(db, TOURNAMENTS_COLLECTION, id));
}

export { DIFFICULTIES };
