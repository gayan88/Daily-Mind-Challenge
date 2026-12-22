/**
 * Where a visitor first came from (2026-12-22), for the admin Stats page's "Where new players
 * came from". On the first page load in a browser, `captureFirstTouch()` notes the link's
 * `utm_source` / `utm_medium` / `utm_campaign` tags, or, without tags, the *name* of the site that
 * linked here (e.g. "google", "wordleverse.net" -- never the full address of the page). It is kept
 * in localStorage and saved once per player by `auth/player-source.js`.
 *
 * Nothing is captured, and anything captured is dropped, when the visitor declined cookies
 * (`utils/cookie-consent.js` calls `clearFirstTouch()`). No imports, so it can be tested in Node.
 */

const TOUCH_KEY = 'dmc_first_touch';
const CONSENT_KEY = 'dmc_cookie_consent'; // same key as utils/cookie-consent.js
const OWN_HOSTS = ['dailymindchallenge.com', 'playdailymindchallenge.web.app', 'playdailymindchallenge.firebaseapp.com', 'localhost', '127.0.0.1'];

// Referring sites with a well-known name; anything else is kept as its bare host name.
const KNOWN_REFERRERS = [
    [/(^|\.)google\./, 'google', 'organic'],
    [/(^|\.)bing\.com$/, 'bing', 'organic'],
    [/(^|\.)duckduckgo\.com$/, 'duckduckgo', 'organic'],
    [/(^|\.)yahoo\./, 'yahoo', 'organic'],
    [/(^|\.)yandex\./, 'yandex', 'organic'],
    [/(^|\.)ecosia\.org$/, 'ecosia', 'organic'],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook', 'social'],
    [/(^|\.)instagram\.com$/, 'instagram', 'social'],
    [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, 'pinterest', 'social'],
    [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x', 'social'],
    [/(^|\.)tiktok\.com$/, 'tiktok', 'social'],
    [/(^|\.)reddit\.com$/, 'reddit', 'social'],
    [/(^|\.)youtube\.com$/, 'youtube', 'social'],
    [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, 'chatgpt', 'ai'],
    [/(^|\.)perplexity\.ai$/, 'perplexity', 'ai'],
    [/(^|\.)gemini\.google\.com$/, 'gemini', 'ai'],
    [/(^|\.)claude\.ai$/, 'claude', 'ai'],
];

function clean(value, max) {
    return String(value || '').toLowerCase().trim().replace(/[^a-z0-9._\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max);
}

function hostOf(url) {
    try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
}

function isOwnHost(host) {
    return !host || OWN_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/**
 * Works out the source of a visit from the page address and `document.referrer`.
 * Returns { source, medium, campaign, ref, landing }, all short lowercase strings:
 *  - tagged link:   source/medium/campaign from the utm tags, ref = referring host (if any)
 *  - fbclid only:   facebook / social
 *  - referrer:      a known name (google/organic, pinterest/social, ...) or the bare host / referral
 *  - neither:       direct / none
 * `landing` is just the path (e.g. "/quilt"), never the query string.
 */
export function deriveSource(href, referrer) {
    let url;
    try { url = new URL(href); } catch { url = new URL('https://dailymindchallenge.com/'); }
    const params = url.searchParams;
    const refHost = hostOf(referrer);
    const ref = isOwnHost(refHost) ? '' : clean(refHost, 80);
    const landing = (url.pathname || '/').slice(0, 80);

    const utmSource = clean(params.get('utm_source'), 40);
    if (utmSource) {
        return {
            source: utmSource,
            medium: clean(params.get('utm_medium'), 40),
            campaign: clean(params.get('utm_campaign'), 60),
            ref,
            landing,
        };
    }
    if (params.get('fbclid')) return { source: 'facebook', medium: 'social', campaign: '', ref, landing };
    if (ref) {
        const known = KNOWN_REFERRERS.find(([pattern]) => pattern.test(refHost));
        if (known) return { source: known[1], medium: known[2], campaign: '', ref, landing };
        return { source: clean(refHost, 40), medium: 'referral', campaign: '', ref, landing };
    }
    return { source: 'direct', medium: 'none', campaign: '', ref: '', landing };
}

function storage() {
    try { return globalThis.localStorage || null; } catch { return null; }
}

export function cookiesDeclined() {
    try { return storage()?.getItem(CONSENT_KEY) === 'rejected'; } catch { return false; }
}

/** The stored first touch ({ source, medium, campaign, ref, landing, at }), or null. */
export function readFirstTouch() {
    try { return JSON.parse(storage()?.getItem(TOUCH_KEY) || 'null'); } catch { return null; }
}

export function clearFirstTouch() {
    try { storage()?.removeItem(TOUCH_KEY); } catch { /* storage unavailable */ }
}

/** Called on every page load (app.js#loadHeaderFooter); only the first visit in a browser is kept. */
export function captureFirstTouch() {
    if (typeof window === 'undefined' || cookiesDeclined() || readFirstTouch()) return;
    const touch = { ...deriveSource(window.location.href, document.referrer), at: new Date().toISOString() };
    try { storage()?.setItem(TOUCH_KEY, JSON.stringify(touch)); } catch { /* storage unavailable */ }
}

/** "wordleverse · directory", "google · organic", "direct" -- for display. */
export function sourceLabel(src) {
    if (!src || !src.source) return 'Not recorded';
    if (src.source === 'direct') return 'Direct';
    return src.medium && src.medium !== 'none' ? `${src.source} · ${src.medium}` : src.source;
}
