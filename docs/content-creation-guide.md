# Generating Game Content With an AI

A reference for producing puzzle/word files for Daily Mind Challenge's games, precise enough to
hand to **any** AI assistant (this one, ChatGPT, Gemini, etc.) along with a request like *"Generate
100 Wordle Daily Challenge words as a file, following the rules below."* Every rule here is taken
directly from the app's own admin import code (`src/js/admin/*-admin.js`), not guessed — if the app
would reject a file, it's called out here.

**How to use this**: copy the whole "Quick copy-paste prompts" section at the bottom (or just the
one game/mode you need) into any AI chat, fill in the puzzle count, and it has everything it needs
to produce a ready-to-import file. Then upload that file through **Admin → \<Game\>** on this site.

## Rules that apply to every game

- **Plain text, UTF-8.** Windows (`\r\n`) or Unix (`\n`) line endings both work.
- **Case doesn't matter.** The app uppercases every word/letter itself on import. Write in
  whatever case is easiest to read — this guide uses Title Case for readability.
- **Leading/trailing spaces are trimmed automatically**, but don't rely on that — keep it clean.
- **Every bulk import is all-or-nothing.** If even one line in the file is invalid, or duplicates
  something else in the same file, or duplicates something already seeded, **the entire file is
  rejected and nothing is imported** — not just the bad line. Always dedupe *within* a generated
  file yourself before uploading (ask the AI to double-check its own output for repeats), since the
  app can't tell you which specific line failed until you fix all of them.
- **"Duplicate" is checked per collection**, and for Classic pools, *per difficulty* — the exact
  same puzzle can legitimately exist in both the Easy pool and the Hard pool, for example, since
  each difficulty is served from its own independent pool.
- **Content should be family-friendly** — this is a casual, all-ages puzzle site. Nothing here
  enforces that in code; it's an editorial rule for whoever is generating or reviewing content.
- **Order in the file becomes play order for Daily content.** Daily puzzles/words are auto-assigned
  to consecutive calendar dates starting from a date you pick in the admin panel for the very first
  one — the file itself never specifies dates. Puzzle #1 in your file plays first, #2 plays the day
  after, and so on. Classic and Tournament pools don't have this date concept.

---

## Wordle

### Daily Challenge

One 5-letter English word per puzzle. **There is no Classic mode for Wordle** — don't generate that.

- **Format**: one word per line. A plain word list or a CSV with the word as the first column both
  work (anything after a comma on the line is ignored).
- **Rules**: exactly 5 letters, `A-Z` only, no numbers or punctuation. No word may repeat within
  the file (case-insensitive) or already exist in the seeded pool.
- **Quality note**: nothing in the app checks that a Daily word is a real dictionary word at
  upload time — but it should be one anyway. During play, every guess *except* the exact target is
  checked against a dictionary API, so a made-up target word would still technically be winnable
  (typing it exactly always works) but would never feel fair to reach by deduction.

Example file (`wordle-daily.txt`):
```
CRANE
STOMP
PIXEL
BRAVE
QUILT
```

### Tournament

A named set of 5-letter words, played back-to-back on a countdown, created directly in the admin
panel's **Wordle → Tournaments** form — there's no file upload for this one. Generate the list
externally, then paste it straight into the "Words" textarea.

- **Format**: comma-separated or newline-separated, 5-letter words.
- **Rules**: same `^[A-Za-z]{5}$` check as Daily. The admin form doesn't block duplicate words
  within one tournament, but avoid them — a player would just face the same word twice in one run.
- Also set when creating it: a name, seconds allowed per word (≥10), and a completion bonus.

Example (paste into the Words field):
```
CRANE, STOMP, PIXEL, BRAVE, QUILT
```

---

## Sudoku

Every mode uses the same puzzle shape: an **81-character puzzle string** (`0`–`9`, `0` = blank
cell, read left-to-right top-to-bottom across all 9 rows) and its matching **81-character solution
string** (`1`–`9` only, a fully solved grid).

**A solution must be a genuinely valid completed Sudoku grid** — every row, every column, and every
3×3 box must contain each digit 1–9 exactly once — and the puzzle's non-zero cells must match the
solution at the same positions. The app validates this shape but **cannot verify the puzzle has
exactly one solution** (a real Sudoku requirement) — a generic AI is unreliable at hand-generating
correct 81-cell grids that satisfy all of this. **Recommendation**: use an actual Sudoku
generator/solver (a script, library, or dedicated generator site) to produce the puzzle/solution
pairs, then have an AI only handle formatting them into the file shapes below.

### Daily Challenge

- **Format** (CSV, one puzzle per line): `puzzle,solution`
- **Rules**: exact duplicate puzzle strings are rejected, both within the file and against the
  existing pool.

```
500000100001300000420080907050703040000000209004205060907040032000006700003000600,539764182281359476426189357657493528198527396734215860243611...
```
*(illustrative — see the caveat above; generate real pairs with a Sudoku generator, not free text.)*

### Classic

- **Format** (CSV, one puzzle per line): `difficulty,puzzle,solution`
- **Rules**: `difficulty` must be exactly `easy`, `medium`, or `hard`. Duplicate puzzle strings are
  rejected only *within the same difficulty's* pool.

```
easy,500000100001300000420080907...,539764182281359476426189357...
medium,003000600900305001...,483091657967245381...
```

### Tournament

Created directly in the admin panel — no file upload. Two separate boxes, matched by line number
(line 3 of "Puzzles" pairs with line 3 of "Solutions"):

```
Puzzles:
500000100001300000420080907...
003000600900305001...

Solutions:
539764182281359476426189357...
483091657967245381...
```

Time limit and max errors per puzzle are a global setting (Admin → Sudoku → Global Configs), not
part of the file — only the puzzle count, name, and a completion bonus are set per tournament.

---

## Word Search

A theme (optional, depending on mode) plus a fixed-size word list.

| Mode | Word count | Word length | Theme field |
|---|---|---|---|
| Daily | exactly 10 | 4–9 letters | optional |
| Tournament | exactly 10 | 4–9 letters | n/a (pasted, see below) |
| Classic — Easy | exactly 6 | 4–9 letters | always present |
| Classic — Medium | exactly 10 | 4–9 letters | always present |
| Classic — Hard | exactly 10 | 4–9 letters | always present |

- **Letters only**, `A-Z`, no spaces or hyphens within a word.
- **No word may be a substring of another word in the same puzzle**, in either direction (e.g.
  `CAT` and `CATFISH` can't be in the same list) — the game's letter-matching can't tell them
  apart on the grid.
- **Duplicate check** compares the *whole word set* per puzzle, order-independent — the same 10
  words in a different order still counts as a duplicate of an existing puzzle.

### Daily Challenge

- **Format** (CSV, one puzzle per line): either exactly 10 comma-separated words, or 11 fields
  where the first is a theme and the remaining 10 are the words.

```
Ocean Life,SHARK,WHALE,CORAL,OYSTER,ANCHOR,DOLPHIN,STARFISH,TURTLE,SEAWEED,LOBSTER
TIGER,ZEBRA,RABBIT,PANDA,EAGLE,DOLPHIN,GIRAFFE,APPLE,MANGO,BANANA
```

### Classic

- **Format** (CSV, one puzzle per line): `difficulty,theme,word1,word2,...` — theme is **always**
  present as its own field (never omitted), since word count varies by difficulty so the app can't
  infer whether a theme was included the way Daily's importer does.

```
easy,Fruits,APPLE,MANGO,GRAPE,PEACH,LEMON,BERRY
medium,Space,COMET,ORBIT,GALAXY,PLANET,ROCKET,METEOR,SATURN,NEBULA,ASTEROID,ECLIPSE
```

### Tournament

Created directly in the admin panel — no file upload, one word list per line pasted into a single
textarea, each line exactly 10 comma-separated words (no theme field):

```
TIGER,ZEBRA,RABBIT,PANDA,EAGLE,DOLPHIN,GIRAFFE,APPLE,MANGO,BANANA
CORAL,SHARK,WHALE,OCTOPUS,TURTLE,OYSTER,ANCHOR,STORM,CLOUD,THUNDER
```

---

## Connections

Sixteen words per puzzle, split into **4 groups of 4**, ordered **easiest to hardest** — the first
group you list is colored yellow, then green, then blue, then purple (the trickiest, often
wordplay-based). **This is plain text, not a spreadsheet CSV** — the file picker only accepts
`.txt`.

- **Format**: 4 lines per puzzle, each `Group name: word, word, word, word`. Separate multiple
  puzzles in the same file with one blank line.
- **Rules**: exactly 4 groups, exactly 4 words each. All 16 words in one puzzle must be unique,
  case-insensitively, even across different groups. Each word must be 14 characters or fewer.
- **Classic only**: a block may start with an extra leading line, `difficulty: easy` (or `medium`/
  `hard`), to set/override that puzzle's difficulty when importing a mixed-difficulty file — Daily
  and Tournament files never use this line.
- **Duplicate check** compares the full 16-word set per puzzle, order-independent, scoped the same
  way as the other games (per difficulty for Classic).
- **Design guidance** (not enforced by the app, but core to the format): at least one word should
  plausibly fit more than one group — that overlap is the puzzle's trap. The purple group is
  usually wordplay (hidden words, homophones, a shared prefix/suffix) rather than a plain category.

Example file, two puzzles (`connections-daily.txt`):
```
Fish: Bass, Pike, Perch, Carp
Musical terms: Flat, Sharp, Note, Scale
Kitchen items: Pan, Whisk, Ladle, Grater
Hidden colors: Bored, Scarlet, Tangerine, Bluff

Chess pieces: King, Queen, Rook, Pawn
Currencies: Yen, Peso, Rand, Franc
Card games: Bridge, Hearts, Spades, Poker
Dental: Crown, Filling, Root, Brace
```

Classic import with a difficulty override on each block:
```
difficulty: easy
Fruits: Apple, Banana, Orange, Grape
Animals: Lion, Tiger, Zebra, Monkey
Colors: Red, Blue, Green, Yellow
Furniture: Chair, Table, Sofa, Bed

difficulty: hard
Anagrams of colors: Der, Nurb, Ergne, Lube
Homophones of numbers: Won, Too, Ate, Fore
Silent letters: Knight, Gnome, Wrist, Psalm
Palindromes: Level, Radar, Civic, Kayak
```

Ready-made starter sets exist in the reference folder's `content/Connections/` (`daily.txt`, `classic.txt`,
`tournament.txt`; moved out of `docs/` on 2026-11-13) if you just need real content now rather than generating more.

---

## Quilt

Admin → Quilt takes **pictures, not puzzles**: the admin page turns each picture into a puzzle and
proves it has exactly one solution before it can be saved (`src/js/admin/quilt-admin.js`, using
`src/js/games/quilt/quilt-generator.js`). Nothing to hand-check — Preview shows every problem.

Two ways to supply a picture:

- **PNG** drawn at **1 image pixel = 1 grid cell**, no smoothing/anti-aliasing, **at most 8
  colours** (Piskel, Aseprite, Lospec Pixel Editor). The file name becomes the title
  (`little-tree.png` → "Little tree"). Several files can be uploaded at once.
- **Text blocks**, separated by a blank line:

```
title: Cosy House
difficulty: medium
palette: #87ceeb #b22222 #f5deb3 #8b4513 #2e7d32
0000110000
0001111000
0011111100
0111111110
1111111111
0222222220
0233223320
0233223320
0222332220
4444334444
```

`palette` = 2–8 `#rrggbb` colours; each digit in the rows is a palette index (first colour = 0).
`difficulty` is optional (the form's dropdown fills it in; Daily defaults to medium). Every row the
same length; each side 5–20 cells.

| Mode | Size | Notes |
|---|---|---|
| Daily | 10×10 (Medium) | Order in the input = play order, dated one per day from the start date. |
| Classic | Easy 7×7 · Medium 10×10 · Hard 14×14 | Hard automatically gets knots (its single-cell pieces) and shape clues. |
| Patchwork Run | one picture per run, e.g. 20×20 | Cut into 2×2, 3×2 or 3×3 tiles; sides must divide evenly, each tile 5–20 a side. **Bulk import runs** takes a whole file (one run per picture, named from `title:`). |

- **"Duplicate"** = the same palette + pixel rows, whatever the title (Daily: anywhere in the pool;
  Classic: within the same difficulty). The whole batch is rejected if any picture fails.
- **Picture quality:** blocky shapes with areas of solid colour make good puzzles. Single-pixel
  details and diagonal staircases produce lots of 1×1 pieces — Preview warns when more than a
  quarter of the pieces are single cells. Smooth gradients / photos can't work (>8 colours).
- **Download** exports the text format, and re-importing it is a no-op (duplicates are rejected).

## Pounce

Admin → Pounce **generates its own content** — there's nothing to write or draw. Every board is
made in the browser, checked to have exactly one solution and to be solvable by logic alone, and
graded by the hardest step it needs.

- **Daily:** set the start date for Challenge #1 (only asked while the pool is empty), choose how
  many (365 = a year), press **Generate**, check the preview, press **Add**. Later batches continue
  from the last date. A Daily is always Medium 8×8 with sleeping dogs. **Regenerate** on a row swaps
  that day's board without moving its date or number.
- **Classic:** pick Easy (6×6), Medium (8×8 + dogs) or Hard (9×9 + dogs + pawprints), choose how
  many, Generate, Add.
- **Nine Lives Runs:** "Create one run" (Generate & Preview, then Create) or "Create many runs"
  (N runs at once; create them Inactive and activate a few at a time).
- **Hand-made boards (optional):** each pool has an "Import hand-made boards (JSON)" box. Format, one
  object per board (Download produces exactly this):

  ```json
  [{ "difficulty": "medium", "size": 8,
     "regions": ["00011122", "…8 rows, one digit per region…"],
     "solution": [3, 0, 6, 1, 4, 7, 5, 2],
     "dogs": [{ "x": 2, "y": 4 }],
     "pawprints": [{ "x": 5, "y": 1, "n": 2 }] }]
  ```

  `regions` digits are 0…size−1 (each region one connected piece); `solution[row]` is the cat's
  column; a pawprint's `n` counts cats in its 8 neighbours. Anything that isn't uniquely solvable
  by logic is rejected with the reason, and the whole batch is refused if any board fails or is
  already in the pool.

## Waypoint (hidden until launch)

Admin → Waypoint **generates its own content**, like Pounce: every board is made in the browser and
proven to have exactly one route.

- **Daily:** set the start date for Challenge #1 (asked only while the pool is empty), choose how
  many (365 = a year; about 6 seconds), press **Generate**, check the preview (pin spread, warnings,
  12 sample boards), press **Add**. Later batches continue from the last date. A Daily is always 7×7.
  **Regenerate** on a row swaps that day's board without moving its date or number.
- **Classic:** pick Easy (5×5), Medium (6×6) or Hard (8×8 with walls), choose how many (100 each at
  launch), Generate, Add.
- **Expeditions:** "Create one Expedition" (Generate & Preview, then Create; it starts Active) or
  "Create many Expeditions" (N at once, named "<name> 1…N"; create them Inactive and activate a few at a
  time). The completion bonus can be 0–1975. Time per board is the Global Config in the same section
  (default 180 s).
- **Hand-made boards (optional):** each pool has an "Import hand-made boards (JSON)" box. One object
  per board (Download produces exactly this):

  ```json
  [{ "difficulty": "daily", "size": 7,
     "checkpoints": [{ "x": 0, "y": 0, "n": 1 }, { "x": 4, "y": 2, "n": 2 }, "…"],
     "walls": [{ "x": 3, "y": 2, "side": "right" }],
     "solution": [0, 7, 14, "…every cell, y × size + x, in route order from pin 1…"] }]
  ```

  `x`/`y` count from the top-left (0). A wall sits on the `right` or `down` side of its cell. The
  route must start on pin 1, visit the pins in order, cover every cell once and never cross a wall.
  `difficulty` is `daily` for the Daily and `easy` / `medium` / `hard` for Classic. A board with more
  than one route (or none) is rejected with the reason, and the whole batch is refused if any board
  fails or is already in the pool.

## Tally (hidden until launch)

Admin → Tally **generates its own content**, like Pounce and Waypoint: every board is made in the
browser and checked by the solver (the target can be made, the fewest joins and the number of
shortest ways are worked out and kept as its grade).

- **Daily:** set the start date for Challenge #1 (asked only while the pool is empty), choose how
  many (365 = a year; about 4 seconds), press **Generate**, check the preview (joins spread, ways and
  target ranges, warnings, 12 sample boards), press **Add**. Later batches continue from the last
  date. A Daily is always 3×3, a target from 100 to 999 in 3–4 joins. **Regenerate** on a row swaps
  that day's board without moving its date or number.
- **Classic:** pick Easy (3×3, targets up to 100), Medium (3×3, up to 500, needs × or ÷) or Hard (4×4,
  exactly 3 joins with only a few ways), choose how many (100 each at launch), Generate, Add.
- **Number Runs:** "Create one Number Run" (Generate & Preview, then Create; it starts Active) or
  "Create many Number Runs" (N at once, named "<name> 1…N"; create them Inactive and activate a few at
  a time). Each has five boards: Easy, Medium and Daily 3×3, then two Hard 4×4. The completion bonus
  can be 0–1975. Time per board is the Global Config in the same section (default 180 s).
- **Hand-made boards (optional):** each pool has an "Import hand-made boards (JSON)" box. One object
  per board (Download produces exactly this):

  ```json
  [{ "difficulty": "daily", "size": 3,
     "tiles": [7, 3, 25, 8, 2, 100, 4, 6, 9],
     "target": 742,
     "solution": [{ "from": 4, "to": 1, "op": "+" }, "…"] }]
  ```

  `tiles` go row by row from the top-left, each a whole number 1–100; cells are numbered the same way
  from 0. A join `{ from, to, op }` puts `from` op `to` on `to` and empties `from`; `to` must be the
  next tile straight up, down, left or right of `from` (empty cells don't block). − and ÷ use the
  bigger number first; no 0, ÷ exact. `solution` is optional: the solver finds a shortest one and
  keeps yours only if it is shortest. The target must not be one of the tiles and must be makeable in
  5 joins or fewer. `difficulty` is `daily` for the Daily and `easy` / `medium` / `hard` for Classic.
  A board that fails is rejected with the reason, and the whole batch is refused if any board fails or
  is already in the pool.

## Bygone (hidden until launch)

Bygone is the one game whose content **can't be generated by a program**: it needs a bank of real
historical events. Admin → Bygone then *makes the sets* from the bank (Daily, Classic, Odysseys), so
the work is in the events.

### The event format

One JSON object per event (the files in `content/bygone/*.json` are arrays of these):

```json
{ "id": "magna-carta",
  "title": "King John seals Magna Carta at Runnymede",
  "detail": "The charter limited the king's power and became a symbol of the rule of law.",
  "year": 1215, "month": 6, "day": 15, "precision": "day",
  "category": "politics", "region": "europe", "fame": 1,
  "source": "https://en.wikipedia.org/wiki/Magna_Carta",
  "checked": "claude+wiki-2026-12-22" }
```

- `id`: lowercase words joined by hyphens, unique.
- `title`: at most 70 characters and it **must not give the date away**: no year or other 3–4 digit
  number, no "BC/AD", no "century" or "1800s". `detail`: one sentence (at most 160) shown after the set.
- `year`: a whole number; **BC is negative** (44 BC = `-44`); there is no year 0. Only events whose year
  historians agree on -- no "c." dates. Nothing from the last 10 years.
- `precision`: `day` (give `month` and `day`), `month` (give `month`) or `year`. Store a day or month
  only if the source states it; the game shows years only.
- `category`: science · inventions · exploration · space · politics · conflict · sport · arts · culture
  · nature (volcanoes, earthquakes…) · disasters (man-made). `region`: europe · middle-east · africa ·
  asia · americas · oceania · world (space, the poles, the oceans).
- `fame`: 1 = most people know it, 2 = middling, 3 = keen players. **Keep at least a third of the bank
  at fame 1** -- every Daily uses two well-known events, about 240 in its 120-day window.
- `source`: the event's Wikipedia article (the checker reads it); `checked`: set when the checker passed.
- Content rules: family-friendly, neutral wording; wars and disasters only where widely taught,
  without casualty detail; a world-wide spread (aim for well over a fifth outside Europe and the
  Americas) and at least 15% from before 1500.

### Adding a batch

1. Draft the events in a new file in `content/bygone/` (e.g. `batch-2.json`) -- by hand or with an AI
   using the format above.
2. `node tools/bygone-bank-check.mjs --sources content/bygone/*.json` -- format, duplicates across
   every batch, the spread, and each year (and day) found in its Wikipedia article. Fix every FAIL;
   read the WARNs.
3. Spot-check about 20 events by hand (the owner's O-02 step).
4. Admin → Bygone → **Import events (JSON)** → Preview → Add (all-or-nothing; duplicates refused).
   Single events can also be added or corrected in the Event Bank table; the form shows the checker's
   reasons.

### Making sets (Admin → Bygone)

- **Daily Sets:** start date for #1 (asked only while there are none), how many, **Generate** → preview
  → **Add**. No event comes back within 120 days of its last Daily, counting the Dailies already
  scheduled, so a year needs about 720 different events; with fewer, Generate says how far it got.
  **Regenerate** swaps one day's set.
- **Classic Sets:** a level (Easy / Medium / Hard) or a theme (needs ≥ 12 events in that category),
  how many, Generate → Add.
- **Odysseys:** one (Generate & Preview → Create) or many (Inactive, then activate a few). Time per set
  is the Global Config in the same section (default 120 s).

Sets keep their own copy of their events, so later fixes in the bank never change a set that's
already made (Regenerate it if it should change).

## Quick copy-paste prompts

Fill in the puzzle count and hand the whole block to any AI.

**Wordle Daily** — *"Generate 100 real, common 5-letter English words, one per line, no numbers or
punctuation, no duplicates. Output as a plain text file, no header row."*

**Wordle Tournament** — *"Generate 10 real, common 5-letter English words, comma-separated on one
line, no duplicates."*

**Sudoku (any mode)** — *"Generate N valid Sudoku puzzle-and-solution pairs. Each solution must be
a completed 9x9 grid (81 digits, 1-9) where every row, column, and 3x3 box contains each digit
exactly once. Each puzzle must be the same solution with some cells replaced by 0, and every
puzzle must have exactly one valid solution. Output as CSV, one pair per line:
`puzzle,solution` [add `difficulty,puzzle,solution` with difficulty easy/medium/hard for Classic]."*
Use a real Sudoku generator for this one rather than trusting free-text generation — see the
caveat in the Sudoku section above.

**Word Search Daily** — *"Generate 50 puzzles, each a themed set of exactly 10 English words, 4-9
letters each, letters only, no word a substring of another word in the same set. Output as CSV,
one puzzle per line: `theme,word1,word2,...,word10`, no duplicate word sets across puzzles."*

**Word Search Classic (Easy)** — same prompt as above but *"exactly 6 words"* and prefix each line
with `easy,` before the theme.

**Connections (any mode)** — *"Generate 20 Connections puzzles. Each puzzle has 16 unique English
words split into 4 groups of 4, ordered easiest to hardest (a plain category first, then two
mid-difficulty categories, then a wordplay-based trickiest category — hidden words, homophones, or
a shared prefix/suffix). No word over 14 characters. Format each puzzle as 4 lines, `Group name:
word, word, word, word`, with a blank line between puzzles. No duplicate words within a puzzle, and
no two puzzles sharing the exact same 16 words."*

**Quilt (any mode)** — *"Draw N pixel-art pictures for a picture-reveal logic puzzle. Each is a
10×10 grid [7×7 easy / 14×14 hard / 20×20 for a tournament] using 3–6 colours with large blocky
areas of solid colour and few single-pixel details. Output each as a text block: `title: <name>`,
`difficulty: medium`, `palette: #rrggbb #rrggbb ...`, then one line of digits per row where each
digit is the palette index (0 = first colour). Every row exactly the same length. Blank line between
pictures; no two pictures the same."* Paste the result into Admin → Quilt and press Preview —
anything the generator can't use is flagged there.
