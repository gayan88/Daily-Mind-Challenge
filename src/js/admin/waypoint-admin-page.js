import { escapeHtml, showToast } from '../utils/helpers.js';
import {
    CLASSIC_DIFFICULTIES, DAILY_DIFFICULTY, DIFFICULTIES, summarise, boardsFromJson, boardsToJson,
    listDailyWaypointBoards, addDailyWaypointBoards, regenerateDailyWaypointBoard,
    listClassicWaypointBoards, addClassicWaypointBoards, regenerateClassicWaypointBoard, deleteClassicWaypointBoard,
    listWaypointTournaments, setWaypointTournamentActive, deleteWaypointTournament,
} from './waypoint-admin.js';
import { pinColour } from '../games/waypoint/waypoint-engine.js';
// Same year > month (Daily) and difficulty (Classic) grouping as every other game's admin tables.
import {
    monthLabel, groupWordsByMonth, groupMonthsByYear, groupByDifficulty, DIFFICULTY_LABELS,
    wireCollapsibleToggles,
} from './admin-table-grouping.js';

/**
 * Admin → Waypoint (T-601, session WP-10; Pounce's two-module pattern): Daily boards (year → month)
 * and Classic boards (by level) with View / Regenerate (+ Delete for Classic), hand-made boards
 * imported as JSON (preview → all-or-nothing Add) and Download in the same format, and the list of
 * Expeditions with View / Activate / Delete.
 * WP-11 adds the in-browser Generate flow, the Expedition builder and the
 * `waypointTournamentSettings` form.
 */

const SAMPLE_COUNT = 12;

const JSON_HELP = 'Hand-made boards: a JSON array of <code>{ "difficulty": "daily", "size": 7, "checkpoints": [{ "x": 0, "y": 0, "n": 1 }, &hellip;], "walls": [{ "x": 3, "y": 2, "side": "right" }], "solution": [0, 7, 14, &hellip;] }</code> &mdash; <code>x</code>/<code>y</code> count from the top-left (0), a wall sits on the <code>right</code> or <code>down</code> side of its cell, and <code>solution</code> lists every cell (<code>y &times; size + x</code>) in route order from pin 1. Each board is checked for exactly one route. Download gives the same format.';

function poolInputHtml(prefix, { withDifficulty }) {
    return `
        <div class="sudoku-puzzle-form">
            <div class="tournament-form-row" ${withDifficulty ? '' : 'hidden'}>
                <div class="form-field">
                    <label for="${prefix}-difficulty">Level for imported boards without one</label>
                    <select id="${prefix}-difficulty">${CLASSIC_DIFFICULTIES.map((d) => `<option value="${d}" ${d === 'medium' ? 'selected' : ''}>${DIFFICULTIES[d].label} (${DIFFICULTIES[d].size}&times;${DIFFICULTIES[d].size})</option>`).join('')}</select>
                </div>
            </div>
            <div class="mod-search-row">
                <button class="btn" id="${prefix}-export" type="button">Download</button>
            </div>
            <div class="admin-subsection wa-import" data-collapsible>
                <button class="admin-subsection-header" type="button">Import hand-made boards (JSON)</button>
                <div class="card">
                    <p class="config-form-desc">${JSON_HELP}</p>
                    <div class="form-field">
                        <label for="${prefix}-json">Boards as JSON</label>
                        <textarea id="${prefix}-json" rows="6" placeholder="[ { &quot;size&quot;: 7, &quot;checkpoints&quot;: [...], &quot;solution&quot;: [...] } ]"></textarea>
                    </div>
                    <div class="form-field">
                        <label for="${prefix}-json-file">Or upload a .json file</label>
                        <input type="file" id="${prefix}-json-file" accept=".json,application/json">
                    </div>
                    <div class="mod-search-row">
                        <button class="btn" id="${prefix}-import-btn" type="button">Preview Import</button>
                    </div>
                </div>
            </div>
            <div id="${prefix}-preview"></div>
        </div>
    `;
}

const ADMIN_HTML = `
    <div class="section">
        <div class="section-title">Daily Boards</div>
        <div class="card">
            <p class="config-form-desc">The Daily is a 7&times;7 board. Each board is stored under the exact date it plays on; add-only, and every new board gets the day after the previous one. Regenerate swaps one board for a freshly generated one without moving its date. (Generating a year of boards here comes in the next build step; until then boards can be imported as JSON.)</p>
            <div class="form-field" id="wa-daily-start-field" hidden>
                <label for="wa-daily-start">Start date for Challenge #1</label>
                <input type="date" id="wa-daily-start">
            </div>
            ${poolInputHtml('wa-daily', { withDifficulty: false })}
            <div id="wa-daily-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Classic Boards</div>
        <div class="card">
            <p class="config-form-desc">Classic serves boards a player hasn't solved yet first, from the chosen level's pool: Easy 5&times;5 &middot; Medium 6&times;6 &middot; Hard 8&times;8 with walls.</p>
            ${poolInputHtml('wa-classic', { withDifficulty: true })}
            <div id="wa-classic-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Expeditions</div>
        <div class="card">
            <p class="config-form-desc">An Expedition is five boards that grow from 5&times;5 to 8&times;8, each against the clock. A solved board banks 30, one that runs out of time 10, and the player carries on. Reaching the end adds the Expedition's completion bonus, plus 25 if all five were solved. Every active Expedition is listed to players.</p>
            <div id="wa-expeditions-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>
`;

function $(id) {
    return document.getElementById(id);
}

function downloadText(filename, text) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

function errorToast(err, fallback) {
    console.error(err);
    showToast(err?.message && !err.code ? err.message : fallback);
}

const paint = () => new Promise((r) => setTimeout(r, 30)); // let loading text paint before CPU work

/**
 * A small board thumbnail as one SVG (waypoint.css isn't loaded on the admin page): cream tiles,
 * walls, the stored route in gold and the numbered pins in the game's colours.
 */
export function thumbHtml(p, label = 'Waypoint board') {
    const n = p.size;
    const pt = (i) => `${(i % n) + 0.5} ${Math.floor(i / n) + 0.5}`;
    const tiles = Array.from({ length: n * n }, (_, i) => `<rect x="${(i % n) + 0.06}" y="${Math.floor(i / n) + 0.06}" width="0.88" height="0.88" rx="0.14" fill="#F4EFE6"/>`).join('');
    const walls = (p.walls || []).map((w) => (w.side === 'right'
        ? `<line x1="${w.x + 1}" y1="${w.y}" x2="${w.x + 1}" y2="${w.y + 1}"/>`
        : `<line x1="${w.x}" y1="${w.y + 1}" x2="${w.x + 1}" y2="${w.y + 1}"/>`)).join('');
    const route = p.solution?.length ? `<path d="M${p.solution.map(pt).join(' L')}" fill="none" stroke="#FFC22E" stroke-width="0.28" stroke-linecap="round" stroke-linejoin="round"/>` : '';
    const last = (p.checkpoints || []).length;
    const pins = (p.checkpoints || []).map((c) => `
        <g transform="translate(${c.x + 0.5} ${c.y + 0.5})">
            <circle r="0.34" fill="${pinColour(c.n, last)}" stroke="#fff" stroke-width="0.06"/>
            <text text-anchor="middle" dominant-baseline="central" font-size="${c.n > 9 ? 0.32 : 0.4}" font-weight="800" fill="#fff">${c.n}</text>
        </g>`).join('');
    return `<svg class="wa-thumb" viewBox="-0.1 -0.1 ${n + 0.2} ${n + 0.2}" role="img" aria-label="${escapeHtml(label)}">
        <rect x="-0.1" y="-0.1" width="${n + 0.2}" height="${n + 0.2}" rx="0.3" fill="#DDD3C2"/>
        ${tiles}
        <g stroke="#1C1B3A" stroke-width="0.12" stroke-linecap="round">${walls}</g>
        ${route}${pins}
    </svg>`;
}

function statsLine(p) {
    const label = DIFFICULTIES[p.difficulty]?.label || p.difficulty;
    const walls = p.walls?.length ? ` · ${p.walls.length} walls` : '';
    const effort = p.grade?.nodes ? ` · search ${p.grade.nodes.toLocaleString('en-GB')}` : '';
    return `${label} · ${p.size}×${p.size} · ${p.checkpoints?.length || 0} pins${walls}${effort}`;
}

/** Preview of an imported batch: counts, pin spread, warnings, a sample of boards. */
function renderBatchPreview(container, boards, { title }) {
    const { pins, walls, warnings } = summarise(boards);
    container.innerHTML = `
        <div class="qa-preview-summary">${escapeHtml(title)} &mdash; every one has exactly one route. Pins ${pins.min}&ndash;${pins.max} (median ${pins.median})${walls ? `, ${walls} walls in all` : ''}.</div>
        ${warnings.length ? `<div class="qa-preview-warning">${warnings.length} warning${warnings.length === 1 ? '' : 's'}: ${escapeHtml(warnings.slice(0, 5).join('; '))}${warnings.length > 5 ? '&hellip;' : ''}</div>` : ''}
        <div class="qa-preview-grid">
            ${boards.slice(0, SAMPLE_COUNT).map((b, i) => `
                <div class="qa-preview-card">
                    ${thumbHtml(b, `Board ${i + 1}`)}
                    <div class="qa-preview-title">Board ${i + 1}</div>
                    <div class="qa-preview-meta">${escapeHtml(statsLine(b))}</div>
                </div>
            `).join('')}
        </div>
        ${boards.length > SAMPLE_COUNT ? `<div class="qa-preview-meta">&hellip; and ${boards.length - SAMPLE_COUNT} more.</div>` : ''}
    `;
}

function rowHtml(label, p, key, { canDelete }) {
    return `
        <div class="cx-admin-row">
            <div class="sudoku-daily-row">
                <span class="cx-admin-id">${label}</span>
                <span class="sudoku-daily-meta">${escapeHtml(statsLine(p))}</span>
                <button class="btn" data-wa-view="${escapeHtml(key)}" type="button">View</button>
                <button class="btn" data-wa-regen="${escapeHtml(key)}" type="button">Regenerate</button>
                ${canDelete ? `<button class="btn danger" data-wa-delete="${escapeHtml(key)}" type="button">Delete</button>` : ''}
            </div>
            <div class="cx-admin-editor" hidden></div>
        </div>
    `;
}

/** View (thumbnail toggle), Regenerate and Delete buttons on a table's rows. */
function wireRows(container, findBoard, { onRegen, onDelete }) {
    container.querySelectorAll('[data-wa-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const box = btn.closest('.cx-admin-row').querySelector('.cx-admin-editor');
            box.hidden = !box.hidden;
            if (!box.hidden) box.innerHTML = thumbHtml(findBoard(btn.dataset.waView));
        });
    });
    container.querySelectorAll('[data-wa-regen]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!window.confirm('Replace this board with a freshly generated one? Anyone mid-way through it will see the new board next time.')) return;
            btn.disabled = true;
            try {
                await onRegen(btn.dataset.waRegen);
                showToast('Board regenerated');
            } catch (err) {
                btn.disabled = false;
                errorToast(err, "Couldn't save -- check Firestore rules are deployed");
            }
        });
    });
    container.querySelectorAll('[data-wa-delete]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!window.confirm('Delete this board? Players who solved it keep their points.')) return;
            try {
                await onDelete(btn.dataset.waDelete);
                showToast('Board deleted');
            } catch (err) {
                errorToast(err, "Couldn't delete -- check Firestore rules are deployed");
            }
        });
    });
}

async function renderDailyTable() {
    const container = $('wa-daily-table');
    let boards;
    try {
        boards = await listDailyWaypointBoards();
    } catch {
        container.innerHTML = `<div class="empty-state">Couldn't load Daily boards &mdash; check Firestore rules are deployed and try again.</div>`;
        return;
    }
    $('wa-daily-start-field').hidden = boards.length > 0;
    container._boards = boards;
    if (boards.length === 0) {
        container.innerHTML = `<div class="empty-state">No Daily boards yet. Pick a start date above, then add boards to activate the Daily Challenge.</div>`;
        return;
    }
    const yearGroups = groupMonthsByYear(groupWordsByMonth(boards));
    container.innerHTML = `<div class="qa-preview-summary">${boards.length} Daily boards: ${boards[0].date} &rarr; ${boards[boards.length - 1].date}</div>` + Array.from(yearGroups.entries()).map(([year, yearMonths]) => {
        const yearCount = Array.from(yearMonths.values()).reduce((sum, arr) => sum + arr.length, 0);
        return `
            <div class="admin-subsection" data-collapsible>
                <button class="admin-subsection-header" type="button">${year} (${yearCount})</button>
                <div class="card">
                    ${Array.from(yearMonths.entries()).map(([monthKey, monthBoards]) => `
                        <div class="admin-subsection admin-subsection-nested" data-collapsible>
                            <button class="admin-subsection-header" type="button">${monthLabel(monthKey)} (${monthBoards.length})</button>
                            <div class="card">
                                ${monthBoards.map((b) => rowHtml(`#${b.challengeNumber ?? '?'} &middot; ${b.date}`, b, b.date, { canDelete: false })).join('')}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
    wireCollapsibleToggles(container);
    wireRows(container, (date) => boards.find((b) => b.date === date), {
        onRegen: async (date) => { await regenerateDailyWaypointBoard(date); renderDailyTable(); },
    });
}

async function renderClassicTable() {
    const container = $('wa-classic-table');
    let boards;
    try {
        boards = await listClassicWaypointBoards();
    } catch {
        container.innerHTML = `<div class="empty-state">Couldn't load Classic boards &mdash; check Firestore rules are deployed and try again.</div>`;
        return;
    }
    container._boards = boards;
    if (boards.length === 0) {
        container.innerHTML = `<div class="empty-state">No Classic boards yet.</div>`;
        return;
    }
    const groups = groupByDifficulty(boards);
    // Classic levels open by default (only three), like every other game's admin.
    container.innerHTML = Array.from(groups.entries()).map(([difficulty, group]) => `
        <div class="admin-subsection open" data-collapsible>
            <button class="admin-subsection-header" type="button">${DIFFICULTY_LABELS[difficulty] || escapeHtml(difficulty)} (${group.length})</button>
            <div class="card">
                ${group.map((b) => rowHtml(`#${escapeHtml(b.id)}`, b, b.id, { canDelete: true })).join('')}
            </div>
        </div>
    `).join('');
    wireCollapsibleToggles(container);
    const find = (id) => boards.find((b) => String(b.id) === String(id));
    wireRows(container, find, {
        onRegen: async (id) => { await regenerateClassicWaypointBoard(id, find(id).difficulty); renderClassicTable(); },
        onDelete: async (id) => { await deleteClassicWaypointBoard(id); renderClassicTable(); },
    });
}

async function renderExpeditionsTable() {
    const container = $('wa-expeditions-table');
    let expeditions;
    try {
        expeditions = await listWaypointTournaments();
    } catch {
        container.innerHTML = `<div class="empty-state">Couldn't load Expeditions &mdash; check Firestore rules are deployed and try again.</div>`;
        return;
    }
    if (expeditions.length === 0) {
        container.innerHTML = `<div class="empty-state">No Expeditions yet.</div>`;
        return;
    }
    container.innerHTML = expeditions.map((t) => `
        <div class="cx-admin-row">
            <div class="tournament-row">
                <span class="tournament-row-name">${escapeHtml(t.name)}</span>
                <span class="tournament-row-meta">${t.boards.length} boards (${t.boards.map((b) => `${b.size}×${b.size}`).join(', ')}) &bull; +${t.completionBonus || 0} bonus</span>
                <span class="status-pill ${t.active ? 'on' : ''}">${t.active ? 'Active' : 'Inactive'}</span>
                <div class="tournament-row-actions">
                    <button class="btn" data-wa-expedition-view="${t.id}" type="button">View</button>
                    <button class="btn" data-toggle-wa-expedition="${t.id}" data-active="${t.active}" type="button">${t.active ? 'Deactivate' : 'Activate'}</button>
                    <button class="btn danger" data-delete-wa-expedition="${t.id}" type="button">Delete</button>
                </div>
            </div>
            <div class="cx-admin-editor" hidden></div>
        </div>
    `).join('');
    container.querySelectorAll('[data-wa-expedition-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const box = btn.closest('.cx-admin-row').querySelector('.cx-admin-editor');
            box.hidden = !box.hidden;
            const expedition = expeditions.find((t) => t.id === btn.dataset.waExpeditionView);
            if (!box.hidden) box.innerHTML = `<div class="wa-expedition-boards">${expedition.boards.map((b, i) => thumbHtml(b, `Board ${i + 1}`)).join('')}</div>`;
        });
    });
    container.querySelectorAll('[data-toggle-wa-expedition]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            try {
                await setWaypointTournamentActive(btn.dataset.toggleWaExpedition, btn.dataset.active !== 'true');
                renderExpeditionsTable();
            } catch {
                showToast("Couldn't save -- check Firestore rules are deployed");
            }
        });
    });
    container.querySelectorAll('[data-delete-wa-expedition]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!window.confirm("Delete this Expedition? Players' progress on it will be orphaned.")) return;
            try {
                await deleteWaypointTournament(btn.dataset.deleteWaExpedition);
                showToast('Expedition deleted');
                renderExpeditionsTable();
            } catch {
                showToast("Couldn't delete -- check Firestore rules are deployed");
            }
        });
    });
}

/**
 * Import → Preview → Add flow shared by Daily and Classic. The Add button appears only for a batch
 * that is entirely valid, and the add itself is all-or-nothing.
 */
function wirePool(prefix, { difficultyOf, addFn, onAdded, exportName, exportFn, startInput }) {
    const previewEl = $(`${prefix}-preview`);

    function offerAdd(boards) {
        const addBtn = document.createElement('button');
        addBtn.className = 'btn primary';
        addBtn.type = 'button';
        addBtn.id = `${prefix}-add`;
        addBtn.textContent = `Add ${boards.length} Board${boards.length === 1 ? '' : 's'}`;
        previewEl.appendChild(addBtn);
        addBtn.addEventListener('click', async () => {
            addBtn.disabled = true;
            addBtn.textContent = 'Saving…';
            try {
                const result = await addFn(boards, startInput?.value || undefined);
                if (startInput) startInput.value = '';
                previewEl.innerHTML = '';
                showToast(`Added ${result.count} board${result.count === 1 ? '' : 's'}${result.firstDate ? ` (${result.firstDate} → ${result.lastDate})` : ''}`);
                onAdded();
            } catch (err) {
                addBtn.disabled = false;
                addBtn.textContent = `Add ${boards.length} Board${boards.length === 1 ? '' : 's'}`;
                errorToast(err, "Couldn't add -- check Firestore rules are deployed");
            }
        });
    }

    $(`${prefix}-import-btn`).addEventListener('click', async () => {
        try {
            const file = $(`${prefix}-json-file`).files[0];
            const text = file ? await file.text() : $(`${prefix}-json`).value;
            if (!text.trim()) { showToast('Paste JSON or choose a file first'); return; }
            previewEl.innerHTML = '<div class="loading-text">Checking boards&hellip;</div>';
            await paint();
            const results = boardsFromJson(text, difficultyOf());
            const bad = results.filter((r) => r.error);
            if (bad.length) {
                previewEl.innerHTML = `
                    <div class="qa-preview-summary">${results.length - bad.length} of ${results.length} boards valid &mdash; fix the ones below, then preview again.</div>
                    ${bad.slice(0, 20).map((r) => `<div class="qa-preview-error">${escapeHtml(r.label)}: ${escapeHtml(r.error)}</div>`).join('')}
                `;
                return;
            }
            const boards = results.map((r) => r.puzzle);
            renderBatchPreview(previewEl, boards, { title: `${boards.length} imported board${boards.length === 1 ? '' : 's'} valid` });
            offerAdd(boards);
        } catch (err) {
            previewEl.innerHTML = '';
            errorToast(err, "Couldn't read those boards");
        }
    });

    $(`${prefix}-export`).addEventListener('click', () => {
        const boards = exportFn();
        if (boards.length === 0) { showToast('Nothing to download yet'); return; }
        downloadText(exportName, `${boardsToJson(boards)}\n`);
    });
}

/**
 * Renders the whole Waypoint admin section into `#waypoint-admin-root`. Called once by
 * admin-page.js's init().
 */
export async function initWaypointAdmin() {
    const root = $('waypoint-admin-root');
    if (!root) return;
    root.innerHTML = ADMIN_HTML;
    wireCollapsibleToggles(root);
    wirePool('wa-daily', {
        difficultyOf: () => DAILY_DIFFICULTY,
        addFn: addDailyWaypointBoards,
        onAdded: renderDailyTable,
        exportName: 'waypoint-daily-boards.json',
        exportFn: () => $('wa-daily-table')._boards || [],
        startInput: $('wa-daily-start'),
    });
    wirePool('wa-classic', {
        difficultyOf: () => $('wa-classic-difficulty').value,
        addFn: (boards) => addClassicWaypointBoards(boards),
        onAdded: renderClassicTable,
        exportName: 'waypoint-classic-boards.json',
        exportFn: () => $('wa-classic-table')._boards || [],
    });
    await Promise.all([renderDailyTable(), renderClassicTable(), renderExpeditionsTable()]);
}
