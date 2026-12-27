import { getDoc } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { profileDocRef } from '../auth/profile-ref.js';
import { checkPlayedTodayAll } from '../utils/points.js';
import { trackEvent } from '../utils/game-events.js';
import { escapeHtml, getTodayDateString } from '../utils/helpers.js';
import { LAUNCHED_GAMES, isGameLaunched } from './game-registry.js';
import {
    arrangePopup, isGamePage, nextButtonHtml, pictureHtml, seePictureHtml, todaysPicture, updateGamePage,
} from './game-page.js';
import { isFastestDaily, praiseFor, solvedCount } from './game-journey.js';
import { EMPTY, PICTURE_SQUARES, PROGRESS_LINES, pictureState, replaceGame, starGame } from './my-games.js';
import { collectPicture, getUserScores, loadPlayerSlots, saveSlots } from './picture-data.js';

// "Today's picture" on the game pages (docs/home-page-revamp.md), shared by all games. Each page adds
// one line after its Daily summary popup, showPictureStep(uid, 'tally'), and one on its "already
// played today" screen, addPictureLink(mount). Classic, tournaments and challenges don't use it.
// Pages with the new look (game-page.js) get the picture first in the popup; the others get it in a box
// under the points. Styles: components.css (.picture-step).

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z"/></svg>';
const labelOf = (id) => LAUNCHED_GAMES[id].label;
const joinNames = (ids) => ids.map(labelOf).join(', ').replace(/, ([^,]*)$/, ' and $1');
const linkHtml = (text) => `<a href="/" class="picture-step-link">${text}</a>`;

/** "Back to your picture" under the "already played today" message. */
export function addPictureLink(mount) {
    const box = document.createElement('div');
    box.className = 'picture-step-back';
    box.innerHTML = linkHtml('Back to your picture');
    mount.append(box);
}

/**
 * Adds the picture part to the summary popup that is open now: which piece was just revealed, or --
 * for a game that isn't starred -- the offer to star it. Also records the picture when this Daily
 * completes it. Never throws: without a connection the popup simply gets the link back.
 * `feat` (pages with the new look): something good about this round, e.g. "No mistakes!".
 */
export async function showPictureStep(uid, gameId, { feat = '' } = {}) {
    if (!isGameLaunched(gameId)) return;
    const breakdown = document.querySelector('.modal-overlay[id$="-summary-modal"] [class$="-summary-breakdown"]');
    if (!breakdown) return;
    let step;
    if (isGamePage()) {
        step = arrangePopup(breakdown);
    } else {
        step = document.createElement('div');
        step.className = 'picture-step';
        step.innerHTML = linkHtml('Back to your picture');
        breakdown.after(step);
    }

    try {
        const [profileSnap, played, scores] = await Promise.all([
            getDoc(profileDocRef(uid)),
            checkPlayedTodayAll(uid),
            isGamePage() ? getUserScores(uid).catch(() => null) : null,
        ]);
        const raw = profileSnap.data() ?? {};
        const slots = await loadPlayerSlots(uid, { raw }, raw.myGames ? [] : scores ?? await getUserScores(uid));
        const finished = new Set(Object.keys(played).filter((id) => played[id]));
        finished.add(gameId);
        const praise = scores
            ? praiseFor(labelOf(gameId), solvedCount(scores, gameId), feat, isFastestDaily(scores, gameId, getTodayDateString())) : feat;
        await render(step, { uid, gameId, slots, finished, scores, praise });
    } catch (err) {
        console.warn('picture step:', err);
    }
}

async function render(step, ctx) {
    const { uid, gameId, slots, finished } = ctx;
    const state = pictureState(slots, finished);
    const collected = await collectPicture(uid, state).catch(() => null); // tried again on the home page
    const label = labelOf(gameId);
    if (isGamePage()) {
        updateGamePage(ctx);
        renderPictureFirst(step, ctx, state, collected, await todaysPicture());
        return;
    }

    if (slots.includes(gameId)) {
        step.innerHTML = state.complete
            ? `<b>You revealed the whole picture!</b>${linkHtml("See today's picture")}`
            : `<b>You revealed a piece of today's picture!</b><span>${state.revealedCount} of ${PICTURE_SQUARES} pieces</span>${linkHtml('See your picture')}`;
        return;
    }
    if (state.complete) {
        step.innerHTML = `${collected === 'gold' ? "<b>You earned a gold frame for today's picture!</b>" : ''}${linkHtml('Back to your picture')}`;
        return;
    }

    step.classList.add('picture-step-offer');
    step.innerHTML = `${offerHtml(slots, gameId, finished)}${linkHtml('Back to your picture')}`;
    wireOffer(step, step, { uid, gameId, slots, finished }, () => {
        step.classList.remove('picture-step-offer');
        step.innerHTML = linkHtml('Back to your picture');
    });
}

/** The new popup: the picture with the piece just revealed, a line of praise, and the next game. */
function renderPictureFirst(step, ctx, state, collected, picture) {
    const { gameId, slots, finished, praise } = ctx;
    const revealed = slots.includes(gameId);
    const title = revealed ? (state.complete ? 'You revealed the whole picture!' : 'You revealed a piece!')
        : collected === 'gold' ? "You earned a gold frame for today's picture!" : step.dataset.title;
    // How many pieces are left is only said when there is no praise; the picture itself shows it.
    const text = !revealed ? '' : state.complete ? picture?.title ?? '' : praise ? '' : PROGRESS_LINES[state.revealedCount];
    const offered = !revealed && !state.complete;
    step.innerHTML = `
        ${pictureHtml(state, picture, revealed ? gameId : null)}
        <b>${escapeHtml(title)}</b>
        ${text ? `<span>${escapeHtml(text)}</span>` : ''}
        ${praise ? `<span class="game-praise">${escapeHtml(praise)}</span>` : ''}
        ${offered ? `<div class="picture-offer">${offerHtml(slots, gameId, finished)}</div>` : ''}
        ${nextButtonHtml(state)}
        ${seePictureHtml(state)}
    `;
    if (offered) {
        const box = step.querySelector('.picture-offer');
        wireOffer(step, box, ctx, () => box.remove());
    }
}

/** For a game that isn't starred: star it, instead of a game that isn't revealed yet (or for an
 * empty square). */
function offerHtml(slots, gameId, finished) {
    const label = labelOf(gameId);
    const { options } = starGame(slots, gameId, finished);
    const hasRoom = slots.includes(EMPTY);
    const locked = slots.filter((id) => finished.has(id));
    return `
        <b>${STAR} Enjoyed ${label}?</b>
        <span>Star it to put it in your picture${hasRoom ? '.' : ', instead of:'}</span>
        <div class="picture-step-choices">
            ${hasRoom ? `<button type="button" data-out="">Star ${label}</button>`
            : options.map((id) => `<button type="button" data-out="${id}">${labelOf(id)}</button>`).join('')}
            <button type="button" class="picture-step-no">Not now</button>
        </div>
        ${locked.length && !hasRoom ? `<span>${joinNames(locked)} ${locked.length > 1 ? 'are already revealed today, so they stay' : 'is already revealed today, so it stays'} until tomorrow.</span>` : ''}
    `;
}

/** `box` holds offerHtml(); a choice redraws the whole `step`. */
function wireOffer(step, box, ctx, close) {
    const { uid, gameId, slots, finished } = ctx;
    box.querySelector('.picture-step-no').addEventListener('click', close);
    box.querySelectorAll('[data-out]').forEach((button) => button.addEventListener('click', async () => {
        const { out } = button.dataset;
        const next = out ? replaceGame(slots, out, gameId, finished).slots : starGame(slots, gameId, finished).slots;
        box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        try {
            await saveSlots(uid, next);
        } catch {
            box.querySelectorAll('button').forEach((b) => { b.disabled = false; });
            box.querySelector('span').textContent = "That didn't save. Please check your connection and try again.";
            return;
        }
        trackEvent('star_changed', { game: gameId, action: 'add', from: 'game_page' });
        step.classList.remove('picture-step-offer');
        await render(step, { ...ctx, slots: next });
        step.querySelector('b')?.insertAdjacentText('afterbegin', 'Saved. ');
    }));
}
