import { trySessionOrGuest, showLoggedOutHeader } from '../app.js';
import { canStartEarly } from '../utils/early-start.js';
import { checkPlayedToday } from '../utils/points.js';

/**
 * Starts a game page (docs/puzzle-first.md). On the Daily tab the puzzle is shown straight away, while the
 * account is found (or a guest is made) in the background; otherwise the account comes first, as before.
 *
 *   game          the Daily's gameType
 *   mode          the tab to open
 *   wireModeTabs  (player, mode, early) => { stop(), dailyAgain() }. `player` = Promise<session | null>. With
 *                 `early`, the Daily is drawn without waiting for it.
 *   onNoPlayer / onAdmin   what to show instead of the game
 *   newPlayersOnly   only a first visit gets the puzzle before the account (Splotch)
 *   mustWait      (uid) => Promise<boolean>: today's puzzle may not be played (again) now
 */
export async function openGamePage({ game, mode, wireModeTabs, onNoPlayer, onAdmin, newPlayersOnly = false, mustWait = async (uid) => Boolean(await checkPlayedToday(uid, game)) }) {
    const early = mode === 'daily' && canStartEarly(game, { newPlayersOnly });
    const player = trySessionOrGuest();
    const tabs = early ? wireModeTabs(player, mode, true) : null;
    const session = await player;
    if (!session) {
        tabs?.stop();
        showLoggedOutHeader();
        onNoPlayer();
        return;
    }
    if (session.profile.isAdmin) {
        tabs?.stop();
        onAdmin();
        return;
    }
    if (!early) wireModeTabs(player, mode, false);
    // Finished on another device, or an hour's wait: the puzzle makes way for that screen.
    else if (await mustWait(session.uid).catch(() => false)) tabs.dailyAgain();
}

/** The tabs' `{ stop, dailyAgain }` and the order of renders, shared by every game page:
 *   const order = renderOrder(player, early);
 *   render(mode): const turn = order.next(mode); ... const who = await turn.player(); if (!who) return;
 * `who` = { uid, profile, early }. `early` = { session, isCurrent() } when the puzzle is drawn before uid and profile
 * are known: wait for `session` (null = no player) before saving anything. */
export function renderOrder(player, early) {
    let current = 0;
    let firstDaily = null; // the turn that drew the puzzle early
    let stopped = false;
    let waiting = early;
    const known = () => { waiting = false; };
    player.then(known, known);
    return {
        get stopped() { return stopped; },
        next(mode) {
            const id = ++current;
            const isCurrent = () => id === current && !stopped;
            return {
                isCurrent,
                async player() {
                    if (waiting && mode === 'daily') {
                        firstDaily = id;
                        return { early: { session: player, isCurrent } };
                    }
                    const session = await player;
                    return session && isCurrent() ? { uid: session.uid, profile: session.profile, early: null } : null;
                },
            };
        },
        stop() { stopped = true; },
        /** True while the early puzzle is still on the page. */
        isEarlyPuzzle: () => firstDaily !== null && firstDaily === current,
    };
}
