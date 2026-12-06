// "Any 5 Dailies" rule (owner decision D10, task S-2): unit test for
// src/js/progression/progression-service.js#summarizeDailyDay() and the achievement wording.
// No emulators needed.   node tools/daily-day-test.mjs
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const prog = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/progression');
const { summarizeDailyDay, DAILIES_FOR_FULL_DAY } = await import(pathToFileURL(join(prog, 'progression-service.js')).href);
const { ACHIEVEMENTS } = await import(pathToFileURL(join(prog, 'achievement-registry.js')).href);

let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};

const WON = { won: true };
const LOST = { won: false };
const day = (...docs) => Object.fromEntries(docs.map((d, i) => [`game${i + 1}`, d]));

check(DAILIES_FOR_FULL_DAY === 5, 'a full day is 5 Dailies');

let s = summarizeDailyDay(day(WON, WON, WON, WON, null, null));
check(!s.fullDay && !s.flawlessDay && s.completed === 4, '4 of 6 done: not a full day');

s = summarizeDailyDay(day(WON, WON, WON, WON, WON, null));
check(s.fullDay && s.flawlessDay, '5 of 6 won: full and flawless');

s = summarizeDailyDay(day(WON, WON, WON, WON, LOST, null));
check(s.fullDay && !s.flawlessDay, '5 done, 4 won: full but not flawless');

s = summarizeDailyDay(day(WON, WON, WON, WON, LOST, WON));
check(s.fullDay && s.flawlessDay, '6 done, 5 won: flawless (reached on a later Daily)');

s = summarizeDailyDay(day(WON, WON, WON, WON, WON, WON, WON, null, null));
check(s.fullDay && s.needed === 5, 'with 9 games, 7 done is still a full day (needs 5)');

s = summarizeDailyDay(day(WON, WON, WON, null));
check(!s.fullDay && s.needed === 4, 'with only 4 games, every Daily is needed');
s = summarizeDailyDay(day(WON, WON, WON, WON));
check(s.fullDay && s.flawlessDay, 'with only 4 games, all 4 is a full day');

s = summarizeDailyDay({});
check(!s.fullDay && !s.flawlessDay, 'no games: never a full day');

const byId = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
for (const id of ['daily-mind-champion', 'perfect-day', 'triple-threat']) {
    check(byId[id] && byId[id].description.includes('any 5 Daily Challenges'), `${id} says "any 5 Daily Challenges": "${byId[id]?.description}"`);
    check(byId[id] && !/every Daily/i.test(byId[id].description), `${id} no longer says "every Daily"`);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
