import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    setDoc,
    updateDoc,
    serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { profileDocRef } from '../auth/profile-ref.js';
import { trackEvent } from '../utils/game-events.js';
import { addDaysToDateString, getTodayDateString } from '../utils/helpers.js';
import { cleanSlots, resolveSlots, startingSlots } from './my-games.js';

// Reads and writes for "Today's picture" (docs/home-page-revamp.md). The rules of the game (which
// squares, what the stars may change) are in my-games.js, which has no Firestore.

/** All of a player's gameScores. One query feeds everything on the home page: today's reveals, the
 * starting 4 and the fastest times. */
export async function getUserScores(uid) {
    const snap = await getDocs(query(collection(db, 'gameScores'), where('userId', '==', uid)));
    return snap.docs.map((d) => d.data());
}

/* ---------- The player's 4 games ---------- */

// A visitor without an account keeps their stars in this browser: { slots, since, chosen }.
// `since` = the date they were first shown, `chosen` = they changed a star themselves. Moved to
// the profile (and removed here) the first time they come back with an account.
const LOCAL_KEY = 'dmc_my_games';

function readLocal() {
    try {
        const value = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
        return cleanSlots(value?.slots) && typeof value.since === 'string' ? value : null;
    } catch { return null; }
}

function writeLocal(value) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

function clearLocal() {
    try { localStorage.removeItem(LOCAL_KEY); } catch { /* storage unavailable */ }
}

/** The 4 slots for a visitor with no account: what this browser showed before, else the popular 4. */
export function loadVisitorSlots(today = getTodayDateString()) {
    const local = readLocal();
    if (local) return cleanSlots(local.slots);
    const slots = startingSlots([], today);
    writeLocal({ slots, since: today, chosen: false });
    return slots;
}

/** The 4 slots for a player. `profile` = the session profile (auth/user-profile.js), `scores` =
 * getUserScores(). Saves them the first time; a failed save is retried on the next visit. */
export async function loadPlayerSlots(uid, profile, scores, today = getTodayDateString()) {
    const { slots, save } = resolveSlots({ saved: profile.raw?.myGames, local: readLocal(), scores, today });
    if (save) {
        try { await saveSlots(uid, slots); profile.raw.myGames = slots; } catch { /* next visit */ }
    }
    return slots;
}

/** Saves the slots after a star change. `uid` null = a visitor without an account. Throws if the
 * write is refused, so the page can put the star back. */
export async function saveSlots(uid, slots) {
    if (!uid) {
        writeLocal({ slots, since: readLocal()?.since ?? getTodayDateString(), chosen: true });
        return;
    }
    await updateDoc(profileDocRef(uid), { myGames: slots });
    clearLocal();
}

/* ---------- The picture of a day ---------- */

const pictureCache = new Map(); // date -> Promise<picture | null>

async function readPicture(date) {
    const snap = await getDoc(doc(db, 'dailyPictures', date));
    return snap.exists() ? { file: snap.data().file, title: snap.data().title, sourceDate: date } : null;
}

async function firstOf(dates) {
    const found = await Promise.all(dates.map((d) => readPicture(d).catch(() => null)));
    return found.find(Boolean) ?? null;
}

/**
 * `{ file, title, sourceDate }` for a date. If that day has no picture (the monthly batch is late),
 * a past one is reused: from 4, 3, 2 or 1 weeks earlier, else the nearest in the last 30 days, so
 * everyone sees the same one. null only when there is none at all. `sourceDate` differs from `date`
 * when reused.
 */
export function getPicture(date) {
    if (!pictureCache.has(date)) {
        const back = (n) => addDaysToDateString(date, -n);
        const load = (async () => (await readPicture(date))
            ?? (await firstOf([28, 21, 14, 7].map(back)))
            ?? firstOf(Array.from({ length: 30 }, (_, i) => back(i + 1))))();
        load.catch(() => pictureCache.delete(date)); // a failed read may be tried again
        pictureCache.set(date, load);
    }
    return pictureCache.get(date);
}

/* ---------- The collection ---------- */

/** The player's collected pictures, newest first: [{ date, games, goldFrame }]. */
export async function getCollection(uid) {
    const snap = await getDocs(query(collection(db, 'playerPictures'), where('uid', '==', uid)));
    return snap.docs
        .map((d) => ({ date: d.data().date, games: d.data().games, goldFrame: d.data().goldFrame }))
        .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Records a completed picture, or adds the gold frame to one already collected. Safe to call after
 * every finished Daily and on every home page visit. `state` = my-games.js#pictureState().
 * Returns 'collected' (new), 'gold' (frame added), or null (nothing to do).
 */
export async function collectPicture(uid, state, date = getTodayDateString()) {
    if (!state.complete) return null;
    const ref = doc(db, 'playerPictures', `${uid}_${date}`);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
        await setDoc(ref, {
            uid,
            date,
            games: state.squares.map((s) => s.gameId),
            goldFrame: state.goldFrame,
            createdAt: serverTimestamp(),
        });
        trackEvent('picture_completed', { gold_frame: state.goldFrame });
        return 'collected';
    }
    if (state.goldFrame && !snap.data().goldFrame) {
        await updateDoc(ref, { goldFrame: true });
        return 'gold';
    }
    return null;
}
