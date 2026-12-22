import {
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../../api/firebase-init.js';
import { getTodayDateString, formatDuration } from '../../utils/helpers.js';
import { dailyPoints } from './waypoint-scoring.js';

const PUZZLES_COLLECTION = 'waypointDailyPuzzles';

function dailyDocId(uid, dateString) {
    return `${uid}_waypoint_${dateString}`;
}

/**
 * Resolves the Daily Waypoint for `dateString` by a direct date lookup -- each waypointDailyPuzzles
 * doc is keyed by the exact "YYYY-MM-DD" it plays on, with a `_meta` doc ({ totalCount, firstDate,
 * lastDate }), the same scheme as pounce-daily-data.js: before `_meta.firstDate` it previews
 * puzzle #1; once launched, a pool that has run dry returns null ("not ready yet") rather than
 * repeating.
 *
 * Returns `{ challengeId, puzzle }` where `puzzle` is the engine's shape (`{ difficulty, size,
 * checkpoints, walls, solution }`, see waypoint-generator.js), or null.
 */
export async function getTodayChallenge(dateString = getTodayDateString()) {
    const metaSnap = await getDoc(doc(db, PUZZLES_COLLECTION, '_meta'));
    if (!metaSnap.exists() || !metaSnap.data().totalCount) return null;

    const { firstDate } = metaSnap.data();
    const lookupDate = dateString < firstDate ? firstDate : dateString;

    const puzzleSnap = await getDoc(doc(db, PUZZLES_COLLECTION, lookupDate));
    if (!puzzleSnap.exists()) return null;

    const { challengeNumber, difficulty = 'daily', size, checkpoints, walls = [], solution } = puzzleSnap.data();
    return {
        challengeId: challengeNumber,
        puzzle: { difficulty, size, checkpoints, walls, solution },
    };
}

/**
 * Writes today's Daily Waypoint result (waypoint-scoring.js#dailyPoints: 10 + speed bonus − 3 per
 * Route Tip, min 5, + 5 True North). Share bonuses are added later by
 * utils/points.js#markSharedToFacebook / #markSharedWithFriends (WP-08). Same race-safe create-only
 * pattern as pounce-daily-data.js -- returns the written fields; `null` if today's result already
 * exists (the page checks checkPlayedToday first); throws if the write is refused (e.g. rules).
 * Daily has no loss condition, so a recorded result is always `won: true`.
 */
export async function recordDailyResult(uid, profile, { challengeId, timeTakenSeconds, tips, clears, trueNorth }) {
    const today = getTodayDateString();
    const ref = doc(db, 'gameScores', dailyDocId(uid, today));

    const existing = await getDoc(ref);
    if (existing.exists()) return null;

    const points = dailyPoints({ timeTakenSeconds, tips, trueNorth });
    const data = {
        userId: uid,
        displayName: profile.displayName,
        isGuest: profile.kind === 'guest',
        gameType: 'waypoint',
        score: points.score,
        timeTaken: formatDuration(timeTakenSeconds * 1000),
        timeTakenSeconds,
        gameDate: today,
        scoreDate: today,
        challengeId,
        won: true,
        trueNorth,
        tips,
        clears,
        completionPoints: points.completionPoints,
        timeBonusPoints: points.timeBonusPoints,
        penaltyPoints: points.penaltyPoints,
        trueNorthPoints: points.trueNorthPoints,
        sharedToFacebook: false,
        sharedWithFriends: false,
        createdAt: serverTimestamp(),
    };

    try {
        await setDoc(ref, data);
        return data;
    } catch (err) {
        // Lost a race with another write to the same doc id: it's already recorded.
        if ((await getDoc(ref).catch(() => null))?.exists()) return null;
        throw err;
    }
}
