// The weekly painting in Firestore. It needs no collections of its own:
//   wordleDailyWords/{date}.splotch = { word, file, title, shape, at, line }   the day's word and its part of the painting
//   wordleDailyAttempts/{uid}_{date}.won                                       that part is painted
// So a day that was solved is painted, and an earlier day played later is only marked as painted: no score, no streak.
import { collection, getDocs, query, where } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../../api/firebase-init.js';
import { getDailyAttemptState, recordDailyAttempt } from '../wordle/wordle-daily-data.js';
import { readPublicDoc } from '../../utils/daily-doc.js';
import { addDaysToDateString, getTodayDateString } from '../../utils/helpers.js';
import { datesOfWeek, mondayOf } from './splotch-painting.js';

const dayCache = new Map(); // date -> Promise<doc data | null>

function readDay(date) {
    if (!dayCache.has(date)) {
        const load = readPublicDoc('wordleDailyWords', date);
        load.catch(() => dayCache.delete(date));
        dayCache.set(date, load);
    }
    return dayCache.get(date);
}

/**
 * The week of `date` for a player, or null when it has no painting: { monday, file, title, days: [7 x { date, future,
 * challengeId, word, shape, at, line, painted }] }. The words of days still to come are never read.
 * Without a `uid` (the player isn't known yet) nothing is painted.
 */
export async function getWeek(uid, date, today = getTodayDateString()) {
    const dates = datesOfWeek(mondayOf(date));
    const days = await Promise.all(dates.map(async (day) => {
        if (day > today) return { date: day, future: true, painted: false };
        const [data, attempt] = await Promise.all([readDay(day), uid ? getDailyAttemptState(uid, day) : null]);
        const { word, shape, at, line, file, title } = data?.splotch ?? {};
        return { date: day, future: false, challengeId: data?.challengeNumber, word: word?.toUpperCase(), shape, at, line, file, title, painted: attempt?.won === true };
    }));
    const { file, title } = days.find((day) => day.date === date && day.file) ?? days.find((day) => day.file) ?? {};
    if (!file) return null;
    return { monday: dates[0], file, title, days: days.map((day) => (day.future || day.file === file ? day : { ...day, missing: true, painted: false })) };
}

/** The painting for the board: the parts known so far. `current` = the date being played. */
export function sceneOf(week, current = null) {
    const known = week.days.filter((day) => day.shape);
    return { file: week.file, title: week.title, count: 7, parts: known, current: known.findIndex((day) => day.date === current) };
}

export const isWeekPainted = (week) => week.days.every((day) => day.painted);

/** Last week, when its painting still has grey parts (it can be finished for one more week). */
export async function getUnfinishedLastWeek(uid, today = getTodayDateString()) {
    const week = await getWeek(uid, addDaysToDateString(mondayOf(today), -7), today);
    return week && !isWeekPainted(week) && week.days.some((day) => day.word && !day.painted) ? week : null;
}

/** Marks an earlier day as painted: solved later, or filled in with "Show me". Gives no points. */
export const paintEarlierDay = (uid, date) => recordDailyAttempt(uid, true, date);

/** The player's finished paintings, newest first: [{ monday, file, title }]. */
export async function getFinishedPaintings(uid) {
    const snap = await getDocs(query(collection(db, 'wordleDailyAttempts'), where('uid', '==', uid)));
    const counts = new Map();
    snap.docs.map((d) => d.data()).filter((d) => d.won === true).forEach((d) => {
        const monday = mondayOf(d.date);
        counts.set(monday, (counts.get(monday) ?? 0) + 1);
    });
    const weeks = [...counts].filter(([, count]) => count === 7).map(([monday]) => monday).sort().reverse();
    const found = await Promise.all(weeks.map(async (monday) => {
        const painting = (await readDay(monday).catch(() => null))?.splotch;
        return painting ? { monday, file: painting.file, title: painting.title } : null;
    }));
    return found.filter(Boolean);
}
