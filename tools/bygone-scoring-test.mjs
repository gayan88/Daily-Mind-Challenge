// Bygone scoring (bygone-scoring.js): Daily D6, Classic D7, Odyssey D8. Plain Node:
//   node tools/bygone-scoring-test.mjs
import { dailyPoints, classicPoints, odysseyBonusFor } from '../src/js/games/bygone/bygone-scoring.js';

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const sum = (p) => p.completionPoints + p.checkBonusPoints + p.penaltyPoints + p.spotOnPoints + p.partialPoints;

check(dailyPoints({ won: true, checksUsed: 1, clues: 0, spotOn: true }).score === 25, 'Spot On: 10 + 10 + 5 = 25');
check(dailyPoints({ won: true, checksUsed: 2, clues: 1 }).score === 13, 'check 2 with one clue: 10 + 6 − 3 = 13');
check(dailyPoints({ won: true, checksUsed: 3, clues: 0 }).score === 13, 'check 3, no clues: 10 + 3 = 13');
check(dailyPoints({ won: true, checksUsed: 3, clues: 9 }).score === 5, 'never below 5 when solved');
check(dailyPoints({ won: false, correct: 4 }).score === 8 && dailyPoints({ won: false, correct: 0 }).score === 0, 'unsolved: 2 per event right (4 → 8, 0 → 0)');
let ok = true;
let max = 0;
for (const won of [true, false]) for (let c = 1; c <= 3; c++) for (let clues = 0; clues <= 6; clues++) for (let correct = 0; correct <= (won ? 6 : 4); correct++) {
    const spotOn = won && c === 1 && clues === 0;
    const p = dailyPoints({ won, checksUsed: c, clues, correct, spotOn });
    if (sum(p) !== p.score) ok = false;
    max = Math.max(max, p.score);
    for (const level of ['easy', 'medium', 'hard', 'theme']) {
        const q = classicPoints({ won, checksUsed: c, clues, correct, spotOn, level });
        if (sum(q) !== q.score) ok = false;
    }
}
check(ok, 'every breakdown adds up to its score (Daily and Classic)');
check(max === 25, 'Daily max 25 (rules cap 30)');
const best = (level) => classicPoints({ won: true, checksUsed: 1, clues: 0, spotOn: true, level }).score;
check(best('easy') === 20 && best('medium') === 25 && best('hard') === 33 && best('theme') === 25, `Classic best: Easy 20, Medium 25, Hard 33, theme 25 (rules cap 40)`);
check(classicPoints({ won: false, correct: 3, level: 'hard' }).score === 8, 'Classic unsolved Hard: round(6 × 1.3) = 8');
const t = { sets: [1, 2, 3, 4, 5], completionBonus: 100 };
check(odysseyBonusFor(t, { currentPuzzleIndex: 5, puzzlesPassed: 5, puzzlesFailed: 0 }).score === 125, 'Odyssey: all five solved = 100 + 25');
check(odysseyBonusFor(t, { currentPuzzleIndex: 5, puzzlesPassed: 4, puzzlesFailed: 1 }).score === 100, 'Odyssey: one not solved = 100');
check(odysseyBonusFor(t, { currentPuzzleIndex: 3, puzzlesPassed: 3, puzzlesFailed: 0 }).score === 0, 'Odyssey: nothing before the end');
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
