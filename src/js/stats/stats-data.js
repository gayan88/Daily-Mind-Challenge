import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { buildHistory } from './stats-calc.js';

/**
 * Firestore reads for the admin Stats page. Everything is read in the browser, nothing is
 * pre-computed (there are no Cloud Functions in this app). Costs, roughly:
 *  - scores since a date: one range query on `scoreDate` (single-field, no index needed), about
 *    one read per finished game in the period
 *  - each player's history: one `userId ==` query per player shown, cached for the page's life
 *  - completed pictures since a date: one range query on `date` (admins only), one read each
 *  - each player's source: one read of `playerSources/{uid}` (admins only), cached
 * At today's traffic (a few players a day) a page load is a few hundred reads.
 */

function flatten(d) {
    const data = d.data();
    const created = data.createdAt || data.updatedAt;
    return {
        uid: data.userId,
        name: data.displayName || '',
        isGuest: data.isGuest !== false,
        gameType: data.gameType || '',
        date: data.scoreDate || data.gameDate || '',
        ms: created && typeof created.toMillis === 'function' ? created.toMillis() : null,
    };
}

/** All scores from `startDate` (inclusive, "YYYY-MM-DD") on, without the excluded players. */
export async function getScoresSince(startDate, excludedUids) {
    const snap = await getDocs(query(collection(db, 'gameScores'), where('scoreDate', '>=', startDate)));
    return snap.docs.map(flatten).filter((s) => s.uid && !excludedUids.has(s.uid));
}

/** Completed "Today's pictures" from `startDate` on ([{ uid, date, gold, ms }]), without the excluded players. */
export async function getPicturesSince(startDate, excludedUids) {
    const snap = await getDocs(query(collection(db, 'playerPictures'), where('date', '>=', startDate)));
    return snap.docs.map((d) => {
        const { uid, date, goldFrame, createdAt } = d.data();
        return { uid, date, gold: goldFrame === true, ms: createdAt?.toMillis?.() ?? null };
    }).filter((p) => !excludedUids.has(p.uid));
}

const historyCache = new Map();

/** Player histories (stats-calc.js#buildHistory) for the given uids, 8 queries at a time.
 * Cached, except that `refresh` re-reads players seen today (their history is still growing). */
export async function getHistories(uids, refresh = new Set()) {
    const todo = [...uids].filter((u) => !historyCache.has(u) || refresh.has(u));
    for (let i = 0; i < todo.length; i += 8) {
        await Promise.all(todo.slice(i, i + 8).map(async (uid) => {
            const snap = await getDocs(query(collection(db, 'gameScores'), where('userId', '==', uid)));
            historyCache.set(uid, buildHistory(snap.docs.map(flatten)));
        }));
    }
    return new Map([...uids].map((u) => [u, historyCache.get(u)]));
}

const sourceCache = new Map();

/** `playerSources/{uid}` for the given uids (null when none was saved). */
export async function getSources(uids) {
    const todo = [...uids].filter((u) => !sourceCache.has(u));
    for (let i = 0; i < todo.length; i += 8) {
        await Promise.all(todo.slice(i, i + 8).map(async (uid) => {
            try {
                const snap = await getDoc(doc(db, 'playerSources', uid));
                sourceCache.set(uid, snap.exists() ? snap.data() : null);
            } catch {
                sourceCache.set(uid, null);
            }
        }));
    }
    return new Map([...uids].map((u) => [u, sourceCache.get(u)]));
}

/** The accounts the page leaves out: every admin, plus the usernames listed in
 * config/statsSettings.excludedUsernames (e.g. the owner's own non-admin player account). */
export async function getExcludedUids(excludedUsernames = [], viewerUid = null) {
    const uids = new Set(viewerUid ? [viewerUid] : []);
    const [admins, ...names] = await Promise.all([
        getDocs(query(collection(db, 'registeredUsers'), where('isAdmin', '==', true))),
        ...excludedUsernames.map((u) => getDoc(doc(db, 'usernames', String(u).trim().toLowerCase())).catch(() => null)),
    ]);
    admins.docs.forEach((d) => uids.add(d.id));
    names.forEach((snap) => { if (snap?.exists() && snap.data().uid) uids.add(snap.data().uid); });
    return uids;
}
