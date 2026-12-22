/**
 * Bygone points rules (decisions D6 in docs/bygone-backlog.md; T-302, session BY-10). Pure functions --
 * the mode data files call these and own the Firestore writes. Keep the caps in firestore.rules'
 * maxCreateScore() in step with the maxima noted here. Classic (D7) and Odyssey (D8) follow in BY-12.
 */

export const COMPLETION_POINTS = 10;
/** Bonus by the check that solved the set: 1st 10, 2nd 6, 3rd 3. */
export const CHECK_BONUS = { 1: 10, 2: 6, 3: 3 };
export const CLUE_COST = 3;
/** A solve never scores less than this before Spot On (which needs no clues anyway). */
export const MIN_SOLVE_POINTS = 5;
export const SPOT_ON_BONUS = 5;
/** Not solved after three checks: points per event that was on its right date. */
export const PARTIAL_POINTS_PER_EVENT = 2;

/**
 * Daily: solved = 10 + check bonus − 3 per Era Clue (never below 5) + 5 Spot On (solved on the first
 * check, no clues) = max 25. Not solved = 2 per event on its right date (at most 4 can be right when
 * it isn't solved, so max 8). Max 25 (rules cap: 30). `penaltyPoints` is the (≤ 0) deduction actually
 * applied, so the breakdown always adds up.
 */
export function dailyPoints({ won, checksUsed = 3, clues = 0, correct = 0, spotOn = false }) {
    if (!won) {
        const partialPoints = PARTIAL_POINTS_PER_EVENT * Math.max(0, correct);
        return { completionPoints: 0, checkBonusPoints: 0, penaltyPoints: 0, spotOnPoints: 0, partialPoints, score: partialPoints };
    }
    const completionPoints = COMPLETION_POINTS;
    const checkBonusPoints = CHECK_BONUS[checksUsed] ?? 0;
    const before = completionPoints + checkBonusPoints;
    const afterPenalty = Math.max(MIN_SOLVE_POINTS, before - CLUE_COST * clues);
    const penaltyPoints = afterPenalty - before;
    const spotOnPoints = spotOn ? SPOT_ON_BONUS : 0;
    return { completionPoints, checkBonusPoints, penaltyPoints, spotOnPoints, partialPoints: 0, score: afterPenalty + spotOnPoints };
}
