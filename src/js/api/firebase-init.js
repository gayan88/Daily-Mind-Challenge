import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { initializeFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';
import { firebaseConfig, IS_LOCAL, IS_SIT, IS_TEST } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// getAnalytics() can throw in environments where the underlying measurement API isn't available
// (some in-app webviews, private-browsing modes) -- every consumer treats a null `analytics` as
// "tracking silently disabled" rather than a hard failure, so one unsupported browser can never
// break session init / page rendering for that visitor.
// On the SIT test site and on a developer's computer Analytics stays off (null), so test visits never
// reach the live stats. tools/home-page-test.mjs swaps in a fake SDK and sets dmcFakeAnalytics to check the events.
let analyticsInstance = null;
if (!IS_TEST || globalThis.dmcFakeAnalytics) {
    try {
        analyticsInstance = getAnalytics(app);
    } catch {
        analyticsInstance = null;
    }
}
export const analytics = analyticsInstance;

// This app never uses onSnapshot() real-time listeners, so Firestore's default streaming
// "Listen" WebChannel connection (used for multi-tab sync) is pure overhead -- and on some
// networks (VPNs, proxies, certain routers) that streaming connection hangs for 30+ seconds
// before falling back. Forcing long-polling skips the streaming attempt entirely and is far more
// reliable on those networks, at the cost of slightly higher latency per request on healthy ones.
export const db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
    useFetchStreams: false,
});

// Local-only: when this app is served from localhost/127.0.0.1 (python3 -m http.server, per
// README.md's "Running locally"), point at the Firebase Emulator Suite instead of the
// real project -- lets firestore.rules changes be tested against a throwaway local Firestore/Auth
// instance before ever being deployed to production. Never triggers for the real deployed site
// (a real hostname), so this can't affect production. Start the emulators first with
// `firebase emulators:start` (ports match `firebase.json`'s `emulators` config below).
if (IS_LOCAL) {
    connectFirestoreEmulator(db, 'localhost', 8080);
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
}

// SIT test site: a fixed label on every page and "[SIT]" in the tab title, so a test page is never
// mistaken for the live site.
if (IS_SIT && typeof document !== 'undefined') {
    const markSit = () => {
        if (!document.title.startsWith('[SIT]')) document.title = `[SIT] ${document.title}`;
        if (document.getElementById('sit-label')) return;
        const label = document.createElement('div');
        label.id = 'sit-label';
        label.textContent = 'SIT test site';
        label.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;padding:4px 10px;'
            + 'border-radius:6px;background:#B3261E;color:#fff;font:bold 13px/1.4 sans-serif;pointer-events:none;';
        document.body.appendChild(label);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', markSit);
    else markSit();
}
