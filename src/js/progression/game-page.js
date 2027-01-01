import { getUserScores, getPicture, loadPlayerSlots } from './picture-data.js';
import { PICTURE_SQUARES, pictureState } from './my-games.js';
import { badgeProgress, gameNumbers, solvedCount, timeToNextDaily, weekOf } from './game-journey.js';
import { GAMES, LAUNCHED_GAMES, gamePath, isGameLaunched } from './game-registry.js';
import { checkPlayedTodayAll } from '../utils/points.js';
import { escapeHtml, getTodayDateString } from '../utils/helpers.js';

// The game pages' shared part (docs/home-page-revamp.md, "Game pages"). A page needs
// <body class="game-page"> and the #badge-bar and #journey-card markup (see sudoku.html):
//   const page = initGamePage({ player, gameId }); // player = Promise<{ uid, profile } | null>, or uid + profile
//   page.setLabel('#117'); page.renderDailyDone(mount, {...}); page.refresh(); // after a Classic
// The popup after a Daily is picture-step.js#showPictureStep(). Styles: components.css ("Game pages").

// What the page shows. `slots` / `scores` null = not loaded (yet).
const view = { gameId: null, slots: null, finished: new Set(), picture: null, scores: null };

/** The 2x2 picture: revealed pieces, and the game's logo on the others. `justRevealed` fades in. */
export function pictureHtml(state, picture, justRevealed = null) {
    const squares = state?.squares ?? Array.from({ length: PICTURE_SQUARES }, () => ({ gameId: '', revealed: false }));
    return `
        <div class="day-picture${state?.complete ? ' day-picture-complete' : ''}" role="img" aria-label="Today's picture, ${state?.revealedCount ?? 0} of ${PICTURE_SQUARES} pieces revealed">
            ${squares.map(({ gameId, revealed }, i) => {
                if (revealed) {
                    const image = picture ? ` style="background-image: url('/assets/pictures/${encodeURIComponent(picture.file)}')"` : '';
                    return `<span class="day-picture-square day-picture-revealed"><span class="picture-piece picture-piece-${i}${gameId === justRevealed ? ' picture-piece-new' : ''}"${image}></span></span>`;
                }
                return `<span class="day-picture-square">${gameId ? `<img src="/assets/images/home-tile-${gameId}.png" alt="">` : ''}</span>`;
            }).join('')}
        </div>`;
}

/** The one main button: the next game, or the picture when there is none left. */
export function nextButtonHtml(state) {
    if (state?.nextGameId) return `<a href="${gamePath(state.nextGameId)}" class="picture-next">Next piece: ${LAUNCHED_GAMES[state.nextGameId].label} \u2192</a>`;
    if (state && !state.complete) return '<a href="/#all-games" class="picture-next">Star a game to fill your picture \u2192</a>';
    return `<a href="/" class="picture-next">See ${state ? "today's" : 'your'} picture</a>`;
}

/** The quieter link under it; nothing when the main button already goes there. */
export const seePictureHtml = (state) => (state && !state.complete ? '<a href="/" class="picture-see">See your picture</a>' : '');

/** The bar above the puzzle: the badge they hold (faded before the first one) and the way to the next. */
function badgeBarHtml(solved, gameId) {
    const { current, next, left, percent } = badgeProgress(solved);
    const { label } = GAMES[gameId];
    const shown = current ?? next;
    const image = (badge, cls) => `<img src="/assets/images/achievements/${gameId}-${badge.suffix}.png" alt="" class="${cls}">`;
    // Too long to repeat beside "Sudoku Master" or "Word Search Expert" on a phone; the badge is right there.
    const long = next && current && `${label} ${current.label} ${next.label}`.length > 20;
    const goal = !next ? `${solved.toLocaleString()} solved` : long ? `${left} to go` : `${left} to ${next.label}`;
    return `
        ${image(shown, current ? 'badge-now' : 'badge-now badge-locked')}
        <div class="badge-bar-body">
            <div class="badge-bar-text"><b>${current ? `${label} ${current.label}` : 'Your first badge'}</b><span>${goal}</span></div>
            <div class="badge-bar-track" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${next ? `${left} more puzzles to ${label} ${next.label}` : 'Every badge earned'}"><i style="width: ${percent}%"></i></div>
        </div>
        ${current && next ? image(next, 'badge-next badge-locked') : ''}`;
}

/** This week and "My Sudoku" (or the page's game), under the puzzle (beside it on a computer). `scores` null = loading. */
function journeyHtml(scores, gameId) {
    const { label } = GAMES[gameId];
    const { solved, highlight, highlightLabel, fastest } = gameNumbers(scores ?? [], gameId);
    const numbers = [[solved.toLocaleString(), solved === 1 ? 'puzzle solved' : 'puzzles solved'], ...(highlight ? [[highlight.toLocaleString(), highlightLabel]] : []), ...(fastest ? [[fastest, 'fastest Daily']] : [])];
    const rest = !scores ? '' : solved === 0
        ? `<p>Solve your first ${label} to start your week</p>`
        : `<h3>My ${label}</h3><div class="journey-numbers">${numbers.map(([n, text]) => `<span><b>${n}</b>${text}</span>`).join('')}</div>`;
    return weekHtml(scores, gameId) + rest;
}

function drawProgress() {
    const { gameId, scores } = view;
    const card = document.getElementById('journey-card');
    card.innerHTML = journeyHtml(scores, gameId);
    card.hidden = false;
    if (scores) document.getElementById('badge-bar').innerHTML = badgeBarHtml(solvedCount(scores, gameId), gameId);
}

/** Called by the popup once it has read the player's latest state, so the page behind it follows. */
export function updateGamePage({ slots, finished, scores }) {
    Object.assign(view, { slots, finished });
    if (scores) { view.scores = scores; drawProgress(); }
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Seven circles, filled on the days they played this game. A missed day simply stays empty. */
function weekHtml(scores, gameId) {
    const week = weekOf(scores ?? [], gameId, getTodayDateString());
    const days = week.filter((d) => d.played).length;
    return `
        <div class="game-week">
            <div class="game-week-head"><h3>This week</h3><b>${days ? `${days} ${days === 1 ? 'day' : 'days'}` : ''}</b></div>
            <ol>${week.map((d, i) => `
                <li class="${d.played ? 'played' : ''}${d.today ? ' today' : ''}${d.future ? ' future' : ''}" aria-label="${DAY_NAMES[i]}${d.played ? ', played' : ''}">
                    <span aria-hidden="true">${d.played ? '\u2713' : ''}</span><span aria-hidden="true">${DAY_NAMES[i][0]}</span>
                </li>`).join('')}
            </ol>
        </div>`;
}

/** "New Sudoku in 5h 20m", kept up to date; from midnight on, a button that opens the new one. */
function startCountdown(box, label) {
    const day = getTodayDateString();
    const tick = () => {
        if (!box.isConnected) { clearInterval(timer); return; }
        if (getTodayDateString() === day) { box.textContent = `New ${label} in ${timeToNextDaily()}`; return; }
        clearInterval(timer);
        box.innerHTML = `<button type="button" class="picture-next">Play the new ${label} \u2192</button>`;
        box.firstElementChild.addEventListener('click', () => window.location.reload());
    };
    const timer = setInterval(tick, 15000);
    tick();
}

export function initGamePage({ uid, profile, gameId, player = Promise.resolve({ uid, profile }) }) {
    view.gameId = gameId;
    drawProgress(); // an empty week keeps the card's place while the scores load

    const loaded = (async () => {
        const session = await player;
        if (!session || session.profile.isAdmin) return;
        ({ uid, profile } = session);
        const [scores, played, picture] = await Promise.all([
            getUserScores(uid),
            checkPlayedTodayAll(uid),
            getPicture(getTodayDateString()).catch(() => null),
        ]);
        view.picture = picture;
        // The popup may have been faster (updateGamePage): its state is newer.
        view.scores ??= scores;
        drawProgress();
        if (picture) new Image().src = `/assets/pictures/${encodeURIComponent(picture.file)}`; // ready for the popup
        // Before their first Daily the 4 games aren't picked yet: the popup does it, so the game they
        // start with is one of them.
        if (!isGameLaunched(gameId) || (!profile.raw?.myGames && !played[gameId])) return;
        const slots = await loadPlayerSlots(uid, profile, scores);
        if (!view.slots) Object.assign(view, { slots, finished: new Set(Object.keys(played).filter((id) => played[id])) });
    })().catch((err) => {
        console.warn('game page:', err);
        if (!view.scores) document.getElementById('journey-card').hidden = true;
    });

    return {
        /** Reads the scores again, after a finished Classic or Tournament puzzle. */
        async refresh() {
            try {
                view.scores = await getUserScores(uid);
                drawProgress();
            } catch { /* keeps the last numbers */ }
        },
        /** The small text beside the game's name: "#117", "Easy". */
        setLabel(text) { document.getElementById('game-label').textContent = text; },
        /** The Daily tab once today's is finished: the picture, the next game and the time to the
         * next puzzle. `fold` { label, html: Promise<string> }: something of today's to look back at
         * (the solved board), folded under one line; left out if it can't be loaded. */
        async renderDailyDone(target, { title, moreLabel, onMore, fold = null }) {
            const foldHtml = Promise.resolve(fold?.html ?? '').catch(() => '');
            const draw = () => {
                const state = view.slots ? pictureState(view.slots, view.finished) : null;
                target.innerHTML = `
                    <div class="daily-done">
                        ${pictureHtml(state, view.picture)}
                        <h2>${escapeHtml(title)}</h2>
                        ${nextButtonHtml(state)}
                        ${seePictureHtml(state)}
                        <button type="button" class="picture-second">${escapeHtml(moreLabel)}</button>
                        <div class="game-countdown"></div>
                    </div>`;
                target.querySelector('.picture-second').addEventListener('click', onMore);
                startCountdown(target.querySelector('.game-countdown'), GAMES[gameId].label);
            };
            draw();
            const box = target.firstElementChild;
            const [html] = await Promise.all([foldHtml, loaded]);
            if (!box.isConnected) return; // the player already moved on to another tab
            draw();
            if (html) target.querySelector('.game-countdown').insertAdjacentHTML('beforebegin', `<details class="summary-fold daily-done-fold"><summary><span>${escapeHtml(fold.label)}</span></summary><div>${html}</div></details>`);
        },
    };
}

/** Today's picture for the popup; the page has normally loaded it already. */
export async function todaysPicture() {
    view.picture ??= await getPicture(getTodayDateString()).catch(() => null);
    return view.picture;
}

/**
 * Turns a game's own summary popup into the new one: the picture part first (returned, still empty of
 * today's result), then the points and the share buttons, each folded away under one line.
 */
export function arrangePopup(breakdown) {
    const dialog = breakdown.closest('.modal-dialog');
    const part = (name) => dialog.querySelector(`[class$="-${name}"]`);
    dialog.classList.add('summary-with-picture');
    const title = part('summary-title')?.textContent ?? '';
    const name = part('summary-subtitle')?.textContent || title;

    const fold = (cls, summaryHtml, content) => {
        const details = document.createElement('details');
        details.className = `summary-fold ${cls}`;
        details.innerHTML = `<summary>${summaryHtml}</summary>`;
        content.before(details);
        details.append(content);
        return details;
    };
    const total = breakdown.querySelector('[class$="-summary-total"] span:last-child, [class*="-summary-total"] span:last-child');
    const points = fold('summary-fold-points', `<span>${escapeHtml(name)}</span><span class="summary-fold-total"></span>`, breakdown);
    const showTotal = () => { points.querySelector('.summary-fold-total').textContent = total ? `${total.textContent} points` : ''; };
    showTotal();
    // A share bonus changes the total inside.
    if (total) new MutationObserver(showTotal).observe(total, { childList: true, characterData: true, subtree: true });
    const grid = part('summary-grid'); // the coloured squares of Splotch and Connections
    if (grid) points.append(grid);
    const share = part('share-options');
    if (share) fold('summary-fold-share', 'Share your result', share);

    const step = document.createElement('div');
    step.className = 'picture-step';
    step.dataset.title = title;
    step.innerHTML = `${pictureHtml(null)}<b>${escapeHtml(title)}</b>${nextButtonHtml(null)}`;
    dialog.querySelector('.modal-close').after(step);

    // What the game itself gives: Quilt's finished picture, Pounce's cat. One low row under the picture.
    const scene = part('summary-picture') ?? part('summary-cat');
    if (scene) {
        const row = document.createElement('div');
        row.className = 'summary-scene';
        const caption = document.createElement('span');
        caption.textContent = part('summary-adopted')?.textContent ?? scene.getAttribute('aria-label') ?? '';
        part('summary-adopted')?.remove();
        row.append(scene, caption);
        step.after(row);
    }
    return step;
}
