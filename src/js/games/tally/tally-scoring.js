/**
 * Tally points rules (decisions D5, D6, D8 in docs/tally-backlog.md): Daily D5 (TA-07), Classic D6
 * and the Number Run D8 (used from TA-09). Pure functions -- the mode data files call these and own
 * the Firestore writes. Keep the caps in firestore.rules' maxCreateScore() in step with the maxima
 * noted here.
 */

export const COMPLETION_POINTS = 10;
export const BULLSEYE_BONUS = 5;
export const NUDGE_COST = 3;
/** A solve never scores less than this before the Bullseye bonus (which needs no Nudges anyway). */
export const MIN_SOLVE_POINTS = 5;

/** Speed bonus by solve time: ≤1 min 10, ≤2 min 8, ≤4 min 6, otherwise 5. */
export function timeBonus(timeTakenSeconds) {
    if (timeTakenSeconds <= 60) return 10;
    if (timeTakenSeconds <= 120) return 8;
    if (timeTakenSeconds <= 240) return 6;
    return 5;
}

/**
 * Daily Challenge: 10 for solving + speed bonus − 3 per Nudge, never below 5, + 5 for a Bullseye
 * (no Nudges and no Restart). Max 25 (rules cap: 30). `penaltyPoints` is the (≤ 0) deduction
 * actually applied, so the breakdown always adds up.
 */
export function dailyPoints({ timeTakenSeconds, nudges = 0, bullseye = false }) {
    const completionPoints = COMPLETION_POINTS;
    const timeBonusPoints = timeBonus(timeTakenSeconds);
    const before = completionPoints + timeBonusPoints;
    const afterPenalty = Math.max(MIN_SOLVE_POINTS, before - NUDGE_COST * nudges);
    const penaltyPoints = afterPenalty - before;
    const bullseyePoints = bullseye ? BULLSEYE_BONUS : 0;
    return { completionPoints, timeBonusPoints, penaltyPoints, bullseyePoints, score: afterPenalty + bullseyePoints };
}

export const CLASSIC_MULTIPLIER = { easy: 0.8, medium: 1, hard: 1.3 };

/**
 * Classic: the Daily formula, each part scaled by level (Easy ×0.8, Medium ×1, Hard ×1.3) and
 * rounded, so the breakdown lines always add up to the total. Max 33 on Hard (rules cap: 40).
 */
export function classicPoints({ timeTakenSeconds, nudges = 0, bullseye = false, difficulty }) {
    const m = CLASSIC_MULTIPLIER[difficulty] ?? 1;
    const base = dailyPoints({ timeTakenSeconds, nudges, bullseye });
    const completionPoints = Math.round(base.completionPoints * m);
    const timeBonusPoints = Math.round(base.timeBonusPoints * m);
    const penaltyPoints = Math.round(base.penaltyPoints * m);
    const bullseyePoints = Math.round(base.bullseyePoints * m);
    return {
        completionPoints, timeBonusPoints, penaltyPoints, bullseyePoints,
        score: completionPoints + timeBonusPoints + penaltyPoints + bullseyePoints,
    };
}

/** Number Run, per board: solved 30 / ran out of time 10 (rules cap: 30). */
export const RUN_BOARD_PASS_POINTS = 30;
export const RUN_BOARD_FAIL_POINTS = 10;
/** On the run's bonus doc, with the admin-set completion bonus, when all five boards were solved. */
export const CLEAN_RUN_BONUS = 25;

/**
 * The Number Run's bonus, once every board has been played: the admin-set completion bonus, + 25
 * for a clean run (every board solved in time). A timed-out board still banks its 10 and the run
 * carries on, so every finished run gets the completion bonus.
 */
export function runBonusFor(tournament, attempt) {
    const boards = tournament.boards.length;
    const finished = attempt.currentPuzzleIndex >= boards;
    const clean = finished && attempt.puzzlesPassed === boards && attempt.puzzlesFailed === 0;
    const completionBonus = finished ? tournament.completionBonus : 0;
    const cleanBonus = clean ? CLEAN_RUN_BONUS : 0;
    return { finished, clean, completionBonus, cleanBonus, score: completionBonus + cleanBonus };
}
