import { initShell } from '../app.js';
import { catSvg } from '../games/pounce/pounce-cats.js';
import { getAdoptedCats } from '../games/pounce/pounce-cafe-data.js';
import { syncPlayerAchievements } from '../progression/achievement-engine.js';
import { ACHIEVEMENTS } from '../progression/achievement-registry.js';
import { FIRST_PICTURES, MORE_PICTURES, fillAlbum, wirePictureModal } from '../progression/album.js';
import { claimChampionshipAchievements, getChampionshipTallies } from '../progression/championship-service.js';
import { badgeProgress, solvedCount } from '../progression/game-journey.js';
import { nextButtonHtml } from '../progression/game-page.js';
import { LAUNCHED_GAMES, gamePath } from '../progression/game-registry.js';
import { DAILY_MISSIONS, syncDailyMissions } from '../progression/mission-service.js';
import { finishedDailies, pictureState } from '../progression/my-games.js';
import { getFinishedPaintings } from '../games/splotch/splotch-data.js';
import { getCollection, getPicture, getUserScores, loadPlayerSlots } from '../progression/picture-data.js';
import { getGameProgressByGame, isSolvedPuzzle } from '../progression/progression-service.js';
import { MAIN_RANKS, calculateRankProgress } from '../progression/rank-service.js';
import { getXp } from '../progression/xp-service.js';
import { addDaysToDateString, dayName, escapeHtml, getTodayDateString, plural, wireMore } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { sumByGameType } from '../utils/points.js';

// The profile (docs/home-page-revamp.md, "Profile page"): who the player is, their pictures, one badge per
// game, today's missions; everything else folded. The same for guests and members, except that a guest
// gets "Save my progress" and can't win championships. A visit also awards missions, badges and
// championships that are due (award()).

// What each kind of score is called under "Recent games".
const GAME_LABELS = {
    wordle: 'Splotch',
    'wordle-tournament': 'Splotch Tournament',
    'wordle-challenge': 'Splotch Challenge',
    'wordle-challenge-creator': 'Splotch Challenge Reward',
    sudoku: 'Sudoku',
    'sudoku-classic': 'Sudoku Classic',
    'sudoku-tournament': 'Sudoku Tournament',
    'sudoku-tournament-bonus': 'Sudoku Tournament Bonus',
    wordsearch: 'Word Search',
    'wordsearch-classic': 'Word Search Classic',
    'wordsearch-tournament': 'Word Search Tournament',
    'wordsearch-tournament-bonus': 'Word Search Tournament Bonus',
    connections: 'Skyglow',
    'connections-classic': 'Skyglow Classic',
    'connections-tournament': 'Skyglow Tournament',
    quilt: 'Quilt',
    'quilt-classic': 'Quilt Classic',
    'quilt-tournament': 'Patchwork Run Tile',
    'quilt-tournament-bonus': 'Patchwork Run Bonus',
    pounce: 'Pounce',
    'pounce-classic': 'Pounce Classic',
    'pounce-tournament': 'Nine Lives Run Board',
    'pounce-tournament-bonus': 'Nine Lives Run Bonus',
    waypoint: 'Waypoint',
    'waypoint-classic': 'Waypoint Classic',
    'waypoint-tournament': 'Expedition Board',
    'waypoint-tournament-bonus': 'Expedition Bonus',
    tally: 'Tally',
    'tally-classic': 'Tally Classic',
    'tally-tournament': 'Number Run Board',
    'tally-tournament-bonus': 'Number Run Bonus',
    bygone: 'Bygone',
    'bygone-classic': 'Bygone Classic',
    'bygone-tournament': 'Odyssey Set',
    'bygone-tournament-bonus': 'Odyssey Bonus',
};


const el = (id) => document.getElementById(id);
const today = getTodayDateString();
const number = (n) => n.toLocaleString();

function show(id, html) {
    el(id).innerHTML = html;
    el(id).hidden = false;
}

const barHtml = (percent, label) => `<span class="profile-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="${escapeHtml(label)}"><i style="width: ${percent}%"></i></span>`;

/** Three numbers side by side: [[number, words]]. */
const numbersHtml = (numbers) => `<div class="journey-numbers">${numbers.map(([n, words]) => `<span><b>${number(n)}</b>${words}</span>`).join('')}</div>`;

const foldHtml = (title, summary, body) => `
    <details class="summary-fold card-fold">
        <summary><span>${title}</span><span class="summary-fold-total">${summary}</span></summary>
        <div>${body}</div>
    </details>`;

/* ---------- Name, rank, numbers ---------- */

function ranksHtml(current) {
    return MAIN_RANKS.map((rank, i) => {
        const from = i ? MAIN_RANKS[i - 1].totalXpToComplete : 0;
        const here = rank.tier === current.tier;
        return `<li class="${here ? 'is-you' : ''}"><img src="${rank.image}" alt="" loading="lazy"><span class="row-text"><b>${rank.name}</b>${here ? 'You are here' : `From ${number(from)} XP`}</span></li>`;
    }).join('');
}

function renderHero(profile, scores, pictures) {
    const isGuest = profile.kind === 'guest';
    const rank = calculateRankProgress(profile.xp);
    const solved = scores.filter(isSolvedPuzzle).length;
    const streak = profile.raw.currentStreak || 0;
    const goal = rank.isMaxRank ? 'You reached the highest rank!' : `${number(rank.xpToNextSubRank)} XP to ${rank.nextLabel}`;
    const open = el('profile-hero').querySelector('details')?.open;
    show('profile-hero', `
        <div class="profile-who">
            <span class="rank-face" role="img" aria-label="${rank.label}" style="background-image: url('${rank.subRankImage}')"></span>
            <div>
                <h1>${escapeHtml(profile.displayName)}</h1>
                <p>${isGuest ? 'Playing as a guest' : rank.label}</p>
            </div>
            ${isGuest ? '' : '<a class="profile-edit" href="/settings">Edit</a>'}
        </div>
        ${barHtml(rank.progressPercent, goal)}
        <p class="profile-center">${goal}</p>
        ${isGuest && solved < 2 ? '' : numbersHtml([[solved, solved === 1 ? 'puzzle solved' : 'puzzles solved'], [streak, 'day streak'], [pictures, pictures === 1 ? 'picture' : 'pictures']])}
        ${isGuest ? '<a class="btn primary" href="/?save=1">Save my progress</a><p class="profile-center">Keep it for good, on any device.</p>' : ''}
        <details class="profile-ranks"${open ? ' open' : ''}>
            <summary>See all ranks</summary>
            <p>You earn XP with every Daily, mission and badge. Each rank has 10 steps, from I to X.</p>
            <ul class="row-list">${ranksHtml(rank.mainRank)}</ul>
        </details>`);
}

/* ---------- My pictures ---------- */

function renderPictures(collection, state, picture) {
    let shown = FIRST_PICTURES;
    const collectedToday = collection.some((p) => p.date === today && !p.painting);
    async function draw() {
        const card = el('profile-pictures');
        const entries = collection.slice(0, shown);
        // Off the page until its pictures are known, so the row doesn't jump.
        const album = document.createElement('div');
        album.className = 'album';
        await fillAlbum(album, entries, collectedToday ? null : { state, picture, href: '/' });
        const more = entries.length < collection.length ? `<button type="button" class="row-more">${shown === FIRST_PICTURES ? `See all ${collection.length}` : 'Show more'}</button>` : '';
        show('profile-pictures', `<h2>My pictures</h2>${more}${collection.length < FIRST_PICTURES && state.nextGameId ? nextButtonHtml(state) : ''}`);
        card.querySelector('h2').after(album);
        card.querySelector('.row-more')?.addEventListener('click', async () => {
            const next = entries.length;
            shown = shown === FIRST_PICTURES ? MORE_PICTURES : shown + MORE_PICTURES;
            await draw();
            card.querySelectorAll('.album-picture')[next]?.focus({ preventScroll: true });
        });
    }
    return draw();
}

/* ---------- My badges: one per game ---------- */

function renderBadges(scores) {
    const games = Object.entries(LAUNCHED_GAMES)
        .map(([id, { label }]) => ({ id, label, solved: solvedCount(scores, id) }))
        .sort((a, b) => b.solved - a.solved);
    show('profile-badges', `
        <h2>My badges</h2>
        <p>Solve puzzles in a game to earn its next badge.</p>
        <div class="profile-games">${games.map(({ id, label, solved }) => {
            const { current, next, percent } = badgeProgress(solved);
            const count = next ? `${number(solved)} of ${next.puzzles}` : `${number(solved)} solved`;
            return `
            <a href="${gamePath(id)}">
                <img src="/assets/images/achievements/${id}-${(current ?? next).suffix}.png" alt="${current ? `${label} ${current.label}` : 'No badge yet'}"${current ? '' : ' class="badge-locked"'}>
                <b>${label}</b>
                ${barHtml(percent, next ? `${count} puzzles for ${label} ${next.label}` : count)}
                <span>${count}</span>
            </a>`;
        }).join('')}</div>`);
}

/* ---------- Today's missions ---------- */

const FIRST_MISSIONS = 3;

function renderMissions({ context, completedMissionIds }) {
    show('profile-missions', `
        <h2>Today's missions</h2>
        <ul class="row-list">${DAILY_MISSIONS.map((m, i) => {
            const done = completedMissionIds.has(m.id);
            return `
            <li${i >= FIRST_MISSIONS ? ' hidden' : ''}>
                <span class="mission-tick${done ? ' done' : ''}" aria-hidden="true">${done ? '\u2713' : ''}</span>
                <span class="row-text"><b>${m.label}</b>${done ? 'Done' : `${number(m.progress(context))} of ${number(m.target)}`}</span>
                <strong>+${m.xp} XP</strong>
            </li>`;
        }).join('')}</ul>
        <button class="row-more" type="button">See all ${DAILY_MISSIONS.length}</button>`);
    wireMore(el('profile-missions'));
}

/* ---------- Special badges: everything but the games' own ---------- */

const BADGE_ICON = { streak: 'FLAME', global: 'STAR', championship: 'GOLD_MEDAL' };

const badgeImage = (a, locked) => (a.image
    ? `<img src="${a.image}" alt="" loading="lazy"${locked ? ' class="badge-locked"' : ''}>`
    : `<span class="row-icon${locked ? ' badge-locked' : ''}" aria-hidden="true">${icon(BADGE_ICON[a.category])}</span>`);

/** The earned ones, then the next of each kind with how far it is. A championship is only listed once
 * the player has won one: "Win 7 times" means little before that. */
function renderSpecial(earnedIds, context) {
    const special = ACHIEVEMENTS.filter((a) => a.category !== 'game');
    const earned = special.filter((a) => earnedIds.has(a.id));
    const step = (a) => a.familyOrder ?? a.target;
    const isNext = (a) => !a.family || !special.some((b) => b.family === a.family && !earnedIds.has(b.id) && step(b) < step(a));
    const next = special
        .filter((a) => !earnedIds.has(a.id) && isNext(a))
        .map((a) => ({ a, current: a.progress?.(context) ?? 0 }))
        .filter(({ a, current }) => current > 0 || a.category !== 'championship')
        .sort((x, y) => (y.current / (y.a.target ?? 1)) - (x.current / (x.a.target ?? 1)));
    show('profile-special', foldHtml('Special badges', earned.length ? `${earned.length} earned` : '', `
        ${earned.length ? `<ul class="profile-earned">${earned.map((a) => `<li>${badgeImage(a, false)}<b>${escapeHtml(a.label)}</b></li>`).join('')}</ul>` : ''}
        ${next.length ? `<h3>Next to earn</h3>
        <ul class="row-list">${next.map(({ a, current }) => `
            <li>${badgeImage(a, true)}<span class="row-text"><b>${escapeHtml(a.label)}</b>${escapeHtml(a.description)}${a.progress ? `${barHtml(Math.round((current / a.target) * 100), a.label)}${number(current)} of ${number(a.target)}` : ''}</span></li>`).join('')}</ul>` : ''}`));
}

/* ---------- Cat Café: one cat per solved Daily Pounce ---------- */

const FIRST_CATS = 12;

function renderCafe(cats) {
    const dateOf = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    show('profile-cafe', foldHtml('Cat Caf&eacute;', cats.length ? plural(cats.length, 'cat') : '', cats.length ? `
        <p>One cat for every Daily Pounce you solved.</p>
        <ul class="cafe-grid">${cats.map(({ date, cat }, i) => `
            <li${i >= FIRST_CATS ? ' hidden' : ''}><span class="cafe-cat-art" role="img" aria-label="${escapeHtml(cat.description)}">${catSvg(cat)}</span><b>${escapeHtml(cat.name)}</b>${dateOf(date)}</li>`).join('')}</ul>
        ${cats.length > FIRST_CATS ? '<button class="row-more" type="button">Show all cats</button>' : ''}` : `
        <div class="cafe-empty"><span class="cafe-cat-art" aria-hidden="true">${catSvg({ coat: 'ginger', eyes: 'sleepy' })}</span>
        <p>Every Daily Pounce you solve brings a new cat to your caf&eacute;.</p></div>
        <a class="btn primary" href="/pounce">Play Pounce</a>`));
    wireMore(el('profile-cafe'));
}

/* ---------- Points and recent games ---------- */

const RECENT_GAMES = 10;

function renderHistory(scores, progress, totalPoints, xp) {
    const time = (s) => s.createdAt?.toMillis?.() ?? 0;
    const recent = [...scores].sort((a, b) => time(b) - time(a)).slice(0, RECENT_GAMES);
    const played = Object.entries(progress)
        .filter(([id, g]) => LAUNCHED_GAMES[id] && g.lifetimePoints > 0)
        .sort((a, b) => b[1].lifetimePoints - a[1].lifetimePoints);
    show('profile-history', foldHtml('Points and recent games', '', `
        ${numbersHtml([[totalPoints, totalPoints === 1 ? 'point' : 'points'], [xp, 'XP'], [scores.length, scores.length === 1 ? 'game played' : 'games played']])}
        ${recent.length ? `<h3>Points by game</h3>
        <ul class="row-list">${played.map(([, g]) => `<li><img src="${g.logo}" alt="" loading="lazy"><span class="row-text"><b>${g.label}</b>Level ${g.level + 1}</span><strong>${number(g.lifetimePoints)}</strong></li>`).join('')}</ul>
        <h3>Recent games</h3>
        <ul class="row-list">${recent.map((s) => `<li><span class="row-text"><b>${GAME_LABELS[s.gameType] ?? 'Game'}</b>${[s.scoreDate ? dayName(s.scoreDate, today) : '', s.timeTaken || ''].filter(Boolean).join(', ')}</span><strong>+${number(s.score)}</strong></li>`).join('')}</ul>` : '<p class="profile-center">Your games show here once you play.</p>'}`));
}

/* ---------- The page ---------- */

/** Gives what is due (championships, missions, badges, each with its XP) and returns it. */
async function award(uid, profile, { byGameType, totalPoints, progress }) {
    if (profile.kind === 'registered') await claimChampionshipAchievements(uid); // only members can win one
    const missions = await syncDailyMissions(uid);
    const context = {
        gameProgress: progress,
        totalPoints,
        totalGamesPlayed: Object.values(byGameType).reduce((sum, v) => sum + v.count, 0),
        currentStreak: profile.raw.currentStreak || 0,
        hasPerfectDay: !!profile.raw.lastPerfectDayDate,
        hasFlawlessDay: !!profile.raw.lastFlawlessDayDate,
        perfectDayCount: profile.raw.perfectDayCount || 0,
        championshipTallies: await getChampionshipTallies(uid),
    };
    const earned = await syncPlayerAchievements(uid, context);
    profile.xp = await getXp(uid);
    return { missions, context, earnedIds: new Set(earned.map((a) => a.achievementId)) };
}

async function init() {
    const { uid, profile } = await initShell();
    wirePictureModal();

    const [scores, pictures, paintings, picture, cats] = await Promise.all([
        getUserScores(uid),
        getCollection(uid).catch(() => []),
        getFinishedPaintings(uid).catch(() => []),
        getPicture(today).catch(() => null),
        getAdoptedCats(uid).catch(() => []),
    ]);
    // Finished Splotch paintings hang among the pictures of the day, on the Sunday of their week.
    const collection = [
        ...paintings.map(({ monday, file, title }) => ({ date: addDaysToDateString(monday, 6), painting: { file, title, folder: 'paintings' } })),
        ...pictures,
    ].sort((a, b) => b.date.localeCompare(a.date));
    const { byGameType, totalScore } = sumByGameType(scores);
    const totalPoints = totalScore + (profile.kind === 'registered' ? profile.loginPoints || 0 : 0);
    const progress = getGameProgressByGame(byGameType);

    renderHero(profile, scores, collection.length);
    renderBadges(scores);
    const slots = await loadPlayerSlots(uid, profile, scores, today);
    await renderPictures(collection, pictureState(slots, finishedDailies(scores, today)), picture);

    try {
        const { missions, context, earnedIds } = await award(uid, profile, { byGameType, totalPoints, progress });
        renderHero(profile, scores, collection.length); // the XP may have grown
        renderMissions(missions);
        renderSpecial(earnedIds, context);
    } catch (err) {
        console.warn('profile:', err); // given on the next visit; the rest of the page still works
    }
    renderCafe(cats);
    renderHistory(scores, progress, totalPoints, profile.xp || 0);
}

init();
