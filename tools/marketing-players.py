#!/usr/bin/env python3
"""Player figures for docs/marketing-tracker.md, from a Firestore `gameScores` export.

Usage: python3 -I tools/marketing-players.py <gameScores.json> [since=2026-12-01] [owner names...]

The JSON is what the Firebase MCP tool `firestore_query_collection` returns for `gameScores`
(`{"documents": [...]}`), e.g. queried with gameDate >= a date a few weeks back, limit 1000.
Each document is one finished game. Days are UTC days of `createdAt`. Owner/test accounts are
left out by display name (default: Gayan).

Prints, per day: players, first-time players, returning players, games finished and the top
games; then who returned; then the goal figure: people who played on 3+ different days in the
last 7 days (the marketing goal is 10 of them by 31 Jan 2027).
"""
import collections
import datetime
import json
import sys

path = sys.argv[1]
since = sys.argv[2] if len(sys.argv) > 2 else '2026-12-01'
owners = set(sys.argv[3:]) or {'Gayan'}

docs = json.load(open(path))['documents']
rows = []
for d in docs:
    ts = (d.get('createdAt') or {}).get('value') or (d.get('updatedAt') or {}).get('value')
    if not ts or d.get('displayName') in owners:
        continue
    rows.append((ts[:10], d['userId'], d.get('isGuest'), d.get('gameType', '?').split('-')[0]))

first_seen = {}
for day, uid, _, _ in sorted(rows):
    first_seen.setdefault(uid, day)

days_by_user = collections.defaultdict(set)
by_day = collections.defaultdict(lambda: {'users': set(), 'games': collections.Counter()})
for day, uid, _, game in rows:
    days_by_user[uid].add(day)
    by_day[day]['users'].add(uid)
    by_day[day]['games'][game] += 1

print('| Day (UTC) | Players | First time | Returning | Games finished | Top games |')
print('|---|---|---|---|---|---|')
for day in sorted(by_day):
    if day < since:
        continue
    users = by_day[day]['users']
    new = sum(1 for u in users if first_seen[u] == day)
    games = by_day[day]['games']
    top = ', '.join(f'{g} {n}' for g, n in games.most_common(3))
    print(f'| {day} | {len(users)} | {new} | {len(users) - new} | {sum(games.values())} | {top} |')

recent = [u for u, ds in days_by_user.items() if max(ds) >= since]
returned = [u for u in recent if len(days_by_user[u]) > 1]
print(f'\nPlayers since {since}: {len(recent)}; played on 2+ days: {len(returned)}')

last_day = max(by_day)
week_start = (datetime.date.fromisoformat(last_day) - datetime.timedelta(days=6)).isoformat()
goal = [u for u, ds in days_by_user.items() if len({d for d in ds if d >= week_start}) >= 3]
print(f'Goal figure (3+ days within {week_start}..{last_day}): {len(goal)} of 10')
