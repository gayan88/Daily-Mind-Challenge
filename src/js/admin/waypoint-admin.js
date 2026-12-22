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
    generatePuzzle, buildExpedition, validatePuzzle, puzzleWarnings, gradePuzzle, DIFFICULTIES, EXPEDITION_BOARDS,
} from '../games/waypoint/waypoint-generator.js';

const DAILY_COLLECTION = 'waypointDailyPuzzles';
const CLASSIC_COLLECTION = 'waypointClassicPuzzles';
const TOURNAMENTS_COLLECTION = 'waypointTournaments';
/** Classic levels (the Daily has its own 7×7 'daily' difficulty, decision D2). */
export const CLASSIC_DIFFICULTIES = ['easy', 'medium', 'hard'];
export const DAILY_DIFFICULTY = 'daily';
// Firestore caps a batch at 500 writes -- one slot per batch is left for the trailing _meta update.
const BATCH_LIMIT = 500;

/**
 * Waypoint admin Firestore layer (T-601 – T-603; same shape as pounce-admin.js). Admins supply no
 * content: boards are generated in the browser by waypoint-generator.js (each proven to have
 * exactly one route). Hand-made boards can be imported as JSON and go through the full validator
 * (structure, the stored solution, uniqueness); a missing grade is worked out on import. Stored docs
 * are `{ difficulty, size, checkpoints, walls, solution, grade }` (+ `challengeNumber` for Daily).
 */

/* ------------------------------- Boards ------------------------------- */

/** Same size + pins + walls = the same board (the route follows from them). */
export function signature(p) {
    const pins = (p.checkpoints || []).map((c) => `${c.n}@${c.x},${c.y}`).sort().join(';');
    const walls = (p.walls || []).map((w) => `${w.x},${w.y}${w.side === 'right' ? 'r' : 'd'}`).sort().join(';');
    return `${p.size}|${pins}|${walls}`;
}

function boardFields(p) {
    const errors = validatePuzzle(p, { checkUnique: false });
    if (errors.length) throw new Error(errors[0]);
    const { difficulty, size, checkpoints, walls = [], solution, grade = null } = p;
    return {
        difficulty,
        size,
        checkpoints: checkpoints.map(({ x, y, n }) => ({ x, y, n })),
        walls: walls.map(({ x, y, side }) => ({ x, y, side })),
        solution: [...solution],
        grade,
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

/** Pin spread + warnings for a preview: `{ pins: { min, max, median }, walls, warnings: [...] }`. */
export function summarise(boards) {
    const pins = boards.map((b) => b.checkpoints.length).sort((a, b) => a - b);
    const warnings = [];
    boards.forEach((b, i) => puzzleWarnings(b).forEach((w) => warnings.push(`Board ${i + 1}: ${w}`)));
    return {
        pins: { min: pins[0], max: pins[pins.length - 1], median: pins[Math.floor(pins.length / 2)] },
        walls: boards.reduce((sum, b) => sum + (b.walls?.length || 0), 0),
        warnings,
    };
}

/**
 * Hand-made boards: a JSON array (or one object) of `{ difficulty, size, checkpoints: [{x, y, n}],
 * walls?: [{x, y, side: 'right'|'down'}], solution: [cell indices y*size+x in route order] }`, each
 * fully validated (exactly one route). Returns one `{ puzzle, error, label }` per entry so every
 * problem shows at once; valid boards get their grade worked out.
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
        const puzzle = { walls: [], ...raw, difficulty: raw.difficulty || fallbackDifficulty };
        delete puzzle.grade; // never trust an imported grade -- work it out
        const errors = validatePuzzle(puzzle);
        if (errors.length) return { puzzle: null, error: errors[0], label };
        return { puzzle: { ...puzzle, grade: gradePuzzle(puzzle) }, error: null, label };
    });
}

/** Stored boards -> the JSON import format (Download). */
export function boardsToJson(boards) {
    return JSON.stringify(boards.map(({ difficulty, size, checkpoints, walls, solution }) => ({ difficulty, size, checkpoints, walls, solution })), null, 2);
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
export async function listDailyWaypointBoards() {
    const snap = await getDocs(collection(db, DAILY_COLLECTION));
    return snap.docs
        .filter((d) => d.id !== '_meta')
        .map((d) => ({ date: d.id, ...d.data() }))
        .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Appends boards to the end of the calendar and bumps `_meta` (read by
 * waypoint-daily-data.js#getTodayChallenge) -- the date-keyed, add-only scheme of every other game:
 * the very first board needs `startDate` (Challenge #1), every later one is dated the day after the
 * previous one. All-or-nothing: an invalid, non-Daily or duplicate board rejects the whole batch
 * before a single write.
 */
export async function addDailyWaypointBoards(boards, startDate) {
    if (boards.length === 0) throw new Error('No boards to add');
    const fields = fieldsOrThrow(boards, (b) => {
        if (b.difficulty !== DAILY_DIFFICULTY) throw new Error(`Daily boards must be difficulty "${DAILY_DIFFICULTY}" (7×7), not "${b.difficulty}".`);
    });
    checkNoDuplicates(fields, new Set((await listDailyWaypointBoards()).map(signature)), 'Daily');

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
export async function regenerateDailyWaypointBoard(date) {
    const existing = new Set((await listDailyWaypointBoards()).map(signature));
    const [board] = await generateBoards(DAILY_DIFFICULTY, 1, { avoid: existing, seedPrefix: `regen-${date}-${Date.now()}` });
    await setDoc(doc(db, DAILY_COLLECTION, date), { ...boardFields(board), updatedAt: serverTimestamp() }, { merge: true });
}

/* ----------------------------------- Classic ----------------------------------- */

/** Every Classic board across all levels, by numeric id. */
export async function listClassicWaypointBoards() {
    const snap = await getDocs(collection(db, CLASSIC_COLLECTION));
    return snap.docs
        .filter((d) => d.id !== '_meta')
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (Number(a.id) - Number(b.id)) || a.id.localeCompare(b.id));
}

/** Appends Classic boards under one shared numeric id counter (`_meta.totalCount`), all-or-nothing. */
export async function addClassicWaypointBoards(boards) {
    if (boards.length === 0) throw new Error('No boards to add');
    const fields = fieldsOrThrow(boards, (b) => {
        if (!CLASSIC_DIFFICULTIES.includes(b.difficulty)) throw new Error(`Classic boards must be easy, medium or hard, not "${b.difficulty}".`);
    });
    checkNoDuplicates(fields, new Set((await listClassicWaypointBoards()).map(signature)), 'Classic');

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
export async function regenerateClassicWaypointBoard(id, difficulty) {
    const existing = new Set((await listClassicWaypointBoards()).map(signature));
    const [board] = await generateBoards(difficulty, 1, { avoid: existing, seedPrefix: `regen-${id}-${Date.now()}` });
    await setDoc(doc(db, CLASSIC_COLLECTION, String(id)), { ...boardFields(board), updatedAt: serverTimestamp() }, { merge: true });
}

/** Removes a Classic board (players who solved it keep their points; it just stops being served). */
export async function deleteClassicWaypointBoard(id) {
    await deleteDoc(doc(db, CLASSIC_COLLECTION, String(id)));
}

/* --------------------------------- Expeditions --------------------------------- */

/** All Expeditions (active and inactive), newest first (bulk-created ones keep their order). */
export async function listWaypointTournaments() {
    const snap = await getDocs(collection(db, TOURNAMENTS_COLLECTION));
    return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => ((b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)) || ((a.importOrder ?? 0) - (b.importOrder ?? 0)));
}

/** Builds an Expedition's 5 boards (waypoint-generator.js#buildExpedition, 5×5 → 8×8) for preview. */
export function prepareExpedition(seed = `${Date.now()}`) {
    return buildExpedition({ seed });
}

/**
 * Creates Expeditions: `expeditions` is `[{ name, boards }]` (each from prepareExpedition()), all
 * sharing `completionBonus` and starting `active` or not. All-or-nothing; written in batches.
 */
export async function createWaypointTournaments(expeditions, { completionBonus, active }) {
    if (expeditions.length === 0) throw new Error('No Expeditions to create');
    if (!(completionBonus >= 0 && completionBonus <= 1975)) throw new Error('Completion bonus must be between 0 and 1975.');
    const prepared = expeditions.map(({ name, boards }) => {
        if (!name.trim()) throw new Error('Every Expedition needs a name.');
        if (boards.length !== EXPEDITION_BOARDS.length) throw new Error(`${name}: an Expedition needs ${EXPEDITION_BOARDS.length} boards.`);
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

export async function setWaypointTournamentActive(id, active) {
    await updateDoc(doc(db, TOURNAMENTS_COLLECTION, id), { active });
}

export async function deleteWaypointTournament(id) {
    await deleteDoc(doc(db, TOURNAMENTS_COLLECTION, id));
}

export { DIFFICULTIES };
