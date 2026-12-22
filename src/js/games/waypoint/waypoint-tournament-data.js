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
import { EXPEDITION_BOARD_PASS_POINTS, EXPEDITION_BOARD_FAIL_POINTS, expeditionBonusFor } from './waypoint-scoring.js';

/**
 * Expedition (Waypoint's Tournament, T-501, session WP-09) data layer -- the same shape and
 * guarantees as quilt-tournament-data.js (Patchwork Run): one attempt doc per player per Expedition
 * that only ever advances, each board's points banked in the same transaction that advances it, a
 * timed-out board banks fewer points and the Expedition moves on, and a retry-safe one-shot
 * completion bonus.
 *
 * An Expedition (`waypointTournaments/{id}`, admin-built with waypoint-generator.js#buildExpedition)
 * is `{ name, active, completionBonus, boards: [5 puzzles, 5×5 → 8×8] }`. The per-board countdown is
 * global (config/waypointTournamentSettings, default 180 s); the engine runs it ('expedition' mode).
 * gameTypes: `waypoint-tournament` (one doc per board, 30 / 10) and `waypoint-tournament-bonus` (the
 * completion doc: completion bonus + 25 for a clean expedition; the share bonuses land here).
 */

const ATTEMPTS_COLLECTION = 'waypointTournamentAttempts';

function attemptDocId(tournamentId, uid) {
    return `${tournamentId}_${uid}`;
}

function boardScoreDocId(uid, tournamentId, boardIndex) {
    return `${uid}_waypoint-tournament_${tournamentId}_${boardIndex}`;
}

function bonusScoreDocId(uid, tournamentId) {
    return `${uid}_waypoint-tournament-bonus_${tournamentId}`;
}

export async function listActiveWaypointTournaments() {
    const q = query(collection(db, 'waypointTournaments'), where('active', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** The player's progress doc for an Expedition, or null if they haven't started it. */
export async function getAttempt(tournamentId, uid) {
    const snap = await getDoc(doc(db, ATTEMPTS_COLLECTION, attemptDocId(tournamentId, uid)));
    return snap.exists() ? snap.data() : null;
}

/** Fetches the progress doc, creating it at board 1 on first play (doubles as "resume"). */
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

/** True once every board has been played (the finish may still need saving). */
export function expeditionIsOver(tournament, attempt) {
    return attempt.currentPuzzleIndex >= tournament.boards.length;
}

/**
 * Records one board: banks 30 (solved) or 10 (time ran out) via a gameScores create and advances
 * the attempt, in one transaction. `puzzleResults` keeps `{ passed, timeTakenSeconds, tips,
 * trueNorth }` per board for the map route, the summary and the share text. Idempotent against a
 * client-level retry: a board already past `boardIndex` is returned as-is, never scored twice.
 * Leaving mid-board (closing the tab) doesn't advance anything; the board restarts on return, as
 * in Quilt's Patchwork Run.
 */
export async function recordBoardResult(tournament, uid, profile, { boardIndex, passed, timeTakenSeconds, tips = 0, trueNorth = false }) {
    const attemptRef = doc(db, ATTEMPTS_COLLECTION, attemptDocId(tournament.id, uid));
    const scoreRef = doc(db, 'gameScores', boardScoreDocId(uid, tournament.id, boardIndex));

    return runTransaction(db, async (tx) => {
        const attemptSnap = await tx.get(attemptRef);
        if (!attemptSnap.exists()) return null;
        const attemptData = attemptSnap.data();
        if (attemptData.currentPuzzleIndex !== boardIndex) return attemptData;

        const scoreSnap = await tx.get(scoreRef);
        if (!scoreSnap.exists()) {
            tx.set(scoreRef, {
                userId: uid,
                displayName: profile.displayName,
                isGuest: profile.kind === 'guest',
                gameType: 'waypoint-tournament',
                score: passed ? EXPEDITION_BOARD_PASS_POINTS : EXPEDITION_BOARD_FAIL_POINTS,
                gameDate: `${tournament.id}_${boardIndex}`, // deterministic key, not a calendar date
                scoreDate: getTodayDateString(),
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                puzzleIndex: boardIndex,
                passed,
                tips,
                trueNorth: !!trueNorth,
                timeTakenSeconds,
                createdAt: serverTimestamp(),
            });
        }

        const patch = {
            currentPuzzleIndex: attemptData.currentPuzzleIndex + 1,
            puzzlesPassed: attemptData.puzzlesPassed + (passed ? 1 : 0),
            puzzlesFailed: attemptData.puzzlesFailed + (passed ? 0 : 1),
            puzzleResults: [...(attemptData.puzzleResults || []), { passed, timeTakenSeconds, tips, trueNorth: !!trueNorth }],
        };
        tx.update(attemptRef, patch);
        return { ...attemptData, ...patch };
    });
}

/**
 * One-shot completion bonus once every board has been played (same retry-safe single transaction
 * as quilt-tournament-data.js#completeTournamentIfNeeded). The bonus doc carries the Expedition's
 * completion bonus + 25 for a clean expedition (waypoint-scoring.js#expeditionBonusFor), and is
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
        if (!expeditionIsOver(tournament, attemptData)) return attemptData;
        if (attemptData.bonusAwarded) return attemptData;

        const bonus = expeditionBonusFor(tournament, attemptData);
        const bonusSnap = await tx.get(bonusRef);
        if (!bonusSnap.exists()) {
            tx.set(bonusRef, {
                userId: uid,
                displayName: profile.displayName,
                isGuest: profile.kind === 'guest',
                gameType: 'waypoint-tournament-bonus',
                score: bonus.score,
                gameDate: tournament.id, // deterministic key, not a calendar date
                scoreDate: getTodayDateString(),
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                completionBonus: bonus.completionBonus,
                cleanExpedition: bonus.clean,
                cleanBonus: bonus.cleanBonus,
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

/** Guarded one-time +20 / +10 share bonuses, applied to the Expedition's bonus doc (its total is
 * spread over per-board docs, so callers track the running total themselves). */
export function markSharedToFacebook(uid, tournamentId) {
    return applyShareBonus(uid, tournamentId, 'sharedToFacebook', 20);
}

export function markSharedWithFriends(uid, tournamentId) {
    return applyShareBonus(uid, tournamentId, 'sharedWithFriends', 10);
}
