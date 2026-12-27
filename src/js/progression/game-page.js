import { getUserScores, getPicture, loadPlayerSlots } from './picture-data.js';
import { PROGRESS_LINES, PICTURE_SQUARES, pictureState } from './my-games.js';
import { timeToNextDaily, weekOf } from './game-journey.js';
import { GAMES, LAUNCHED_GAMES, isGameLaunched } from './game-registry.js';
import { checkPlayedTodayAll } from '../utils/points.js';
import { escapeHtml, getTodayDateString } from '../utils/helpers.js';

// The new game page look (docs/home-page-revamp.md, "Game pages"), shared by every game that uses it.
// A page opts in with <body class="game-page"> and the #picture-strip markup (see sudoku.html):
//   const picture = initGamePage({ uid, profile, gameId, isPlaying });
//   picture.setMode('daily'); picture.setLabel('#117'); picture.renderDailyDone(mount, {...});
// The popup after a Daily is picture-step.js#showPictureStep(), as on the older pages. Styles:
// components.css ("Game pages").

export const isGamePage = () => document.body.classList.contains('game-page');

// What the strip and the "done" screen show. `slots` / `scores` null = not loaded (yet).
const view = { gameId: null, mode: 'daily', slots: null, finished: new Set(), picture: null, scores: null };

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
    if (state?.nextGameId) return `<a href="/${state.nextGameId}" class="picture-next">Next piece: ${LAUNCHED_GAMES[state.nextGameId].label} \u2192</a>`;
    if (state && !state.complete) return '<a href="/#all-games" class="picture-next">Star a game to fill your picture \u2192</a>';
    return `<a href="/" class="picture-next">See ${state ? "today's" : 'your'} picture</a>`;
}

/** The quieter link under it; nothing when the main button already goes there. */
export const seePictureHtml = (state) => (state && !state.complete ? '<a href="/" class="picture-see">See your picture</a>' : '');

function drawStrip() {
    const strip = document.getElementById('picture-strip');
    if (!strip || !view.slots) return;
    const state = pictureState(view.slots, view.finished);
    const { gameId, mode } = view;
    const reveals = view.slots.includes(gameId) && !view.finished.has(gameId);
    strip.querySelector('b').textContent = state.complete ? 'You revealed the whole picture!'
        : !reveals ? PROGRESS_LINES[state.revealedCount]
            : mode === 'daily' ? 'Solve this to reveal a piece' : 'Solve the Daily to reveal a piece';
    strip.querySelector('.picture-strip-count').textContent = `${state.revealedCount} of ${PICTURE_SQUARES}`;
    strip.querySelectorAll('.picture-strip-mini > span').forEach((square, i) => {
        const { gameId: id, revealed } = state.squares[i];
        square.className = reveals && id === gameId ? 'picture-strip-next' : '';
        square.innerHTML = revealed && view.picture
            ? `<span class="picture-piece picture-piece-${i}" style="background-image: url('/assets/pictures/${encodeURIComponent(view.picture.file)}')"></span>` : '';
    });
}

/** Called by the popup once it has read the player's latest state, so the strip follows it. */
export function updateGamePagePicture({ slots, finished, scores }) {
    Object.assign(view, { slots, finished, scores: scores ?? view.scores });
    drawStrip();
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Seven circles, filled on the days they played this game. A missed day simply stays empty. While the
 * scores load, only today (just finished) is filled and there is no number yet, so nothing moves. */
function weekHtml(scores, gameId) {
    const today = getTodayDateString();
    const week = weekOf(scores ?? [{ gameType: GAMES[gameId].modes.daily[0], scoreDate: today }], gameId, today);
    const days = week.filter((d) => d.played).length;
    return `
        <div class="game-week">
            <div class="game-week-head"><h3>This week</h3><b>${scores ? `${days} ${days === 1 ? 'day' : 'days'}` : ''}</b></div>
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

export function initGamePage({ uid, profile, gameId, isPlaying = () => false }) {
    view.gameId = gameId;
    const strip = document.getElementById('picture-strip');
    const mount = document.getElementById('game-mount');
    let touched = false; // a move was made on the puzzle that is open now
    mount.addEventListener('click', () => { touched = true; });
    strip.addEventListener('click', (e) => {
        if (touched && isPlaying() && !window.confirm("Leave this puzzle? What you've filled in won't be saved.")) e.preventDefault();
    });

    const loaded = (async () => {
        if (!isGameLaunched(gameId)) return;
        const [played, picture, slots] = await Promise.all([
            checkPlayedTodayAll(uid),
            getPicture(getTodayDateString()).catch(() => null),
            (async () => loadPlayerSlots(uid, profile, profile.raw.myGames ? [] : await getUserScores(uid)))(),
        ]);
        view.picture = picture;
        // The popup may have been faster (updateGamePagePicture): its state is newer.
        if (!view.slots) Object.assign(view, { slots, finished: new Set(Object.keys(played).filter((id) => played[id])) });
        drawStrip();
        if (picture) new Image().src = `/assets/pictures/${encodeURIComponent(picture.file)}`; // ready for the popup
    })().catch((err) => console.warn('game page picture:', err)); // the strip keeps its plain text

    return {
        setMode(mode) {
            view.mode = mode;
            touched = false;
            strip.hidden = false;
            drawStrip();
        },
        /** The small text beside the game's name: "#117", "Easy". */
        setLabel(text) { document.getElementById('game-label').textContent = text; },
        /** The Daily tab once today's is finished: the picture, the next game, this week and the time
         * to the next puzzle. */
        async renderDailyDone(target, { title, moreLabel, onMore }) {
            strip.hidden = true; // the same picture, larger, is right below
            const draw = (loading = false) => {
                const state = view.slots ? pictureState(view.slots, view.finished) : null;
                target.innerHTML = `
                    <div class="daily-done picture-step-back">
                        ${pictureHtml(state, view.picture)}
                        <h2>${escapeHtml(title)}</h2>
                        ${nextButtonHtml(state)}
                        ${seePictureHtml(state)}
                        ${view.scores || loading ? weekHtml(view.scores, gameId) : ''}
                        <button type="button" class="picture-second">${escapeHtml(moreLabel)}</button>
                        <div class="game-countdown"></div>
                    </div>`;
                target.querySelector('.picture-second').addEventListener('click', onMore);
                startCountdown(target.querySelector('.game-countdown'), GAMES[gameId].label);
            };
            draw(true);
            const box = target.firstElementChild;
            await Promise.all([loaded, (async () => {
                view.scores ??= await getUserScores(uid).catch(() => null); // without it: no week
            })()]);
            if (box.isConnected) draw(); // unless the player already moved on to another tab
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
    const share = part('share-options');
    if (share) fold('summary-fold-share', 'Share your result', share);

    const step = document.createElement('div');
    step.className = 'picture-step';
    step.dataset.title = title;
    step.innerHTML = `${pictureHtml(null)}<b>${escapeHtml(title)}</b>${nextButtonHtml(null)}`;
    dialog.querySelector('.modal-close').after(step);
    return step;
}
