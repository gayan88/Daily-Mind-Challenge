import { escapeHtml, showToast } from '../utils/helpers.js';
import {
    listBygoneEvents, saveBygoneEvent, deleteBygoneEvent, previewImport, importBygoneEvents, eventsToJson, dailyUsage,
} from './bygone-admin.js';
import { CATEGORIES, REGIONS, ERAS, eraOf, formatYear, bankSpread } from '../games/bygone/bygone-bank.js';
import { wireCollapsibleToggles } from './admin-table-grouping.js';

/**
 * Admin → Bygone (hidden until launch). BY-13 (T-601): the **event bank** -- table by category with
 * search, each event's Daily use, Edit / Delete, an Add form, JSON import (preview → all-or-nothing
 * Add) and Download in the content/bygone/*.json format. Every save goes through
 * bygone-bank.js#validateEvent, so the checker's readable errors show in the form.
 * BY-14 (T-602, T-603) adds generating Daily / Classic sets, the Odyssey builder and the settings form.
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

/**
 * Renders the Bygone admin section into `#bygone-admin-root`. Called once by admin-page.js's init().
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
    await refresh();
}
