import { loadHeaderFooter, trySession } from '../app.js';
import { icon } from '../utils/icons.js';
import { escapeHtml, getQueryParam, getTodayDateString } from '../utils/helpers.js';
import { calculateRankProgress } from '../progression/rank-service.js';
import { syncDailyMissions } from '../progression/mission-service.js';
import { LAUNCHED_GAMES } from '../progression/game-registry.js';
import {
    PICTURE_SQUARES, collectionCounts, fastestTimeOfTheDay, finishedDailies, pictureState,
    replaceGame, starGame, unstarGame,
} from '../progression/my-games.js';
import {
    collectPicture, getCollection, getPicture, getUserScores, loadPlayerSlots, loadVisitorSlots, saveSlots,
} from '../progression/picture-data.js';
import { openShare, wireShareModal } from '../progression/share-card.js';
import { trackEvent } from '../utils/game-events.js';
import {
    signUpWithUsername,
    linkGuestToPassword,
    loginWithUsername,
    requestPasswordReset,
    friendlyAuthErrorMessage,
} from '../auth/auth.js';
import {
    createRegisteredProfile,
    convertGuestToMember,
    rememberPendingConversion,
    getGuestProgressSummary,
    isUsernameTaken,
    loadSessionProfile,
    BannedError,
} from '../auth/user-profile.js';
import { containsBlockedWord } from '../utils/profanity.js';
import { trackCompleteRegistration } from '../utils/meta-pixel.js';
import { startGuestSession } from '../utils/guest-start.js';
import { looksLikeGuestName, usernameSuggestionFor } from '../utils/guest-names.js';

// The resolved session (or null), set in init() -- the sign-in box behaves differently for a
// signed-in guest: Sign Up becomes "save my progress" (same account, nothing lost), and Log In
// first warns that guest progress can't be merged into a different, existing account.
let activeSession = null;

function isGuestSession() {
    return activeSession?.profile.kind === 'guest';
}

/* ---------- Sign-in modal ---------- */

let pendingRedirect = null;

function openAuthModal(redirectTarget) {
    pendingRedirect = redirectTarget || null;
    document.getElementById('auth-modal').hidden = false;
}

/** A signed-in guest choosing "Log in to an account" from the header menu: Log In tab, no Guest
 * tab. The login handler warns first if the guest has progress that would be left behind. */
function openGuestLoginModal() {
    document.getElementById('tab-guest').hidden = true;
    document.getElementById('tab-login').click();
    openAuthModal(getQueryParam('redirect') || '/');
}

/** "Save your progress" mode, for a signed-in guest (header menu / profile / nudge link to
 * `/?save=1`): opens straight on Sign Up with an intro, no Guest tab, and a suggested username. */
function openSaveProgressModal() {
    document.getElementById('auth-save-intro').hidden = false;
    document.getElementById('tab-guest').hidden = true;
    document.getElementById('tab-signup').click();
    const usernameInput = document.getElementById('signup-username');
    if (!usernameInput.value) usernameInput.value = usernameSuggestionFor(activeSession.profile.displayName);
    document.getElementById('signup-submit').textContent = 'Save My Progress';
    openAuthModal('/profile');
}

function closeAuthModal() {
    document.getElementById('auth-modal').hidden = true;
}

function setLoggedOutHeaderState() {
    document.getElementById('user-menu-loggedout')?.removeAttribute('hidden');
    document.getElementById('user-menu-loggedin')?.setAttribute('hidden', '');
    document.getElementById('header-login-btn')?.addEventListener('click', () => openAuthModal());
}

function wireModalDismiss() {
    document.getElementById('auth-modal-close').addEventListener('click', closeAuthModal);
    document.getElementById('auth-modal').addEventListener('click', (e) => {
        if (e.target.id === 'auth-modal') closeAuthModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !document.getElementById('auth-modal').hidden) closeAuthModal();
    });
}

function wireAuthForms() {
    const errorEl = document.getElementById('auth-error');

    function showError(message) {
        errorEl.textContent = message;
        errorEl.classList.add('visible');
    }

    function clearError() {
        errorEl.classList.remove('visible');
    }

    function goToApp() {
        window.location.href = pendingRedirect || getQueryParam('redirect') || '/';
    }

    const tabs = {
        guest: { tab: document.getElementById('tab-guest'), panel: document.getElementById('panel-guest') },
        login: { tab: document.getElementById('tab-login'), panel: document.getElementById('panel-login') },
        signup: { tab: document.getElementById('tab-signup'), panel: document.getElementById('panel-signup') },
    };

    function selectTab(name) {
        clearError();
        Object.entries(tabs).forEach(([key, { tab, panel }]) => {
            tab.classList.toggle('active', key === name);
            panel.classList.toggle('active', key === name);
        });
    }

    Object.entries(tabs).forEach(([key, { tab }]) => tab.addEventListener('click', () => selectTab(key)));

    async function withErrorHandling(fn) {
        clearError();
        try {
            await fn();
        } catch (err) {
            if (err instanceof BannedError) {
                showError(`Your account has been banned. Reason: ${err.message}`);
            } else {
                showError(friendlyAuthErrorMessage(err));
            }
        }
    }

    function onFormSubmit(formId, handler) {
        document.getElementById(formId).addEventListener('submit', (e) => {
            e.preventDefault();
            withErrorHandling(handler);
        });
    }

    onFormSubmit('guest-form', async () => {
        if (activeSession) { goToApp(); return; } // already playing (as a guest or member)
        await startGuestSession();
        goToApp();
    });

    onFormSubmit('login-form', async () => {
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        if (!username || !password) throw new Error('Please enter your username and password.');

        // A guest logging in to a member account: the guest's progress can't be merged into it, so
        // say so (only when there's something to lose) and let them choose.
        if (isGuestSession()) {
            const summary = await getGuestProgressSummary(activeSession.uid);
            if (summary.scoreCount > 0 || summary.xp > 0) {
                const ok = window.confirm(`You're playing as ${summary.displayName} with ${summary.points.toLocaleString()} points and ${summary.xp.toLocaleString()} XP. `
                    + 'That guest progress can\'t be moved into an existing account, and it will be left behind. '
                    + 'To keep it instead, use Sign Up to save this guest as a new account.\n\nLog in anyway?');
                if (!ok) return;
            }
            // No sign-out first: logging in replaces the guest session only if it succeeds, so a
            // mistyped password leaves the guest still signed in.
        }

        const user = await loginWithUsername(username, password);
        await loadSessionProfile(user); // throws BannedError and signs out if banned
        goToApp();
    });

    document.getElementById('forgot-password-link').addEventListener('click', (e) => {
        e.preventDefault();
        withErrorHandling(async () => {
            const username = window.prompt('Enter your username to receive a password reset email:');
            if (!username) return;
            await requestPasswordReset(username);
            showError('If that account has a recovery email on file, a reset link has been sent.');
        });
    });

    const PASSWORD_RULE = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

    onFormSubmit('signup-form', async () => {
        const username = document.getElementById('signup-username').value.trim();
        const displayName = document.getElementById('signup-displayname').value.trim();
        const password = document.getElementById('signup-password').value;
        const email = document.getElementById('signup-email').value.trim();

        if (!username || !displayName || !password) throw new Error('Username, display name, and password are required.');
        if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) throw new Error('Username must be 3-24 characters: letters, numbers, underscores.');
        if (!PASSWORD_RULE.test(password)) throw new Error('Password needs at least 8 characters, 1 uppercase letter, and 1 number.');
        if (await containsBlockedWord(displayName)) throw new Error('That display name isn\'t allowed. Please choose another.');
        if (looksLikeGuestName(displayName)) throw new Error('That display name looks like a guest name. Please choose another.');

        const usernameLower = username.toLowerCase();
        if (await isUsernameTaken(usernameLower)) {
            throw new Error('That username is already taken. If it\'s yours, use the Log In tab instead.');
        }

        if (isGuestSession()) {
            // Save the guest as a member: same login, same uid, so every point, badge, streak and
            // score carries over (auth.js#linkGuestToPassword + user-profile.js#convertGuestToMember).
            const authEmail = email || null;
            rememberPendingConversion({ usernameLower, displayName, email: authEmail, authEmail: email || `${usernameLower}@dmc.local` });
            const linked = await linkGuestToPassword(username, password, email);
            await convertGuestToMember(linked.user.uid, { usernameLower, displayName, email: authEmail, authEmail: linked.authEmail });
            trackCompleteRegistration();
            goToApp();
            return;
        }

        const { user, authEmail } = await signUpWithUsername(username, password, email);
        await createRegisteredProfile(user.uid, { usernameLower, displayName, email: email || null, authEmail });
        trackCompleteRegistration();
        goToApp();
    });
}

/* ---------- The page: today's picture, all games (docs/home-page-revamp.md) ---------- */

// index.html already holds a complete page for a new visitor (the popular 4 games, every game's
// link), so crawlers and slow connections see real content; the functions below personalise it.

const el = (id) => document.getElementById(id);

function greetingFor(profile) {
    const hour = new Date().getHours();
    const part = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
    // "Clever Fox 482" -> "Clever Fox": the number only keeps guest names unique.
    const name = profile.kind === 'guest' ? profile.displayName.replace(/ \d+$/, '') : profile.displayName;
    return `Good ${part}, ${name}!`;
}

function leadFor({ revealedCount, complete, nextGameId }) {
    if (complete) return "You've revealed the whole picture. Come back tomorrow for a new one!";
    const left = PICTURE_SQUARES - revealedCount;
    if (!nextGameId) return 'Star a game below to fill your picture.';
    if (revealedCount === 0 && !view.scores.length) return 'A new picture is hidden here every day.'; // never played
    if (revealedCount === 0) return 'Solve your 4 puzzles to reveal a new picture and add it to your collection.';
    return `You've uncovered ${revealedCount} ${revealedCount === 1 ? 'piece' : 'pieces'}. Solve ${left} more ${left === 1 ? 'puzzle' : 'puzzles'} to reveal today's complete picture.`;
}

function renderDate() {
    el('home-date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

function renderIntro(profile, state) {
    el('home-greeting').textContent = greetingFor(profile);
    el('home-lead').textContent = leadFor(state);
    const streak = profile.raw.currentStreak || 0;
    el('home-streak').hidden = streak === 0;
    el('home-streak').textContent = `${icon('FLAME')} ${streak} day streak`;
}

/** The player's own XP rank only: personal progress, no position against others. Hidden until there is
 * some XP: to a new player an empty bar only looks broken. */
function renderRank(xp) {
    if (!(xp > 0)) return;
    const rank = calculateRankProgress(xp || 0);
    const target = rank.isMaxRank ? '' : ` / ${rank.nextThresholdXp.toLocaleString()}`;
    el('home-rank').innerHTML = `
        <img src="${rank.subRankImage}" alt="" class="home-rank-badge">
        <div class="home-rank-body">
            <div class="home-rank-row"><b>${rank.label}</b><span>${rank.xp.toLocaleString()}${target} XP</span></div>
            <div class="home-bar"><div class="home-bar-fill" style="width: ${rank.progressPercent}%"></div></div>
        </div>
    `;
    el('home-rank').hidden = false;
}

const STAR_PATH = 'M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z';
const starSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;

const pictureUrl = (picture) => `/assets/pictures/${encodeURIComponent(picture.file)}`;
const labelOf = (gameId) => LAUNCHED_GAMES[gameId].label;

// Everything the page shows, so a star change can redraw it. `uid` null = no account yet.
const view = { uid: null, profile: null, slots: [], finished: new Set(), scores: [], picture: null, collection: [] };

const currentState = () => pictureState(view.slots, view.finished);

/** One quarter of the picture (or a plain colour while there is none). Hidden quarters are blurred
 * under a lavender tint: colours and shapes, not what it is. */
function pieceHtml(index, hidden) {
    if (!view.picture) return '';
    return `<span class="picture-piece picture-piece-${index}${hidden ? ' picture-piece-hidden' : ''}" style="background-image: url('${pictureUrl(view.picture)}')"></span>${hidden ? '<span class="picture-tint"></span>' : ''}`;
}

function squareHtml({ gameId, revealed }, index, nextGameId) {
    if (!gameId) {
        return `
            <a href="#all-games" class="picture-square picture-square-empty">
                ${starSvg}
                <span class="picture-square-name">Star a game below</span>
            </a>`;
    }
    const label = labelOf(gameId);
    if (revealed) {
        return `
            <a href="/${gameId}" class="picture-square picture-square-revealed" aria-label="${label}, piece revealed">
                ${pieceHtml(index, false)}
                <span class="picture-square-done">${label} \u2713</span>
            </a>`;
    }
    return `
        <a href="/${gameId}" class="picture-square${gameId === nextGameId ? ' picture-square-next' : ''}">
            ${pieceHtml(index, true)}
            <span class="picture-square-label">
                <img src="/assets/images/home-tile-${gameId}.png" alt="" class="picture-square-logo">
                <span class="picture-square-name">${label}</span>
            </span>
            <span class="picture-square-play">Play</span>
        </a>`;
}

const STAR_HINT_KEY = 'dmc_star_hint';

/** After the first revealed piece, once per browser: the stars choose the picture's games. */
function renderStarHint(state) {
    try {
        if (state.revealedCount === 0 || state.complete || localStorage.getItem(STAR_HINT_KEY)) return;
        localStorage.setItem(STAR_HINT_KEY, '1');
    } catch { return; }
    el('picture-note').classList.add('picture-note-hint');
    el('picture-note').innerHTML = `${starSvg}<span>Your stars choose the 4 games in your picture. <a href="#all-games">Change them in All games</a></span>`;
}

function renderPicture() {
    const state = currentState();
    const card = document.querySelector('.picture-card');
    card.classList.toggle('picture-complete', state.complete);
    card.classList.toggle('picture-gold', state.goldFrame);
    el('picture-squares').innerHTML = state.squares.map((square, i) => squareHtml(square, i, state.nextGameId)).join('');
    el('picture-title').hidden = !(state.complete && view.picture);
    el('picture-title').textContent = view.picture?.title ?? '';
    // One step per piece, ticked from the left: how many are done, in whatever order they were played.
    [...el('picture-steps').children].forEach((step, i) => {
        const done = i < state.revealedCount;
        step.classList.toggle('done', done);
        step.textContent = done ? '\u2713' : i + 1;
    });
    el('picture-count').textContent = `${state.revealedCount} of ${PICTURE_SQUARES}`;
    const cta = el('picture-cta');
    if (state.nextGameId) {
        cta.href = `/${state.nextGameId}`;
        cta.textContent = `Play ${labelOf(state.nextGameId)} to reveal ${state.revealedCount === 0 ? 'your first' : 'the next'} piece \u2192`;
    } else {
        cta.href = '#all-games';
        cta.textContent = !state.complete ? 'Star a game below \u2192'
            : state.goldFrame ? 'Play more games \u2192' : 'Play one more for a gold frame \u2192';
    }

    // Complete: sharing comes first. Part-way: a teaser card, under the next puzzle.
    const share = el('picture-share');
    share.hidden = !view.picture || !view.uid || state.revealedCount === 0;
    share.textContent = state.complete ? "Share today's picture" : 'Ask a friend: Can you guess the picture?';
    const [first, second] = state.complete && !share.hidden ? [share, cta] : [cta, share];
    first.classList.remove('picture-cta-second');
    second.classList.add('picture-cta-second');
    if (first.nextElementSibling !== second) first.parentElement.insertBefore(first, second);
}

/** The cards are static in index.html; this marks NEW games, starred ones and today's finished ones. */
function renderGameCards() {
    const today = getTodayDateString();
    document.querySelectorAll('.game-card-new').forEach((tag) => { tag.hidden = today >= tag.dataset.newUntil; });
    document.querySelectorAll('.game-card').forEach((card) => {
        const { game } = card.dataset;
        const done = view.finished.has(game);
        const starred = view.slots.includes(game);
        card.classList.toggle('completed', done);
        card.classList.toggle('starred', starred);
        const tag = card.querySelector('.game-card-tag');
        tag.textContent = done ? 'Finished today \u2713' : starred ? 'In your picture' : tag.dataset.time;

        let star = card.querySelector('.game-card-star');
        if (!star) {
            star = document.createElement('button');
            star.type = 'button';
            star.className = 'game-card-star';
            star.innerHTML = starSvg;
            star.addEventListener('click', () => onStarTap(game));
            card.append(star);
        }
        star.setAttribute('aria-pressed', String(starred));
        star.setAttribute('aria-label', `${labelOf(game)} in my picture`);
    });
}

/* ---------- Stars: which 4 games reveal the picture ---------- */

function showStarNote(message, isError = false) {
    el('star-box').className = `star-box ${isError ? 'star-box-error' : 'star-box-note'}`;
    el('star-box').textContent = message;
    el('star-box').hidden = false;
}

const joinNames = (ids) => ids.map(labelOf).join(', ').replace(/, ([^,]*)$/, ' and $1');

function askWhichToReplace(gameId, options) {
    const locked = view.slots.filter((id) => view.finished.has(id));
    const box = el('star-box');
    box.className = 'star-box star-box-ask';
    box.innerHTML = `
        <b>Put ${labelOf(gameId)} in your picture instead of:</b>
        <div class="star-box-buttons">
            ${options.map((id) => `<button type="button" class="star-box-choice" data-out="${id}">${labelOf(id)}</button>`).join('')}
            <button type="button" class="star-box-cancel">Cancel</button>
        </div>
        ${locked.length ? `<span>${joinNames(locked)} ${locked.length > 1 ? 'are already revealed today, so they stay' : 'is already revealed today, so it stays'} until tomorrow.</span>` : ''}
    `;
    box.hidden = false;
    box.querySelectorAll('.star-box-choice').forEach((button) => button.addEventListener('click', () => {
        const { out } = button.dataset;
        const { status, slots } = replaceGame(view.slots, out, gameId, view.finished);
        if (status === 'saved') changeSlots(slots, `Saved. ${labelOf(gameId)} replaces ${labelOf(out)} in your picture.`, { game: gameId, action: 'add' });
    }));
    box.querySelector('.star-box-cancel').addEventListener('click', () => { box.hidden = true; });
    box.querySelector('.star-box-choice').focus({ preventScroll: true });
}

function onStarTap(gameId) {
    const label = labelOf(gameId);
    if (view.slots.includes(gameId)) {
        const { status, slots } = unstarGame(view.slots, gameId, view.finished);
        if (status === 'locked') showStarNote(`${label} is already revealed today, so it stays until tomorrow.`);
        else changeSlots(slots, `Saved. Star another game to fill ${label}'s place in your picture.`, { game: gameId, action: 'remove' });
        return;
    }
    const { status, slots, options } = starGame(view.slots, gameId, view.finished);
    if (status === 'saved') changeSlots(slots, `Saved. ${label} is now in your picture.`, { game: gameId, action: 'add' });
    else if (status === 'choose') askWhichToReplace(gameId, options);
    else showStarNote('Your 4 games are all revealed today. You can change them tomorrow.');
}

// Saves run one after another, so quick taps can't be stored in the wrong order.
let lastSave = Promise.resolve();

function shareToday() {
    openShare({
        state: currentState(),
        imageUrl: pictureUrl(view.picture),
        title: view.picture.title,
        streak: view.profile.raw.currentStreak || 0,
    }, el('picture-share'));
}

/** Shows the change at once, saves it, and puts the stars back if saving fails. */
function changeSlots(slots, message, event) {
    const before = view.slots;
    view.slots = slots;
    redraw();
    showStarNote(message);
    lastSave = lastSave.then(async () => {
        try {
            await saveSlots(view.uid, slots);
        } catch {
            if (view.slots === slots) { view.slots = before; redraw(); }
            showStarNote("That didn't save. Please check your connection and try again.", true);
            return;
        }
        trackEvent('star_changed', { ...event, from: 'home' });
        // A game finished earlier today can complete the picture when it is starred.
        await collectNow().catch(() => { /* tried again on the next visit */ });
    });
}

function redraw() {
    if (view.profile) el('home-lead').textContent = leadFor(currentState());
    renderPicture();
    renderGameCards();
    if (!el('collection-card').hidden) renderCollection(); // today's picture is in it too
}

/* ---------- Collection and personal bests ---------- */

const RECENT_PICTURES = 4;
const ALBUM_PAGE = 12;
let albumShown = RECENT_PICTURES;

const formatDate = (date, options) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', options);

/** A new collection: today's picture as far as it is revealed, and "?" places still to fill, so the
 * first row never looks empty. From 4 collected pictures on, the row is full without them. */
function addWaitingPictures(album, collectedToday) {
    if (!collectedToday) {
        const state = currentState();
        const link = document.createElement('a');
        link.href = '#picture-squares';
        link.className = 'album-picture';
        link.setAttribute('aria-label', `Today's picture, ${state.revealedCount} of ${PICTURE_SQUARES} pieces`);
        link.innerHTML = `<span class="album-image album-today">${state.squares.map(({ revealed }, i) => `<span>${pieceHtml(i, !revealed)}</span>`).join('')}</span><span>Today</span>`;
        album.prepend(link);
    }
    while (album.children.length < RECENT_PICTURES) {
        const place = document.createElement('span');
        place.className = 'album-image album-place';
        place.setAttribute('aria-hidden', 'true');
        place.textContent = '?';
        album.append(place);
    }
}

async function renderCollection() {
    const card = el('collection-card');
    const today = getTodayDateString();
    const shown = view.collection.slice(0, albumShown);
    const pictures = await Promise.all(shown.map((p) => getPicture(p.date).catch(() => null)));
    const { total, thisMonth } = collectionCounts(view.collection, today);
    const best = fastestTimeOfTheDay(view.scores, view.slots, today);
    const more = total - shown.length;

    card.innerHTML = `
        <h2>Your collection</h2>
        ${total ? '' : '<p class="collection-empty">Reveal all 4 pieces to keep today\'s picture. A new one comes every day.</p>'}
        <div class="album" id="album"></div>
        ${more > 0 ? `<button type="button" class="album-more">${albumShown === RECENT_PICTURES ? `See all ${total}` : 'Show more'}</button>` : ''}
        ${total || best ? `<div class="bests">
            ${total ? `<div class="best"><b>${total}</b><span>${total === 1 ? 'picture' : 'pictures'} collected \u00b7 ${thisMonth} this month</span></div>` : ''}
            ${best ? `<div class="best"><b>${escapeHtml(best.timeTaken)}</b><span>Your fastest ${best.label}</span></div>` : ''}
        </div>` : ''}
    `;
    shown.forEach((entry, i) => {
        const picture = pictures[i];
        const title = picture?.title ?? 'Picture of the day';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `album-picture${entry.goldFrame ? ' album-picture-gold' : ''}`;
        button.innerHTML = `<span class="album-image"></span><span>${formatDate(entry.date, { day: 'numeric', month: 'short' })}</span>`;
        button.setAttribute('aria-label', `${title}, ${formatDate(entry.date, { day: 'numeric', month: 'long' })}${entry.goldFrame ? ', gold frame' : ''}`);
        if (picture) {
            button.firstElementChild.style.backgroundImage = `url('${pictureUrl(picture)}')`;
            button.addEventListener('click', () => openPicture(entry, picture, button));
        }
        el('album').append(button);
    });
    if (total < RECENT_PICTURES) addWaitingPictures(el('album'), view.collection.some((p) => p.date === today));
    card.querySelector('.album-more')?.addEventListener('click', () => {
        albumShown = albumShown === RECENT_PICTURES ? ALBUM_PAGE : albumShown + ALBUM_PAGE;
        renderCollection();
    });
    card.hidden = false;
}

let pictureOpener = null;

function openPicture(entry, picture, opener) {
    pictureOpener = opener;
    el('picture-dialog-img').src = pictureUrl(picture);
    el('picture-dialog-img').classList.toggle('album-picture-gold', entry.goldFrame);
    el('picture-dialog-title').textContent = picture.title;
    el('picture-dialog-date').textContent = formatDate(entry.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    el('picture-modal').hidden = false;
    el('picture-modal-close').focus();
}

function wirePictureModal() {
    const close = () => { el('picture-modal').hidden = true; pictureOpener?.focus(); };
    el('picture-modal-close').addEventListener('click', close);
    el('picture-modal').addEventListener('click', (e) => { if (e.target.id === 'picture-modal') close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el('picture-modal').hidden) close(); });
}

/** Records today's picture once complete (or its gold frame) and refreshes the collection. Normally
 * the game page that finished the 4th piece has done it already; this catches the rest. */
async function collectNow() {
    if (!view.uid) return;
    if (await collectPicture(view.uid, currentState())) {
        view.collection = await getCollection(view.uid);
        await renderCollection();
    }
}

/** Members have nothing to save; guests and visitors see why an account is worth having. */
function renderSignupCard(profile) {
    el('signup-card').hidden = Boolean(profile); // a player's: see showSignupCard()
    if (profile?.kind === 'guest') {
        el('signup-card-title').textContent = 'Keep your collection safe';
        el('signup-card-text').textContent = 'As a guest, your pictures, starred games, streak and bests live only in this browser. A free account keeps them safe for good.';
    }
    el('signup-card-btn').addEventListener('click', (e) => {
        e.preventDefault();
        if (profile) { openSaveProgressModal(); return; }
        el('tab-signup').click();
        openAuthModal();
    });
}

/** A guest who has not played yet has nothing to keep safe: their collection stands alone. */
function showSignupCard(profile) {
    el('signup-card').hidden = profile.kind === 'registered' || !view.scores.length;
}

/** The picture arrives after the page is usable; the squares show plain colours until then. */
function loadTodaysPicture() {
    getPicture(getTodayDateString()).then((picture) => {
        view.picture = picture;
        if (picture && view.slots.length) renderPicture();
    }).catch(() => { /* plain squares: the games still work */ });
}

function renderVisitorPage() {
    view.slots = loadVisitorSlots();
    redraw();
    renderSignupCard(null);
}

async function renderPlayerPage(uid, profile) {
    view.uid = uid;
    view.profile = profile;
    renderSignupCard(profile);
    renderRank(profile.xp);

    // Missions are evaluated and awarded here too, not only on /profile: most players only ever see
    // the home page. Not awaited, so it can't slow the picture down; safe to repeat.
    syncDailyMissions(uid).then((result) => {
        if (!result?.xpAwarded) return;
        profile.xp = (profile.xp || 0) + result.xpAwarded;
        renderRank(profile.xp);
    }).catch(() => { /* evaluated again on the next visit */ });

    const today = getTodayDateString();
    view.scores = await getUserScores(uid);
    view.slots = await loadPlayerSlots(uid, profile, view.scores, today);
    view.finished = finishedDailies(view.scores, today);

    renderIntro(profile, currentState());
    showSignupCard(profile);
    redraw();
    renderStarHint(currentState());

    await collectPicture(uid, currentState(), today).catch(() => null); // tried again next visit
    view.collection = await getCollection(uid);
    await renderCollection();
}

/** "All games" in the menu opens /#all-games; the greeting above grows once the player is known, so
 * go there again after drawing. */
function returnToAllGames() {
    if (window.location.hash === '#all-games') el('all-games').scrollIntoView();
}

/* ---------- Entry point ---------- */

async function init() {
    await loadHeaderFooter();
    wireModalDismiss();
    wireAuthForms();
    renderDate();
    wirePictureModal();
    wireShareModal();
    el('picture-share').addEventListener('click', shareToday);
    loadTodaysPicture();

    const session = await trySession();
    activeSession = session;

    if (!session) {
        setLoggedOutHeaderState();
        renderVisitorPage();
        returnToAllGames();

        // Another page redirected here because it needs a session -- open the modal right away.
        if (getQueryParam('redirect')) openAuthModal();
        return;
    }

    const { uid, profile } = session;
    if (profile.kind === 'guest' && getQueryParam('save')) openSaveProgressModal();
    else if (profile.kind === 'guest' && getQueryParam('login')) openGuestLoginModal();
    await renderPlayerPage(uid, profile);
    returnToAllGames();
}

init();
