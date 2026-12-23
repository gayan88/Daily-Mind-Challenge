import {
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';

// Hardcoded fallbacks so the app works correctly even before an admin has visited admin.html
// to seed these documents in Firestore. admin.html writes these same shapes into config/*.
export const CONFIG_DEFAULTS = {
    dailyLoginReward: {
        points: 10,
        description: 'Daily login reward for registered users',
    },
    challengeExpiration: {
        days: 3,
        description: 'Challenge expires after N days',
    },
    myChallengesPageSize: {
        size: 15,
        description: 'Challenges shown per page in "My Challenges" on wordle.html (Load More fetches this many at a time)',
    },
    browseChallengesPageSize: {
        size: 15,
        description: 'Challenges shown per page in "Browse" on wordle.html (Load More fetches this many at a time)',
    },
    leaderboardPageSize: {
        size: 20,
        description: 'Rows shown per page on leaderboard.html (Load More reveals this many more at a time)',
    },
    challengeAttemptsPageSize: {
        size: 10,
        description: 'Attempts shown per page in a Challenge a Friend\'s "More Info" detail view (Load More fetches this many at a time)',
    },
    sudokuTournamentSettings: {
        puzzleCount: 10,
        timeLimitSeconds: 600,
        maxErrors: 3,
        description: 'Global rules applied to every Sudoku Tournament: puzzle count (a guideline for admins creating one), seconds allowed per puzzle, and errors allowed per puzzle before it\'s failed. The completion bonus is set per tournament when it\'s created.',
    },
    quiltTournamentSettings: {
        timeLimitSeconds: 180,
        description: 'Global rules applied to every Quilt Patchwork Run: seconds allowed per tile. Tile points (30 pass / 10 fail) and the +25 Perfect Patchwork bonus are fixed in code; the completion bonus is set per run when it\'s created.',
    },
    pounceTournamentSettings: {
        timeLimitSeconds: 240,
        lives: 9,
        description: 'Global rules applied to every Pounce Nine Lives Run: seconds allowed per board and lives for the whole run (1-9). Board points (30 solved / 10 out of time) and +5 per life left are fixed in code; the completion bonus is set per run when it\'s created.',
    },
    waypointTournamentSettings: {
        timeLimitSeconds: 180,
        description: 'Global rules applied to every Waypoint Expedition: seconds allowed per board. Board points (30 solved / 10 out of time) and the +25 clean-expedition bonus (all five solved) are fixed in code; the completion bonus is set per Expedition when it\'s created.',
    },
    tallyTournamentSettings: {
        timeLimitSeconds: 180,
        description: 'Global rules applied to every Tally Number Run: seconds allowed per board. Board points (30 solved / 10 out of time) and the +25 clean-run bonus (all five solved) are fixed in code; the completion bonus is set per run when it\'s created.',
    },
    bygoneTournamentSettings: {
        timeLimitSeconds: 120,
        description: 'Global rules applied to every Bygone Odyssey: seconds allowed per set. Set points (30 solved / 10 not solved) and the +25 all-five-solved bonus are fixed in code; the completion bonus is set per Odyssey when it\'s created.',
    },
    wordsearchTournamentSettings: {
        puzzleCount: 10,
        timeLimitSeconds: 300,
        completedPoints: 50,
        failedPoints: 10,
        description: 'Global rules applied to every Word Search Tournament: puzzle count (a guideline for admins creating one), seconds allowed per puzzle, and points awarded for completing/failing a puzzle. The completion bonus is set per tournament when it\'s created.',
    },
    cookieConsent: {
        enabled: true,
        description: 'Shows a cookie consent banner (Accept/Decline) to first-time visitors when on. Declining sets Google Consent Mode to denied for Analytics/ad cookies via Firebase Analytics\' setConsent(); accepting (or leaving this off entirely) leaves them at the default granted state.',
    },
    wordValidationAPI: {
        // v2, not v1 -- v1 returns 502 (not 404) for a word that doesn't exist, which makes it
        // impossible to distinguish "not a real word" from "the API is down".
        endpoint: 'https://api.dictionaryapi.dev/api/v2/entries/en/',
        // Admin on/off switch (src/js/games/wordle/wordle-word-validation.js#isRealWord()) --
        // when off, every guess/challenge word is accepted without calling the API at all, not
        // just treated as valid after a call. Defaults on, preserving existing behavior.
        enabled: true,
        description: 'Free Dictionary API endpoint for word validation',
    },
    statsSettings: {
        excludedUsernames: ['gayan', 'gayanw'],
        goalRegulars: 10,
        goalDate: '2027-01-31',
        description: 'Admin Stats page (/stats): usernames of accounts to leave out of every figure (admins are always left out), and the regular-players goal (players who played 3+ of the last 7 days) with its due date (YYYY-MM-DD).',
    },
    profanityList: {
        blockedWords: ['fuck', 'shit', 'asshole', 'bitch', 'damn', 'bastard', 'crap', 'dick'],
        description: 'Words blocked from display names',
    },
};

const cache = {};

/** Reads config/{docId}, falling back to CONFIG_DEFAULTS[docId] (or a caller-supplied default) if missing/unreadable. */
export async function getConfig(docId, fallbackDefaults = CONFIG_DEFAULTS[docId]) {
    if (cache[docId]) return cache[docId];
    try {
        const snap = await getDoc(doc(db, 'config', docId));
        const data = snap.exists() ? snap.data() : fallbackDefaults;
        cache[docId] = data;
        return data;
    } catch {
        return fallbackDefaults;
    }
}

/** Creates config/{docId} with defaults if it doesn't exist yet. Used once by admin.html on load. */
export async function ensureConfigDefaults(docId, defaults = CONFIG_DEFAULTS[docId]) {
    const ref = doc(db, 'config', docId);
    const snap = await getDoc(ref);
    if (snap.exists()) return snap.data();
    const data = { ...defaults, updatedAt: serverTimestamp() };
    await setDoc(ref, data);
    cache[docId] = data;
    return data;
}

export async function updateConfig(docId, fields) {
    const ref = doc(db, 'config', docId);
    const data = { ...fields, updatedAt: serverTimestamp() };
    await setDoc(ref, data, { merge: true });
    delete cache[docId];
}
