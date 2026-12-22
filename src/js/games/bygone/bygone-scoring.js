/**
 * Bygone points rules (docs/bygone-backlog.md): Daily D6 (BY-10), Classic D7 and Odyssey D8 (BY-12). Pure
 * functions -- the mode data files call these and own the Firestore writes. Keep the caps in
 * firestore.rules' maxCreateScore() in step with the maxima noted here.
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

/** Classic (D7): the Daily parts scaled by level -- Easy ×0.8, Medium ×1, Hard ×1.3; themes ×1. */
export const CLASSIC_MULTIPLIER = { easy: 0.8, medium: 1, hard: 1.3, theme: 1 };

/**
 * Classic: the Daily formula (solved or partial), each part scaled and rounded so the breakdown lines
 * always add up. Max 33 on Hard (rules cap: 40).
 */
export function classicPoints({ won, checksUsed, clues, correct, spotOn, level = 'medium' }) {
    const m = CLASSIC_MULTIPLIER[level] ?? 1;
    const base = dailyPoints({ won, checksUsed, clues, correct, spotOn });
    const parts = {};
    for (const k of ['completionPoints', 'checkBonusPoints', 'penaltyPoints', 'spotOnPoints', 'partialPoints']) parts[k] = Math.round(base[k] * m);
    return { ...parts, score: parts.completionPoints + parts.checkBonusPoints + parts.penaltyPoints + parts.spotOnPoints + parts.partialPoints };
}

/** Odyssey (D8), per set: solved 30 / not solved (out of checks or time) 10 (rules cap: 30). */
export const ODYSSEY_SET_PASS_POINTS = 30;
export const ODYSSEY_SET_FAIL_POINTS = 10;
/** On the Odyssey's bonus doc, with the admin-set completion bonus, when all five sets were solved. */
export const ALL_SOLVED_BONUS = 25;

/** The Odyssey's bonus once every set is played: the completion bonus, + 25 if all were solved. */
export function odysseyBonusFor(tournament, attempt) {
    const n = tournament.sets.length;
    const finished = attempt.currentPuzzleIndex >= n;
    const allSolved = finished && attempt.puzzlesPassed === n && attempt.puzzlesFailed === 0;
    const completionBonus = finished ? tournament.completionBonus : 0;
    const allSolvedBonus = allSolved ? ALL_SOLVED_BONUS : 0;
    return { finished, allSolved, completionBonus, allSolvedBonus, score: completionBonus + allSolvedBonus };
}
