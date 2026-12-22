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
import { validateEvent, bankProblems } from '../games/bygone/bygone-bank.js';
import { buildDailySets, buildClassicSets, buildOdyssey, DAILY_REPEAT_DAYS, ODYSSEY_LEVELS } from '../games/bygone/bygone-builder.js';

/**
 * Bygone admin Firestore layer (T-601 – T-603, sessions BY-13 / BY-14; same shape as waypoint-admin.js).
 *
 * BY-13 -- the **event bank** (`bygoneEvents/{id}`, admin-only by the rules): every event is checked
 * with bygone-bank.js#validateEvent before it's written; imports are all-or-nothing and refuse
 * duplicates (ids or titles, within the batch and against the bank). Sets copy their events, so
 * editing or deleting an event never changes a Daily that's already scheduled.
 * BY-14 -- **sets**, made from the bank with bygone-builder.js: Daily (`bygoneDailyPuzzles/{date}` + `_meta`,
 * add-only, start date for #1, the 120-day no-repeat rule carried across already-scheduled Dailies),
 * Classic (`bygoneClassicSets/{id}`, by level or theme, shared numeric id counter in `_meta`), and
 * Odysseys (`bygoneTournaments/{id}`, five sets Easy → Hard). Every add is all-or-nothing.
 */

const EVENTS_COLLECTION = 'bygoneEvents';
const DAILY_COLLECTION = 'bygoneDailyPuzzles';
const CLASSIC_COLLECTION = 'bygoneClassicSets';
const TOURNAMENTS_COLLECTION = 'bygoneTournaments';
// Firestore caps a batch at 500 writes.
const BATCH_LIMIT = 500;
const FIELDS = ['id', 'title', 'detail', 'year', 'month', 'day', 'precision', 'category', 'region', 'fame', 'source', 'checked'];

/** Only the event's own fields (drops anything else an import or form carried along). */
export function cleanEvent(raw) {
    const ev = {};
    FIELDS.forEach((k) => { if (raw[k] !== undefined && raw[k] !== null && raw[k] !== '') ev[k] = raw[k]; });
    return ev;
}

/** Every event in the bank, sorted by year (then title). */
export async function listBygoneEvents() {
    const snap = await getDocs(collection(db, EVENTS_COLLECTION));
    return snap.docs
        .map((d) => {
            const { updatedAt, createdAt, ...ev } = d.data();
            return { ...ev, id: d.id };
        })
        .sort((a, b) => (a.year - b.year) || a.title.localeCompare(b.title));
}

/**
 * Adds (`isNew`) or updates one event. Throws a readable error if the event is invalid, if a new
 * id is already taken, or if its title matches another event's.
 */
export async function saveBygoneEvent(raw, { isNew, existing = [] }) {
    const ev = cleanEvent(raw);
    const errors = validateEvent(ev);
    if (errors.length) throw new Error(errors[0]);
    const others = existing.filter((e) => e.id !== ev.id);
    if (isNew && existing.some((e) => e.id === ev.id)) throw new Error(`The id "${ev.id}" is already in the bank.`);
    const { errors: dupes } = bankProblems([...others, ev]);
    const clash = dupes.find((d) => d.includes(`"${ev.id}"`) && /same title/.test(d));
    if (clash) throw new Error(clash);
    await setDoc(doc(db, EVENTS_COLLECTION, ev.id), { ...ev, updatedAt: serverTimestamp() });
    return ev;
}

export async function deleteBygoneEvent(id) {
    await deleteDoc(doc(db, EVENTS_COLLECTION, id));
}

/**
 * Checks a JSON batch (an array of events, the content/bygone/*.json format) against the bank, without
 * writing anything. Returns `{ events, errors, warnings }` -- `errors` empty means it can be added.
 */
export function previewImport(text, existing) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (err) {
        return { events: [], errors: [`That isn't valid JSON (${err.message}).`], warnings: [] };
    }
    const list = (Array.isArray(data) ? data : [data]).map((e) => (e && typeof e === 'object' ? cleanEvent(e) : e));
    const { errors, warnings } = bankProblems(list);
    const ids = new Set(existing.map((e) => e.id));
    const titles = new Set(existing.map((e) => String(e.title).toLowerCase()));
    list.forEach((e) => {
        if (!e || typeof e !== 'object') return;
        if (ids.has(e.id)) errors.push(`"${e.id}": already in the bank.`);
        else if (titles.has(String(e.title).toLowerCase())) errors.push(`"${e.id}": an event with this title is already in the bank.`);
    });
    return { events: list, errors, warnings };
}

/** Adds a checked batch, all-or-nothing (call previewImport first; this re-checks). */
export async function importBygoneEvents(events, existing) {
    const { errors } = previewImport(JSON.stringify(events), existing);
    if (errors.length) throw new Error(`${errors.length} problem(s), nothing added. First: ${errors[0]}`);
    for (let i = 0; i < events.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        events.slice(i, i + BATCH_LIMIT).forEach((ev) => batch.set(doc(db, EVENTS_COLLECTION, ev.id), { ...ev, createdAt: serverTimestamp() }));
        await batch.commit();
    }
    return { count: events.length };
}

/** Bank events as the content/bygone/*.json format (Download): one event per line. */
export function eventsToJson(events) {
    return `[\n${events.map((e) => `  ${JSON.stringify(cleanEvent(e))}`).join(',\n')}\n]\n`;
}

/**
 * How each event has been used in Dailies: `{ [eventId]: { count, last } }` (`last` = the latest date),
 * read from the scheduled Daily sets' snapshots.
 */
export async function dailyUsage() {
    const snap = await getDocs(collection(db, DAILY_COLLECTION));
    const usage = {};
    snap.docs.filter((d) => d.id !== '_meta').forEach((d) => {
        (d.data().events || []).forEach((e) => {
            const u = usage[e.id] || (usage[e.id] = { count: 0, last: '' });
            u.count++;
            if (d.id > u.last) u.last = d.id;
        });
    });
    return usage;
}

/* ----------------------------------- Sets (BY-14) ----------------------------------- */

const dayNumber = (dateString) => {
    const [y, m, d] = dateString.split('-').map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};
const setKey = (events) => events.map((e) => e.id).sort().join('|');
const setFields = (set) => ({ events: set.events, grade: set.grade });

/** Every scheduled Daily set, by date. */
export async function listDailyBygoneSets() {
    const snap = await getDocs(collection(db, DAILY_COLLECTION));
    return snap.docs.filter((d) => d.id !== '_meta').map((d) => ({ date: d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Which events each Daily date uses, as builder history relative to `fromDate` (day 0). */
function historyBefore(dailies, fromDate) {
    const start = dayNumber(fromDate);
    const history = {};
    dailies.forEach((d) => {
        const offset = dayNumber(d.date) - start;
        (d.events || []).forEach((e) => { if (!(e.id in history) || offset > history[e.id]) history[e.id] = offset; });
    });
    return history;
}

/**
 * Makes `count` Daily sets that would follow the scheduled ones (or start on `startDate` when there
 * are none), keeping the 120-day rule across the existing Dailies. Nothing is written. Returns
 * `{ sets, firstDate, warnings }`; throws the builder's readable error if the bank is too small.
 */
export async function generateDailyBygoneSets(bank, count, { startDate, seed = `${Date.now()}` } = {}) {
    const dailies = await listDailyBygoneSets();
    const metaSnap = await getDoc(doc(db, DAILY_COLLECTION, '_meta'));
    const existingTotal = metaSnap.exists() ? (metaSnap.data().totalCount || 0) : 0;
    if (existingTotal === 0 && !startDate) throw new Error('Pick a start date for the very first set (Challenge #1).');
    const firstDate = existingTotal === 0 ? startDate : addDaysToDateString(metaSnap.data().lastDate, 1);
    const { sets, warnings } = buildDailySets(bank, { count, seed, repeatDays: DAILY_REPEAT_DAYS, history: historyBefore(dailies, firstDate) });
    return { sets, firstDate, warnings };
}

/** Appends generated Daily sets to the calendar and bumps `_meta`, all-or-nothing. */
export async function addDailyBygoneSets(sets, startDate) {
    if (!sets.length) throw new Error('No sets to add');
    const metaRef = doc(db, DAILY_COLLECTION, '_meta');
    const metaSnap = await getDoc(metaRef);
    const existingTotal = metaSnap.exists() ? (metaSnap.data().totalCount || 0) : 0;
    if (existingTotal === 0 && !startDate) throw new Error('Pick a start date for the very first set (Challenge #1).');
    let cursor = existingTotal === 0 ? startDate : metaSnap.data().lastDate;
    const rows = sets.map((set, i) => {
        const date = existingTotal === 0 && i === 0 ? cursor : addDaysToDateString(cursor, 1);
        cursor = date;
        return { date, challengeNumber: existingTotal + i + 1, set };
    });
    const firstDate = existingTotal === 0 ? rows[0].date : metaSnap.data().firstDate;
    const lastDate = rows[rows.length - 1].date;
    for (let i = 0; i < rows.length; i += BATCH_LIMIT - 1) {
        const chunk = rows.slice(i, i + BATCH_LIMIT - 1);
        const batch = writeBatch(db);
        chunk.forEach(({ date, challengeNumber, set }) => batch.set(doc(db, DAILY_COLLECTION, date), { challengeNumber, ...setFields(set), createdAt: serverTimestamp() }));
        if (i + chunk.length >= rows.length) batch.set(metaRef, { totalCount: existingTotal + rows.length, firstDate, lastDate, updatedAt: serverTimestamp() });
        await batch.commit();
    }
    return { count: rows.length, firstDate: rows[0].date, lastDate };
}

/** Swaps one Daily set for a fresh one, keeping its date and number and the 120-day rule both ways. */
export async function regenerateDailyBygoneSet(bank, date) {
    const dailies = await listDailyBygoneSets();
    const here = dayNumber(date);
    const busy = new Set();
    dailies.forEach((d) => {
        if (d.date !== date && Math.abs(dayNumber(d.date) - here) < DAILY_REPEAT_DAYS) (d.events || []).forEach((e) => busy.add(e.id));
    });
    const { sets } = buildDailySets(bank.filter((e) => !busy.has(e.id)), { count: 1, seed: `regen-${date}-${Date.now()}` });
    await setDoc(doc(db, DAILY_COLLECTION, date), { ...setFields(sets[0]), updatedAt: serverTimestamp() }, { merge: true });
}

/** Every Classic set, by numeric id. */
export async function listClassicBygoneSets() {
    const snap = await getDocs(collection(db, CLASSIC_COLLECTION));
    return snap.docs.filter((d) => d.id !== '_meta').map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (Number(a.id) - Number(b.id)) || a.id.localeCompare(b.id));
}

/** `count` new Classic sets for a level or a theme, none the same six as a set already in the pool. */
export async function generateClassicBygoneSets(bank, { level = null, theme = null, count }) {
    const existing = new Set((await listClassicBygoneSets()).map((x) => setKey(x.events || [])));
    const { sets } = buildClassicSets(bank, { level: level || 'medium', theme, count: count + existing.size, seed: `${Date.now()}` });
    const fresh = sets.filter((x) => !existing.has(setKey(x.events))).slice(0, count);
    if (fresh.length < count) throw new Error(`Only ${fresh.length} new ${theme || level} sets could be made from the bank.`);
    return fresh;
}

/** Adds Classic sets under one shared numeric id counter, all-or-nothing. */
export async function addClassicBygoneSets(sets) {
    if (!sets.length) throw new Error('No sets to add');
    const existing = new Set((await listClassicBygoneSets()).map((x) => setKey(x.events || [])));
    sets.forEach((x, i) => { if (existing.has(setKey(x.events))) throw new Error(`Set ${i + 1} is already in the Classic pool.`); });
    const metaRef = doc(db, CLASSIC_COLLECTION, '_meta');
    const metaSnap = await getDoc(metaRef);
    const existingTotal = metaSnap.exists() ? (metaSnap.data().totalCount || 0) : 0;
    for (let i = 0; i < sets.length; i += BATCH_LIMIT - 1) {
        const chunk = sets.slice(i, i + BATCH_LIMIT - 1);
        const batch = writeBatch(db);
        chunk.forEach((x, k) => batch.set(doc(db, CLASSIC_COLLECTION, String(existingTotal + i + k + 1)), {
            level: x.level, theme: x.theme || null, ...setFields(x), createdAt: serverTimestamp(),
        }));
        if (i + chunk.length >= sets.length) batch.set(metaRef, { totalCount: existingTotal + sets.length, updatedAt: serverTimestamp() });
        await batch.commit();
    }
    return { count: sets.length };
}

export async function regenerateClassicBygoneSet(bank, id) {
    const all = await listClassicBygoneSets();
    const cur = all.find((x) => String(x.id) === String(id));
    const [fresh] = await generateClassicBygoneSets(bank, { level: cur.level === 'theme' ? null : cur.level, theme: cur.level === 'theme' ? cur.theme : null, count: 1 });
    await setDoc(doc(db, CLASSIC_COLLECTION, String(id)), { ...setFields(fresh), updatedAt: serverTimestamp() }, { merge: true });
}

export async function deleteClassicBygoneSet(id) {
    await deleteDoc(doc(db, CLASSIC_COLLECTION, String(id)));
}

/* ----------------------------------- Odysseys ----------------------------------- */

export async function listBygoneTournaments() {
    const snap = await getDocs(collection(db, TOURNAMENTS_COLLECTION));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => ((b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)) || ((a.importOrder ?? 0) - (b.importOrder ?? 0)));
}

/** One Odyssey's five sets (Easy → Hard) from the bank, for preview. */
export function prepareOdyssey(bank, seed = `${Date.now()}`) {
    return buildOdyssey(bank, { seed }).map((x, i) => ({ ...x, level: ODYSSEY_LEVELS[i] }));
}

/** Creates Odysseys `[{ name, sets }]`, all sharing `completionBonus` (0–1975) and `active`. */
export async function createBygoneTournaments(odysseys, { completionBonus, active }) {
    if (!odysseys.length) throw new Error('No Odysseys to create');
    if (!(completionBonus >= 0 && completionBonus <= 1975)) throw new Error('Completion bonus must be between 0 and 1975.');
    odysseys.forEach(({ name, sets }) => {
        if (!name.trim()) throw new Error('Every Odyssey needs a name.');
        if (sets.length !== ODYSSEY_LEVELS.length) throw new Error(`${name}: an Odyssey needs ${ODYSSEY_LEVELS.length} sets.`);
    });
    for (let i = 0; i < odysseys.length; i += BATCH_LIMIT - 1) {
        const batch = writeBatch(db);
        odysseys.slice(i, i + BATCH_LIMIT - 1).forEach(({ name, sets }, j) => {
            batch.set(doc(collection(db, TOURNAMENTS_COLLECTION)), {
                name: name.trim(),
                sets: sets.map((x) => ({ ...setFields(x), level: x.level })),
                completionBonus,
                active,
                importOrder: i + j,
                createdAt: serverTimestamp(),
            });
        });
        await batch.commit();
    }
    return { count: odysseys.length };
}

export async function setBygoneTournamentActive(id, active) {
    await updateDoc(doc(db, TOURNAMENTS_COLLECTION, id), { active });
}

export async function deleteBygoneTournament(id) {
    await deleteDoc(doc(db, TOURNAMENTS_COLLECTION, id));
}
