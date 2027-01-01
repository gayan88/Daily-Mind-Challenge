# Puzzle first: today's puzzle before the account

Approved 31 December 2026, built 2 January 2027. Goal: today's puzzle shows in under 2 seconds in the US and UK.

## Why it was slow

The database is in Singapore (its place can't be changed). A game page did everything in a row: header, ad
settings, account, guest profile, "already played?", puzzle settings, puzzle. Each step is a trip to
Singapore and back, and the Firestore SDK needs several trips just to open its connection.

## How it works now

1. `utils/daily-doc.js` reads today's puzzle with **one plain web request** (the puzzles are public in
   `firestore.rules`). If that fails, it falls back to the SDK.
2. `games/open-game-page.js` draws the puzzle at once and finds or makes the account **in the background**.
3. A finished round waits for the account before anything is saved. The rules still allow one Daily a day.
4. Afterwards the page checks whether this player had already finished today's (another device), or must wait an
   hour (Skyglow). If so, the puzzle makes way for that screen.

Chosen instead of the first idea, files beside the pages: there is nothing to upload every day, and a puzzle
changed in Admin shows at once.

5. Each game page names all its scripts in its `<head>` (`<link rel="modulepreload">`), so the browser fetches them
   together. Made by `node tools/preload-lines.mjs`: **run it after adding or removing an import**
   (`tools/plain-pages-test.mjs` fails when it was forgotten). Saves about half a second on a first visit.

## When the account still comes first

`utils/early-start.js#canStartEarly()`: search engines; a browser of a logged-out member; an admin; the Classic and
Tournament tabs; and a game this browser knows is finished today (`dmc_look_first`), so the "done" screen doesn't
flash a puzzle first. `dmc_signed_in` = a player was signed in on the last page. Both are only notes in the browser:
they choose the order of loading, never what counts.

## Tests

`tools/puzzle-first-test.mjs` (alone on a fresh emulator): every game with the account held back, finishing before it
is ready, coming back, another device, and the cases above.

## Measured

On SIT, 2 January 2027: phone-size screen, nothing in the browser's memory, 170 ms added to every database request
for a visitor in the US (110 ms for the UK). Middle value of 3 visits to each of the 8 live games. Timed from Sri Lanka
with an added delay, so a real visitor's time will differ.

| Time until the puzzle shows | Before | After (US) | After (UK, 1 visit each) |
|---|---|---|---|
| First visit | 5.5 s | 1.1 s | 1.0 s |
| Coming back | 4.9 s | 0.9 s | 0.9 s |

Splotch: 1.0 s on a first visit, 2.4 s coming back. There the account comes first, because the parts the player has
already painted belong to the puzzle.
