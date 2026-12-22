import {
    doc,
    setDoc,
    deleteDoc,
    getDocs,
    collection,
    serverTimestamp,
    writeBatch,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { validateEvent, bankProblems } from '../games/bygone/bygone-bank.js';

/**
 * Bygone admin Firestore layer (T-601 – T-603, sessions BY-13 / BY-14; same shape as waypoint-admin.js).
 *
 * BY-13 -- the **event bank** (`bygoneEvents/{id}`, admin-only by the rules): every event is checked
 * with bygone-bank.js#validateEvent before it's written; imports are all-or-nothing and refuse
 * duplicates (ids or titles, within the batch and against the bank). Sets copy their events, so
 * editing or deleting an event never changes a Daily that's already scheduled.
 * BY-14 adds generating Daily / Classic sets and Odysseys from the bank.
 */

const EVENTS_COLLECTION = 'bygoneEvents';
const DAILY_COLLECTION = 'bygoneDailyPuzzles';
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
