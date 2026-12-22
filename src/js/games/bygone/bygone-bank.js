/**
 * Bygone event bank (ticket T-101, session BY-02): the event format, the checker, and small year
 * helpers. Pure ES module (no DOM, no Firebase), so it runs under plain Node for
 * tools/bygone-bank-check.mjs and in the browser for Admin (BY-13) and the engine.
 *
 * An event (see docs/bygone-backlog.md §1):
 *   { id, title, detail, year, month?, day?, precision: 'year'|'month'|'day', category, region,
 *     fame: 1|2|3, source: 'https://…', checked?: 'claude+wiki-YYYY-MM-DD' }
 * `year` is an integer, BC years negative (44 BC = -44), no year 0. The game only ever shows the
 * year; month/day are for checking and tie-breaking.
 */

export const CATEGORIES = {
    science: 'Science',
    inventions: 'Inventions',
    exploration: 'Exploration',
    space: 'Space',
    politics: 'Politics',
    conflict: 'Conflict',
    sport: 'Sport',
    arts: 'Arts',
    culture: 'Culture',
    nature: 'Nature',
    disasters: 'Disasters',
};

export const REGIONS = {
    europe: 'Europe',
    'middle-east': 'Middle East',
    africa: 'Africa',
    asia: 'Asia',
    americas: 'Americas',
    oceania: 'Oceania',
    world: 'World / space',
};

/** Eras, used by the puzzle builder to spread a set across history. */
export const ERAS = [
    { id: 'ancient', label: 'Ancient', to: 499 },
    { id: 'medieval', label: 'Medieval', to: 1499 },
    { id: 'early-modern', label: 'Early modern', to: 1799 },
    { id: 'nineteenth', label: '1800s', to: 1899 },
    { id: 'modern', label: 'Modern', to: Infinity },
];

/** Events from the last 10 years aren't allowed (docs/bygone-backlog.md, content rules). */
export const RECENT_YEARS = 10;
export const EARLIEST_YEAR = -3000;

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function eraOf(year) {
    return ERAS.find((e) => year <= e.to).id;
}

/** How the game shows a year: "1903", "AD 79", "44 BC". */
export function formatYear(year) {
    if (year < 0) return `${-year} BC`;
    return year < 1000 ? `AD ${year}` : String(year);
}

function ordinal(n) {
    const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    return `${n}${s}`;
}

/**
 * The Era Clue text for a year: "1800s" for 1800–1899, "AD 400s", "1st century BC". (Years are
 * grouped as people say them -- 1800 is in "the 1800s" -- not by the strict century.)
 */
export function centuryLabel(year) {
    if (year < 0) return `${ordinal(Math.floor((-year - 1) / 100) + 1)} century BC`;
    const hundred = Math.floor(year / 100) * 100;
    return year < 1000 ? `AD ${hundred}s` : `${hundred}s`;
}

const words = (text) => String(text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

/**
 * Checks one event. Returns readable errors (empty = valid). `today` (a Date) sets the "last 10
 * years" limit, so tests can pin it.
 */
export function validateEvent(ev, { today = new Date() } = {}) {
    const errors = [];
    if (!ev || typeof ev !== 'object') return ['The event must be an object.'];
    const { id, title, detail, year, month, day, precision, category, region, fame, source } = ev;

    if (typeof id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 60) {
        errors.push('id must be lowercase words joined by hyphens (at most 60 characters).');
    }
    if (typeof title !== 'string' || title.trim().length < 8) errors.push('title is missing or too short.');
    else {
        if (title.length > 70) errors.push(`title is ${title.length} characters (at most 70).`);
        if (/\b\d{3,4}\b/.test(title)) errors.push('title must not contain a year or other 3–4 digit number.');
        if (/\b(BC|BCE|AD|CE)\b|\bcentury\b|\b\d{2,4}s\b/i.test(title)) errors.push('title must not give away the date (no BC/AD, centuries or decades).');
    }
    if (typeof detail !== 'string' || detail.trim().length < 10) errors.push('detail is missing or too short.');
    else if (detail.length > 160) errors.push(`detail is ${detail.length} characters (at most 160).`);

    const latest = today.getFullYear() - RECENT_YEARS;
    if (!Number.isInteger(year)) errors.push('year must be a whole number (negative for BC).');
    else if (year === 0) errors.push('There is no year 0: 1 BC is -1 and AD 1 is 1.');
    else if (year < EARLIEST_YEAR) errors.push(`year ${year} is earlier than ${-EARLIEST_YEAR} BC.`);
    else if (year > latest) errors.push(`year ${year} is too recent (events must be at least ${RECENT_YEARS} years old: ${latest} or earlier).`);

    if (!['year', 'month', 'day'].includes(precision)) errors.push('precision must be "year", "month" or "day".');
    else {
        const wantMonth = precision !== 'year';
        const wantDay = precision === 'day';
        if (wantMonth !== (month !== undefined)) errors.push(wantMonth ? 'month is missing for this precision.' : 'month is given but precision is "year".');
        if (wantDay !== (day !== undefined)) errors.push(wantDay ? 'day is missing for this precision.' : 'day is given but precision is not "day".');
        if (month !== undefined && !(Number.isInteger(month) && month >= 1 && month <= 12)) errors.push('month must be 1–12.');
        else if (day !== undefined && !(Number.isInteger(day) && day >= 1 && day <= DAYS_IN_MONTH[month - 1])) errors.push(`day ${day} doesn't exist in month ${month}.`);
    }

    if (!CATEGORIES[category]) errors.push(`category "${category}" isn't one of: ${Object.keys(CATEGORIES).join(', ')}.`);
    if (!REGIONS[region]) errors.push(`region "${region}" isn't one of: ${Object.keys(REGIONS).join(', ')}.`);
    if (![1, 2, 3].includes(fame)) errors.push('fame must be 1 (most people know it), 2 or 3 (keen players).');
    if (typeof source !== 'string' || !/^https:\/\/[^\s]+\.[^\s]+/.test(source)) errors.push('source must be an https link.');
    return errors;
}

/**
 * Checks a whole bank (or batch): every event's own errors, plus duplicate ids, duplicate or
 * near-identical titles, and two events on the same exact day (often the same happening twice).
 * Returns `{ errors: [string], warnings: [string] }`.
 */
export function bankProblems(events, opts = {}) {
    const errors = [];
    const warnings = [];
    const ids = new Map();
    const titles = new Map();
    const days = new Map();
    events.forEach((ev, i) => {
        const label = ev?.id ? `"${ev.id}"` : `Event ${i + 1}`;
        validateEvent(ev, opts).forEach((e) => errors.push(`${label}: ${e}`));
        if (!ev || typeof ev !== 'object') return;
        if (ids.has(ev.id)) errors.push(`${label}: the id is used twice.`);
        ids.set(ev.id, i);
        const key = words(ev.title).join(' ');
        if (titles.has(key)) errors.push(`${label}: same title as "${titles.get(key)}".`);
        titles.set(key, ev.id);
        if (ev.precision === 'day') {
            const d = `${ev.year}-${ev.month}-${ev.day}`;
            if (days.has(d)) warnings.push(`${label} and "${days.get(d)}" fall on the same day -- make sure they are different happenings.`);
            days.set(d, ev.id);
        }
    });
    // Near-identical titles: most of the meaningful words shared.
    const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'and', 'is', 'are', 'for', 'by', 'first', 'its', 'his', 'her']);
    const list = events.filter((e) => e && typeof e.title === 'string').map((e) => ({ id: e.id, w: new Set(words(e.title).filter((x) => !STOP.has(x))) }));
    for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
            const a = list[i].w;
            const b = list[j].w;
            const shared = [...a].filter((x) => b.has(x)).length;
            if (shared >= 3 && shared / Math.min(a.size, b.size) >= 0.75) warnings.push(`"${list[i].id}" and "${list[j].id}" have very similar titles.`);
        }
    }
    return { errors, warnings };
}

/** Counts for a batch report: by category, region, era and fame. */
export function bankSpread(events) {
    const count = (fn) => events.reduce((m, e) => { const k = fn(e); m[k] = (m[k] || 0) + 1; return m; }, {});
    return {
        total: events.length,
        category: count((e) => e.category),
        region: count((e) => e.region),
        era: count((e) => eraOf(e.year)),
        fame: count((e) => e.fame),
        bc: events.filter((e) => e.year < 0).length,
        before1500: events.filter((e) => e.year < 1500).length,
    };
}
