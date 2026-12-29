# src/js/games/splotch

`splotch.html` (served at `/splotch`): the renewed Wordle, planned for 11 January 2027 (plan: `docs/wordle-connections-plan.md`). Today's
word is something in a grey painting; solving it brings that part into colour, and seven days finish the painting. **Inside the code and
database the game is still `wordle`**: registry id, `gameScores` types, attempts, badges, ad slots, tile file names. Only the name, the
address (`path` in `game-registry.js`, link with `gamePath()`) and the board are new, so players keep everything. `/wordle` forwards here
(temporary 302 in `firebase.json`; make it 301 after four weeks).

- **`splotch-painting.js`**: pure helpers (weeks, outlines) and the painting's HTML. Outline: polygons and `c x,y,r` circles, in percent.
- **`splotch-engine.js`**: `playSplotchRound()`, the round for all modes; without a `scene` it is a plain word round. `onComplete` is called
  at once, so the page saves before the animation; `settled` resolves when the animation is over (`false` if the player left).
- **`splotch-data.js`**: the week, earlier days, finished paintings.
- **`splotch-page.js`**: page glue; data, scoring, word check and popup come from `../wordle/`.
- CSS: `pages/wordle.css` (tabs, stats, cards, popup) and `pages/splotch.css` (painting, letters, keyboard, week).

**Data (no new collections, no rule changes).** `wordleDailyWords/{date}.splotch = { word, file, title, shape, at, line }`, next to the older
`word`; a day without it is a plain word round. A part is in colour when `wordleDailyAttempts/{uid}_{date}.won` is true. Earlier days (this
week, and last week for one more week) and "Show me" write only that attempt: no points, no streak. Future words are never read. My
pictures on the Profile page shows weeks with seven won days. Tournaments may have `picture: { file, title }` and `parts: [{ shape, at, line }]`,
one per word: then a missed word is tried again and the colours stay; without them the run starts again at word 1, as before.

**New paintings:** ask with `content/splotch/painting-requests.md`; `node tools/splotch-paintings.mjs prepare "<image>"`; write the week with its outlines in
`content/splotch/*.txt`; `show <folder>` and look at every outline; then `sit`, and `live` after the owner's approval. Admin shows how many
weeks are ready and refuses to edit a painting day.

**Tests:** `tools/splotch-e2e-test.mjs` (whole game, both browsers), `tools/game-looks-test.mjs`.

**Art:** logo made in ChatGPT on 28 Dec 2026. The badges are still the Wordle ones until the Splotch set is made (RW-09).
