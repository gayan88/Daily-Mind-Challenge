import { logEvent } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';
import { analytics } from '../api/firebase-init.js';
import { trackGameCompleted as trackPixelGameCompleted } from './meta-pixel.js';

/**
 * Game events for Google Analytics (added 2026-12-08 for the Facebook ad test, so GA can show how
 * many visitors from each source start a game and how many finish one). Two events, both with the
 * same parameters:
 *
 *   game_start     -- the player's first tap, click or key press in a round (not just opening the
 *                     page), once per round mounted.
 *   game_complete  -- after the result is saved (the same moment as the Meta Pixel's GameCompleted,
 *                     which this module also fires, so every page calls just one function).
 *
 * Parameters: `game` (wordle, sudoku, wordsearch, connections, quilt, pounce, waypoint, tally, bygone) and `mode` (daily,
 * classic, tournament, challenge). They are register-able as custom dimensions in GA (Admin ->
 * Custom definitions) to split the reports by game. A null `analytics` (unsupported browser) makes
 * both a no-op; consent is handled by cookie-consent.js's setConsent(), as for page views.
 */

/** 'sudoku-classic' -> { game: 'sudoku', mode: 'classic' }; 'quilt' -> { game: 'quilt', mode: 'daily' }. */
export function splitGameType(gameType) {
    const [game, mode] = String(gameType).split('-');
    return { game, mode: mode || 'daily' };
}

/** Any other GA event. Today's picture sends `picture_completed` { gold_frame }, `share` { method,
 * content_type: 'picture', item_id: picture_full | picture_teaser } and `star_changed` { game, action,
 * from: home | game_page }. */
export function trackEvent(name, params) {
    if (!analytics) return;
    try {
        logEvent(analytics, name, params);
    } catch {
        // Tracking must never break a game.
    }
}

const sendEvent = (name, gameType) => trackEvent(name, splitGameType(gameType));

/** A finished game: GA game_complete + the Meta Pixel's GameCompleted. */
export function trackGameCompleted(gameType) {
    sendEvent('game_complete', gameType);
    trackPixelGameCompleted(gameType);
}

/** Keys that count as playing (letters, digits, Enter, Backspace, arrows), not Tab or shortcuts. */
function isPlayKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    return event.key.length === 1 || ['Enter', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key);
}

/**
 * Sends game_start on the player's first move in a round and returns `container` unchanged, so a
 * page can wrap the container it passes to its round: `container: watchFirstMove(el, 'sudoku')`.
 * A pointer press inside the container counts; so does a play key anywhere on the page while the
 * container is on it (Wordle takes typing from the whole page). Listeners go away after the
 * first move, or on the next event once the round has been replaced.
 */
export function watchFirstMove(container, gameType) {
    if (!container) return container;
    let done = false;
    const stop = () => {
        done = true;
        container.removeEventListener('pointerdown', onPointer, true);
        document.removeEventListener('keydown', onKey, true);
    };
    const fire = () => {
        if (done) return;
        stop();
        sendEvent('game_start', gameType);
    };
    function onPointer() { fire(); }
    function onKey(event) {
        if (!container.isConnected) { stop(); return; }
        const field = event.target.closest?.('input, textarea, select, [contenteditable="true"]');
        if (field && !container.contains(field)) return;
        if (isPlayKey(event)) fire();
    }
    container.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return container;
}
