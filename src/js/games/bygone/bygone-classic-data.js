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
import { classicPoints } from './bygone-scoring.js';

const SETS_COLLECTION = 'bygoneClassicSets';

/**
 * Picks a Classic set (T-401, session BY-12) for a `level` (easy / medium / hard) or a `theme` (a
 * category), serving sets this player hasn't played first (their bygone-classic gameScores `setId`s;
 * two equality filters, so no composite index); once every set has been played it falls back to any
 * set but `excludeId` (the one just played). Returns `{ setId, set: { events }, level, theme }` or null.
 */
export async function getClassicSet(uid, { level = null, theme = null }, excludeId = null) {
    const filter = theme ? where('theme', '==', theme) : where('level', '==', level);
    const [poolSnap, playedSnap] = await Promise.all([
        getDocs(query(collection(db, SETS_COLLECTION), filter)),
        getDocs(query(collection(db, 'gameScores'), where('userId', '==', uid), where('gameType', '==', 'bygone-classic'))),
    ]);
    if (poolSnap.empty) return null;
    const played = new Set(playedSnap.docs.map((d) => d.data().setId));
    const unplayed = poolSnap.docs.filter((d) => !played.has(d.id) && d.id !== excludeId);
    const others = poolSnap.docs.length > 1 ? poolSnap.docs.filter((d) => d.id !== excludeId) : poolSnap.docs;
    const pool = unplayed.length ? unplayed : others;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const data = chosen.data();
    // A set is a theme set only when its level says so (a stray `theme` value can't change the scoring).
    const isTheme = data.level === 'theme' && typeof data.theme === 'string' && data.theme;
    return { setId: chosen.id, set: { events: data.events }, level: isTheme ? 'theme' : data.level, theme: isTheme ? data.theme : null };
}

/**
 * Writes one Classic set (classicPoints: the Daily formula × 0.8 / 1 / 1.3, themes × 1; partial credit
 * when unsolved). Unlimited replays, so each gets a unique `gameDate` token with the real date in
 * `scoreDate`. Returns the written fields, or null if the write was refused (logged).
 */
export async function recordClassicResult(uid, profile, { setId, level, theme, won, checksUsed, correct, clues, spotOn, timeTakenSeconds }) {
    const token = doc(collection(db, 'gameScores')).id;
    const ref = doc(db, 'gameScores', `${uid}_bygone-classic_${token}`);
    const scoreLevel = theme ? 'theme' : level;
    const points = classicPoints({ won, checksUsed, clues, correct, spotOn, level: scoreLevel });
    const data = {
        userId: uid,
        displayName: profile.displayName,
        isGuest: profile.kind === 'guest',
        gameType: 'bygone-classic',
        score: points.score,
        timeTaken: formatDuration(timeTakenSeconds * 1000),
        timeTakenSeconds,
        gameDate: token,
        scoreDate: getTodayDateString(),
        setId,
        level: scoreLevel,
        theme: theme || null,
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
        console.error('recordClassicResult: gameScores write failed', err);
        return null;
    }
}
