import { friendlyAuthErrorMessage } from '../auth/auth.js';
import { checkSignupFields, saveGuestAsMember } from '../auth/save-guest.js';
import { usernameSuggestionFor } from './guest-names.js';
import { escapeHtml } from './helpers.js';

/**
 * The guests' "Keep your pictures and points" popup (owner, 2026-12-27): a short sign-up form that turns
 * the guest into a member on the spot, keeping everything. Wired by app.js for guest sessions only.
 *
 * When: after a won Daily (`dmc:guest-daily-complete`, progression/daily-rewards.js), once the finish
 * popup is closed; or, if they went straight to another page from there, on their next visit to the
 * home page. Never on arrival or during a puzzle. At most once every 3 days, and never again after
 * they closed it 3 times. Without browser storage it can't keep that promise, so it isn't shown.
 */
const DUE_KEY = 'dmc_save_popup_due';
const SHOWN_KEY = 'dmc_save_popup_shown'; // time last shown, ms
const CLOSED_KEY = 'dmc_save_popup_closed'; // times closed without saving
const DAYS_BETWEEN_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_CLOSED = 3;
const SHOW_DELAY_MS = 700;
const FINISH_POPUP = '.modal-overlay[id$="-summary-modal"]';

function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}
/** False when the browser didn't keep it. */
function write(key, value) {
    try {
        if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
        return true;
    } catch { return false; }
}

function mayShow() {
    return Number(read(CLOSED_KEY)) < MAX_CLOSED && Date.now() - Number(read(SHOWN_KEY)) >= DAYS_BETWEEN_MS;
}

function formHtml(profile) {
    const back = encodeURIComponent(window.location.pathname + window.location.search);
    return `
        <button type="button" class="modal-close" aria-label="Close">&times;</button>
        <h2 id="save-popup-title">Keep your pictures and points</h2>
        <p>You're playing as a guest, so your progress is only on this browser. Create a free account and keep everything.</p>
        <form>
            <div class="form-field">
                <label for="save-username">Username</label>
                <input type="text" id="save-username" name="username" maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" value="${escapeHtml(usernameSuggestionFor(profile.displayName))}">
            </div>
            <div class="form-field">
                <label for="save-displayname">Display name</label>
                <input type="text" id="save-displayname" name="displayname" maxlength="24" autocomplete="nickname" aria-describedby="save-displayname-hint">
                <div class="save-popup-hint" id="save-displayname-hint">The name other players see</div>
            </div>
            <div class="form-field">
                <label for="save-password">Password</label>
                <input type="password" id="save-password" name="new-password" autocomplete="new-password" aria-describedby="save-password-hint">
                <div class="save-popup-hint" id="save-password-hint">At least 8 characters, with 1 capital letter and 1 number</div>
            </div>
            <div class="form-field">
                <label for="save-email">Email (optional)</label>
                <input type="email" id="save-email" name="email" autocomplete="email" aria-describedby="save-email-hint">
                <div class="save-popup-hint" id="save-email-hint">Only used if you forget your password</div>
            </div>
            <div class="save-popup-error" role="alert"></div>
            <div class="save-popup-actions">
                <button type="submit" class="btn primary">Save my progress</button>
                <button type="button" class="btn save-popup-later">Not now</button>
            </div>
        </form>
        <p class="save-popup-login">Already have an account? <a href="/?login=1&redirect=${back}">Log in</a></p>
    `;
}

const savedHtml = (displayName) => `
    <h2 id="save-popup-title">Saved!</h2>
    <p>Welcome, ${escapeHtml(displayName)}. Your pictures, points and badges are safe in your account.</p>
    <div class="save-popup-actions"><button type="button" class="btn primary save-popup-done">Continue</button></div>
`;

function showPopup(profile) {
    if (document.getElementById('save-popup')) return;
    if (!write(SHOWN_KEY, String(Date.now()))) return;
    write(DUE_KEY, null);

    const overlay = document.createElement('div');
    overlay.id = 'save-popup';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal-dialog save-popup" role="dialog" aria-modal="true" aria-labelledby="save-popup-title" tabindex="-1">${formHtml(profile)}</div>`;
    const dialog = overlay.firstElementChild;
    const opener = document.activeElement;
    let state = 'form'; // 'form' → 'saving' → 'saved'

    const close = () => {
        if (state === 'saving') return;
        if (state === 'saved') { window.location.reload(); return; } // the page still shows the guest
        write(CLOSED_KEY, String(Number(read(CLOSED_KEY)) + 1));
        overlay.remove();
        opener?.focus?.();
    };

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target.closest('.modal-close, .save-popup-later, .save-popup-done')) close();
    });
    overlay.addEventListener('keydown', (e) => {
        e.stopPropagation(); // some games read typing from the whole page
        if (e.key === 'Escape') { close(); return; }
        if (e.key !== 'Tab') return;
        const stops = [...dialog.querySelectorAll('button, input, a')];
        const from = document.activeElement;
        const last = stops[stops.length - 1];
        if (e.shiftKey && (from === stops[0] || from === dialog)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && from === last) { e.preventDefault(); stops[0].focus(); }
    });

    const form = dialog.querySelector('form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (state !== 'form') return;
        const error = form.querySelector('.save-popup-error');
        const button = form.querySelector('[type="submit"]');
        const value = (id) => form.querySelector(`#${id}`).value;
        state = 'saving';
        error.textContent = '';
        button.disabled = true;
        button.textContent = 'Saving…';
        try {
            const fields = await checkSignupFields({
                username: value('save-username'), displayName: value('save-displayname'),
                password: value('save-password'), email: value('save-email'),
            });
            await saveGuestAsMember(fields);
            state = 'saved';
            dialog.innerHTML = savedHtml(fields.displayName);
            dialog.querySelector('.save-popup-done').focus();
        } catch (err) {
            state = 'form';
            error.textContent = friendlyAuthErrorMessage(err);
            button.disabled = false;
            button.textContent = 'Save my progress';
            error.scrollIntoView({ block: 'nearest' });
        }
    });

    document.body.appendChild(overlay);
    dialog.focus(); // not a field: that would open a phone's keyboard over the text
}

/** Runs `then` once the finish popup, which opens right after the event, has been closed. */
function afterFinishPopup(then) {
    let seen = false;
    const observer = new MutationObserver(() => {
        const open = document.querySelector(FINISH_POPUP);
        if (open) { seen = true; return; }
        if (!seen) return;
        observer.disconnect();
        then();
    });
    observer.observe(document.body, { childList: true });
}

export function initSaveProgressPopup(profile) {
    const showSoon = () => setTimeout(() => {
        // Not on top of anything else that has opened meanwhile.
        if (mayShow() && !document.querySelector('.modal-overlay:not([hidden])')) showPopup(profile);
    }, SHOW_DELAY_MS);

    window.addEventListener('dmc:guest-daily-complete', (e) => {
        if (!e.detail?.won || !mayShow()) return;
        write(DUE_KEY, '1');
        afterFinishPopup(showSoon);
    });

    const asked = /[?&](save|login|redirect)=/.test(window.location.search); // came for the sign-in box
    if (window.location.pathname === '/' && !asked && read(DUE_KEY) === '1') showSoon();
}
