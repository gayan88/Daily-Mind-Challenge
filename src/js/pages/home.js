import { loadHeaderFooter, trySession } from '../app.js';
import { icon } from '../utils/icons.js';
import { getQueryParam, getTodayDateString } from '../utils/helpers.js';
import { calculateRankProgress } from '../progression/rank-service.js';
import { syncDailyMissions } from '../progression/mission-service.js';
import { LAUNCHED_GAMES } from '../progression/game-registry.js';
import { PICTURE_SQUARES, finishedDailies, pictureState } from '../progression/my-games.js';
import { collectPicture, getUserScores, loadPlayerSlots, loadVisitorSlots } from '../progression/picture-data.js';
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
    return `Good ${part}, ${name}`;
}

function leadFor({ revealedCount, complete, nextGameId }) {
    if (complete) return "You've revealed the whole picture. Come back tomorrow for a new one!";
    const left = PICTURE_SQUARES - revealedCount;
    if (!nextGameId) return 'Star a game below to fill your picture.';
    if (revealedCount === 0) return 'Solve your 4 puzzles to reveal a new picture and add it to your collection.';
    return `${revealedCount} ${revealedCount === 1 ? 'piece' : 'pieces'} revealed. ${left} more ${left === 1 ? 'puzzle' : 'puzzles'} to see the whole picture!`;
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

/** The player's own XP rank only: personal progress, no position against others. */
function renderRank(xp) {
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

function squareHtml({ gameId, revealed }) {
    if (!gameId) {
        return `
            <a href="#all-games" class="picture-square picture-square-empty">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>
                <span class="picture-square-name">Star a game below</span>
            </a>`;
    }
    const { label } = LAUNCHED_GAMES[gameId];
    if (revealed) {
        return `
            <a href="/${gameId}" class="picture-square picture-square-revealed">
                <span class="picture-square-done">${label} \u2713</span>
            </a>`;
    }
    return `
        <a href="/${gameId}" class="picture-square">
            <img src="/assets/images/home-tile-${gameId}.png" alt="" class="picture-square-logo">
            <span class="picture-square-name">${label}</span>
            <span class="picture-square-play">Play</span>
        </a>`;
}

function renderPicture(state) {
    el('picture-squares').innerHTML = state.squares.map(squareHtml).join('');
    el('picture-bar').style.width = `${(state.revealedCount / PICTURE_SQUARES) * 100}%`;
    el('picture-count').textContent = `${state.revealedCount} of ${PICTURE_SQUARES} pieces`;
    const cta = el('picture-cta');
    if (state.nextGameId) {
        cta.href = `/${state.nextGameId}`;
        cta.textContent = `Reveal the next piece: ${LAUNCHED_GAMES[state.nextGameId].label} \u2192`;
    } else {
        cta.href = '#all-games';
        cta.textContent = state.complete ? 'Picture complete! Play another game \u2192' : 'Star a game below \u2192';
    }
}

/** The cards are static in index.html; this marks NEW games, starred ones and today's finished ones. */
function renderGameCards(slots, finished) {
    const today = getTodayDateString();
    document.querySelectorAll('.game-card-new').forEach((tag) => { tag.hidden = today >= tag.dataset.newUntil; });
    document.querySelectorAll('.game-card').forEach((card) => {
        const { game } = card.dataset;
        const done = finished.has(game);
        const starred = slots.includes(game);
        card.classList.toggle('completed', done);
        card.classList.toggle('starred', starred);
        const tag = card.querySelector('.game-card-tag');
        tag.textContent = done ? 'Finished today \u2713' : starred ? 'In your picture' : tag.dataset.time;
    });
}

/** Members have nothing to save; guests and visitors see why an account is worth having. */
function renderSignupCard(profile) {
    el('signup-card').hidden = profile?.kind === 'registered';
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

function renderVisitorPage() {
    const slots = loadVisitorSlots();
    renderPicture(pictureState(slots, new Set()));
    renderGameCards(slots, new Set());
    renderSignupCard(null);
}

async function renderPlayerPage(uid, profile) {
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
    const scores = await getUserScores(uid);
    const slots = await loadPlayerSlots(uid, profile, scores, today);
    const finished = finishedDailies(scores, today);
    const state = pictureState(slots, finished);

    renderIntro(profile, state);
    renderPicture(state);
    renderGameCards(slots, finished);

    // Normally collected by the game page that finished the 4th piece; this catches the rest.
    collectPicture(uid, state, today).catch(() => { /* tried again on the next visit */ });
}

/* ---------- Entry point ---------- */

async function init() {
    await loadHeaderFooter();
    wireModalDismiss();
    wireAuthForms();
    renderDate();

    const session = await trySession();
    activeSession = session;

    if (!session) {
        setLoggedOutHeaderState();
        renderVisitorPage();

        // Another page redirected here because it needs a session -- open the modal right away.
        if (getQueryParam('redirect')) openAuthModal();
        return;
    }

    const { uid, profile } = session;
    if (profile.kind === 'guest' && getQueryParam('save')) openSaveProgressModal();
    else if (profile.kind === 'guest' && getQueryParam('login')) openGuestLoginModal();
    await renderPlayerPage(uid, profile);
}

init();
