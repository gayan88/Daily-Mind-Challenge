# Documentation Index

A quick map of everything in `docs/`. Start with `user-guide-technical-handover.md` if you're new
to this project — it's written as the single entry point and tells you what order to read the rest
in.

## Core software documentation (the "10 docs" set)

| Document | Covers |
|---|---|
| [business-requirements-document.md](business-requirements-document.md) | Why this product exists, who it's for, business goals |
| [functional-requirements-specification.md](functional-requirements-specification.md) | What the system does, precisely (the SRS) |
| [solution-architecture-document.md](solution-architecture-document.md) | How it's built and why (the SAD) |
| [technical-design-document.md](technical-design-document.md) | Module-level design, key algorithms, sequence flows |
| [api-documentation.md](api-documentation.md) | Firestore rules as the de facto API spec (no custom backend exists) |
| [database-design-document.md](database-design-document.md) | Every Firestore collection, relationships, indexes |
| [test-plan-and-test-cases.md](test-plan-and-test-cases.md) | Testing strategy and representative test cases |
| [deployment-and-release-document.md](deployment-and-release-document.md) | How to build, deploy, and roll back |
| [operations-support-runbook.md](operations-support-runbook.md) | Monitoring, troubleshooting, incident handling |
| [user-guide-technical-handover.md](user-guide-technical-handover.md) | Player-facing guide + the technical handover entry point above |

## Living / operational docs

| Document | Covers |
|---|---|
| [adding-a-new-game.md](adding-a-new-game.md) | Checklist for adding a new game, built from the real Connections, Quilt and Pounce experience |
| [quilt-development-plan.md](quilt-development-plan.md) | Plan and split backlogs (Claude / owner) for Quilt, the 5th game |
| [quilt-release-notes.md](quilt-release-notes.md) | Quilt release notes, test results, deploy and rollback steps |
| [pounce-development-plan.md](pounce-development-plan.md) | Plan, brand and decisions for Pounce, the 6th game (a Star Battle-style cat puzzle) |
| [guest-play.md](guest-play.md) | Instant guest play, guest progression, saving progress (guest → member) and Admin's guest clean-up (2026-11-14) |
| [pounce-backlog.md](pounce-backlog.md) | Pounce tickets (Claude + owner) with per-sprint notes and test results |
| [pounce-release-notes.md](pounce-release-notes.md) | Pounce release notes, test results, deploy order and rollback steps |
| [next-three-games-plan.md](next-three-games-plan.md) | **The build plan for games 7–9** (Waypoint, Tally, Bygone): weighted tasks with % progress per game and overall, hidden-until-launch rule, progress log |
| [seven-games-plan.md](seven-games-plan.md) | **The main plan for the next 7 games**: Phase 1 = Skyglow and Underpaint (renewed Connections and Wordle), Phase 2 = Skerry, Guyline, Plumage, Fleece, Stipple. Timetable, progress, open decisions |
| [next-five-games-plan.md](next-five-games-plan.md) | **The build plan for games 10–14** (Skerry, Guyline, Plumage, Fleece, Stipple): rules, the look every new game follows, sessions, logo and badge briefs for ChatGPT, progress. Not started |
| [wordle-connections-plan.md](wordle-connections-plan.md) | **Plan for renewing Wordle and Connections**: Underpaint (living painting) and Skyglow (constellations), what players keep, sessions. Not started |
| [launch-tracker.md](launch-tracker.md) | **What's left before and on launch day (1 January 2027)** for Waypoint, Tally and Bygone: owner and Claude items, ticked off as they're done |
| [home-page-revamp.md](home-page-revamp.md) | **The new home page, "Today's picture"** (decided 2026-12-24/25, build after launch): 4 squares from "My 4 games", page layout, changing games, daily ChatGPT picture, share cards |
| [content-loading-checklist.md](content-loading-checklist.md) | Step-by-step Admin loading for the three new games (Dailies, Classic, tournaments, Bygone's event bank) |
| [waypoint-backlog.md](waypoint-backlog.md) | Waypoint (7th game, draw one line through every square): decisions and full ticket backlog |
| [waypoint-release-notes.md](waypoint-release-notes.md) | Waypoint release notes, test results, deploy and rollback steps |
| [tally-backlog.md](tally-backlog.md) | Tally (8th game, join tiles to hit the target, with the Neighbours twist): decisions and full ticket backlog |
| [tally-release-notes.md](tally-release-notes.md) | Tally release notes, test results, deploy and rollback steps |
| [bygone-backlog.md](bygone-backlog.md) | Bygone (9th game, put six moments on the timeline): decisions, event bank batches and full ticket backlog |
| [bygone-release-notes.md](bygone-release-notes.md) | Bygone release notes, test results, deploy and rollback steps |
| [content-creation-guide.md](content-creation-guide.md) | Exact file formats for AI-assisted puzzle content generation, per game/mode |
| [progression-gamification-roadmap.md](progression-gamification-roadmap.md) | The phased plan behind Points/XP/Rank/Achievements/Streaks/Championships |
| [data-flow.md](data-flow.md) | Sequence-level reference for session bootstrap, auth, and scoring flows |
| [changelog-2026-08.md](changelog-2026-08.md) | Historical record of what shipped in August 2026 |
| [marketing-tracker.md](marketing-tracker.md) | Weekly numbers and actions against the marketing plan (players, posts, ads); campaign notes are in `marketing-campaigns/` |
| [marketing-plan.md](marketing-plan.md) | **The** plan for getting players (since 2026-12-05): goal, fixed rules, channel order, weekly routine, tagged links, ad decision rules, log. Changed only at the monthly review |
| [facebook-campaign-brief.md](facebook-campaign-brief.md) | Marketing brief for running Facebook/Meta ad campaigns |

## Supporting assets

- **Removed 2026-12-24 (finished, in git history):** the Bygone spot-check sheets (`bygone-pilot-spot-check.md`, `bygone-batch-2…5-spot-check.md`), `tally-options.md` (Tally twist choice: Neighbours, recorded in the Tally backlog) and `game-pipeline.md` (replaced by `next-three-games-plan.md`). Recover with `git checkout 30b208f -- docs/<file>`.

- **Content files and campaign images are no longer kept here** (since 2026-11-13): starter content for every game is in the reference folder's `content/` (Connections' reviewed starter set is `content/Connections/`), and the campaign brief's images are in `marketing/campaign-brief-assets/`. `docs/` holds text documents only.
- **`quilt-content/`** — *removed 2026-10-20.* Generated Quilt test pictures (500 Daily, 300 Classic, 100 Patchwork Run); recover with `git checkout deaffe8 -- docs/quilt-content`.
- **Source images are no longer kept here.** Since 2026-11-13 all original logos and badge art (every game) live in the owner's OneDrive reference folder (`Drive B/Development/Daily Mind Challenge`) (`logos/`, `badges/<game>/`, `share-images/`, …). The old `docs/Images/` is in git history (`git checkout 1956d27 -- docs/Images` for the Pounce set, `63db3be^` for Quilt's).
