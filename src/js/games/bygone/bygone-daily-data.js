import {
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../../api/firebase-init.js';
import { getTodayDateString, formatDuration } from '../../utils/helpers.js';
import { dailyPoints } from './bygone-scoring.js';

const PUZZLES_COLLECTION = 'bygoneDailyPuzzles';

function dailyDocId(uid, dateString) {
    return `${uid}_bygone_${dateString}`;
}

/**
 * Resolves the Daily Bygone for `dateString` by a direct date lookup -- each bygoneDailyPuzzles doc is
 * keyed by the exact "YYYY-MM-DD" it plays on, with a `_meta` doc ({ totalCount, firstDate, lastDate }),
 * the same scheme as the other games: before `_meta.firstDate` it previews set #1; once launched, a
 * pool that has run dry returns null ("not ready yet") rather than repeating.
 *
 * Returns `{ challengeId, set: { events } }` (events are the snapshots stored in the set), or null.
 */
export async function getTodayChallenge(dateString = getTodayDateString()) {
    const metaSnap = await getDoc(doc(db, PUZZLES_COLLECTION, '_meta'));
    if (!metaSnap.exists() || !metaSnap.data().totalCount) return null;
    const { firstDate } = metaSnap.data();
    const lookupDate = dateString < firstDate ? firstDate : dateString;
    const snap = await getDoc(doc(db, PUZZLES_COLLECTION, lookupDate));
    if (!snap.exists()) return null;
    const { challengeNumber, events } = snap.data();
    return { challengeId: challengeNumber, set: { events } };
}

/**
 * Writes today's Daily Bygone result (bygone-scoring.js#dailyPoints), solved or not -- the Daily is one
 * attempt a day (D10), so an unsolved set is saved too, with `won: false` and its partial points.
 * Share bonuses are added later (BY-11). Same race-safe create-only pattern as the other games:
 * returns the written fields; `null` if today's result already exists (the page checks first);
 * throws if the write is refused (e.g. rules).
 */
export async function recordDailyResult(uid, profile, { challengeId, won, checksUsed, correct, clues, spotOn, timeTakenSeconds }) {
    const today = getTodayDateString();
    const ref = doc(db, 'gameScores', dailyDocId(uid, today));
    const existing = await getDoc(ref);
    if (existing.exists()) return null;

    const points = dailyPoints({ won, checksUsed, clues, correct, spotOn });
    const data = {
        userId: uid,
        displayName: profile.displayName,
        isGuest: profile.kind === 'guest',
        gameType: 'bygone',
        score: points.score,
        timeTaken: formatDuration(timeTakenSeconds * 1000),
        timeTakenSeconds,
        gameDate: today,
        scoreDate: today,
        challengeId,
        won,
        checksUsed,
        correct,
        clues,
        spotOn: !!spotOn,
        completionPoints: points.completionPoints,
        checkBonusPoints: points.checkBonusPoints,
        penaltyPoints: points.penaltyPoints,
        spotOnPoints: points.spotOnPoints,
        partialPoints: points.partialPoints,
        sharedToFacebook: false,
        sharedWithFriends: false,
        createdAt: serverTimestamp(),
    };
    try {
        await setDoc(ref, data);
        return data;
    } catch (err) {
        if ((await getDoc(ref).catch(() => null))?.exists()) return null; // lost a race: already recorded
        throw err;
    }
}
