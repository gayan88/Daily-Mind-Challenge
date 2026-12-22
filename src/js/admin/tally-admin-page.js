import { escapeHtml, showToast } from '../utils/helpers.js';
import {
    CLASSIC_DIFFICULTIES, DAILY_DIFFICULTY, DIFFICULTIES, summarise, boardsFromJson, boardsToJson,
    listDailyTallyBoards, addDailyTallyBoards, regenerateDailyTallyBoard,
    listClassicTallyBoards, addClassicTallyBoards, regenerateClassicTallyBoard, deleteClassicTallyBoard,
    listTallyTournaments, setTallyTournamentActive, deleteTallyTournament,
} from './tally-admin.js';
import { tileColour } from '../games/tally/tally-engine.js';
// Same year > month (Daily) and difficulty (Classic) grouping as every other game's admin tables.
import {
    monthLabel, groupWordsByMonth, groupMonthsByYear, groupByDifficulty, DIFFICULTY_LABELS,
    wireCollapsibleToggles,
} from './admin-table-grouping.js';

/**
 * Admin → Tally (T-601, session TA-10; Waypoint's two-module pattern): Daily boards (year → month)
 * and Classic boards (by level) with View / Regenerate (+ Delete for Classic), hand-made boards
 * imported as JSON (preview → all-or-nothing Add) and Download in the same format, and the list of
 * Number Runs with View / Activate / Delete.
 * TA-11 adds the in-browser Generate flow, the Number Run builder and the
 * `tallyTournamentSettings` form.
 */

const SAMPLE_COUNT = 12;

const JSON_HELP = 'Hand-made boards: a JSON array of <code>{ "difficulty": "daily", "size": 3, "tiles": [7, 3, 25, 8, 2, 100, 4, 6, 9], "target": 742, "solution": [{ "from": 4, "to": 1, "op": "+" }, &hellip;] }</code> &mdash; <code>tiles</code> row by row from the top-left (1&ndash;100 each), cells numbered the same way from 0; each join puts <code>from</code> op <code>to</code> on <code>to</code> (ops <code>+ &minus; &times; &divide;</code>). <code>solution</code> is optional: the solver checks the target can be made, works out the fewest joins and how many ways, and keeps your solution only if it is a shortest one. Download gives the same format.';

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
                        <textarea id="${prefix}-json" rows="6" placeholder="[ { &quot;size&quot;: 3, &quot;tiles&quot;: [...], &quot;target&quot;: 742 } ]"></textarea>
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
            <p class="config-form-desc">The Daily is a 3&times;3 board. Each board is stored under the exact date it plays on; add-only, and every new board gets the day after the previous one. Regenerate swaps one board for a freshly generated one without moving its date. (Generating a year of boards here comes in the next build step; until then boards can be imported as JSON.)</p>
            <div class="form-field" id="tl-daily-start-field" hidden>
                <label for="tl-daily-start">Start date for Challenge #1</label>
                <input type="date" id="tl-daily-start">
            </div>
            ${poolInputHtml('tl-daily', { withDifficulty: false })}
            <div id="tl-daily-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Classic Boards</div>
        <div class="card">
            <p class="config-form-desc">Classic serves boards a player hasn't solved yet first, from the chosen level's pool: Easy 3&times;3 (targets up to 100) &middot; Medium 3&times;3 (up to 500, needs &times; or &divide;) &middot; Hard 4&times;4 (few ways).</p>
            ${poolInputHtml('tl-classic', { withDifficulty: true })}
            <div id="tl-classic-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Number Runs</div>
        <div class="card">
            <p class="config-form-desc">A Number Run is five boards (Easy, Medium and Daily 3&times;3, then two Hard 4&times;4), each against the clock. A solved board banks 30, one that runs out of time 10, and the player carries on. Finishing adds the run's completion bonus, plus 25 if all five were solved. Every active Number Run is listed to players.</p>
            <div id="tl-runs-table"><div class="loading-text">Loading&hellip;</div></div>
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
 * A small board thumbnail as one SVG (tally.css isn't loaded on the admin page): the gold target
 * above the coloured number tiles, the cells of the stored solution's two first tiles outlined.
 */
export function thumbHtml(p, label = 'Tally board') {
    const n = p.size;
    const font = (v) => (v >= 100 ? 0.34 : 0.44);
    const tiles = p.tiles.map((v, i) => {
        const x = (i % n) + 0.07;
        const y = Math.floor(i / n) + 1.07;
        return `<rect x="${x}" y="${y}" width="0.86" height="0.86" rx="0.16" fill="${tileColour(i)}"/>
            <text x="${x + 0.43}" y="${y + 0.45}" text-anchor="middle" dominant-baseline="central" font-size="${font(v)}" font-weight="800" fill="#fff">${v}</text>`;
    }).join('');
    const tw = Math.min(n, 0.42 * String(p.target).length + 0.6);
    return `<svg class="wa-thumb" viewBox="-0.1 -0.1 ${n + 0.2} ${n + 1.2}" role="img" aria-label="${escapeHtml(label)}">
        <rect x="${(n - tw) / 2}" y="0" width="${tw}" height="0.86" rx="0.18" fill="#FFC22E"/>
        <text x="${n / 2}" y="0.45" text-anchor="middle" dominant-baseline="central" font-size="0.5" font-weight="800" fill="#3B2600">${p.target}</text>
        <rect x="-0.1" y="0.9" width="${n + 0.2}" height="${n + 0.2}" rx="0.3" fill="#F1EAFE"/>
        ${tiles}
    </svg>`;
}

function statsLine(p) {
    const label = DIFFICULTIES[p.difficulty]?.label || p.difficulty;
    const g = p.grade || {};
    const effort = g.nodes ? ` · search ${g.nodes.toLocaleString('en-GB')}` : '';
    return `${label} · ${p.size}×${p.size} · make ${p.target} · ${g.moves ?? '?'} joins · ${g.ways ?? '?'} ways${effort}`;
}

/** Preview of an imported batch: counts, pin spread, warnings, a sample of boards. */
function renderBatchPreview(container, boards, { title }) {
    const { joins, ways, targets, warnings } = summarise(boards);
    const joinText = Object.entries(joins).map(([k, v]) => `${k} joins on ${v} board${v === 1 ? '' : 's'}`).join(', ');
    container.innerHTML = `
        <div class="qa-preview-summary">${escapeHtml(title)} &mdash; every one checked by the solver. Fewest joins: ${joinText}. Ways ${ways.min}&ndash;${ways.max} (median ${ways.median}); targets ${targets.min}&ndash;${targets.max}.</div>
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
                <button class="btn" data-tl-view="${escapeHtml(key)}" type="button">View</button>
                <button class="btn" data-tl-regen="${escapeHtml(key)}" type="button">Regenerate</button>
                ${canDelete ? `<button class="btn danger" data-tl-delete="${escapeHtml(key)}" type="button">Delete</button>` : ''}
            </div>
            <div class="cx-admin-editor" hidden></div>
        </div>
    `;
}

/** View (thumbnail toggle), Regenerate and Delete buttons on a table's rows. */
function wireRows(container, findBoard, { onRegen, onDelete }) {
    container.querySelectorAll('[data-tl-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const box = btn.closest('.cx-admin-row').querySelector('.cx-admin-editor');
            box.hidden = !box.hidden;
            if (!box.hidden) box.innerHTML = thumbHtml(findBoard(btn.dataset.tlView));
        });
    });
    container.querySelectorAll('[data-tl-regen]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!window.confirm('Replace this board with a freshly generated one? Anyone mid-way through it will see the new board next time.')) return;
            btn.disabled = true;
            try {
                await onRegen(btn.dataset.tlRegen);
                showToast('Board regenerated');
            } catch (err) {
                btn.disabled = false;
                errorToast(err, "Couldn't save -- check Firestore rules are deployed");
            }
        });
    });
    container.querySelectorAll('[data-tl-delete]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!window.confirm('Delete this board? Players who solved it keep their points.')) return;
            try {
                await onDelete(btn.dataset.tlDelete);
                showToast('Board deleted');
            } catch (err) {
                errorToast(err, "Couldn't delete -- check Firestore rules are deployed");
            }
        });
    });
}

async function renderDailyTable() {
    const container = $('tl-daily-table');
    let boards;
    try {
        boards = await listDailyTallyBoards();
    } catch {
        container.innerHTML = `<div class="empty-state">Couldn't load Daily boards &mdash; check Firestore rules are deployed and try again.</div>`;
        return;
    }
    $('tl-daily-start-field').hidden = boards.length > 0;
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
        onRegen: async (date) => { await regenerateDailyTallyBoard(date); renderDailyTable(); },
    });
}

async function renderClassicTable() {
    const container = $('tl-classic-table');
    let boards;
    try {
        boards = await listClassicTallyBoards();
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
        onRegen: async (id) => { await regenerateClassicTallyBoard(id, find(id).difficulty); renderClassicTable(); },
        onDelete: async (id) => { await deleteClassicTallyBoard(id); renderClassicTable(); },
    });
}

async function renderRunsTable() {
    const container = $('tl-runs-table');
    let runs;
    try {
        runs = await listTallyTournaments();
    } catch {
        container.innerHTML = `<div class="empty-state">Couldn't load Number Runs &mdash; check Firestore rules are deployed and try again.</div>`;
        return;
    }
    if (runs.length === 0) {
        container.innerHTML = `<div class="empty-state">No Number Runs yet.</div>`;
        return;
    }
    container.innerHTML = runs.map((t) => `
        <div class="cx-admin-row">
            <div class="tournament-row">
                <span class="tournament-row-name">${escapeHtml(t.name)}</span>
                <span class="tournament-row-meta">${t.boards.length} boards (${t.boards.map((b) => `${b.size}×${b.size} → ${b.target}`).join(', ')}) &bull; +${t.completionBonus || 0} bonus</span>
                <span class="status-pill ${t.active ? 'on' : ''}">${t.active ? 'Active' : 'Inactive'}</span>
                <div class="tournament-row-actions">
                    <button class="btn" data-tl-run-view="${t.id}" type="button">View</button>
                    <button class="btn" data-toggle-tl-run="${t.id}" data-active="${t.active}" type="button">${t.active ? 'Deactivate' : 'Activate'}</button>
                    <button class="btn danger" data-delete-tl-run="${t.id}" type="button">Delete</button>
                </div>
            </div>
            <div class="cx-admin-editor" hidden></div>
        </div>
    `).join('');
    container.querySelectorAll('[data-tl-run-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const box = btn.closest('.cx-admin-row').querySelector('.cx-admin-editor');
            box.hidden = !box.hidden;
            const run = runs.find((t) => t.id === btn.dataset.tlRunView);
            if (!box.hidden) box.innerHTML = `<div class="wa-expedition-boards">${run.boards.map((b, i) => thumbHtml(b, `Board ${i + 1}`)).join('')}</div>`;
        });
    });
    container.querySelectorAll('[data-toggle-tl-run]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            try {
                await setTallyTournamentActive(btn.dataset.toggleTlRun, btn.dataset.active !== 'true');
                renderRunsTable();
            } catch {
                showToast("Couldn't save -- check Firestore rules are deployed");
            }
        });
    });
    container.querySelectorAll('[data-delete-tl-run]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!window.confirm("Delete this Number Run? Players' progress on it will be orphaned.")) return;
            try {
                await deleteTallyTournament(btn.dataset.deleteTlRun);
                showToast('Number Run deleted');
                renderRunsTable();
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
 * Renders the whole Tally admin section into `#tally-admin-root`. Called once by admin-page.js's
 * init().
 */
export async function initTallyAdmin() {
    const root = $('tally-admin-root');
    if (!root) return;
    root.innerHTML = ADMIN_HTML;
    wireCollapsibleToggles(root);
    wirePool('tl-daily', {
        difficultyOf: () => DAILY_DIFFICULTY,
        addFn: addDailyTallyBoards,
        onAdded: renderDailyTable,
        exportName: 'tally-daily-boards.json',
        exportFn: () => $('tl-daily-table')._boards || [],
        startInput: $('tl-daily-start'),
    });
    wirePool('tl-classic', {
        difficultyOf: () => $('tl-classic-difficulty').value,
        addFn: (boards) => addClassicTallyBoards(boards),
        onAdded: renderClassicTable,
        exportName: 'tally-classic-boards.json',
        exportFn: () => $('tl-classic-table')._boards || [],
    });
    await Promise.all([renderDailyTable(), renderClassicTable(), renderRunsTable()]);
}
