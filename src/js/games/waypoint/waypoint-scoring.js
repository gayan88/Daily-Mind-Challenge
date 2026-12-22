/**
 * Waypoint points rules (decisions D4–D6 in docs/waypoint-backlog.md): Daily D4 (WP-07), Classic D5
 * and the Expedition D6 (WP-09). Pure functions -- the mode data files call these and own the
 * Firestore writes. Keep the caps in firestore.rules' maxCreateScore() in step with the maxima noted
 * here.
 */

export const COMPLETION_POINTS = 10;
export const TRUE_NORTH_BONUS = 5;
export const TIP_COST = 3;
/** A solve never scores less than this before the True North bonus (which needs no tips anyway). */
export const MIN_SOLVE_POINTS = 5;

/** Speed bonus by solve time: ≤1 min 10, ≤2 min 8, ≤4 min 6, otherwise 5. */
export function timeBonus(timeTakenSeconds) {
    if (timeTakenSeconds <= 60) return 10;
    if (timeTakenSeconds <= 120) return 8;
    if (timeTakenSeconds <= 240) return 6;
    return 5;
}

/**
 * Daily Challenge: 10 for solving + speed bonus − 3 per Route Tip, never below 5, + 5 for True
 * North (no tips and no "Clear line"). Max 25 (rules cap: 30). `penaltyPoints` is the (≤ 0)
 * deduction actually applied, so the breakdown always adds up.
 */
export function dailyPoints({ timeTakenSeconds, tips = 0, trueNorth = false }) {
    const completionPoints = COMPLETION_POINTS;
    const timeBonusPoints = timeBonus(timeTakenSeconds);
    const before = completionPoints + timeBonusPoints;
    const afterPenalty = Math.max(MIN_SOLVE_POINTS, before - TIP_COST * tips);
    const penaltyPoints = afterPenalty - before;
    const trueNorthPoints = trueNorth ? TRUE_NORTH_BONUS : 0;
    return { completionPoints, timeBonusPoints, penaltyPoints, trueNorthPoints, score: afterPenalty + trueNorthPoints };
}

export const CLASSIC_MULTIPLIER = { easy: 0.8, medium: 1, hard: 1.3 };

/**
 * Classic: the Daily formula, each part scaled by difficulty (Easy ×0.8, Medium ×1, Hard ×1.3) and
 * rounded, so the breakdown lines always add up to the total. Max 33 on Hard (rules cap: 40).
 */
export function classicPoints({ timeTakenSeconds, tips = 0, trueNorth = false, difficulty }) {
    const m = CLASSIC_MULTIPLIER[difficulty] ?? 1;
    const base = dailyPoints({ timeTakenSeconds, tips, trueNorth });
    const completionPoints = Math.round(base.completionPoints * m);
    const timeBonusPoints = Math.round(base.timeBonusPoints * m);
    const penaltyPoints = Math.round(base.penaltyPoints * m);
    const trueNorthPoints = Math.round(base.trueNorthPoints * m);
    return {
        completionPoints, timeBonusPoints, penaltyPoints, trueNorthPoints,
        score: completionPoints + timeBonusPoints + penaltyPoints + trueNorthPoints,
    };
}

/** Expedition, per board: solved 30 / ran out of time 10 (rules cap: 30). */
export const EXPEDITION_BOARD_PASS_POINTS = 30;
export const EXPEDITION_BOARD_FAIL_POINTS = 10;
/** On the Expedition's bonus doc, with the admin-set completion bonus, when all five boards were solved. */
export const CLEAN_EXPEDITION_BONUS = 25;

/**
 * The Expedition's bonus, once every board has been played: the admin-set completion bonus, + 25
 * for a clean expedition (every board solved in time). A timed-out board still banks its 10 and
 * the Expedition carries on, so every finished Expedition gets the completion bonus.
 */
export function expeditionBonusFor(tournament, attempt) {
    const boards = tournament.boards.length;
    const finished = attempt.currentPuzzleIndex >= boards;
    const clean = finished && attempt.puzzlesPassed === boards && attempt.puzzlesFailed === 0;
    const completionBonus = finished ? tournament.completionBonus : 0;
    const cleanBonus = clean ? CLEAN_EXPEDITION_BONUS : 0;
    return { finished, clean, completionBonus, cleanBonus, score: completionBonus + cleanBonus };
}
