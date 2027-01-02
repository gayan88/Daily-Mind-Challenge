# src/html

Twelve real, separate HTML pages (plus `src/404.html`, see below) — no client-side routing, no templating. Each page follows the same skeleton:

```html
<link rel="stylesheet" href="/css/base.css">
<link rel="stylesheet" href="/css/components.css">
<link rel="stylesheet" href="/css/pages/<name>.css">
...
<div id="site-header"></div>   <!-- filled by src/js/app.js via fetch('/partials/header.html') -->
<div class="content"> ... </div>
<div id="site-footer"></div>
...
<script type="module" src="/js/.../<page>.js"></script>
```

All paths are **root-relative** (`/css/...`, `/js/...`, `/partials/...`) rather than `../`-relative -- this assumes the site is served from a domain root (`src/` as the Hosting `public` directory, per `firebase.json`), which is true both in production and in local dev (see "Running locally" below). Internal navigation (`<a href>` in `header.html`/`footer.html`, game tiles, etc.) is also root-relative, but points at the **clean URLs** below (`/wordle`, not `/html/wordle.html`) -- `firebase.json`'s `rewrites` map each clean URL to its real file. ES module `import` statements inside `.js` files are the one exception that stayed `../`-relative -- those resolve against the *importing script's own location*, not the page's URL, so they were never affected by any of this.

## Ad slots

The home page and the three game pages each have `<div class="ad-space" data-ad-slot="<id>">` elements (3 on the home page, 2 each on the game pages — top of the game, bottom of the page). The `data-ad-slot` id is what `src/js/utils/ads.js#applyAdSlots()` matches against `config/ads` to decide whether to hide the slot, show a placeholder in it, or rewrite it into an image ad — see `src/js/admin/CLAUDE.md` for the full picture. Don't add a new ad `<div>` without also adding its id to `AD_SLOTS` in `ads.js`, or it won't show up in the admin panel to configure.

## Pages

| Page | Script | Clean URL (production) |
|---|---|---|
| `index.html` | `/js/pages/home.js` — dashboard **and** the sign-in surface (no separate login page) | `/` |
| `splotch.html` | `/js/games/splotch/splotch-page.js` | `/splotch` (`/wordle` forwards to it) |
| `sudoku.html` | `/js/games/sudoku/sudoku-page.js` | `/sudoku` |
| `wordsearch.html` | `/js/games/wordsearch/wordsearch-page.js` | `/wordsearch` |
| `skyglow.html` | `/js/games/skyglow/skyglow-page.js` | `/skyglow` (`/connections` forwards to it) |
| `quilt.html` | `/js/games/quilt/quilt-page.js` | `/quilt` |
| `pounce.html` | `/js/games/pounce/pounce-page.js` | `/pounce` |
| `waypoint.html` | `/js/games/waypoint/waypoint-page.js` (launched 2027-01-01) | `/waypoint` |
| `tally.html` | `/js/games/tally/tally-page.js` (launched 2027-01-01) | `/tally` |
| `leaderboard.html` | `/js/leaderboard/leaderboard-page.js` (`trySession()`, public -- renders for anonymous visitors/crawlers) | `/leaderboard` |
| `profile.html` | `/js/pages/profile.js` | `/profile` |
| `settings.html` | `/js/pages/settings.js` (registered users only) | `/settings` |
| `admin.html` | `/js/admin/admin-page.js` (admins only) | `/admin` |
| `stats.html` | `/js/stats/stats-page.js` (admins only, read-only figures; `noindex`, disallowed in `robots.txt`, not in the sitemap) | `/stats` |
| `privacy-policy.html` | inline module script (just `openTextPage()`, no page-specific logic) | `/privacy-policy` |
| `terms-of-service.html` | inline module script (just `openTextPage()`, no page-specific logic) | `/terms-of-service` |
| `cookie-consent.html` | inline module script (just `openTextPage()`, no page-specific logic) | `/cookie-consent` |
| `about.html` | inline module script (just `openTextPage()`, no page-specific logic) | `/about` |
| `guides/index.html` and one page per puzzle type in `guides/` | inline module script, as `about.html`; worked examples are inline SVG (each example has one solution, reachable by logic) | `/guides`, `/guides/<puzzle type>` |

The clean URLs are defined once, in `firebase.json`'s `hosting.rewrites` at the repo root — that's the single source of truth for the mapping. Adding a new page means adding both the physical `.html` file here and a matching rewrite entry there.

`privacy-policy.html`, `terms-of-service.html`, `cookie-consent.html`, and `about.html` are deliberately **not** gated behind `initShell()`, unlike every other non-home page — they call `openTextPage()` instead (as do the guides and `404.html`), which shows the player's name or a Login button in the header and never redirects. This matters beyond just "these are public pages": `initShell()` redirects an anonymous visitor (no session, not even a guest one) straight to `/` before any content renders, which means a crawler (Googlebot, an AdSense reviewer, etc.) hitting a gated page sees nothing there to index. These pages exist specifically so there's real, crawlable content Google can see without needing to establish a session first — see `src/js/CLAUDE.md`'s `initShell()`/`trySession()` split for the underlying mechanism. `about.html`'s Contact section uses a dedicated `support@dailymindchallenge.com` alias rather than a personal email address, deliberately -- keeps the site owner's real inbox and identity private while still giving AdSense reviewers (and real users) a working way to reach the site; the same address is also referenced from `privacy-policy.html`'s own Contact Us section.

## Running locally

`fetch()` for the partials and the Firebase SDK's `<script type="module">` both require an actual HTTP server (not `file://`). Because paths are root-relative, the local server's root must be `src/`, not the project root -- from **`src/`**: `python3 -m http.server 8000`, then open `http://localhost:8000/html/index.html`.

That gets you working CSS/JS/partials locally, but **not** the clean URLs (`/wordle` etc.) -- plain `http.server` doesn't know about `firebase.json`'s rewrites. To test the clean URLs exactly as they'll behave in production, use the Firebase CLI's own local hosting emulator instead (reads `firebase.json` directly): `firebase emulators:start --only hosting` from the **project root**.

## AdSense-readiness additions

Added after an AdSense "Low value content" rejection: each game page (`wordle.html`/`sudoku.html`/`wordsearch.html`/`connections.html`) has a "Tips & Strategy" row in its How to Play card plus a 20-question FAQ (`.faq-card`, plain `<details>/<summary>`, answers always in the DOM so crawlers read them), written from the real code's behavior (scoring formulas, local-midnight reset, Wordle's 1-hour retry rule, Word Search's per-difficulty directions). `leaderboard.html` is now public (`trySession()`) with its own description/canonical tags. `about.html` gained "Why Daily Puzzles?" and "How Progress Works" sections, and `terms-of-service.html` is new (linked from the footer, sitemap and privacy policy). `404.html` (root, `noindex`, `.notfound-*` classes) is served automatically by Firebase Hosting; `robots.txt` and `sitemap.xml` also live at the `src/` root (see `docs/deployment-and-release-document.md`). New public pages must be added to `sitemap.xml`.
