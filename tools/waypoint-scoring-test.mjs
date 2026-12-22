// Waypoint Daily scoring (D4, waypoint-scoring.js; session WP-07). Plain Node:
//   node tools/waypoint-scoring-test.mjs
import { dailyPoints, timeBonus } from '../src/js/games/waypoint/waypoint-scoring.js';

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
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
