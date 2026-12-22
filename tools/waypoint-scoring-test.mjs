// Waypoint scoring (waypoint-scoring.js): Daily D4 (WP-07), Classic D5 and Expedition D6 (WP-09). Plain Node:
//   node tools/waypoint-scoring-test.mjs
import { dailyPoints, timeBonus, classicPoints, expeditionBonusFor } from '../src/js/games/waypoint/waypoint-scoring.js';

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const sum = (p) => p.completionPoints + p.timeBonusPoints + p.penaltyPoints + p.trueNorthPoints;

check([1, 60, 61, 120, 121, 240, 241, 3600].map(timeBonus).join() === '10,10,8,8,6,6,5,5', 'speed bonus bands ≤1 / ≤2 / ≤4 min / else');
check(dailyPoints({ timeTakenSeconds: 30, tips: 0, trueNorth: true }).score === 25, 'best case: 10 + 10 + 5 True North = 25');
check(dailyPoints({ timeTakenSeconds: 30, tips: 0, trueNorth: false }).score === 20, 'no tips but a Clear: 20 (no True North)');
check(dailyPoints({ timeTakenSeconds: 90, tips: 1 }).score === 15, '1:30 with one tip: 10 + 8 − 3 = 15');
const many = dailyPoints({ timeTakenSeconds: 900, tips: 9 });
check(many.score === 5 && many.penaltyPoints === -10, 'many tips: never below 5, penalty is what was applied (−10)');
let maxScore = 0;
let addsUp = true;
for (let t = 1; t <= 600; t += 7) for (let tips = 0; tips <= 10; tips++) for (const trueNorth of [false, true]) {
    if (trueNorth && tips) continue;
    const p = dailyPoints({ timeTakenSeconds: t, tips, trueNorth });
    maxScore = Math.max(maxScore, p.score);
    if (sum(p) !== p.score || p.score < 5) addsUp = false;
}
check(addsUp, 'breakdown always adds up to the score, never below 5');
check(maxScore === 25 && maxScore <= 30, 'max 25, under the rules cap of 30');

// Classic (D5): Daily parts × 0.8 / 1 / 1.3, rounded per line.
const best = (difficulty) => classicPoints({ timeTakenSeconds: 30, tips: 0, trueNorth: true, difficulty }).score;
check(best('easy') === 20 && best('medium') === 25 && best('hard') === 33, `Classic best: Easy 20, Medium 25, Hard 33 (got ${best('easy')}/${best('medium')}/${best('hard')})`);
let classicOk = true;
let classicMax = 0;
for (const difficulty of ['easy', 'medium', 'hard']) for (let t = 1; t <= 600; t += 11) for (let tips = 0; tips <= 8; tips++) for (const trueNorth of [false, true]) {
    if (trueNorth && tips) continue;
    const p = classicPoints({ timeTakenSeconds: t, tips, trueNorth, difficulty });
    classicMax = Math.max(classicMax, p.score);
    if (sum(p) !== p.score || p.score < 4) classicOk = false;
}
check(classicOk, 'Classic: breakdown always adds up (lowest Easy score 4 = 5 × 0.8)');
check(classicMax === 33 && classicMax <= 40, 'Classic max 33, under the rules cap of 40');
check(classicPoints({ timeTakenSeconds: 90, tips: 1, difficulty: 'hard' }).score === Math.round(10 * 1.3) + Math.round(8 * 1.3) + Math.round(-3 * 1.3), 'Classic Hard 1:30 with one tip: 13 + 10 − 4 = 19');

// Expedition (D6): completion bonus once all 5 boards are played, + 25 if all 5 were solved.
const exp = { boards: [1, 2, 3, 4, 5], completionBonus: 100 };
const clean = expeditionBonusFor(exp, { currentPuzzleIndex: 5, puzzlesPassed: 5, puzzlesFailed: 0 });
check(clean.finished && clean.clean && clean.score === 125, 'Expedition: all 5 solved = bonus 100 + 25 clean');
const oneMiss = expeditionBonusFor(exp, { currentPuzzleIndex: 5, puzzlesPassed: 4, puzzlesFailed: 1 });
check(oneMiss.finished && !oneMiss.clean && oneMiss.score === 100, 'Expedition: one board timed out = bonus 100, no clean bonus');
const midway = expeditionBonusFor(exp, { currentPuzzleIndex: 3, puzzlesPassed: 3, puzzlesFailed: 0 });
check(!midway.finished && midway.score === 0, 'Expedition: nothing before the last board is played');

console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
