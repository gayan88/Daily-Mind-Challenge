// Unit checks for src/js/games/bygone/bygone-bank.js (session BY-02): broken events are caught with
// readable errors, and the year helpers read the way the game shows them. Plain Node:
//   node tools/bygone-bank-test.mjs
import { validateEvent, bankProblems, formatYear, centuryLabel, eraOf } from '../src/js/games/bygone/bygone-bank.js';

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const today = new Date(2026, 11, 22);
const good = {
    id: 'magna-carta', title: 'King John seals Magna Carta at Runnymede', detail: 'The charter limited the king\u2019s power.',
    year: 1215, month: 6, day: 15, precision: 'day', category: 'politics', region: 'europe', fame: 1,
    source: 'https://en.wikipedia.org/wiki/Magna_Carta',
};
const errs = (patch) => validateEvent({ ...good, ...patch }, { today });
check(errs({}).length === 0, 'a good event passes');
check(errs({ year: 0 }).some((e) => /no year 0/.test(e)), 'year 0 refused');
check(errs({ year: 2019 }).some((e) => /too recent/.test(e)), 'an event from the last 10 years refused');
check(errs({ year: 2016 }).length === 0, '2016 allowed in 2026');
check(errs({ title: 'Magna Carta is sealed in 1215' }).some((e) => /year/.test(e)), 'a year in the title refused');
check(errs({ title: 'A charter is sealed in the 13th century' }).some((e) => /give away/.test(e)), 'a century in the title refused');
check(errs({ title: 'Rome falls, AD style' }).some((e) => /give away/.test(e)), 'BC/AD in the title refused');
check(errs({ month: 2, day: 30 }).some((e) => /doesn't exist/.test(e)), '30 February refused');
check(errs({ precision: 'year' }).some((e) => /month is given/.test(e)), 'month given with precision "year" refused');
check(errs({ precision: 'month', day: undefined }).length === 0, 'precision "month" with a month and no day passes');
check(errs({ category: 'religion' }).some((e) => /category/.test(e)), 'unknown category refused');
check(errs({ region: 'mars' }).some((e) => /region/.test(e)), 'unknown region refused');
check(errs({ fame: 4 }).some((e) => /fame/.test(e)), 'fame outside 1–3 refused');
check(errs({ source: 'wikipedia' }).some((e) => /https/.test(e)), 'a source that isn\u2019t a link refused');
check(errs({ id: 'Magna Carta' }).some((e) => /id/.test(e)), 'an id with spaces/capitals refused');
const dup = bankProblems([good, { ...good }], { today });
check(dup.errors.some((e) => /used twice/.test(e)) && dup.errors.some((e) => /same title/.test(e)), 'duplicate id and title found');
const sameDay = bankProblems([good, { ...good, id: 'other', title: 'Barons and the king agree terms by the Thames' }], { today });
check(sameDay.warnings.some((w) => /same day/.test(w)), 'two events on the same day warned');
check([formatYear(1903), formatYear(79), formatYear(-44)].join('|') === '1903|AD 79|44 BC', 'formatYear: 1903 · AD 79 · 44 BC');
check([centuryLabel(1815), centuryLabel(1800), centuryLabel(410), centuryLabel(-44), centuryLabel(-490), centuryLabel(-100)].join('|') === '1800s|1800s|AD 400s|1st century BC|5th century BC|1st century BC',
    'centuryLabel: 1800s · AD 400s · 1st / 5th century BC');
check([eraOf(-44), eraOf(1066), eraOf(1776), eraOf(1815), eraOf(1969)].join() === 'ancient,medieval,early-modern,nineteenth,modern', 'eraOf');
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
