import { trySession, showLoggedOutHeader } from '../app.js';
import {
    findUserInLeaderboard, getGameLeaderboard, getOverallLeaderboard, getPlayers, getRecentBadges, getRecentScores,
} from './leaderboard-data.js';
import { dayName, goodNews, myWeek, starsOfTheWeek, together, weeksOf } from './community.js';
import { showPlayerProfileModal } from './player-profile-modal.js';
import { ACHIEVEMENTS } from '../progression/achievement-registry.js';
import { getLatestChampions } from '../progression/championship-service.js';
import { nextButtonHtml } from '../progression/game-page.js';
import { GAMES, isGameLaunched } from '../progression/game-registry.js';
import { finishedDailies, pictureState } from '../progression/my-games.js';
import { getUserScores, loadPlayerSlots } from '../progression/picture-data.js';
import { isSolvedPuzzle } from '../progression/progression-service.js';
import { calculateRankProgress } from '../progression/rank-service.js';
import { addDaysToDateString, escapeHtml, getTodayDateString } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';

// The Leaderboard page (docs/home-page-revamp.md, "Leaderboard page"): first what the players did
// together this week (community.js), then the points. Public: a visitor without an account sees
// everything except "My week".

const TOP = 10; // nobody is shown a position below this
const FIRST_ROWS = 5;
const NEWS_ROWS = 3;

const el = (id) => document.getElementById(id);
const today = getTodayDateString();

function show(id, html) {
    el(id).innerHTML = html;
    el(id).hidden = !html;
}

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/** Player names from their newest scores; a guest who signed up has their member name. */
function namesOf(scores) {
    const names = new Map();
    [...scores].sort((a, b) => (b.isGuest === true) - (a.isGuest === true) || a.scoreDate.localeCompare(b.scoreDate))
        .forEach((s) => names.set(s.userId, s.displayName));
    return names;
}

/* ---------- Solved together, My week ---------- */

function togetherHtml({ solved, goal, mine }, uid) {
    const reached = solved >= goal;
    const line = !uid ? 'Every puzzle counts. Join in!'
        : mine === 0 ? 'Solve a puzzle and it counts here too.'
            : mine === 1 ? 'You solved <b>1</b> of them. Great start!'
                : `You solved <b>${mine.toLocaleString()}</b> of them. Thank you!`;
    return `
        <h2>Solved together this week</h2>
        <p class="together-count"><b>${solved.toLocaleString()}</b> ${reached ? plural(solved, 'puzzle').replace(/^\S+ /, '') : `of ${goal.toLocaleString()} puzzles`}</p>
        <div class="together-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(solved, goal)}" aria-label="Puzzles solved by everyone this week"><i style="width: ${Math.min(100, (solved / goal) * 100)}%"></i></div>
        ${reached ? `<p class="lb-cheer">We reached our goal of ${goal.toLocaleString()}!</p>` : ''}
        <p class="lb-center">${line}</p>
        ${uid ? '' : '<a class="picture-next" href="/#all-games">Play a puzzle →</a>'}`;
}

function myWeekHtml({ solved, days, best, more }, lifetime, state) {
    const title = '<h2>My week</h2>';
    if (solved < 2) {
        const line = lifetime === 0 ? 'Your first puzzle is waiting for you.'
            : lifetime === 1 && solved === 1 ? 'Your first puzzle is solved. Play again tomorrow to start a streak.'
                : solved === 1 ? '1 puzzle solved. A good start to the week!'
                    : 'A new week! Your first puzzle counts here.';
        return `${title}<p>${line}</p>${nextButtonHtml(state).replace('Next piece', 'Next puzzle')}`;
    }
    return `${title}
        <div class="journey-numbers">
            <span><b>${solved.toLocaleString()}</b>puzzles solved</span>
            <span><b>${days}</b>${days === 1 ? 'day' : 'days'} played</span>
            ${best ? `<span><b>${best.time}</b>best ${escapeHtml(best.label)}</span>` : ''}
        </div>
        ${more ? `<p class="lb-cheer">${more.toLocaleString()} more ${more === 1 ? 'puzzle' : 'puzzles'} than last week!</p>` : ''}`;
}

/* ---------- Stars of the week, Good news ---------- */

function starsHtml({ lastWeek, shared, rows }, names, uid) {
    if (!rows.length) return '';
    return `
        <h2>Stars of ${lastWeek ? 'last week' : 'the week'}</h2>
        <p>${shared ? 'One star per player, so more players can shine.' : 'There are many ways to shine.'}</p>
        <ul class="lb-list">${rows.map((r) => `
            <li class="${r.uid === uid ? 'is-you' : ''}">
                <img src="/assets/images/stars/${r.id}.svg" alt="">
                <span class="lb-text">${r.label}<b>${r.uid === uid ? 'You' : escapeHtml(names.get(r.uid))}</b></span>
                <strong>${r.text}</strong>
            </li>`).join('')}
        </ul>`;
}

function newsHtml(news, names, uid) {
    if (!news.length) return '';
    return `
        <h2>Good news</h2>
        <ul class="lb-list">${news.map((n, i) => {
            const you = n.uid === uid;
            const who = you ? 'You' : escapeHtml(names.get(n.uid));
            const text = n.kind === 'streak'
                ? `${who} ${you ? 'are' : 'is'} on a ${n.days}-day streak`
                : `${who} earned ${escapeHtml(n.badge.label)}${n.others ? ` and ${plural(n.others, 'more badge')}` : ''}`;
            const picture = n.badge?.image
                ? `<img src="${n.badge.image}" alt="" loading="lazy">`
                : `<span class="lb-icon" aria-hidden="true">${icon(n.kind === 'streak' ? 'FLAME' : 'TROPHY')}</span>`;
            return `<li${i >= NEWS_ROWS ? ' hidden' : ''}>${picture}<span class="lb-text"><b>${text}</b>${dayName(n.date, today)}</span></li>`;
        }).join('')}
        </ul>
        ${news.length > NEWS_ROWS ? '<button class="lb-more" type="button">See more</button>' : ''}`;
}

/** The rest of a list, one tap away. The focus moves on, since the button disappears. */
function wireMore(card, focusable = '') {
    card.querySelector('.lb-more')?.addEventListener('click', (e) => {
        const hidden = [...card.querySelectorAll('li[hidden]')];
        hidden.forEach((li) => { li.hidden = false; });
        e.target.remove();
        const next = focusable ? hidden[0].querySelector(focusable) : hidden[0];
        if (!focusable) next.tabIndex = -1;
        next.focus({ preventScroll: true });
    });
}

async function renderNews(scores, names, uid) {
    const { lastWeek } = weeksOf(today);
    const yesterday = addDaysToDateString(today, -1);
    const active = [...new Set(scores.filter((s) => s.scoreDate >= yesterday).map((s) => s.userId))].slice(0, 50);
    const [badges, streaks] = await Promise.all([getRecentBadges(lastWeek[0]), getPlayers(active)]);
    show('lb-news', newsHtml(goodNews({ badges, streaks, known: names, achievements: ACHIEVEMENTS, today }), names, uid));
    wireMore(el('lb-news'));
}

/* ---------- Points ---------- */

const EMPTY = {
    today: 'No points yet today. The first puzzle counts!',
    week: 'No points in the last 7 days yet. The first puzzle counts!',
};

const pictures = new Map(); // uid -> the picture of their rank, as on their profile

async function loadPictures(uids) {
    const missing = uids.filter((uid) => !pictures.has(uid));
    const players = await getPlayers(missing).catch(() => []);
    const xp = new Map(players.map((p) => [p.uid, p.xp]));
    missing.forEach((uid) => pictures.set(uid, calculateRankProgress(xp.get(uid) ?? 0).subRankImage));
}

const pictureOf = (uid) => `<span class="lb-face" style="background-image: url('${pictures.get(uid)}')"></span>`;

function initPoints(uid) {
    const gameSelect = el('lb-game-select');
    const periodSelect = el('lb-period-select');
    // A hidden game (launched: false) is listed only when deep-linked (?game=<id>), for testing.
    const wanted = new URLSearchParams(window.location.search).get('game');
    Object.entries(GAMES).forEach(([id, game]) => {
        if (isGameLaunched(id) || id === wanted) gameSelect.add(new Option(game.label, id));
    });
    if (wanted && GAMES[wanted]) gameSelect.value = wanted;

    const table = el('lb-points');
    let rows = [];
    let turn = 0;

    async function render() {
        const mine = ++turn;
        const period = periodSelect.value;
        table.innerHTML = '<div class="loading-text">Loading&hellip;</div>';
        try {
            const all = gameSelect.value === 'overall'
                ? await getOverallLeaderboard(period, Infinity)
                : await getGameLeaderboard(gameSelect.value, period, Infinity);
            const top = all.slice(0, TOP);
            const me = findUserInLeaderboard(all, uid);
            await loadPictures([...new Set([...top, ...(me ? [me] : [])].map((r) => r.uid))]);
            if (mine !== turn) return; // another choice was made meanwhile
            rows = top;
            table.innerHTML = !rows.length ? `<p class="lb-center">${EMPTY[period] ?? 'No points yet. The first puzzle counts!'}</p>` : `
                <ol class="lb-list">${rows.map((r, i) => `
                    <li class="${r.uid === uid ? 'is-you' : ''}"${i >= FIRST_ROWS ? ' hidden' : ''}>
                        <button class="lb-row" type="button" data-uid="${escapeHtml(r.uid)}">
                            <span class="lb-place">${r.rank}</span>
                            ${pictureOf(r.uid)}
                            <b>${r.uid === uid ? 'You' : escapeHtml(r.displayName)}</b>
                            <strong>${r.points.toLocaleString()}</strong>
                        </button>
                    </li>`).join('')}
                </ol>
                ${rows.length > FIRST_ROWS ? `<button class="lb-more" type="button">Show all ${rows.length}</button>` : ''}
                ${me && me.rank > TOP ? `<p class="lb-mine">${pictureOf(uid)}<b>You</b><strong>${plural(me.points, 'point')}</strong></p>` : ''}`;
            wireMore(table, 'button');
        } catch (err) {
            console.warn('leaderboard:', err);
            if (mine === turn) table.innerHTML = '<p class="lb-center">The points could not be loaded. Please try again.</p>';
        }
    }

    table.addEventListener('click', (e) => {
        const row = rows.find((r) => r.uid === e.target.closest('.lb-row')?.dataset.uid);
        if (row) showPlayerProfileModal(row);
    });
    gameSelect.addEventListener('change', render);
    periodSelect.addEventListener('change', render);
    return render();
}

/* ---------- Champions ---------- */

const shortDate = (date, options) => {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', options);
};

function championsHtml(periods) {
    if (!periods.length) return '';
    const title = {
        day: ({ startDate }) => `Day: ${shortDate(startDate, { weekday: 'long', day: 'numeric', month: 'long' })}`,
        week: ({ startDate, endDate }) => `Week: ${shortDate(startDate, { day: 'numeric', month: 'short' })} to ${shortDate(endDate, { day: 'numeric', month: 'short' })}`,
        month: ({ startDate }) => `Month: ${shortDate(startDate, { month: 'long' })}`,
    };
    return `
        <details class="summary-fold lb-champions">
            <summary><span>Champions</span><span class="summary-fold-total">${periods.map((p) => p.periodType).join(', ').replace(/^./, (c) => c.toUpperCase())}</span></summary>
            ${periods.map((p) => `
                <h3>${title[p.periodType](p)}</h3>
                <ul class="lb-list">${p.winners.map((w) => `<li><span class="lb-text">${escapeHtml(GAMES[w.gameId].label)}</span><b>${escapeHtml(w.name)}</b></li>`).join('')}</ul>`).join('')}
        </details>`;
}

/* ---------- The page ---------- */

async function renderMyWeek(scores, uid, profile) {
    const own = await getUserScores(uid);
    const slots = await loadPlayerSlots(uid, profile, own, today);
    show('lb-my-week', myWeekHtml(myWeek(scores, uid, today), own.filter(isSolvedPuzzle).length, pictureState(slots, finishedDailies(own, today))));
}

/** A card that fails to load stays hidden; the rest of the page still works. */
const orHidden = (work) => work.catch((err) => console.warn('leaderboard:', err));

async function renderCommunity(uid, profile) {
    const scores = await getRecentScores();
    const names = namesOf(scores);
    // In page order and all at once, so nothing jumps while reading.
    show('lb-together', togetherHtml(together(scores, uid, today), uid));
    show('lb-stars', starsHtml(starsOfTheWeek(scores, today), names, uid));
    await Promise.all([
        uid ? orHidden(renderMyWeek(scores, uid, profile)) : null,
        orHidden(renderNews(scores, names, uid)),
        orHidden(getLatestChampions().then((periods) => show('lb-champions', championsHtml(periods)))),
    ]);
}

async function init() {
    const session = await trySession();
    if (!session) showLoggedOutHeader();
    const uid = session?.uid ?? null;
    await Promise.all([
        orHidden(renderCommunity(uid, session?.profile)).finally(() => { el('lb-loading').remove(); el('lb-community').hidden = false; }),
        initPoints(uid),
    ]);
}

init();
