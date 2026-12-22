import {
    doc,
    getDoc,
    setDoc,
    runTransaction,
    serverTimestamp,
    collection,
    query,
    where,
    getDocs,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../../api/firebase-init.js';
import { awardShareXp } from '../../progression/xp-service.js';
import { getTodayDateString } from '../../utils/helpers.js';
import { ODYSSEY_SET_PASS_POINTS, ODYSSEY_SET_FAIL_POINTS, odysseyBonusFor } from './bygone-scoring.js';

/**
 * Odyssey (Bygone's Tournament, T-501, session BY-12) data layer -- the same shape and guarantees as
 * bygone-tournament-data.js (Odyssey): one attempt doc per player per Odyssey that only ever
 * advances, each set's points banked in the same transaction that advances it, an unsolved set
 * (out of checks or out of time) banks fewer points and the Odyssey moves on, and a retry-safe
 * one-shot completion bonus.
 *
 * An Odyssey (`bygoneTournaments/{id}`, built with bygone-builder.js#buildOdyssey) is `{ name, active,
 * completionBonus, sets: [5 sets of { events, grade, level }] }`. Time per set is global
 * (config/bygoneTournamentSettings, default 120 s). gameTypes: `bygone-tournament` (one doc per set,
 * 30 / 10) and `bygone-tournament-bonus` (completion bonus + 25 if all five solved; shares land here).
 */

const ATTEMPTS_COLLECTION = 'bygoneTournamentAttempts';

function attemptDocId(tournamentId, uid) {
    return `${tournamentId}_${uid}`;
}

function setScoreDocId(uid, tournamentId, setIndex) {
    return `${uid}_bygone-tournament_${tournamentId}_${setIndex}`;
}

function bonusScoreDocId(uid, tournamentId) {
    return `${uid}_bygone-tournament-bonus_${tournamentId}`;
}

export async function listActiveBygoneTournaments() {
    const q = query(collection(db, 'bygoneTournaments'), where('active', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** The player's progress doc for an Odyssey, or null if they haven't started it. */
export async function getAttempt(tournamentId, uid) {
    const snap = await getDoc(doc(db, ATTEMPTS_COLLECTION, attemptDocId(tournamentId, uid)));
    return snap.exists() ? snap.data() : null;
}

/** Fetches the progress doc, creating it at set 1 on first play (doubles as "resume"). */
export async function getOrStartAttempt(tournamentId, uid, profile) {
    const ref = doc(db, ATTEMPTS_COLLECTION, attemptDocId(tournamentId, uid));
    const existing = await getDoc(ref);
    if (existing.exists()) return existing.data();

    const data = {
        uid,
        displayName: profile.displayName,
        tournamentId,
        currentPuzzleIndex: 0,
        puzzlesPassed: 0,
        puzzlesFailed: 0,
        puzzleResults: [],
        startedAt: serverTimestamp(),
        completed: false,
        completedAt: null,
        bonusAwarded: false,
    };
    await setDoc(ref, data);
    return data;
}

/** True once every set has been played (the finish may still need saving). */
export function odysseyIsOver(tournament, attempt) {
    return attempt.currentPuzzleIndex >= tournament.sets.length;
}

/**
 * Records one set: banks 30 (solved) or 10 (not solved: out of checks or time) via a gameScores create and advances
 * the attempt, in one transaction. `puzzleResults` keeps `{ passed, timeTakenSeconds, correct, clues,
 * spotOn }` per set for the progress strip, the summary and the share text. Idempotent against a
 * client-level retry: a set already past `setIndex` is returned as-is, never scored twice.
 * Leaving mid-set (closing the tab) doesn't advance anything; the set restarts on return, as
 * in Quilt's Patchwork Run.
 */
export async function recordSetResult(tournament, uid, profile, { setIndex, passed, timeTakenSeconds, correct = 0, clues = 0, checksUsed = 0, spotOn = false }) {
    const attemptRef = doc(db, ATTEMPTS_COLLECTION, attemptDocId(tournament.id, uid));
    const scoreRef = doc(db, 'gameScores', setScoreDocId(uid, tournament.id, setIndex));

    return runTransaction(db, async (tx) => {
        const attemptSnap = await tx.get(attemptRef);
        if (!attemptSnap.exists()) return null;
        const attemptData = attemptSnap.data();
        if (attemptData.currentPuzzleIndex !== setIndex) return attemptData;

        const scoreSnap = await tx.get(scoreRef);
        if (!scoreSnap.exists()) {
            tx.set(scoreRef, {
                userId: uid,
                displayName: profile.displayName,
                isGuest: profile.kind === 'guest',
                gameType: 'bygone-tournament',
                score: passed ? ODYSSEY_SET_PASS_POINTS : ODYSSEY_SET_FAIL_POINTS,
                gameDate: `${tournament.id}_${setIndex}`, // deterministic key, not a calendar date
                scoreDate: getTodayDateString(),
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                puzzleIndex: setIndex,
                passed,
                correct,
                clues,
                checksUsed,
                spotOn: !!spotOn,
                timeTakenSeconds,
                createdAt: serverTimestamp(),
            });
        }

        const patch = {
            currentPuzzleIndex: attemptData.currentPuzzleIndex + 1,
            puzzlesPassed: attemptData.puzzlesPassed + (passed ? 1 : 0),
            puzzlesFailed: attemptData.puzzlesFailed + (passed ? 0 : 1),
            puzzleResults: [...(attemptData.puzzleResults || []), { passed, timeTakenSeconds, correct, clues, spotOn: !!spotOn }],
        };
        tx.update(attemptRef, patch);
        return { ...attemptData, ...patch };
    });
}

/**
 * One-shot completion bonus once every set has been played (same retry-safe single transaction
 * as quilt-tournament-data.js#completeTournamentIfNeeded). The bonus doc carries the Odyssey's
 * completion bonus + 25 when all five sets are solved (bygone-scoring.js#odysseyBonusFor), and is
 * where the share bonuses land. Returns the updated attempt (with `bonusAwarded: true`), the
 * attempt unchanged if it isn't over yet, or null if there's no attempt.
 */
export async function completeTournamentIfNeeded(uid, profile, tournament) {
    const attemptRef = doc(db, ATTEMPTS_COLLECTION, attemptDocId(tournament.id, uid));
    const bonusRef = doc(db, 'gameScores', bonusScoreDocId(uid, tournament.id));

    return runTransaction(db, async (tx) => {
        const attemptSnap = await tx.get(attemptRef);
        if (!attemptSnap.exists()) return null;
        const attemptData = attemptSnap.data();
        if (!odysseyIsOver(tournament, attemptData)) return attemptData;
        if (attemptData.bonusAwarded) return attemptData;

        const bonus = odysseyBonusFor(tournament, attemptData);
        const bonusSnap = await tx.get(bonusRef);
        if (!bonusSnap.exists()) {
            tx.set(bonusRef, {
                userId: uid,
                displayName: profile.displayName,
                isGuest: profile.kind === 'guest',
                gameType: 'bygone-tournament-bonus',
                score: bonus.score,
                gameDate: tournament.id, // deterministic key, not a calendar date
                scoreDate: getTodayDateString(),
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                completionBonus: bonus.completionBonus,
                allSolved: bonus.allSolved,
                allSolvedBonus: bonus.allSolvedBonus,
                sharedToFacebook: false,
                sharedWithFriends: false,
                createdAt: serverTimestamp(),
            });
        }

        const patch = { bonusAwarded: true, completed: true, completedAt: serverTimestamp() };
        tx.update(attemptRef, patch);
        return { ...attemptData, ...patch };
    });
}

async function applyShareBonus(uid, tournamentId, flag, amount) {
    const ref = doc(db, 'gameScores', bonusScoreDocId(uid, tournamentId));
    const result = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data()[flag]) {
            return { applied: false, newScore: snap.exists() ? snap.data().score : 0 };
        }
        const newScore = snap.data().score + amount;
        tx.update(ref, { score: newScore, [flag]: true, updatedAt: serverTimestamp() });
        return { applied: true, newScore };
    });
    if (result.applied) await awardShareXp(uid);
    return result;
}

/** Guarded one-time +20 / +10 share bonuses, applied to the Odyssey's bonus doc (its total is
 * spread over per-set docs, so callers track the running total themselves). */
export function markSharedToFacebook(uid, tournamentId) {
    return applyShareBonus(uid, tournamentId, 'sharedToFacebook', 20);
}

export function markSharedWithFriends(uid, tournamentId) {
    return applyShareBonus(uid, tournamentId, 'sharedWithFriends', 10);
}
