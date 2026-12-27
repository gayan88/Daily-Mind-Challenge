/**
 * A player's profile popup, opened from a row of the Leaderboard page. Builds its own DOM into
 * document.body on first use, on the generic `.modal-overlay`/`.modal-dialog` component. The header has
 * the player's main-rank colour (rank-service.js#MAIN_RANKS); below it points, XP, streak, level and the
 * badges they earned (not the ones still open: that needs far more reads). The same for guests and
 * members. No position among all players: only the top 10 of the page show one (owner, 2026-12-27).
 */
import { getPlayerAchievements } from '../progression/achievement-engine.js';
import { ACHIEVEMENTS } from '../progression/achievement-registry.js';
import { calculateRankProgress, GUEST_RANK_IMAGE } from '../progression/rank-service.js';
import { calculateOverallProgress, XP_PER_LEVEL } from '../progression/xp-service.js';
import { getRegisteredUserSummary } from './leaderboard-data.js';
import { getUserLifetimeStats } from '../utils/points.js';
import { icon } from '../utils/icons.js';
import { escapeHtml } from '../utils/helpers.js';


const ACHIEVEMENT_CATEGORY_ICON = {
    game: 'TROPHY',
    streak: 'FLAME',
    global: 'STAR',
    championship: 'GOLD_MEDAL',
};

let modalEl = null;
let openToken = 0;

function achievementIconContent(a) {
    return a.image
        ? `<img src="${a.image}" alt="" class="player-profile-badge-image">`
        : icon(ACHIEVEMENT_CATEGORY_ICON[a.category]);
}

function badgeCardHtml(a) {
    const tooltip = a.description;
    const cls = a.image ? 'player-profile-badge player-profile-badge-image' : 'player-profile-badge';
    return `
        <div class="player-profile-badge-card">
            <div class="${cls}" data-tooltip="${escapeHtml(tooltip)}" tabindex="0">
                ${achievementIconContent(a)}
            </div>
            <span class="player-profile-badge-label">${escapeHtml(a.label)}</span>
        </div>
    `;
}

function statHtml(iconName, value, label) {
    return `
        <div class="player-profile-stat">
            <span class="player-profile-stat-icon">${icon(iconName)}</span>
            <div class="player-profile-stat-text">
                <div class="player-profile-stat-value">${value}</div>
                <div class="player-profile-stat-label">${label}</div>
            </div>
        </div>
    `;
}

function hidePlayerProfileModal() {
    if (modalEl) modalEl.hidden = true;
}

function ensureModal() {
    if (modalEl) return modalEl;

    modalEl = document.createElement('div');
    modalEl.className = 'modal-overlay';
    modalEl.hidden = true;
    modalEl.innerHTML = `
        <div class="modal-dialog player-profile-dialog" id="player-profile-dialog">
            <button class="modal-close player-profile-close" type="button" aria-label="Close">&times;</button>
            <div class="player-profile-header" id="player-profile-header">
                <img class="player-profile-avatar" src="" alt="">
                <div class="player-profile-name"></div>
                <div class="player-profile-rank-label"></div>
            </div>
            <div id="player-profile-body"></div>
        </div>
    `;
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) hidePlayerProfileModal(); });
    modalEl.querySelector('.player-profile-close').addEventListener('click', hidePlayerProfileModal);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modalEl.hidden) hidePlayerProfileModal();
    });

    return modalEl;
}

/** `row` is a leaderboard row as returned by leaderboard-data.js -- needs `uid`, `displayName`,
 * `isGuest` at minimum. */
export async function showPlayerProfileModal(row) {
    const el = ensureModal();
    const dialog = el.querySelector('#player-profile-dialog');
    const header = el.querySelector('#player-profile-header');
    const body = el.querySelector('#player-profile-body');
    const avatarEl = header.querySelector('.player-profile-avatar');
    const rankLabelEl = header.querySelector('.player-profile-rank-label');

    const token = ++openToken;
    el.hidden = false;
    header.querySelector('.player-profile-name').textContent = row.displayName;

    // Guests earn Rank/XP/streaks/achievements too since 2026-11-14 -- same popup for everyone
    // (getRegisteredUserSummary() reads the guest doc when there's no member doc).

    dialog.style.background = 'var(--color-surface)';
    avatarEl.src = GUEST_RANK_IMAGE; // placeholder until real data resolves below
    rankLabelEl.textContent = 'Loading…';
    body.innerHTML = `<div class="loading-text">Loading profile&hellip;</div>`;

    const [summary, lifetimeStats, earnedDocs] = await Promise.all([
        getRegisteredUserSummary(row.uid),
        getUserLifetimeStats(row.uid),
        getPlayerAchievements(row.uid),
    ]);

    // The modal may have been closed or reopened for a different player while these reads were
    // in flight -- discard a stale response rather than overwriting whatever's showing now.
    if (token !== openToken || el.hidden) return;

    const rankProgress = calculateRankProgress(summary.xp);
    const levelProgress = calculateOverallProgress(summary.xp);
    const totalPoints = summary.loginPoints + lifetimeStats.totalScore;
    const earnedIds = new Set(earnedDocs.map((d) => d.achievementId));
    const earned = ACHIEVEMENTS.filter((a) => earnedIds.has(a.id));

    dialog.style.background = rankProgress.mainRank.color;
    avatarEl.src = rankProgress.subRankImage;
    rankLabelEl.textContent = rankProgress.label;

    const badgesHtml = earned.length
        ? `
            <div class="player-profile-badges-title">Achievements <span class="player-profile-badges-count">${earned.length}</span></div>
            <div class="player-profile-badges-grid">${earned.map(badgeCardHtml).join('')}</div>
        `
        : `<div class="player-profile-no-badges">No achievements earned yet.</div>`;

    body.innerHTML = `
        <div class="player-profile-stats">
            ${statHtml('TROPHY', totalPoints.toLocaleString(), 'Total Points')}
            ${statHtml('STAR', summary.xp.toLocaleString(), 'Total XP')}
            ${statHtml('FLAME', summary.currentStreak.toLocaleString(), 'Day Streak')}
        </div>
        <div class="player-profile-level-card">
            <div class="player-profile-level-row">
                <span class="player-profile-level-title">Level ${levelProgress.level + 1}</span>
                <span class="player-profile-level-xp">${levelProgress.xpIntoLevel.toLocaleString()} / ${XP_PER_LEVEL.toLocaleString()} XP</span>
            </div>
            <div class="player-profile-level-bar"><div class="player-profile-level-fill" style="width:${levelProgress.progressPercent}%"></div></div>
            <div class="player-profile-level-caption">${levelProgress.xpToNextLevel.toLocaleString()} XP to reach Level ${levelProgress.nextLevel + 1}</div>
        </div>
        <div class="player-profile-badges-section">${badgesHtml}</div>
    `;
}
