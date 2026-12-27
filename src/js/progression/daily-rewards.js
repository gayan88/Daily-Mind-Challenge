import { checkPlayedTodayAll } from '../utils/points.js';
import { profileKindOf } from '../auth/profile-ref.js';
import { summarizeDailyDay } from './progression-service.js';
import { awardDailyCompletionXp } from './xp-service.js';
import { advanceStreakForDailyCompletion } from './streak-service.js';

/**
 * XP, the full-day bonus and the streak for a Daily just finished: the one call every game page makes,
 * for members **and guests** (each on their own profile doc). Call it after the score is saved, so
 * today's count includes it. Never throws: the finish popup must open even if a write fails.
 * Hidden games are left out of the "any 5 Dailies" count by checkPlayedTodayAll().
 *
 * For a guest it then fires `dmc:guest-daily-complete` (`detail.won`), which utils/save-progress-popup.js
 * and the "Log in" line (utils/guest-start.js) listen for; an event keeps this module free of DOM code.
 */
export async function rewardDailyCompletion(uid, { won = true } = {}) {
    try {
        const playedToday = await checkPlayedTodayAll(uid).catch(() => ({})); // then without the full-day bonus
        const { fullDay, flawlessDay } = summarizeDailyDay(playedToday);
        await awardDailyCompletionXp(uid, fullDay, flawlessDay);
    } catch (err) {
        console.error('Daily XP not saved', err);
    }
    try {
        await advanceStreakForDailyCompletion(uid);
    } catch (err) {
        console.error('Streak not saved', err);
    }
    if (profileKindOf(uid) === 'guest') {
        window.dispatchEvent(new CustomEvent('dmc:guest-daily-complete', { detail: { won } }));
    }
}
