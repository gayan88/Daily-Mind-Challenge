/**
 * Waypoint points rules (decision D4 in docs/waypoint-backlog.md; T-302, session WP-07). Pure
 * functions -- the mode data files call these and own the Firestore writes. Keep the caps in
 * firestore.rules' maxCreateScore() in step with the maxima noted here. Classic (D5) and the
 * Expedition (D6) are added in WP-09.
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
