import { initShell } from '../app.js';
import { getConfig, CONFIG_DEFAULTS } from '../utils/config.js';
import { escapeHtml, getTodayDateString } from '../utils/helpers.js';
import { sourceLabel } from '../utils/traffic-source.js';
import {
    addDays,
    dateRange,
    daySummary,
    dailyRows,
    periodTotals,
    countRegulars,
    pictureCounts,
    daysInLast7,
    isRegular,
    sourceIsFirstVisit,
    sourceRows,
} from './stats-calc.js';
import { getScoresSince, getPicturesSince, getHistories, getSources, getExcludedUids } from './stats-data.js';

/**
 * Admin Stats page (/stats, 2026-12-22): read-only figures, kept apart from /admin (which changes
 * things). Two sections:
 *  - Daily Summary: one day (Today / Yesterday / any date) -- cards compared with the day before
 *    (for today: yesterday *by this time*), who played, finishes per hour, and the per-game
 *    breakdown that used to be Admin's "Daily Activity Summary". Today refreshes every minute.
 *  - Marketing Stats: Today / 7 / 14 / 30 days -- players, new players, finished games, the
 *    regular-players goal, a players-per-day chart, day-by-day rows, every player in the period
 *    and where new players came from (playerSources, see utils/traffic-source.js).
 * Calculations are in stats-calc.js, reads in stats-data.js. Admins and the usernames in
 * config/statsSettings are left out of every figure.
 */

const REFRESH_MS = 60000;
const PICTURES_SINCE = '2027-01-01'; // the first day players could complete a picture
const PLAYER_ROWS = 20; // players listed before "Show all"
const state = {
    today: getTodayDateString(),
    dayDate: getTodayDateString(),
    period: 7,
    showAllPlayers: false,
    scores: [],
    pictures: [],
    loadedFrom: null,
    excluded: new Set(),
    settings: CONFIG_DEFAULTS.statsSettings,
};

/* ---------- formatting ---------- */

function fmtDate(date, withWeekday = false) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', withWeekday
        ? { weekday: 'short', day: 'numeric', month: 'short' }
        : { day: 'numeric', month: 'short' });
}

function fmtTime(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function plural(n, word) {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function delta(now, before, label) {
    const cls = now > before ? 'up' : now < before ? 'down' : 'same';
    const sign = now > before ? '&#9650;' : now < before ? '&#9660;' : '=';
    const diff = now === before ? '' : ` ${Math.abs(now - before)}`;
    return `<span class="stats-delta ${cls}">${sign}${diff}</span> ${label} (${before})`;
}

function card(label, value, sub, extraClass = '') {
    return `<div class="stats-card ${extraClass}">
        <div class="stats-card-label">${label}</div>
        <div class="stats-card-value">${value}</div>
        <div class="stats-card-sub">${sub}</div>
    </div>`;
}

function goalCard(regulars) {
    const target = Number(state.settings.goalRegulars) || 10;
    const pct = Math.min(100, Math.round((regulars / target) * 100));
    const due = state.settings.goalDate ? ` &middot; due ${fmtDate(state.settings.goalDate)}` : '';
    return `<div class="stats-card stats-goal">
        <div class="stats-card-label">Goal: regular players</div>
        <div class="stats-card-value">${regulars} <small>of ${target}</small></div>
        <div class="stats-goal-bar"><span style="width:${pct}%"></span></div>
        <div class="stats-card-sub">played 3+ of the last 7 days${due}</div>
    </div>`;
}

function tagFor({ regular, isNew }) {
    if (regular) return '<span class="stats-tag regular">Regular</span>';
    if (isNew) return '<span class="stats-tag new">New</span>';
    return '';
}

function dots(n) {
    return `<span class="stats-dots" title="${n} of the last 7 days">${
        Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span> ${n}/7`;
}

function gamesList(games) {
    const counts = new Map();
    games.forEach((g) => counts.set(g, (counts.get(g) || 0) + 1));
    return [...counts.entries()].map(([g, n]) => (n > 1 ? `${g} &times;${n}` : g)).join(', ') || '&mdash;';
}

/** "1 with a gold frame": the line under a number of completed pictures. */
function goldNote({ gold }) {
    return `${gold} with a gold frame`;
}

/** A player's picture on one day: completed (with a gold frame or not) or a dash. */
function pictureCell(picture) {
    if (!picture) return '<span class="stats-muted">&mdash;</span>';
    return picture.gold ? 'Yes, gold frame' : 'Yes';
}

function sourceCell(src, history) {
    return sourceIsFirstVisit(src, history) ? escapeHtml(sourceLabel(src)) : '<span class="stats-muted">&mdash;</span>';
}

function table(headers, rows, emptyText) {
    if (!rows.length) return `<div class="empty-state">${emptyText}</div>`;
    return `<div class="stats-table-wrap"><table class="stats-table">
        <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody>
    </table></div>`;
}

/* ---------- charts (plain SVG) ---------- */

function hourChart(hours) {
    const max = Math.max(1, ...hours);
    const bw = 30;
    const gap = 8;
    const h = 80;
    let svg = '';
    hours.forEach((n, i) => {
        const x = i * (bw + gap);
        if (n) {
            const bh = Math.max(4, (n / max) * h);
            svg += `<rect x="${x}" y="${h - bh + 22}" width="${bw}" height="${bh}" rx="3" class="bar"/>`;
            svg += `<text x="${x + bw / 2}" y="${h - bh + 16}" class="val">${n}</text>`;
        } else {
            svg += `<rect x="${x}" y="${h + 20}" width="${bw}" height="2" class="zero"/>`;
        }
        if (i % 3 === 0) svg += `<text x="${x + bw / 2}" y="${h + 44}" class="lbl">${i % 12 || 12}${i < 12 ? 'am' : 'pm'}</text>`;
    });
    return `<svg class="stats-chart hours" viewBox="0 0 ${24 * (bw + gap)} ${h + 52}" role="img" aria-label="Finished games by hour">${svg}</svg>`;
}

function playersChart(rows) {
    const max = Math.max(1, ...rows.map((r) => r.players));
    const n = rows.length;
    const bw = n > 14 ? 22 : 44;
    const gap = n > 14 ? 8 : 14;
    const h = 150;
    const every = n > 14 ? 3 : 1;
    let svg = '';
    rows.forEach((r, i) => {
        const x = i * (bw + gap);
        const ph = (r.players / max) * h;
        const nh = (r.newPlayers / max) * h;
        if (r.players) {
            svg += `<rect x="${x}" y="${h - ph + 22}" width="${bw}" height="${ph}" rx="4" class="bar"/>`;
            if (nh) svg += `<rect x="${x}" y="${h - nh + 22}" width="${bw}" height="${nh}" rx="4" class="bar-new"/>`;
            svg += `<text x="${x + bw / 2}" y="${h - ph + 16}" class="val">${r.players}</text>`;
        } else {
            svg += `<rect x="${x}" y="${h + 20}" width="${bw}" height="2" class="zero"/>`;
        }
        if (i % every === 0 || i === n - 1) svg += `<text x="${x + bw / 2}" y="${h + 44}" class="lbl">${fmtDate(r.date)}</text>`;
    });
    return `<div class="stats-legend"><span><i class="sw bar"></i>Players</span><span><i class="sw bar-new"></i>of whom new</span></div>
        <svg class="stats-chart" viewBox="-4 0 ${n * (bw + gap) + 8} ${h + 52}" role="img" aria-label="Players per day">${svg}</svg>`;
}

/* ---------- data ---------- */

/** Makes sure scores from `from` on are loaded (one query; reloads only when going further back). */
async function ensureScores(from) {
    if (state.loadedFrom && state.loadedFrom <= from) return;
    [state.scores, state.pictures] = await Promise.all([getScoresSince(from, state.excluded), getPicturesSince(from, state.excluded)]);
    state.loadedFrom = from;
}

/** Re-reads today's scores and pictures only (the minute refresh), and the histories of today's players. */
async function refreshToday() {
    const [fresh, pictures] = await Promise.all([getScoresSince(state.today, state.excluded), getPicturesSince(state.today, state.excluded)]);
    state.pictures = state.pictures.filter((p) => p.date < state.today).concat(pictures);
    state.scores = state.scores.filter((s) => s.date < state.today).concat(fresh);
    await getHistories(new Set(fresh.map((s) => s.uid)), new Set(fresh.map((s) => s.uid)));
}

function uidsBetween(start, end) {
    return new Set(state.scores.filter((s) => s.date >= start && s.date <= end).map((s) => s.uid));
}

/* ---------- Daily Summary ---------- */

async function renderDay() {
    const el = document.getElementById('day-content');
    const date = state.dayDate;
    const prev = addDays(date, -1);
    const isToday = date === state.today;
    try {
        await ensureScores(addDays(date, -7));
        const histories = await getHistories(uidsBetween(prev, date));
        const day = daySummary(state.scores, date, histories);
        const before = daySummary(state.scores, prev, histories, isToday ? Date.now() - 86400000 : null);
        const pictures = pictureCounts(state.pictures, date);
        const picturesBefore = pictureCounts(state.pictures, prev, prev, isToday ? Date.now() - 86400000 : null);
        const vs = isToday ? 'vs yesterday by now' : `vs ${fmtDate(prev)}`;

        const note = isToday
            ? `Today so far${day.lastMs ? ` &middot; last game finished ${fmtTime(day.lastMs)}` : ''} &middot; <span class="stats-live">&#9679; updates every minute</span>`
            : `${fmtDate(date, true)}${day.lastMs ? ` &middot; last game finished ${fmtTime(day.lastMs)}` : ''}`;

        const cards = `<div class="stats-cards three">
            ${card('Players', day.players, delta(day.players, before.players, vs))}
            ${card('New players', day.newPlayers, delta(day.newPlayers, before.newPlayers, vs))}
            ${card('Returning', day.returning, 'played on an earlier day')}
            ${card('Games finished', day.games, delta(day.games, before.games, vs))}
            ${card('Pictures completed', pictures.total, `${goldNote(pictures)}<br>${delta(pictures.total, picturesBefore.total, vs)}`)}
            ${card('Guest / Registered', `${day.guests} / ${day.registered}`, 'players')}
        </div>`;

        const playerRows = day.playerRows.map((p) => `<tr>
            <td class="l"><b>${escapeHtml(p.name)}</b>${tagFor(p)}</td>
            <td class="l">${gamesList(p.games)}</td>
            <td>${p.games.length}</td>
            <td>${pictureCell(pictures.byUid.get(p.uid))}</td>
            <td>${p.daysLast7}/7</td>
        </tr>`);

        const breakdownRows = day.breakdown.flatMap((g, i) => [
            `<tr class="stats-game-row"><td class="l"><span class="stats-badge">${i + 1}</span>${escapeHtml(g.game)}</td><td>${g.guest}</td><td>${g.registered}</td><td><b>${g.total}</b></td></tr>`,
            ...g.rows.map((r) => `<tr class="stats-mode-row"><td class="l">${escapeHtml(r.label)}</td><td>${r.guest}</td><td>${r.registered}</td><td>${r.total}</td></tr>`),
        ]);

        el.innerHTML = `
            <p class="stats-note">${note}</p>
            ${cards}
            <div class="stats-two">
                <div>
                    <h3 class="stats-h">Who played</h3>
                    ${table(['Player', 'Games', 'Total', 'Picture', 'Days (last 7)'], playerRows, isToday ? 'No games finished yet today.' : 'No games finished on this day.')}
                    <h3 class="stats-h">When games were finished <span class="stats-muted">(your time)</span></h3>
                    ${day.games ? hourChart(day.hours) : '<div class="empty-state">&mdash;</div>'}
                </div>
                <div>
                    <h3 class="stats-h">Game by game</h3>
                    ${table(['Game / mode', 'Guest', 'Registered', 'Total'], breakdownRows, 'Nothing finished yet.')}
                </div>
            </div>`;
    } catch (err) {
        console.warn('Stats: daily summary failed', err);
        el.innerHTML = `<div class="empty-state">Couldn't load this day &mdash; try again in a moment.</div>`;
    }
}

function wireDay() {
    const input = document.getElementById('day-date-input');
    const pills = document.querySelectorAll('#day-pills .stats-pill');
    input.value = state.dayDate;
    input.max = state.today;
    function select(date) {
        state.dayDate = date;
        input.value = date;
        pills.forEach((p) => p.classList.toggle('on',
            (p.dataset.day === 'today' && date === state.today) || (p.dataset.day === 'yesterday' && date === addDays(state.today, -1))));
        renderDay();
    }
    pills.forEach((p) => p.addEventListener('click', () => select(p.dataset.day === 'today' ? state.today : addDays(state.today, -1))));
    input.addEventListener('change', () => { if (input.value) select(input.value); });
}

/* ---------- Marketing Stats ---------- */

async function renderMarketing() {
    const el = document.getElementById('marketing-content');
    const p = state.period;
    const today = state.today;
    const start = addDays(today, -(p - 1));
    const prevStart = addDays(start, -p);
    const prevEnd = addDays(start, -1);
    const chartDays = Math.max(p, 14);
    const chartStart = addDays(today, -(chartDays - 1));
    if (!el.innerHTML.trim() || el.dataset.period !== String(p)) el.innerHTML = '<div class="loading-text">Loading&hellip;</div>';
    el.dataset.period = String(p);
    try {
        await ensureScores([prevStart, chartStart, addDays(today, -7)].sort()[0]);
        const histories = await getHistories(uidsBetween(prevStart < chartStart ? prevStart : chartStart, today));
        const last7 = uidsBetween(addDays(today, -6), today);
        const recent = new Map([...histories].filter(([uid]) => last7.has(uid)));
        const regulars = countRegulars(recent, today);
        const now = periodTotals(state.scores, start, today, histories);
        const pictures = pictureCounts(state.pictures, start, today);
        const sources = await getSources(now.uids);
        const srcRows = sourceRows(now.newUids, sources, histories, sourceLabel);

        let html;
        if (p === 1) {
            const day = daySummary(state.scores, today, histories);
            const before = daySummary(state.scores, addDays(today, -1), histories, Date.now() - 86400000);
            const rows = day.playerRows.map((pl) => {
                const h = histories.get(pl.uid);
                return `<tr><td class="l"><b>${escapeHtml(pl.name)}</b>${tagFor(pl)}</td><td>${h?.first ? fmtDate(h.first) : '&mdash;'}</td>
                    <td>${pl.daysLast7}/7</td><td>${pl.games.length}</td><td class="l">${sourceCell(sources.get(pl.uid), h)}</td></tr>`;
            });
            html = `<p class="stats-note">Today so far, compared with yesterday by this time: are new people arriving, and are earlier players coming back?</p>
                <div class="stats-cards five">
                    ${card('Players today', day.players, delta(day.players, before.players, 'vs yesterday by now'))}
                    ${card('New today', day.newPlayers, delta(day.newPlayers, before.newPlayers, 'vs yesterday by now'))}
                    ${card('Came back today', day.returning, `regulars among them: ${day.playerRows.filter((r) => r.regular).length}`)}
                    ${card('Pictures completed', pictures.total, goldNote(pictures))}
                    ${goalCard(regulars)}
                </div>
                <h3 class="stats-h">Today's players</h3>
                ${table(['Player', 'First played', 'Days (last 7)', 'Games today', 'Came from'], rows, 'No games finished yet today.')}`;
        } else {
            const before = periodTotals(state.scores, prevStart, prevEnd, histories);
            const chartRows = dailyRows(state.scores, dateRange(chartStart, today), histories);
            const tableRows = chartRows.slice(-p).reverse().map((r) => `<tr><td>${fmtDate(r.date, true)}</td><td>${r.players}</td><td>${r.newPlayers}</td>
                <td>${r.returning}</td><td>${r.games}</td><td>${r.date < PICTURES_SINCE ? '&mdash;' : pictureCounts(state.pictures, r.date).total}</td><td class="l">${r.top.map(([g, n]) => `${g} ${n}`).join(', ') || '&mdash;'}</td></tr>`);
            const players = [...now.uids].map((uid) => ({ uid, h: histories.get(uid) })).filter((x) => x.h)
                .map((x) => ({ ...x, d7: daysInLast7(x.h, today), lastInRange: [...x.h.days].filter((d) => d <= today).sort().pop() }))
                .sort((a, b) => b.d7 - a.d7 || (b.lastInRange || '').localeCompare(a.lastInRange || '') || b.h.plays - a.h.plays);
            const playerRows = players.map(({ uid, h, d7, lastInRange }, i) => `<tr${i >= PLAYER_ROWS && !state.showAllPlayers ? ' class="stats-hidden"' : ''}>
                <td class="l"><b>${escapeHtml(h.name)}</b>${tagFor({ regular: isRegular(h, today), isNew: h.first >= start })}</td>
                <td>${fmtDate(h.first)}</td><td class="l">${dots(d7)}</td><td>${h.days.size}</td><td>${h.plays}</td>
                <td>${h.favourite || '&mdash;'}</td><td>${fmtDate(lastInRange)}</td><td class="l">${sourceCell(sources.get(uid), h)}</td></tr>`);
            const span = `${p} days`;
            html = `<p class="stats-note">${fmtDate(start)} &ndash; ${fmtDate(today)}, compared with the ${span} before.${p < 14 ? ' The chart shows 14 days for context.' : ''}</p>
                <div class="stats-cards five">
                    ${card('Players', now.players, `${before.players} the ${span} before`)}
                    ${card('New players', now.newPlayers, `${before.newPlayers} the ${span} before`)}
                    ${card('Games finished', now.games, `${(now.games / p).toFixed(1)} a day &middot; ${before.games} the ${span} before`)}
                    ${card('Pictures completed', pictures.total, goldNote(pictures))}
                    ${goalCard(regulars)}
                </div>
                ${playersChart(chartRows)}
                <h3 class="stats-h">Day by day</h3>
                ${table(['Day', 'Players', 'New', 'Returning', 'Games finished', 'Pictures completed', 'Most played'], tableRows, 'No games in this period.')}
                <h3 class="stats-h">Players in this period <span class="stats-muted">(${now.players})</span></h3>
                ${table(['Player', 'First played', 'Days played (last 7)', 'Days in total', 'Games', 'Favourite', 'Last played', 'Came from'], playerRows, 'No players in this period.')}
                ${players.length > PLAYER_ROWS && !state.showAllPlayers ? `<button class="stats-pill stats-show-all" type="button" data-show-all>Show all ${players.length} players</button>` : ''}`;
        }

        const maxNew = Math.max(1, ...srcRows.map((r) => r.newPlayers));
        const srcHtml = srcRows.map((r) => `<tr><td class="l"><b>${escapeHtml(r.label)}</b></td><td>${r.newPlayers}</td><td>${r.cameBack}</td>
            <td class="l"><div class="stats-share"><span style="width:${Math.round((r.newPlayers / maxNew) * 100)}%"></span></div></td></tr>`);
        html += `<h3 class="stats-h">Where new players came from</h3>
            ${table(['Source', 'New players', 'Came back another day', ''], srcHtml, p === 1 ? 'No new players yet today.' : 'No new players in this period.')}
            <p class="stats-muted stats-small">From the link tag or the site a player first arrived from (recorded since 22 Dec 2026). "Not recorded": players from before then, or who declined cookies.</p>`;
        el.innerHTML = html;
        el.querySelector('[data-show-all]')?.addEventListener('click', (e) => {
            state.showAllPlayers = true;
            el.querySelectorAll('tr.stats-hidden').forEach((tr) => tr.classList.remove('stats-hidden'));
            e.currentTarget.remove();
        });
    } catch (err) {
        console.warn('Stats: marketing stats failed', err);
        el.innerHTML = `<div class="empty-state">Couldn't load these figures &mdash; try again in a moment.</div>`;
    }
}

function wireMarketing() {
    const pills = document.querySelectorAll('#period-pills .stats-pill');
    pills.forEach((p) => p.addEventListener('click', () => {
        state.period = Number(p.dataset.period);
        pills.forEach((x) => x.classList.toggle('on', x === p));
        renderMarketing();
    }));
}

/* ---------- page ---------- */

function wireCollapsibles() {
    document.querySelectorAll('[data-collapsible] > .admin-section-header').forEach((btn) => {
        btn.addEventListener('click', () => btn.closest('[data-collapsible]').classList.toggle('open'));
    });
}

function startAutoRefresh() {
    setInterval(async () => {
        if (document.hidden) return;
        const newToday = getTodayDateString();
        if (newToday !== state.today) { // past midnight: start over on the new day
            const followToday = state.dayDate === state.today;
            state.today = newToday;
            if (followToday) state.dayDate = newToday;
            state.loadedFrom = null;
        } else {
            try { await refreshToday(); } catch { return; }
        }
        if (state.dayDate === state.today) renderDay();
        renderMarketing();
    }, REFRESH_MS);
}

async function init() {
    const { uid, profile } = await initShell();
    const content = document.getElementById('stats-content');
    if (!profile.isAdmin) {
        content.innerHTML = '<div class="section"><div class="empty-state">You don\'t have access to this page. <a href="/">Back to home</a></div></div>';
        return;
    }
    state.settings = { ...CONFIG_DEFAULTS.statsSettings, ...(await getConfig('statsSettings')) };
    const names = (state.settings.excludedUsernames || []).filter(Boolean);
    state.excluded = await getExcludedUids(names, uid);
    document.getElementById('stats-footnote').innerHTML = `Players are people who finished at least one game. Days are each player's own calendar day.
        Left out: every admin${names.length ? ` and ${names.map((n) => `<b>${escapeHtml(n)}</b>`).join(', ')}` : ''}
        (${plural(state.excluded.size, 'account')}; change in Admin &rarr; General &rarr; Stats Settings).`;
    wireCollapsibles();
    wireDay();
    wireMarketing();
    await renderDay();
    await renderMarketing();
    startAutoRefresh();
}

init();
