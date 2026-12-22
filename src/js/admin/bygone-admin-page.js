import { escapeHtml, showToast } from '../utils/helpers.js';
import {
    listBygoneEvents, saveBygoneEvent, deleteBygoneEvent, previewImport, importBygoneEvents, eventsToJson, dailyUsage,
    listDailyBygoneSets, generateDailyBygoneSets, addDailyBygoneSets, regenerateDailyBygoneSet,
    listClassicBygoneSets, generateClassicBygoneSets, addClassicBygoneSets, regenerateClassicBygoneSet, deleteClassicBygoneSet,
    listBygoneTournaments, prepareOdyssey, createBygoneTournaments, setBygoneTournamentActive, deleteBygoneTournament,
} from './bygone-admin.js';
import { CATEGORIES, REGIONS, ERAS, eraOf, formatYear, bankSpread } from '../games/bygone/bygone-bank.js';
import { monthLabel, groupWordsByMonth, groupMonthsByYear, wireCollapsibleToggles } from './admin-table-grouping.js';

/**
 * Admin → Bygone (hidden until launch). BY-13 (T-601): the **event bank** -- table by category with
 * search, each event's Daily use, Edit / Delete, an Add form, JSON import (preview → all-or-nothing
 * Add) and Download in the content/bygone/*.json format. Every save goes through
 * bygone-bank.js#validateEvent, so the checker's readable errors show in the form.
 * BY-14 (T-602, T-603): **Daily Sets** (start date for #1, Generate → preview → Add, year → month table
 * with View / Regenerate), **Classic Sets** (by level or theme, Generate → preview → Add, View /
 * Regenerate / Delete), the `bygoneTournamentSettings` form (rendered by admin-page.js), and
 * **Odysseys** (one or many, Active / Inactive, View / Activate / Delete). Sets are made from the bank
 * above by bygone-builder.js; nothing is written until Add.
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const ADMIN_HTML = `
    <div class="section">
        <div class="section-title">Event Bank</div>
        <div class="card">
            <p class="config-form-desc">Every Bygone set is built from these events. Each needs a firm year (BC as a negative number, no year 0), a title that doesn't give the date away (at most 70 characters), a one-line detail shown after the set (at most 160), a category, region, fame (1 = most people know it, 3 = keen players) and a source link. Editing or deleting an event never changes a set that's already made: sets keep their own copy. New batches are drafted in the repo (<code>content/bygone/</code>) and checked with <code>tools/bygone-bank-check.mjs --sources</code> before import.</p>
            <div class="ba-summary" id="ba-summary"><div class="loading-text">Loading&hellip;</div></div>
            <div class="ba-filters">
                <div class="form-field">
                    <label for="ba-search">Search</label>
                    <input type="search" id="ba-search" placeholder="Title, id or year">
                </div>
                <div class="form-field">
                    <label for="ba-filter-category">Category</label>
                    <select id="ba-filter-category"><option value="">All categories</option>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
                </div>
            </div>
            <div class="mod-search-row">
                <button class="btn" id="ba-export" type="button">Download</button>
                <button class="btn" id="ba-add-toggle" type="button">Add an event</button>
            </div>
            <div id="ba-add" hidden></div>
            <div class="admin-subsection ba-import" data-collapsible>
                <button class="admin-subsection-header" type="button">Import events (JSON)</button>
                <div class="card">
                    <p class="config-form-desc">A JSON array of events in the <code>content/bygone/*.json</code> format, e.g. <code>{ "id": "magna-carta", "title": "King John seals Magna Carta at Runnymede", "detail": "…", "year": 1215, "month": 6, "day": 15, "precision": "day", "category": "politics", "region": "europe", "fame": 1, "source": "https://en.wikipedia.org/wiki/Magna_Carta" }</code>. Every event is checked; the batch is added only if all of them pass and none is already in the bank.</p>
                    <div class="form-field">
                        <label for="ba-json">Events as JSON</label>
                        <textarea id="ba-json" rows="6" placeholder="[ { &quot;id&quot;: &quot;…&quot;, … } ]"></textarea>
                    </div>
                    <div class="form-field">
                        <label for="ba-json-file">Or upload a .json file</label>
                        <input type="file" id="ba-json-file" accept=".json,application/json">
                    </div>
                    <div class="mod-search-row"><button class="btn" id="ba-import-btn" type="button">Preview Import</button></div>
                    <div id="ba-import-preview"></div>
                </div>
            </div>
            <div id="ba-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Daily Sets</div>
        <div class="card">
            <p class="config-form-desc">Each Daily is six events from the bank, stored under the date it plays on (add-only; every new set gets the day after the last). <strong>Generate</strong> makes sets that mix eras and topics and never reuse an event within 120 days of its last Daily (already-scheduled Dailies count). A year needs about 720 different events, so with a small bank only a few weeks can be made &mdash; the error says how far it got. Regenerate swaps one day's set without moving its date.</p>
            <div class="form-field" id="ba-daily-start-field" hidden>
                <label for="ba-daily-start">Start date for Challenge #1</label>
                <input type="date" id="ba-daily-start">
            </div>
            <div class="tournament-form-row">
                <div class="form-field"><label for="ba-daily-count">How many sets</label><input type="number" id="ba-daily-count" value="365" min="1" max="2000"></div>
            </div>
            <div class="mod-search-row"><button class="btn primary" id="ba-daily-generate" type="button">Generate</button></div>
            <div id="ba-daily-preview"></div>
            <div id="ba-daily-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Classic Sets</div>
        <div class="card">
            <p class="config-form-desc">Players pick a level (Easy: dates at least 40 years apart, well-known events; Medium: 10 years; Hard: 2 years) or a theme (one category, 5 years apart). A theme needs at least 12 events in the bank. Sets a player hasn't played come first.</p>
            <div class="tournament-form-row">
                <div class="form-field"><label for="ba-classic-kind">Level or theme</label>
                    <select id="ba-classic-kind">
                        <optgroup label="Levels"><option value="level:easy">Easy</option><option value="level:medium" selected>Medium</option><option value="level:hard">Hard</option></optgroup>
                        <optgroup label="Themes">${Object.entries(CATEGORIES).map(([k, v]) => `<option value="theme:${k}">${v}</option>`).join('')}</optgroup>
                    </select></div>
                <div class="form-field"><label for="ba-classic-count">How many sets</label><input type="number" id="ba-classic-count" value="50" min="1" max="500"></div>
            </div>
            <div class="mod-search-row"><button class="btn primary" id="ba-classic-generate" type="button">Generate</button></div>
            <div id="ba-classic-preview"></div>
            <div id="ba-classic-table"><div class="loading-text">Loading&hellip;</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Global Configs</div>
        <div id="bygone-tournament-settings-form"><div class="loading-text">Loading&hellip;</div></div>
    </div>

    <div class="section">
        <div class="section-title">Odysseys</div>
        <div class="card">
            <p class="config-form-desc">An Odyssey is five sets, Easy &rarr; Hard, each against the clock (time per set is the Global Config above). A solved set banks 30, an unsolved one 10, and the player carries on. Finishing adds the Odyssey's completion bonus (0&ndash;1975), plus 25 if all five were solved. Every active Odyssey is listed to players.</p>
            <div id="ba-odyssey-table"><div class="loading-text">Loading&hellip;</div></div>
            <div class="tournament-form">
                <div class="qa-bulk-title">Create one Odyssey</div>
                <div class="tournament-form-row">
                    <div class="form-field"><label for="ba-od-name">Name</label><input type="text" id="ba-od-name" placeholder="e.g. Through the Ages"></div>
                    <div class="form-field"><label for="ba-od-bonus">Completion bonus</label><input type="number" id="ba-od-bonus" value="100" min="0" max="1975"></div>
                </div>
                <div class="mod-search-row">
                    <button class="btn" id="ba-od-preview-btn" type="button">Generate &amp; Preview</button>
                    <button class="btn primary" id="ba-od-create" type="button" disabled>Create Odyssey (active)</button>
                </div>
                <div id="ba-od-preview"></div>
            </div>
            <div class="tournament-form qa-bulk-runs">
                <div class="qa-bulk-title">Create many Odysseys</div>
                <div class="tournament-form-row">
                    <div class="form-field"><label for="ba-odb-count">How many</label><input type="number" id="ba-odb-count" value="10" min="1" max="200"></div>
                    <div class="form-field"><label for="ba-odb-name">Name</label><input type="text" id="ba-odb-name" value="Odyssey"></div>
                    <div class="form-field"><label for="ba-odb-bonus">Completion bonus (each)</label><input type="number" id="ba-odb-bonus" value="100" min="0" max="1975"></div>
                    <div class="form-field"><label for="ba-odb-active">Start as</label><select id="ba-odb-active"><option value="inactive">Inactive</option><option value="active">Active</option></select></div>
                </div>
                <div class="mod-search-row"><button class="btn" id="ba-odb-generate" type="button">Generate Odysseys</button></div>
                <div id="ba-odb-preview"></div>
            </div>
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

const state = { events: [], usage: {} };

/** The add / edit form. `ev` null = a new event. */
function formHtml(prefix, ev = null) {
    const v = (k, d = '') => escapeHtml(String(ev?.[k] ?? d));
    const opt = (map, sel) => Object.entries(map).map(([k, label]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${label}</option>`).join('');
    return `
        <div class="ba-form" data-ba-form="${prefix}">
            <div class="tournament-form-row">
                <div class="form-field"><label for="${prefix}-id">Id</label><input id="${prefix}-id" value="${v('id')}" ${ev ? 'readonly' : ''} placeholder="magna-carta"></div>
                <div class="form-field"><label for="${prefix}-year">Year (BC negative)</label><input type="number" id="${prefix}-year" value="${v('year')}"></div>
                <div class="form-field"><label for="${prefix}-precision">Date known to</label>
                    <select id="${prefix}-precision">${opt({ year: 'the year', month: 'the month', day: 'the day' }, ev?.precision || 'day')}</select></div>
                <div class="form-field"><label for="${prefix}-month">Month</label>
                    <select id="${prefix}-month"><option value="">&ndash;</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${ev?.month === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
                <div class="form-field"><label for="${prefix}-day">Day</label><input type="number" id="${prefix}-day" min="1" max="31" value="${v('day')}"></div>
            </div>
            <div class="form-field"><label for="${prefix}-title">Title (no date in it, at most 70 characters)</label><input id="${prefix}-title" maxlength="90" value="${v('title')}"></div>
            <div class="form-field"><label for="${prefix}-detail">Detail shown after the set (at most 160)</label><input id="${prefix}-detail" maxlength="200" value="${v('detail')}"></div>
            <div class="tournament-form-row">
                <div class="form-field"><label for="${prefix}-category">Category</label><select id="${prefix}-category">${opt(CATEGORIES, ev?.category || 'science')}</select></div>
                <div class="form-field"><label for="${prefix}-region">Region</label><select id="${prefix}-region">${opt(REGIONS, ev?.region || 'europe')}</select></div>
                <div class="form-field"><label for="${prefix}-fame">Fame</label><select id="${prefix}-fame">${opt({ 1: '1 — most people know it', 2: '2', 3: '3 — keen players' }, String(ev?.fame || 2))}</select></div>
            </div>
            <div class="form-field"><label for="${prefix}-source">Source link</label><input id="${prefix}-source" value="${v('source')}" placeholder="https://en.wikipedia.org/wiki/…"></div>
            <div class="mod-search-row"><button class="btn primary" data-ba-save="${prefix}" type="button">${ev ? 'Save changes' : 'Add event'}</button></div>
            <div class="qa-preview-error" data-ba-error="${prefix}" hidden></div>
        </div>`;
}

function readForm(prefix, ev) {
    const num = (id) => { const x = $(`${prefix}-${id}`).value.trim(); return x === '' ? undefined : Number(x); };
    const precision = $(`${prefix}-precision`).value;
    return {
        id: $(`${prefix}-id`).value.trim(),
        title: $(`${prefix}-title`).value.trim(),
        detail: $(`${prefix}-detail`).value.trim(),
        year: num('year'),
        month: precision === 'year' ? undefined : num('month'),
        day: precision === 'day' ? num('day') : undefined,
        precision,
        category: $(`${prefix}-category`).value,
        region: $(`${prefix}-region`).value,
        fame: Number($(`${prefix}-fame`).value),
        source: $(`${prefix}-source`).value.trim(),
        checked: ev?.checked, // an edit keeps the event's check stamp; it's re-checked next time the bank is checked
    };
}

function wireForm(prefix, ev, onSaved) {
    const btn = document.querySelector(`[data-ba-save="${prefix}"]`);
    const errEl = document.querySelector(`[data-ba-error="${prefix}"]`);
    btn.addEventListener('click', async () => {
        errEl.hidden = true;
        btn.disabled = true;
        try {
            const saved = await saveBygoneEvent(readForm(prefix, ev), { isNew: !ev, existing: state.events });
            showToast(ev ? 'Event saved' : `Added "${saved.id}"`);
            await onSaved();
        } catch (err) {
            errEl.textContent = err.message;
            errEl.hidden = false;
        } finally {
            btn.disabled = false;
        }
    });
}

function renderSummary() {
    const s = bankSpread(state.events);
    const eraLine = ERAS.map((e) => `${e.label} ${s.era[e.id] || 0}`).join(' · ');
    const fame1 = Math.round((100 * (s.fame[1] || 0)) / Math.max(1, s.total));
    $('ba-summary').innerHTML = `
        <div class="qa-preview-summary">${s.total} events &mdash; ${eraLine}. Fame 1: ${fame1}% (aim for at least a third: each Daily uses two well-known events). Before 1500: ${s.before1500}.</div>`;
}

function matches(ev, q, cat) {
    if (cat && ev.category !== cat) return false;
    if (!q) return true;
    const t = q.toLowerCase();
    return ev.title.toLowerCase().includes(t) || ev.id.includes(t) || formatYear(ev.year).toLowerCase().includes(t);
}

function renderTable() {
    const q = $('ba-search').value.trim();
    const cat = $('ba-filter-category').value;
    const list = state.events.filter((e) => matches(e, q, cat));
    const container = $('ba-table');
    if (state.events.length === 0) {
        container.innerHTML = `<div class="empty-state">No events yet. Import the first batch from <code>content/bygone/</code>.</div>`;
        return;
    }
    if (list.length === 0) {
        container.innerHTML = `<div class="empty-state">No events match.</div>`;
        return;
    }
    const groups = Object.keys(CATEGORIES).map((c) => [c, list.filter((e) => e.category === c)]).filter(([, g]) => g.length);
    const open = Boolean(q || cat);
    container.innerHTML = groups.map(([c, g]) => `
        <div class="admin-subsection${open ? ' open' : ''}" data-collapsible>
            <button class="admin-subsection-header" type="button">${CATEGORIES[c]} (${g.length})</button>
            <div class="card">
                ${g.map((e) => {
                    const u = state.usage[e.id];
                    return `
                    <div class="cx-admin-row">
                        <div class="sudoku-daily-row">
                            <span class="cx-admin-id">${escapeHtml(formatYear(e.year))}</span>
                            <span class="sudoku-daily-meta"><strong>${escapeHtml(e.title)}</strong> &middot; ${escapeHtml(e.id)} &middot; fame ${e.fame} &middot; ${escapeHtml(REGIONS[e.region] || e.region)} &middot; ${eraOf(e.year)}${u ? ` &middot; in ${u.count} Dail${u.count === 1 ? 'y' : 'ies'} (last ${u.last})` : ' &middot; not used yet'}</span>
                            <button class="btn" data-ba-edit="${escapeHtml(e.id)}" type="button">Edit</button>
                            <button class="btn danger" data-ba-delete="${escapeHtml(e.id)}" type="button">Delete</button>
                        </div>
                        <div class="cx-admin-editor" hidden></div>
                    </div>`;
                }).join('')}
            </div>
        </div>`).join('');
    wireCollapsibleToggles(container);
    container.querySelectorAll('[data-ba-edit]').forEach((btn) => btn.addEventListener('click', () => {
        const box = btn.closest('.cx-admin-row').querySelector('.cx-admin-editor');
        box.hidden = !box.hidden;
        if (box.hidden) return;
        const ev = state.events.find((x) => x.id === btn.dataset.baEdit);
        const prefix = `ba-edit-${ev.id}`;
        box.innerHTML = formHtml(prefix, ev);
        wireForm(prefix, ev, refresh);
    }));
    container.querySelectorAll('[data-ba-delete]').forEach((btn) => btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this event from the bank? Sets already made keep their copy.')) return;
        try {
            await deleteBygoneEvent(btn.dataset.baDelete);
            showToast('Event deleted');
            await refresh();
        } catch (err) {
            console.error(err);
            showToast("Couldn't delete -- check Firestore rules are deployed");
        }
    }));
}

async function refresh() {
    try {
        [state.events, state.usage] = await Promise.all([listBygoneEvents(), dailyUsage()]);
    } catch (err) {
        console.error(err);
        $('ba-table').innerHTML = `<div class="empty-state">Couldn't load the event bank &mdash; check Firestore rules are deployed and try again.</div>`;
        return;
    }
    $('ba-add').hidden = true;
    renderSummary();
    renderTable();
}

function wireImport() {
    const previewEl = $('ba-import-preview');
    $('ba-import-btn').addEventListener('click', async () => {
        const file = $('ba-json-file').files[0];
        const text = file ? await file.text() : $('ba-json').value;
        if (!text.trim()) { showToast('Paste JSON or choose a file first'); return; }
        const { events, errors, warnings } = previewImport(text, state.events);
        if (errors.length) {
            previewEl.innerHTML = `
                <div class="qa-preview-summary">${events.length} event${events.length === 1 ? '' : 's'} read &mdash; ${errors.length} problem${errors.length === 1 ? '' : 's'}; fix them, then preview again. Nothing has been added.</div>
                ${errors.slice(0, 20).map((e) => `<div class="qa-preview-error">${escapeHtml(e)}</div>`).join('')}`;
            return;
        }
        const s = bankSpread(events);
        previewEl.innerHTML = `
            <div class="qa-preview-summary">${events.length} event${events.length === 1 ? '' : 's'} ready &mdash; ${ERAS.map((e) => `${e.label} ${s.era[e.id] || 0}`).join(' · ')}; fame 1 / 2 / 3: ${s.fame[1] || 0} / ${s.fame[2] || 0} / ${s.fame[3] || 0}.</div>
            ${warnings.length ? `<div class="qa-preview-warning">${warnings.length} warning${warnings.length === 1 ? '' : 's'}: ${escapeHtml(warnings.slice(0, 5).join('; '))}</div>` : ''}`;
        const addBtn = document.createElement('button');
        addBtn.className = 'btn primary';
        addBtn.type = 'button';
        addBtn.id = 'ba-import-add';
        addBtn.textContent = `Add ${events.length} Event${events.length === 1 ? '' : 's'}`;
        previewEl.appendChild(addBtn);
        addBtn.addEventListener('click', async () => {
            addBtn.disabled = true;
            try {
                const r = await importBygoneEvents(events, state.events);
                previewEl.innerHTML = '';
                $('ba-json').value = '';
                showToast(`Added ${r.count} event${r.count === 1 ? '' : 's'}`);
                await refresh();
            } catch (err) {
                addBtn.disabled = false;
                console.error(err);
                showToast(err.message || "Couldn't add -- check Firestore rules are deployed");
            }
        });
    });
}

// ---------------------------------------------------------------------------------------------
// Sets (BY-14)

const paint = () => new Promise((r) => setTimeout(r, 30));

/** A set as a short list: "1215 · King John seals Magna Carta …", earliest first. */
function setListHtml(set) {
    const events = [...(set.events || [])].sort((a, b) => a.year - b.year);
    return `<ol class="ba-set">${events.map((e) => `<li><strong>${escapeHtml(formatYear(e.year))}</strong> &middot; ${escapeHtml(e.title)}</li>`).join('')}</ol>`;
}

function errorToast(err, fallback) {
    console.error(err);
    showToast(err?.message && !err.code ? err.message : fallback);
}

function offerAdd(previewEl, id, label, onAdd) {
    const btn = document.createElement('button');
    btn.className = 'btn primary';
    btn.type = 'button';
    btn.id = id;
    btn.textContent = label;
    previewEl.appendChild(btn);
    btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
            await onAdd();
            previewEl.innerHTML = '';
        } catch (err) {
            btn.disabled = false;
            errorToast(err, "Couldn't add -- check Firestore rules are deployed");
        }
    });
}

async function renderDailySets() {
    const container = $('ba-daily-table');
    let sets;
    try { sets = await listDailyBygoneSets(); } catch (err) {
        console.error(err);
        container.innerHTML = `<div class="empty-state">Couldn't load Daily sets.</div>`;
        return;
    }
    $('ba-daily-start-field').hidden = sets.length > 0;
    if (!sets.length) { container.innerHTML = `<div class="empty-state">No Daily sets yet. Pick a start date, Generate, then Add.</div>`; return; }
    const years = groupMonthsByYear(groupWordsByMonth(sets));
    container.innerHTML = `<div class="qa-preview-summary">${sets.length} Daily sets: ${sets[0].date} &rarr; ${sets[sets.length - 1].date}</div>` + Array.from(years.entries()).map(([year, months]) => `
        <div class="admin-subsection" data-collapsible>
            <button class="admin-subsection-header" type="button">${year} (${Array.from(months.values()).reduce((n, a) => n + a.length, 0)})</button>
            <div class="card">${Array.from(months.entries()).map(([key, list]) => `
                <div class="admin-subsection admin-subsection-nested" data-collapsible>
                    <button class="admin-subsection-header" type="button">${monthLabel(key)} (${list.length})</button>
                    <div class="card">${list.map((d) => `
                        <div class="cx-admin-row">
                            <div class="sudoku-daily-row">
                                <span class="cx-admin-id">#${d.challengeNumber ?? '?'} &middot; ${d.date}</span>
                                <span class="sudoku-daily-meta">${escapeHtml([...(d.events || [])].sort((a, b) => a.year - b.year).map((e) => formatYear(e.year)).join(', '))}</span>
                                <button class="btn" data-ba-dview="${d.date}" type="button">View</button>
                                <button class="btn" data-ba-dregen="${d.date}" type="button">Regenerate</button>
                            </div>
                            <div class="cx-admin-editor" hidden></div>
                        </div>`).join('')}</div>
                </div>`).join('')}</div>
        </div>`).join('');
    wireCollapsibleToggles(container);
    container.querySelectorAll('[data-ba-dview]').forEach((b) => b.addEventListener('click', () => {
        const box = b.closest('.cx-admin-row').querySelector('.cx-admin-editor');
        box.hidden = !box.hidden;
        if (!box.hidden) box.innerHTML = setListHtml(sets.find((d) => d.date === b.dataset.baDview));
    }));
    container.querySelectorAll('[data-ba-dregen]').forEach((b) => b.addEventListener('click', async () => {
        if (!window.confirm('Replace this day\u2019s set with a freshly made one?')) return;
        b.disabled = true;
        try { await regenerateDailyBygoneSet(state.events, b.dataset.baDregen); showToast('Set regenerated'); await renderDailySets(); } catch (err) { b.disabled = false; errorToast(err, "Couldn't regenerate"); }
    }));
}

function wireDailyGenerate() {
    const previewEl = $('ba-daily-preview');
    $('ba-daily-generate').addEventListener('click', async () => {
        const count = Math.round(Number($('ba-daily-count').value));
        if (!(count >= 1 && count <= 2000)) { showToast('Choose between 1 and 2000 sets'); return; }
        previewEl.innerHTML = `<div class="loading-text">Making ${count} sets&hellip;</div>`;
        await paint();
        try {
            const startDate = $('ba-daily-start').value || undefined;
            const { sets, firstDate, warnings } = await generateDailyBygoneSets(state.events, count, { startDate });
            const shared = sets.filter((x) => x.grade.sharedCentury).length;
            previewEl.innerHTML = `
                <div class="qa-preview-summary">${sets.length} Daily sets ready from ${firstDate}, no event within 120 days of its last Daily. Two pins share a century on ${shared} of them.</div>
                ${warnings.length ? `<div class="qa-preview-warning">${escapeHtml(warnings.join(' '))}</div>` : ''}
                <div class="ba-set-samples">${sets.slice(0, 3).map((x, k) => `<div><div class="qa-preview-title">Set ${k + 1}</div>${setListHtml(x)}</div>`).join('')}</div>`;
            offerAdd(previewEl, 'ba-daily-add', `Add ${sets.length} Set${sets.length === 1 ? '' : 's'}`, async () => {
                const r = await addDailyBygoneSets(sets, startDate);
                $('ba-daily-start').value = '';
                showToast(`Added ${r.count} sets (${r.firstDate} → ${r.lastDate})`);
                await renderDailySets();
                state.usage = await dailyUsage();
                renderTable();
            });
        } catch (err) {
            previewEl.innerHTML = `<div class="qa-preview-error">${escapeHtml(err.message)}</div>`;
        }
    });
}

async function renderClassicSets() {
    const container = $('ba-classic-table');
    let sets;
    try { sets = await listClassicBygoneSets(); } catch (err) {
        console.error(err);
        container.innerHTML = `<div class="empty-state">Couldn't load Classic sets.</div>`;
        return;
    }
    if (!sets.length) { container.innerHTML = `<div class="empty-state">No Classic sets yet.</div>`; return; }
    const groupOf = (x) => (x.level === 'theme' ? `Theme: ${CATEGORIES[x.theme] || x.theme}` : { easy: 'Easy', medium: 'Medium', hard: 'Hard' }[x.level] || x.level);
    const order = ['Easy', 'Medium', 'Hard'];
    const groups = new Map();
    sets.forEach((x) => { const g = groupOf(x); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
    const names = [...groups.keys()].sort((a, b) => ((order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)) || a.localeCompare(b));
    container.innerHTML = names.map((g) => `
        <div class="admin-subsection open" data-collapsible>
            <button class="admin-subsection-header" type="button">${escapeHtml(g)} (${groups.get(g).length})</button>
            <div class="card">${groups.get(g).map((x) => `
                <div class="cx-admin-row">
                    <div class="sudoku-daily-row">
                        <span class="cx-admin-id">#${escapeHtml(x.id)}</span>
                        <span class="sudoku-daily-meta">${[...(x.events || [])].sort((a, b) => a.year - b.year).map((e) => formatYear(e.year)).join(', ')}</span>
                        <button class="btn" data-ba-cview="${escapeHtml(x.id)}" type="button">View</button>
                        <button class="btn" data-ba-cregen="${escapeHtml(x.id)}" type="button">Regenerate</button>
                        <button class="btn danger" data-ba-cdelete="${escapeHtml(x.id)}" type="button">Delete</button>
                    </div>
                    <div class="cx-admin-editor" hidden></div>
                </div>`).join('')}</div>
        </div>`).join('');
    wireCollapsibleToggles(container);
    container.querySelectorAll('[data-ba-cview]').forEach((b) => b.addEventListener('click', () => {
        const box = b.closest('.cx-admin-row').querySelector('.cx-admin-editor');
        box.hidden = !box.hidden;
        if (!box.hidden) box.innerHTML = setListHtml(sets.find((x) => x.id === b.dataset.baCview));
    }));
    container.querySelectorAll('[data-ba-cregen]').forEach((b) => b.addEventListener('click', async () => {
        if (!window.confirm('Replace this set with a freshly made one?')) return;
        try { await regenerateClassicBygoneSet(state.events, b.dataset.baCregen); showToast('Set regenerated'); await renderClassicSets(); } catch (err) { errorToast(err, "Couldn't regenerate"); }
    }));
    container.querySelectorAll('[data-ba-cdelete]').forEach((b) => b.addEventListener('click', async () => {
        if (!window.confirm('Delete this set? Players who played it keep their points.')) return;
        try { await deleteClassicBygoneSet(b.dataset.baCdelete); showToast('Set deleted'); await renderClassicSets(); } catch (err) { errorToast(err, "Couldn't delete"); }
    }));
}

function wireClassicGenerate() {
    const previewEl = $('ba-classic-preview');
    $('ba-classic-generate').addEventListener('click', async () => {
        const [kind, value] = $('ba-classic-kind').value.split(':');
        const count = Math.round(Number($('ba-classic-count').value));
        if (!(count >= 1 && count <= 500)) { showToast('Choose between 1 and 500 sets'); return; }
        previewEl.innerHTML = `<div class="loading-text">Making ${count} sets&hellip;</div>`;
        await paint();
        try {
            const opts = kind === 'theme' ? { theme: value, count } : { level: value, count };
            const sets = await generateClassicBygoneSets(state.events, opts);
            const label = kind === 'theme' ? CATEGORIES[value] : value[0].toUpperCase() + value.slice(1);
            previewEl.innerHTML = `
                <div class="qa-preview-summary">${sets.length} ${escapeHtml(label)} sets ready, each different from the sets already in the pool.</div>
                <div class="ba-set-samples">${sets.slice(0, 3).map((x, k) => `<div><div class="qa-preview-title">Set ${k + 1}</div>${setListHtml(x)}</div>`).join('')}</div>`;
            offerAdd(previewEl, 'ba-classic-add', `Add ${sets.length} Set${sets.length === 1 ? '' : 's'}`, async () => {
                const r = await addClassicBygoneSets(sets);
                showToast(`Added ${r.count} Classic sets`);
                await renderClassicSets();
            });
        } catch (err) {
            previewEl.innerHTML = `<div class="qa-preview-error">${escapeHtml(err.message)}</div>`;
        }
    });
}

async function renderOdysseys() {
    const container = $('ba-odyssey-table');
    let list;
    try { list = await listBygoneTournaments(); } catch (err) {
        console.error(err);
        container.innerHTML = `<div class="empty-state">Couldn't load Odysseys.</div>`;
        return;
    }
    if (!list.length) { container.innerHTML = `<div class="empty-state">No Odysseys yet. Create one below.</div>`; return; }
    container.innerHTML = list.map((t) => `
        <div class="cx-admin-row">
            <div class="tournament-row">
                <span class="tournament-row-name">${escapeHtml(t.name)}</span>
                <span class="tournament-row-meta">${(t.sets || []).length} sets (${(t.sets || []).map((x) => x.level).join(', ')}) &bull; +${t.completionBonus || 0} bonus</span>
                <span class="status-pill ${t.active ? 'on' : ''}">${t.active ? 'Active' : 'Inactive'}</span>
                <div class="tournament-row-actions">
                    <button class="btn" data-ba-oview="${t.id}" type="button">View</button>
                    <button class="btn" data-ba-otoggle="${t.id}" data-active="${t.active}" type="button">${t.active ? 'Deactivate' : 'Activate'}</button>
                    <button class="btn danger" data-ba-odelete="${t.id}" type="button">Delete</button>
                </div>
            </div>
            <div class="cx-admin-editor" hidden></div>
        </div>`).join('');
    container.querySelectorAll('[data-ba-oview]').forEach((b) => b.addEventListener('click', () => {
        const box = b.closest('.cx-admin-row').querySelector('.cx-admin-editor');
        box.hidden = !box.hidden;
        const t = list.find((x) => x.id === b.dataset.baOview);
        if (!box.hidden) box.innerHTML = `<div class="ba-set-samples">${t.sets.map((x, i) => `<div><div class="qa-preview-title">Set ${i + 1} (${escapeHtml(x.level)})</div>${setListHtml(x)}</div>`).join('')}</div>`;
    }));
    container.querySelectorAll('[data-ba-otoggle]').forEach((b) => b.addEventListener('click', async () => {
        try { await setBygoneTournamentActive(b.dataset.baOtoggle, b.dataset.active !== 'true'); await renderOdysseys(); } catch (err) { errorToast(err, "Couldn't save"); }
    }));
    container.querySelectorAll('[data-ba-odelete]').forEach((b) => b.addEventListener('click', async () => {
        if (!window.confirm("Delete this Odyssey? Players' progress on it will be orphaned.")) return;
        try { await deleteBygoneTournament(b.dataset.baOdelete); showToast('Odyssey deleted'); await renderOdysseys(); } catch (err) { errorToast(err, "Couldn't delete"); }
    }));
}

function wireOdysseyBuilders() {
    let sets = null;
    const createBtn = $('ba-od-create');
    $('ba-od-preview-btn').addEventListener('click', async () => {
        const previewEl = $('ba-od-preview');
        createBtn.disabled = true;
        previewEl.innerHTML = '<div class="loading-text">Making 5 sets&hellip;</div>';
        await paint();
        try {
            sets = prepareOdyssey(state.events, `${$('ba-od-name').value.trim()}-${Date.now()}`);
            previewEl.innerHTML = `<div class="qa-preview-summary">5 sets, Easy &rarr; Hard, no event used twice.</div><div class="ba-set-samples">${sets.map((x, i) => `<div><div class="qa-preview-title">Set ${i + 1} (${x.level})</div>${setListHtml(x)}</div>`).join('')}</div>`;
            createBtn.disabled = false;
        } catch (err) {
            sets = null;
            previewEl.innerHTML = `<div class="qa-preview-error">${escapeHtml(err.message)}</div>`;
        }
    });
    createBtn.addEventListener('click', async () => {
        createBtn.disabled = true;
        try {
            await createBygoneTournaments([{ name: $('ba-od-name').value, sets }], { completionBonus: Number($('ba-od-bonus').value), active: true });
            $('ba-od-name').value = '';
            $('ba-od-preview').innerHTML = '';
            sets = null;
            showToast('Odyssey created');
            await renderOdysseys();
        } catch (err) {
            createBtn.disabled = !sets;
            errorToast(err, "Couldn't create");
        }
    });
    $('ba-odb-generate').addEventListener('click', async () => {
        const previewEl = $('ba-odb-preview');
        const count = Math.round(Number($('ba-odb-count').value));
        const base = $('ba-odb-name').value.trim();
        if (!(count >= 1 && count <= 200)) { showToast('Choose between 1 and 200 Odysseys'); return; }
        if (!base) { showToast('Give the Odysseys a name'); return; }
        previewEl.innerHTML = '<div class="loading-text">Making Odysseys&hellip;</div>';
        await paint();
        let list;
        try {
            const stamp = Date.now();
            list = Array.from({ length: count }, (_, i) => ({ name: `${base} ${i + 1}`, sets: prepareOdyssey(state.events, `${base}-${stamp}-${i}`) }));
        } catch (err) {
            previewEl.innerHTML = `<div class="qa-preview-error">${escapeHtml(err.message)}</div>`;
            return;
        }
        const active = $('ba-odb-active').value === 'active';
        previewEl.innerHTML = `<div class="qa-preview-summary">${list.length} Odyssey${list.length === 1 ? '' : 's'} ready (${escapeHtml(list[0].name)} &hellip; ${escapeHtml(list[list.length - 1].name)}), 5 sets each.</div>`;
        offerAdd(previewEl, 'ba-odb-create', `Create ${list.length} Odyssey${list.length === 1 ? '' : 's'} (${active ? 'active' : 'inactive'})`, async () => {
            const r = await createBygoneTournaments(list, { completionBonus: Number($('ba-odb-bonus').value), active });
            showToast(`Created ${r.count} Odysseys`);
            await renderOdysseys();
        });
    });
}

/**
 * Renders the Bygone admin section into `#bygone-admin-root`. Called once by admin-page.js's init(),
 * which afterwards renders the `bygoneTournamentSettings` form into `#bygone-tournament-settings-form`.
 */
export async function initBygoneAdmin() {
    const root = $('bygone-admin-root');
    if (!root) return;
    root.innerHTML = ADMIN_HTML;
    wireCollapsibleToggles(root);
    $('ba-search').addEventListener('input', renderTable);
    $('ba-filter-category').addEventListener('change', renderTable);
    $('ba-export').addEventListener('click', () => {
        if (!state.events.length) { showToast('Nothing to download yet'); return; }
        downloadText('bygone-events.json', eventsToJson(state.events));
    });
    $('ba-add-toggle').addEventListener('click', () => {
        const box = $('ba-add');
        box.hidden = !box.hidden;
        if (!box.hidden) {
            box.innerHTML = formHtml('ba-new');
            wireForm('ba-new', null, refresh);
        }
    });
    wireImport();
    wireDailyGenerate();
    wireClassicGenerate();
    wireOdysseyBuilders();
    await refresh();
    await Promise.all([renderDailySets(), renderClassicSets(), renderOdysseys()]);
}
