import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { firebaseConfig, IS_LOCAL } from '../api/firebase-config.js';
import { plainFields } from './daily-doc-values.js';

// Reads the day's puzzle with one plain web request instead of the Firestore SDK (docs/puzzle-first.md).
// The SDK first opens its own connection to the database in Singapore, which takes several trips there and
// back; a puzzle is public (firestore.rules), so it needs no connection and no account.

const HOST = IS_LOCAL ? 'http://localhost:8080' : 'https://firestore.googleapis.com';
const TIMEOUT_MS = 5000;

/** The data of a document everyone may read, or null when it doesn't exist. Falls back to the SDK when the
 * plain request fails (a network that blocks it, a slow answer), so it is never worse than before. */
export async function readPublicDoc(collectionName, id) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
    try {
        const res = await fetch(`${HOST}/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/${collectionName}/${encodeURIComponent(id)}`, { signal: stop.signal, cache: 'no-store' });
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`${collectionName}/${id}: ${res.status}`);
        return plainFields((await res.json()).fields);
    } catch {
        const snap = await getDoc(doc(db, collectionName, id));
        return snap.exists() ? snap.data() : null;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * The Daily puzzle of a date. Every `<game>DailyPuzzles` collection works the same: one doc per
 * "YYYY-MM-DD", and `_meta` ({ totalCount, firstDate, lastDate }). Before `firstDate` it is the first puzzle,
 * so a game can be looked at before its launch; a later date without a puzzle gives null ("not ready yet").
 */
export async function readDailyDoc(collectionName, date) {
    const puzzle = await readPublicDoc(collectionName, date);
    if (puzzle) return puzzle;
    const meta = await readPublicDoc(collectionName, '_meta');
    return meta?.totalCount && date < meta.firstDate ? readPublicDoc(collectionName, meta.firstDate) : null;
}
