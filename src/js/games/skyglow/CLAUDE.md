# src/js/games/skyglow

`skyglow.html` (served at `/skyglow`): the renewed Connections, from 1 January 2027 (plan: `docs/wordle-connections-plan.md`). 16
words are stars; a line through four neighbouring stars (also diagonal) that belong together is a group; finished lines never
cross. **Inside the code and database the game is still `connections`**: registry id, `gameScores` types, attempts, badges, ad
slots, tile file names (`home-tile-connections.png`). Only the name, the address (`path` in `game-registry.js`, link with
`gamePath()`) and the board are new, so players keep everything. `/connections` forwards here (`redirects` in `firebase.json`, temporary
302; make it 301 after four weeks). The old page and engine stay in the repo until then.

- **`skyglow-sky.js`**: pure logic. `makeSky(groups)` places the words, always the same sky for the same words;
  `countAnswers(fits)` proves a sky has one answer when words fit two groups. Used by the page, the tools and the tests.
- **`skyglow-figures.js`**: 53 drawings (one stroke path and four star places each). `figuresFor(groups)` picks them from the group names
  (first match wins, matched from the start of a word) or from `figure` in the puzzle.
- **`skyglow-engine.js`**: `playSkyglowRound()`, the round for all modes: draw, tap or keyboard; `finishedSkyHtml()` for the done
  screen. A Star Tip counts as a mistake, so the scoring is that of Connections.
- **`skyglow-page.js`**: page glue; data, scoring and popup come from `../connections/`.
- CSS: `pages/connections.css` (tabs, stats, cards, popup) and `pages/skyglow.css` (the sky).

**Puzzles.** Same shape as before (`groups`: 4 x `{ name, words: [4] }`), so Admin works unchanged. Dailies written for Skyglow are in
`content/skyglow/*.txt` and stored by `tools/skyglow-dailies.mjs` in the extra field `sky` of `connectionsDailyPuzzles/{date}`; the page
and Admin use `sky` when it is there, and the older puzzle stays in `groups`.

**Tests:** `tools/skyglow-sky-test.mjs` (logic), `tools/skyglow-e2e-test.mjs` (whole game, both browsers), `tools/game-looks-test.mjs`.

**Interim art:** the two tiles and `fb-share-skyglow.png` are drawn by `tools/make-interim-tiles.mjs` until the logo is made in ChatGPT;
the 18 badges still show the Connections pictures.
