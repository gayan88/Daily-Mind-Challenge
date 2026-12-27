# Prompts for "Today's picture"

For the first 14 pictures (HR-11 in `home-page-revamp.md`). Made one at a time in the owner's ChatGPT.
Originals go to OneDrive, not git.

## Sent once, at the start of the chat

> I need a series of 14 square (1:1) illustrations for a daily puzzle website. I will send one scene at a time. Make one
> image per message, all in the same style: a warm, hand-painted storybook illustration, rich in detail, with soft golden
> light, deep colours and visible brush texture.
>
> Rules for every image:
> - The image is cut into 4 equal squares (2 by 2) and shown one square at a time. Each quarter must have its own
>   interesting subject, so none is only sky, water, snow or grass.
> - The main subject sits in the exact middle, so a part of it falls in all four quarters.
> - Paint right up to the edges: no border, frame, grid lines or vignette.
> - No people, text, letters, numbers, signs with writing, logos or watermarks.
> - An original scene: no characters, buildings or styles from films, games or living artists.

## The scenes

Each message is "Picture N:" and the scene. The title is shown to players once the picture is complete.

| # | Title | Scene |
|---|---|---|
| 1 | The Lighthouse at Dusk | A white lighthouse with a glowing lamp on a rock in the middle. Top left: gulls against pink clouds. Top right: a rising moon and a distant sailing ship. Bottom left: a keeper's cottage with lit windows and a flower garden. Bottom right: a small red boat, rock pools and starfish. |
| 2 | The Winter Fox | A red fox sitting on a snowy log in the middle. Top left: an owl on a pine branch. Top right: a cabin with a smoking chimney under a pale sun. Bottom left: a frozen stream with a wooden footbridge. Bottom right: red berries, a robin and paw prints in the snow. |
| 3 | Balloons over the Valley | A large striped hot air balloon in the middle. Top left: two smaller balloons by the morning sun. Top right: snowy peaks and a flock of birds. Bottom left: a village with red roofs and a round tower. Bottom right: a winding river, a watermill and flower fields. |
| 4 | The Cosy Bookshop | The inside of an old bookshop with a spiral staircase in the middle. Top left: tall shelves and a rolling ladder. Top right: a round window with rain and hanging lamps. Bottom left: a ginger cat asleep on an armchair. Bottom right: a fireplace, a teapot and a pile of old books with plain covers. |
| 5 | The Coral Garden | A sea turtle swimming in the middle of a bright reef. Top left: sunbeams and a shoal of yellow fish. Top right: a manta ray above a coral arch. Bottom left: an octopus beside an old treasure chest. Bottom right: a seahorse, anemones and clownfish. |
| 6 | The Mountain Train | A red steam train crossing a tall stone bridge in the middle. Top left: snowy peaks and an eagle. Top right: a hilltop castle in golden cloud. Bottom left: a waterfall and pine forest. Bottom right: a turquoise lake with a wooden boathouse. |
| 7 | Lanterns on the Water | A wooden pagoda on a small island in the middle of a lake at night. Top left: a full moon behind blossom branches. Top right: glowing paper lanterns floating up. Bottom left: a curved red bridge. Bottom right: koi fish among water lilies and floating lanterns. |
| 8 | The Greenhouse | A round fountain in the middle of a grand glass greenhouse. Top left: hanging baskets and a parrot. Top right: palm leaves and a lemon tree against the glass roof. Bottom left: a wheelbarrow full of flowers and a watering can. Bottom right: a wrought iron table with cake and butterflies. |
| 9 | Northern Lights | A glowing glass igloo in the middle under a green and violet aurora. Top left: swirling aurora over a mountain. Top right: a shooting star above tall snowy pines. Bottom left: two reindeer beside a wooden sledge. Bottom right: a campfire, lanterns and a frozen lake. |
| 10 | The Harbour Market | A blue fishing boat in the middle of a small harbour. Top left: colourful houses climbing a hill. Top right: a clock tower with a blank face and a line of flags. Bottom left: market stalls with fruit and flowers. Bottom right: lobster pots, rope and a pelican on a post. |
| 11 | The Old Oak | A huge oak with a small round door and lit windows in the middle. Top left: a squirrel and a hanging lantern. Top right: a rope bridge to a tree house. Bottom left: a hedgehog among mushrooms. Bottom right: a stream with stepping stones, ferns and a frog. |
| 12 | The Desert Oasis | A blue pool with tall palms in the middle of golden dunes. Top left: a large setting sun and a line of camels far away. Top right: an old stone fort on a cliff. Bottom left: a striped tent with rugs and brass lamps. Bottom right: desert flowers, a small fox and clay jars. |
| 13 | The Clockmaker's Workshop | A grand golden clockwork globe of the planets in the middle of a workshop. Top left: shelves of clocks with plain faces without numbers. Top right: a skylight with stars and a brass telescope. Bottom left: a workbench with cogs and tools. Bottom right: a small mechanical bird and a sleepy grey cat. |
| 14 | Spring in the Orchard | A white horse under a large blossoming apple tree in the middle. Top left: a windmill on a green hill. Top right: a rainbow and swallows. Bottom left: beehives and tulips. Bottom right: ducklings on a pond beside a basket of apples. |

## Check before a picture is used

- Cut it 2 by 2: every quarter is interesting on its own, and the main subject touches all four.
- No text, numbers, people, logos or borders; no wrong legs, wings or fingers; every square readable when small and tinted.
- Square, at least 1080 px. Title matches what is in the picture.

## Every month

1. Add rows 15, 16, … to the table above; make the pictures; save them in OneDrive `daily-pictures/` as `15-short-name.png`.
2. `node tools/daily-pictures.mjs prepare "<that folder>"` makes the web copies (1080 px, random names) and adds them to
   `tools/daily-pictures.json`.
3. Deploy, then `node tools/daily-pictures.mjs load sit --write` (and `live`, with the owner's approval). Without
   `--write` it only shows the plan.
4. `node tools/daily-pictures.mjs check live` says how many days are left and warns below 7. If a day is ever missing,
   the site shows a past picture again.
