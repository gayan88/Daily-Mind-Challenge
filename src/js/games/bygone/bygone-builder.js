/**
 * Bygone puzzle builder (ticket T-103, session BY-07). Pure ES module: makes sets of six events from
 * the event bank (bygone-bank.js format) for the Daily, Classic (by level or theme) and Odyssey. Seeded,
 * so the same bank + seed always gives the same sets.
 *
 * Rules (docs/bygone-backlog.md, decisions D3, D4, D9):
 *   - every set: six events, all years different and at least `minGap` years apart;
 *   - Daily: at least 3 categories and 3 eras, a fame mix of two fame-1, three fame-2, one fame-3
 *     (relaxed when the bank can't supply it), and preferably two pins in one century (so the Era
 *     Clue is worth taking); **no event within `repeatDays` (120) days of its last Daily use**;
 *   - Classic levels: Easy (≥ 40 years apart, mostly fame 1), Medium (≥ 10), Hard (≥ 2, fame 2–3);
 *     Classic themes: one category, ≥ 5 years apart;
 *   - Odyssey: five sets, Easy → Hard.
 * When the bank is too small for a rule, the builder relaxes the soft rules first (fame mix, shared
 * century) and throws a readable error only when a hard rule can't be met.
 */

import { mulberry32, stringToSeed } from '../../utils/helpers.js';
import { eraOf, CATEGORIES } from './bygone-bank.js';

export const SET_SIZE = 6;
export const DAILY_REPEAT_DAYS = 120;

export const LEVELS = {
    daily: { label: 'Daily', minGap: 10 },
    easy: { label: 'Easy', minGap: 40, fame: [1, 1, 1, 1, 2, 2] },
    medium: { label: 'Medium', minGap: 10, fame: [1, 2, 2, 2, 2, 3] },
    hard: { label: 'Hard', minGap: 2, fame: [2, 2, 2, 3, 3, 3] },
    theme: { label: 'Theme', minGap: 5 },
};
const DAILY_FAME = [1, 1, 2, 2, 2, 3];
export const ODYSSEY_LEVELS = ['easy', 'medium', 'medium', 'hard', 'hard'];
const ATTEMPTS = 400;

const century = (year) => (year < 0 ? `bc${Math.floor((-year - 1) / 100)}` : `ad${Math.floor(year / 100)}`);

/** The copy of an event stored inside a set (so later bank edits never change a past set). */
export function snapshot(ev) {
    return { id: ev.id, title: ev.title, detail: ev.detail, year: ev.year, category: ev.category };
}

/** How a set looks: smallest gap, fame, spread, and whether two pins share a century. */
export function gradeSet(events) {
    const years = events.map((e) => e.year).sort((a, b) => a - b);
    const gaps = years.slice(1).map((y, i) => y - years[i]);
    const centuries = years.map(century);
    return {
        minGap: Math.min(...gaps),
        fame: events.reduce((s, e) => s + (e.fame || 2), 0) / events.length,
        eras: new Set(years.map(eraOf)).size,
        categories: new Set(events.map((e) => e.category)).size,
        sharedCentury: new Set(centuries).size < centuries.length,
        span: years[years.length - 1] - years[0],
    };
}

/** Checks a finished set against its rules; returns readable problems (empty = fine). */
export function setProblems(events, { level = 'daily', theme = null } = {}) {
    const problems = [];
    const spec = LEVELS[theme ? 'theme' : level];
    if (events.length !== SET_SIZE) problems.push(`a set needs ${SET_SIZE} events, not ${events.length}.`);
    if (new Set(events.map((e) => e.id)).size !== events.length) problems.push('an event appears twice.');
    const g = gradeSet(events);
    if (!(g.minGap >= spec.minGap)) problems.push(`two dates are only ${g.minGap} years apart (at least ${spec.minGap}).`);
    if (theme && events.some((e) => e.category !== theme)) problems.push(`every event must be ${theme}.`);
    if (level === 'daily' && !theme) {
        if (g.categories < 3) problems.push(`only ${g.categories} categories (at least 3).`);
        if (g.eras < 3) problems.push(`only ${g.eras} eras (at least 3).`);
    }
    return problems;
}

function shuffled(list, rand) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/**
 * Picks one set from `pool` (events allowed today). `fameWant` is a list of fame levels to aim for
 * (null = any); `strict` adds the soft rules (fame mix, shared century). Returns events or null.
 */
function pickSet(pool, rand, { minGap, fameWant, needCategories = 0, needEras = 0, preferSharedCentury = false, strict }) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const order = shuffled(pool, rand);
        const chosen = [];
        const want = fameWant && strict ? [...fameWant] : null;
        for (const ev of order) {
            if (chosen.length === SET_SIZE) break;
            if (chosen.some((c) => Math.abs(c.year - ev.year) < minGap)) continue;
            if (want) {
                const k = want.indexOf(ev.fame);
                if (k < 0) continue;
                want.splice(k, 1);
            }
            chosen.push(ev);
        }
        if (chosen.length < SET_SIZE) continue;
        const g = gradeSet(chosen);
        if (g.categories < needCategories || g.eras < needEras) continue;
        if (strict && preferSharedCentury && !g.sharedCentury && attempt < ATTEMPTS / 2) continue;
        return chosen;
    }
    return null;
}

/**
 * A run of Daily sets, one per day, `count` long. `history` (optional) is `{ [eventId]: dayIndex }` of
 * past Dailies, day 0 being the first new set (so a set 30 days ago is -30). Returns
 * `{ sets: [{ events, grade, relaxed }], warnings }`; throws if a day can't be filled even with the
 * soft rules relaxed (the bank is too small for `repeatDays`).
 */
export function buildDailySets(bank, { count = 365, seed = '', repeatDays = DAILY_REPEAT_DAYS, history = {} } = {}) {
    const rand = mulberry32(stringToSeed(`bygone|daily|${seed}`));
    const lastUsed = new Map(Object.entries(history));
    const sets = [];
    let relaxedDays = 0;
    for (let day = 0; day < count; day++) {
        const pool = bank.filter((e) => !(lastUsed.has(e.id) && day - lastUsed.get(e.id) < repeatDays));
        const opts = { minGap: LEVELS.daily.minGap, fameWant: DAILY_FAME, needCategories: 3, needEras: 3, preferSharedCentury: true };
        let events = pickSet(pool, rand, { ...opts, strict: true });
        let relaxed = false;
        if (!events) { events = pickSet(pool, rand, { ...opts, strict: false }); relaxed = true; }
        if (!events) {
            throw new Error(`Day ${day + 1}: not enough events left to make a set (${pool.length} not used in the last ${repeatDays} days). Add events or shorten the repeat window.`);
        }
        if (relaxed) relaxedDays++;
        events.forEach((e) => lastUsed.set(e.id, day));
        sets.push({ events: events.map(snapshot), grade: gradeSet(events), relaxed });
    }
    const warnings = relaxedDays ? [`${relaxedDays} of ${count} Dailies didn't get the usual fame mix or a shared century.`] : [];
    return { sets, warnings };
}

/** `count` Classic sets for a level (easy / medium / hard) or a theme (a category). Events may repeat across sets. */
export function buildClassicSets(bank, { level = 'medium', theme = null, count = 100, seed = '' } = {}) {
    const rand = mulberry32(stringToSeed(`bygone|classic|${theme || level}|${seed}`));
    const pool = theme ? bank.filter((e) => e.category === theme) : bank;
    if (theme && !CATEGORIES[theme]) throw new Error(`Unknown theme "${theme}".`);
    const spec = LEVELS[theme ? 'theme' : level];
    if (!spec) throw new Error(`Unknown level "${level}".`);
    const sets = [];
    const seen = new Set();
    for (let i = 0; i < count; i++) {
        let events = null;
        for (let tries = 0; tries < 10 && !events; tries++) {
            const strict = tries < 5;
            const cand = pickSet(pool, rand, { minGap: spec.minGap, fameWant: spec.fame || null, strict, needEras: theme ? 0 : 2 });
            if (!cand) continue;
            const key = cand.map((e) => e.id).sort().join('|');
            if (seen.has(key)) continue; // never the same six twice
            seen.add(key);
            events = cand;
        }
        if (!events) throw new Error(`${theme ? `Theme "${theme}"` : `Level "${level}"`}: only ${sets.length} different sets could be made from ${pool.length} events.`);
        sets.push({ events: events.map(snapshot), grade: gradeSet(events), level: theme ? 'theme' : level, theme });
    }
    return { sets };
}

/** One Odyssey: five sets, Easy → Hard, with no event used twice in the run. */
export function buildOdyssey(bank, { seed = '' } = {}) {
    const used = new Set();
    return ODYSSEY_LEVELS.map((level, i) => {
        const pool = bank.filter((e) => !used.has(e.id));
        const { sets } = buildClassicSets(pool, { level, count: 1, seed: `${seed}|odyssey|${i}` });
        sets[0].events.forEach((e) => used.add(e.id));
        return sets[0];
    });
}

/** Themes with enough events for Classic theme sets (at least `min`). */
export function availableThemes(bank, min = 12) {
    const counts = {};
    bank.forEach((e) => { counts[e.category] = (counts[e.category] || 0) + 1; });
    return Object.keys(CATEGORIES).filter((c) => (counts[c] || 0) >= min);
}
