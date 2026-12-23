# Content loading checklist — Waypoint, Tally, Bygone

> Owner decisions 2026-12-23: **500 Dailies**, **100 Classic boards per level**, **30 tournaments** per
> game. The three games are live but hidden since 2026-12-23, so nothing added here is seen by players
> until launch.
>
> **Launch moved (owner, 2026-12-23): all three launch together once Bygone's event bank is done**, so
> the launch date isn't known yet. Classic boards and tournaments (steps 2–6) can be loaded now. The
> **Daily steps wait for the launch date**, so Daily #1 falls on launch day (Dailies are tied to dates;
> a 1 January start with a February launch would open at #32 or so). Where a step below says
> 01/01/2027, use the launch date instead.

Sign in at https://dailymindchallenge.com/admin. Each game has its own section near the bottom:
"Waypoint (hidden until launch)", "Tally (hidden until launch)", "Bygone (hidden until launch)".
Every Generate shows a preview first; nothing is saved until you press the **Add …** button under it.
Adds are all-or-nothing and refuse duplicates, so pressing Add twice can't make doubles.

## 1. Waypoint (about 10 minutes)

| Step | Where | What to enter | Then |
|---|---|---|---|
| 1 | Daily Boards | Start date for Challenge #1: **01/01/2027**, How many boards: **500** | Generate → check the preview → **Add 500 Boards** |
| 2 | Classic Boards | Level **Easy**, How many boards **100** | Generate → **Add 100 Boards** |
| 3 | Classic Boards | Level **Medium**, **100** | Generate → **Add 100 Boards** |
| 4 | Classic Boards | Level **Hard**, **100** | Generate → **Add 100 Boards** |
| 5 | Expeditions → Create many Expeditions | How many Expeditions **30**, Completion bonus (each) **100**, Start as **Inactive** | Generate Expeditions → **Create 30 Expeditions (inactive)** |
| 6 | Expeditions list | Press **Activate** on one (or two) | — |

Check: the Daily table shows 2027 (365) and 2028 (135); Classic shows Easy (100), Medium (100), Hard (100).

## 2. Tally (about 10 minutes)

Same as Waypoint, in the Tally section:

| Step | Where | What to enter | Then |
|---|---|---|---|
| 1 | Daily Boards | Start date **01/01/2027**, How many boards **500** | Generate → **Add 500 Boards** |
| 2–4 | Classic Boards | Easy, Medium, Hard — **100** each | Generate → **Add 100 Boards** (three times) |
| 5 | Number Runs → Create many Number Runs | How many Number Runs **30**, Completion bonus (each) **100**, Start as **Inactive** | Generate Number Runs → **Create 30 Number Runs (inactive)** |
| 6 | Number Runs list | **Activate** one (or two) | — |

## 3. Bygone — test load only for now

The event bank has only the 113 pilot events, which is enough for **18 Dailies** (an event can't come
back within 120 days, and each Daily uses 6). The full load (500 Dailies, 100 Classic per level,
30 Odysseys) waits until the bank is near 800 events, after your spot-check of the pilot
(`docs/bygone-pilot-spot-check.md`).

| Step | Where | What to enter | Then |
|---|---|---|---|
| 1 | Event Bank → Import events (JSON) | Upload `content/bygone/pilot.json` from the repo, then `batch-2.json`, `batch-3.json` and `batch-4.json` once you've spot-checked them (and each later batch the same way) | Preview Import → **Add 113 Events** (then **Add 164 Events**) |
| 2 | Daily Sets | Start date **01/01/2027**, How many sets **18** | Generate → **Add 18 Sets** |
| 3 | Classic Sets | Level or theme: Easy, Medium, Hard — How many sets **10** each (a few for testing) | Generate → **Add 10 Sets** (three times) |
| 4 | Odysseys → Create many Odysseys | How many **3**, bonus **100**, Start as Inactive | Generate Odysseys → **Create 3 Odysseys (inactive)**, then Activate one |

Later batches: import each new `content/bygone/*.json` file, then Generate more Daily Sets (they carry
on from 19 January 2027 and keep the 120-day rule across what's already scheduled), then top Classic up
to 100 per level (and themes) and Odysseys to 30.

## 4. After loading

Tell Claude, and it will check it live: each page shows Daily #1 as a preview before 1 January,
Classic and the tournament tab play, nothing shows on the home page or leaderboard.

**If the launch moves past 1 January:** the Dailies are tied to dates, so launching on, say, 15 January
means players start at Daily #15. That's harmless; say if you'd rather start at #1 and Claude will
explain how to move the dates.
