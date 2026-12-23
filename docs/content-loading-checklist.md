# Content loading checklist — Waypoint, Tally, Bygone

> Owner decisions 2026-12-23: **500 Dailies**, **100 Classic boards per level**, **30 tournaments** per
> game. The three games are live but hidden since 2026-12-23, so nothing added here is seen by players
> until launch.
>
> **Launch date (owner, 2026-12-23): Friday 1 January 2027**, all three together (Bygone's bank was
> finished the same day). Every Daily starts on **01/01/2027**, so Daily #1 is launch day. Load
> everything **by Wednesday 30 December**, so Claude can check it live on the 31st.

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

## 3. Bygone (about 15 minutes)

The event bank is complete since 2026-12-23: **834 events** in five files, enough for the same full load
as the other two games (500 Dailies with no event back within 120 days, 100 Classic sets per level,
30 Odysseys). Spot-checks: done (batches 2 and 3 all fine; 4 and 5 skipped by the owner).

| Step | Where | What to enter | Then |
|---|---|---|---|
| 1–2 | Event Bank → Import events (JSON) | Upload **`content/bygone-import/all-834-events.json`** (all five batches in one file) | Preview Import → **Add 834 Events** |
| 3 | Daily Sets | Start date **01/01/2027**, How many sets **500** | Generate → **Add 500 Sets** |
| 4 | Classic Sets | Level or theme: Easy, Medium, Hard — How many sets **100** each (themes optional, e.g. 30 each) | Generate → **Add 100 Sets** (three times) |
| 5 | Odysseys → Create many Odysseys | How many **30**, bonus **100**, Start as Inactive | Generate Odysseys → **Create 30 Odysseys (inactive)**, then Activate one |

## 4. After loading

Tell Claude, and it will check it live: each page shows Daily #1 as a preview before 1 January,
Classic and the tournament tab play, nothing shows on the home page or leaderboard.

**If the launch moves past 1 January:** the Dailies are tied to dates, so launching on, say, 15 January
means players start at Daily #15. That's harmless; say if you'd rather start at #1 and Claude will
explain how to move the dates.
