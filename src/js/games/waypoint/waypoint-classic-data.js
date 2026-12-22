import {
    collection,
    doc,
    getDocs,
    setDoc,
    query,
    where,
    serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../../api/firebase-init.js';
import { formatDuration, getTodayDateString } from '../../utils/helpers.js';
import { classicPoints } from './waypoint-scoring.js';

const PUZZLES_COLLECTION = 'waypointClassicPuzzles';

/**
 * Picks a board for `difficulty` (easy / medium / hard) from the admin-managed Classic pool, serving
 * boards this player has never solved first, from their own waypoint-classic gameScores
 * `puzzleId`s (two equality filters, so no composite index); once every board has been solved it
 * falls back to a random one other than `excludeId` (the one just played). Same as
 * pounce-classic-data.js. Returns `{ puzzleId, puzzle }` or null if none are seeded yet.
 */
export async function getClassicPuzzle(uid, difficulty, excludeId = null) {
    const [poolSnap, playedSnap] = await Promise.all([
        getDocs(query(collection(db, PUZZLES_COLLECTION), where('difficulty', '==', difficulty))),
        getDocs(query(collection(db, 'gameScores'), where('userId', '==', uid), where('gameType', '==', 'waypoint-classic'))),
    ]);
    if (poolSnap.empty) return null;

    const played = new Set(playedSnap.docs.map((d) => d.data().puzzleId));
    const unplayed = poolSnap.docs.filter((d) => !played.has(d.id) && d.id !== excludeId);
    const others = poolSnap.docs.length > 1 ? poolSnap.docs.filter((d) => d.id !== excludeId) : poolSnap.docs;
    const pool = unplayed.length ? unplayed : others;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    const { size, checkpoints, walls = [], solution } = chosen.data();
    return { puzzleId: chosen.id, puzzle: { difficulty, size, checkpoints, walls, solution } };
}

/**
 * Writes one Classic round (waypoint-scoring.js#classicPoints). Classic has no loss condition and
 * allows unlimited scored replays, so each round gets its own client-generated unique `gameDate`
 * token with the real calendar date in `scoreDate` (same pattern as pounce-classic-data.js).
 * Returns the written fields, or null if the write was refused (logged).
 */
export async function recordClassicResult(uid, profile, { puzzleId, difficulty, timeTakenSeconds, tips, clears, trueNorth }) {
    const token = doc(collection(db, 'gameScores')).id;
    const ref = doc(db, 'gameScores', `${uid}_waypoint-classic_${token}`);
    const points = classicPoints({ timeTakenSeconds, tips, trueNorth, difficulty });

    const data = {
        userId: uid,
        displayName: profile.displayName,
        isGuest: profile.kind === 'guest',
        gameType: 'waypoint-classic',
        score: points.score,
        timeTaken: formatDuration(timeTakenSeconds * 1000),
        timeTakenSeconds,
        gameDate: token,
        scoreDate: getTodayDateString(),
        puzzleId,
        difficulty,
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
        console.error('recordClassicResult: gameScores write failed', err);
        return null;
    }
}
