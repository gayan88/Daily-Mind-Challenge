# 8th game ("Tally"): name screen, twist options and proposals (TA-01)

Session TA-01 of [next-three-games-plan.md](next-three-games-plan.md), 2026-12-22. Everything below is
for the owner to decide; TA-02 then writes `docs/<game>-backlog.md` from the answers.

**Playable samples of the three twists:** https://claude.ai/artifact/Mfw4JvahxN8eTa158JdELd
(private to the owner; tap a tile, an operator, then a second tile).

## 1. Name

> **Owner decision (2026-12-22): keep "Tally".** The names Waypoint, Tally and Bygone were checked
> when they were chosen and their logos are made, so they stay. The screen below is kept as a record.
> To keep clear of the Google Play "Tally: Daily Number Puzzle" app (the plain six-numbers game),
> Tally ships with one of the twists in section 2, so it isn't the same game.


Basic screen per the name rule (games and apps with the same or a similar name, trademark filings in
game classes 9 / 28 / 41). Preliminary, not legal clearance.

| Name | Result | Verdict |
|---|---|---|
| **Tally** | Google Play has **"Tally: Daily Number Puzzle"** (updated Nov 2026): six numbers, + − × ÷, hit the target exactly, five daily puzzles, a Sprint mode -- **our mechanic under our name**. Also "Tally – It's a numbers game!" on Google Play, and daily web games called Tally with other number mechanics (tally-game.com "make 10", a Calcudoku "Tally", thetally.app path sums). No USPTO "TALLY" mark for games (TALLY HO is casino games). | ❌ **Blocker**: same name + same mechanic |
| Reckon | An older game "Reckon" (MobyGames) builds equations to hit a target; "Reckly" is a daily target game. | ❌ too close |
| Cairn | Registered US trademark in classes 9/16/28/41 (The Game Bakers), whose video game *Cairn* came out in Jan 2026. | ❌ |
| Tote | No game or app found; no live game-class mark. But in the UK "the Tote" is a betting brand. | ⚠️ bad association |
| Abacus | No game of that name found among the target-number games; a very common word for maths-learning apps. | ⚠️ weak |
| **Sumrise** | Nothing found (no game, app or mark). "Sum" + "sunrise": a new puzzle every morning. | ✅ clean in this screen |
| **Totup** | No game or app found ("TallyUp!" is a different name). British "tot up" = add up. | ✅ clean in this screen |

~~Proposal: pick the twist first, then the name.~~ Not needed: the owner kept "Tally" (above), so
the existing logo stays as it is.

Also seen in the screen: the plain "six numbers and a target" genre is crowded (NYT Digits, Nerdle
Targets, Numbly, Digit Quest Daily, Falanji, Addle, the Tally app above). The twist matters more than usual.

## 2. Three twists (all playable in the samples)

| | A · Neighbours | B · Relay | C · Full hand |
|---|---|---|---|
| Rule | Tiles on a 3×3 grid combine only with a **neighbour** (next tile straight up/down/left/right; gaps don't block). The result lands on the second tile. | **Three targets in a row** from one set of six numbers; the tile that hits a stop stays and the next stop needs more. | **Use every number and every operator card once** (5 numbers, 4 cards such as + × × −); the last tile must be the target. |
| What makes it ours | The layout is part of the puzzle -- no other target game we found uses position. | One shared pool across three linked targets: planning, not one-off sums. | The operators are fixed, so it's about order and grouping. |
| Closest existing games | Number-merge games (2048-style), but none with a target and free operators | Digits-style games, played three times in a row | The "24" card game and its apps |
| Daily feel | One board, one target, quick (1–3 min) | Three stops, a small story; a bit longer | One tight puzzle; can stump people |
| Partial credit | Not needed (unlimited undo) | Natural: points per stop reached | Not needed |
| Engine work | Grid + neighbour highlight (like Pounce/Waypoint boards) | Tiles row + stop tracker | Tiles row + card counts |
| Solver / grading | Small state space (≤ 9 tiles), easy to prove solvable and count solutions | Larger (three chained searches) | Medium (fixed cards prune a lot) |

**Recommendation: A · Neighbours.** It's the clearest "this is ours" idea, it looks like a board game
on the home page next to Quilt, Pounce and Waypoint, and it's the easiest to prove solvable and grade.
B's three-stop idea can still return as the tournament's shape (below) if you like it.

## 3. Proposals for the rest (written for option A; they barely change for B or C)

| # | Decision | Proposal |
|---|---|---|
| D1 | Name | ✅ **Tally** (owner, 2026-12-22: names and logos already done) |
| D2 | Twist | ✅ **A · Neighbours** (owner, 2026-12-22; D3–D10 accepted as proposed — see [tally-backlog.md](tally-backlog.md)) |
| D3 | Sizes | Daily 3×3; Classic Easy 3×3 (targets up to ~100), Medium 3×3 (up to ~500, needs × and ÷), Hard 4×4; tournament boards 3×3 → 4×4 |
| D4 | Exact hits only? | **Yes.** Unlimited undo and no fail state, like Pounce and Waypoint; partial credit isn't needed |
| D5 | Daily scoring | 10 for solving + time bonus (≤1 min 10 / ≤2 min 8 / ≤4 min 6 / else 5) − 3 per hint (never below 5) + 5 for a clean solve (no hints, no Restart); max 25 (same shape as the other games) |
| D6 | Classic scoring | Daily × 0.8 / 1 / 1.3 (max 33), unsolved boards first |
| D7 | Hints | Unlimited, −3 each: highlights the next two tiles and the operator of a solution that still works from the player's current board (the solver works it out live), with one sentence ("98 is 2 × 49: build 49 first") |
| D8 | Tournament | 5 timed boards, 3 min each, 30 solved / 10 out of time, admin-set completion bonus + 25 if all five are solved (Waypoint's Expedition shape). Optional flavour from B: each board's target is shown as a "stop" on the way |
| D9 | Content at launch | All generated and proven solvable by the solver: 365 Daily, 100 per Classic level, 10 tournaments (Admin → Generate, as Pounce and Waypoint) |
| D10 | Daily replay | One scored solve per day |

## 4. What the owner needs to answer

1. The twist (A, B or C), or a mix.
2. ~~The name~~ -- decided: **Tally**.
3. D3–D10: accept as proposed, or change any.

## Sources (name screen)

- [Tally: Daily Number Puzzle (Google Play)](https://play.google.com/store/apps/details?id=com.volodya.tally&hl=en_US)
- [Tally – It's a numbers game! (Google Play)](https://play.google.com/store/apps/details?id=uk.modulefest.tally)
- [tally-game.com](https://tally-game.com/), [Tally (Daily Noodle, Calcudoku)](https://dailynoodle.co.uk/how-to-play/tally.html), [thetally.app](https://thetally.app/)
- [TallyBlocks (App Store)](https://apps.apple.com/us/app/-/id6753359867), [TallyUp! (App Store)](https://apps.apple.com/ie/app/tallyup/id1219954615)
- [TALLY HO (USPTO 88761448)](https://uspto.report/TM/88761448), [TALLY (Tally Technologies, class 36)](https://trademarks.justia.com/868/15/tally-86815831.html)
- [Reckon (MobyGames)](https://www.mobygames.com/game/reckon), [Reckly (App Store)](https://apps.apple.com/lt/app/reckly/id6781237916)
- [Cairn (video game)](https://www.wikiwand.com/en/articles/Cairn_(video_game)), [CAIRN trademark 79380586](https://markinton.com/trademark/cairn-79380586)
- [GAME TOTE (cancelled)](https://trademark.justia.com/745/66/game-tote-74566288.html)
- Genre: [NYT Digits](https://wordfinder.yourdictionary.com/blog/what-is-digits-a-daily-math-game), [Nerdle Targets](https://www.nerdlegame.com/games/targets.html), [Numbly](https://apps.apple.com/us/app/numbly/id6480306932), [Digit Quest Daily](https://apps.apple.com/us/app/id6753696041)
