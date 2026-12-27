// Firebase project config. This project loads the Firebase SDK straight from a CDN URL
// (see firebase-init.js) instead of via npm/a bundler, so this file just exports plain config
// objects -- no imports or initializeApp() call here.
//
// Two projects, picked by the address the page is served from:
//   - SIT (test): playdailymindchallenge-sit.web.app / .firebaseapp.com (and its preview channels,
//     playdailymindchallenge-sit--<channel>.web.app). Own database, so testing never touches live
//     players. Analytics and the Meta Pixel are switched off there (see IS_TEST users).
//   - Live: every other address (dailymindchallenge.com, playdailymindchallenge.web.app).
// See "Branches and release flow" in docs/deployment-and-release-document.md.
const LIVE_CONFIG = {
    apiKey: 'AIzaSyAPrxAoeYKf-JezkYfGdCa5T1COgVWV_2Y',
    authDomain: 'playdailymindchallenge.firebaseapp.com',
    projectId: 'playdailymindchallenge',
    storageBucket: 'playdailymindchallenge.firebasestorage.app',
    messagingSenderId: '320339651948',
    appId: '1:320339651948:web:9724dc7e522e8f4b529749',
};

const SIT_CONFIG = {
    apiKey: 'AIzaSyDSuzRXy8sfHgztri7W7kDw-EZiJy0XxiU',
    authDomain: 'playdailymindchallenge-sit.firebaseapp.com',
    projectId: 'playdailymindchallenge-sit',
    storageBucket: 'playdailymindchallenge-sit.firebasestorage.app',
    messagingSenderId: '932295971729',
    appId: '1:932295971729:web:7d38f320657121699b8030',
};

export const IS_SIT = typeof location !== 'undefined'
    && location.hostname.startsWith('playdailymindchallenge-sit');

// Pages opened on a developer's computer. They use the emulators (firebase-init.js).
export const IS_LOCAL = typeof location !== 'undefined'
    && ['localhost', '127.0.0.1'].includes(location.hostname);

/** Test visits: nothing may reach the live Analytics or the Meta Pixel. */
export const IS_TEST = IS_SIT || IS_LOCAL;

export const firebaseConfig = IS_SIT ? SIT_CONFIG : LIVE_CONFIG;
