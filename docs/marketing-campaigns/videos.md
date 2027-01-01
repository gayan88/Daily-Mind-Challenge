# Puzzle videos (Reels: Facebook, Instagram, later YouTube Shorts)

Short vertical videos in the style of the "today's puzzle" creator videos: **Biscuit**, a ginger cat
drawn with the Pounce cat art, talks the viewer through the first moves of a real Daily Sudoku,
fast-forwards a little, then says "your turn" and ends on the site address. The video stops well
before the end, so it never spoils the puzzle.

Biscuit is a cartoon, so the video needs no "AI info" label. Use our own look and name only: never
copy another creator's name, face or style.

## Video plan

Channel 9 of the [marketing plan](../marketing-plan.md). Like the rest of the plan, it only changes at the
monthly review (next: 2 Jan 2027). The aim is the plan's goal, **players who come back**, not views.

| # | Series | What | When | Status |
|---|---|---|---|---|
| 1 | **How to play** | One 45–60 s video per game: Penny explains the rules on a made-up demo board | One game every 2 days, 21–31 Dec 2026 ([schedule and captions](how-to-play-reels.md)) | Made and scheduled |
| 2 | **Daily playing** | Penny plays the start of that day's real Daily puzzle, then says "your turn". It never shows the full solution | To decide at the review, e.g. 3 a week, rotating games, Sudoku most often | Next, not started |
| 3 | **Sketches** | Short funny Penny moments ("Just ONE quick Sudoku") | Now and then, between the series | 1 made, not posted |

**Where:**
- Now: the Facebook Page and Instagram (@playdailymindchallenge), posted together through Meta Business Suite.
- YouTube channel made by the owner on 30 Dec 2026: https://www.youtube.com/@playdailymindchallenge (id `UC6m3xtYntjI-5TlfAUnxiVg`).
  Logo, banner and description set on 30 Dec (files in OneDrive `marketing/youtube/`); no videos yet. Links in Shorts can't be tapped, so the link goes in the channel profile (`dailymindchallenge.com/yt`, works from the 1 Jan launch).
- Later, if the review says so: other places that take vertical video (TikTok, Pinterest).

**Rules for every video:**
- **Posting:** post at 8:30 am US Eastern (19:00 in Business Suite's Colombo time). Use a custom cover and make the first line of the caption a hook.
- **Links:** tag every link (`utm_campaign` = the series name). Instagram uses the tagged bio link.
- **Don'ts:** don't boost, don't use music we don't have the rights to, and never copy another creator's name, face or style.
- **Comments:** the owner replies to every comment within a day.
- **Files:** videos and covers go in OneDrive (`marketing/videos/`), never in git. The scripts and instructions are in this repo.

**How it is judged (Saturday update and monthly review):**
- views and comments per reel;
- Google Analytics visits for the series' `utm_campaign`;
- new players who come back on the days after a post.

Stop a series that brings no visits after all its posts. Do more of one that brings players.

## Videos

| Date it is for | Puzzle | Length | Files (OneDrive `marketing/videos/<folder>/`) | Posted | Views / comments |
|---|---|---|---|---|---|
| Sun 20 Dec 2026 | Daily Sudoku #111 | 39 s | `2026-12-20-sudoku/` (video and cover picture) | | |
| Any day | Penny sketch: "Just ONE quick Sudoku" | 25 s | `penny-one-quick-sudoku/` (video and cover picture) | | |
| Any day | How to play Sudoku | 54 s | `how-to-play/how-to-play-sudoku` | | |
| Any day | How to play Wordle | 46 s | `how-to-play/how-to-play-wordle` | | |
| Any day | How to play Connections | 57 s | `how-to-play/how-to-play-connections` | | |
| Any day | How to play Word Search | 46 s | `how-to-play/how-to-play-wordsearch` | | |
| Any day | How to play Quilt | 49 s | `how-to-play/how-to-play-quilt` | | |
| Any day | How to play Pounce | 51 s | `how-to-play/how-to-play-pounce` | | |

## How to play videos (one per game)

Penny explains the rules beside an animated demo board drawn in the game's own colours, shows the
controls (tap, drag, Submit…), the common mistake (red number, "One away", a hissing cat…), the
game modes, and ends on `dailymindchallenge.com/<game>`. The demo puzzles are made up for the video,
so they never give away a real Daily puzzle. These are evergreen: post them first (one game every
few days), pin them on the Page and YouTube channel, and link to them when people ask how a game works.

Make or change one: edit `tools/video-scripts/howto-<game>.json` (each segment: what Penny says, the
caption, `expr`, `pose` hold / point / wave / cheeks, and what the board `show`s, listed at the top
of `tools/video-lib/howto-boards.js`; `at` times are fractions of the spoken line), check the stills
with `PREVIEW=<folder> node make-howto-video.mjs video-scripts/howto-<game>.json x.mp4`, then
`cd tools && node make-howto-video.mjs video-scripts/howto-<game>.json "<OneDrive>/marketing/videos/how-to-play/how-to-play-<game>.mp4"`
(about 3 minutes each). If a game's rules or modes change on the site, update its video too.

**Keep the originals:** never delete or overwrite the six finished videos and covers in
`how-to-play/` (owner's instruction, 20 Dec 2026). Save a re-render under a new name, such as
`how-to-play-sudoku-v2.mp4`.

Caption (change the game name, emoji and link; use `utm_source` = facebook / instagram / youtube /
pinterest / tiktok for each place it is posted):

> New to Connections? Penny shows you how to play in under a minute 🟨🟩🟦🟪
>
> Free, no download, no sign-up 👉 https://dailymindchallenge.com/connections?utm_source=facebook&utm_medium=page&utm_campaign=howto
>
> #connections #wordgame #puzzle #howtoplay #brainteaser

## Penny sketches

**Penny** is our cartoon puzzle lover, about 30 to match her voice (Ava Premium), drawn in a soft,
natural illustration style (real proportions, shaded skin and hair, almond eyes, shaped lips that
show teeth when she talks, thin coloured outlines): dark brown hair in a messy bun with a pencil
through it, brown eyes, gold hoops, a purple hoodie (brand colour) and an "I ♥ PUZZLES" mug. Her
expressions are on `penny-character-sheet.jpg` in OneDrive `marketing/videos/penny-one-quick-sudoku/`
(regenerate with `PREVIEW=<folder> node make-cartoon-video.mjs <any sketch .json> x.mp4`). She stars in short, funny "relatable puzzle moment" sketches with big yellow
captions, the kind of cartoon short that gets shared and commented on. Every sketch ends on the site
address. (A grandma character, Nana Rose, was tried on 19 Dec and dropped: no natural older voice.)

Make one: write a scene list like `tools/video-scripts/penny-one-quick-sudoku.json` (each scene: what
she says, the caption, `expr` happy / puzzled / shock / aha / smug, `pose` hold / cheeks / wave, the
wall clock time or `[from, to]` to make it race, `{time}` in a caption shows the clock, `steam`,
`zoom`, `sound: "ding"`), then (Penny's drawing is shared with the How to play videos, in
`tools/video-lib/penny.js`)
`cd tools && node make-cartoon-video.mjs video-scripts/<file>.json "<OneDrive>/marketing/videos/<name>/<name>.mp4"`.

Sketch ideas: "When the last number doesn't fit 😱"; "My face when I finish in under 5 minutes";
"Explaining Wordle to my mum"; "Me pretending I didn't use a hint".

Caption for posting (Reel from the Page):

> Who else has said "just ONE more" this morning? 🙋‍♀️☕ Tell us your record!
>
> Today's puzzles, free, no download 👉 https://dailymindchallenge.com/?utm_source=facebook&utm_medium=page&utm_campaign=reels
>
> #sudoku #puzzles #brainteaser #morningcoffee #relatable

## How to make one

1. Pick the day's puzzle: the `sudokuDailyPuzzles/<YYYY-MM-DD>` document in Firestore (`puzzle`,
   `solution`, `challengeNumber`).
2. Copy `tools/video-scripts/sudoku-2026-12-20.json` to a new file and change the date label,
   puzzle, solution and the teaching lines. Each line says what it highlights (`rows`, `cols`,
   `boxes`, counted from 0), pencil notes, circled cells and the cells it fills. Pick easy first
   moves: a row, column or box missing one number, or a box where another row rules a number out.
3. Render it (about 1½ minutes):
   `cd tools && node make-sudoku-video.mjs video-scripts/<file>.json "<OneDrive>/marketing/videos/<date>-sudoku/<date>-sudoku.mp4"`
   This needs ffmpeg (`brew install ffmpeg`, installed 19 Dec 2026), Playwright and Chrome. The
   voice is the first one installed from the `voice` list in the .json: Premium voices (Ava, Zoe,
   Evan) sound far more natural than the basic "Samantha". They are free downloads: System
   Settings › Accessibility › Read & Speak (Spoken Content) › System voice › Manage Voices ›
   English (US) › tick e.g. "Ava (Premium)". Biscuit's mouth follows the voice's loudness, the paw
   points at and taps each number, and the eyes look at the board while explaining.
4. Watch it once with the sound on before posting.

## How to post (owner)

Post it as a **Reel** from the Facebook Page, on the day the puzzle is for, early (8–9 am US
Eastern = 9–10 pm Malaysia the day before). Use the cover picture as the thumbnail.

Caption:

> Can you solve today's Sudoku? 🧩 Biscuit shows you the first moves… then it's your turn!
> Tell us your time in the comments ⏱️
>
> Play free, no download, no sign-up 👉 https://dailymindchallenge.com/sudoku?utm_source=facebook&utm_medium=page&utm_campaign=reels
>
> #sudoku #dailysudoku #puzzle #brainteaser #sudokupuzzle

Then reply to every comment on the first day. If a video does well (many views or comments),
it can also go to the puzzle groups where the rules allow videos (see [facebook-groups.md](facebook-groups.md)).
