import { doc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { readFirstTouch, cookiesDeclined, deriveSource } from '../utils/traffic-source.js';

const SAVED_KEY = 'dmc_source_saved'; // uid whose source this browser has already saved

/**
 * Saves where this player first came from as `playerSources/{uid}` (see utils/traffic-source.js),
 * once per player: firestore.rules only allow the owner to *create* it, never change it, and only
 * admins can read it (the admin Stats page). Called without awaiting from app.js#resolveSession on
 * every page load; it does nothing after the first success on this browser, nor when the visitor
 * declined cookies. A player who already has a source (e.g. from another browser) gets a denied
 * write, which is simply remembered as done.
 */
export async function recordPlayerSource(uid) {
    if (!uid || cookiesDeclined()) return;
    try {
        if (localStorage.getItem(SAVED_KEY) === uid) return;
    } catch {
        return; // no storage: we couldn't remember it was saved, so don't retry on every page
    }
    const touch = readFirstTouch()
        || { ...deriveSource(window.location.href, document.referrer), at: new Date().toISOString() };
    try {
        await setDoc(doc(db, 'playerSources', uid), {
            source: touch.source || 'direct',
            medium: touch.medium || '',
            campaign: touch.campaign || '',
            ref: touch.ref || '',
            landing: touch.landing || '/',
            at: String(touch.at || '').slice(0, 30),
            savedAt: serverTimestamp(),
        });
    } catch (err) {
        if (err?.code !== 'permission-denied') return; // offline etc. -- try again next page load
    }
    try { localStorage.setItem(SAVED_KEY, uid); } catch { /* storage unavailable */ }
}
