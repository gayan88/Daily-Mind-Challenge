import { getConfig } from './config.js';
import { escapeHtml } from './helpers.js';

// Single source of truth for every ad slot in the app -- both the admin panel (which needs the
// full list + labels to render a form per slot) and applyAdSlots() (which just needs the current
// settings) import from here.
// `group` is used purely to organize the admin panel's collapsible sections (General/
// Advertisements/Game-wise) -- it has no bearing on how applyAdSlots() renders a slot.
export const AD_SLOTS = [
    { id: 'home-1', label: 'Home Page — Ad 1', group: 'home' },
    { id: 'home-2', label: 'Home Page — Ad 2', group: 'home' },
    { id: 'home-3', label: 'Home Page — Ad 3', group: 'home' },
    { id: 'wordle-top', label: 'Splotch — Below the puzzle', group: 'wordle' },
    { id: 'wordle-bottom', label: 'Splotch — Below How to play', group: 'wordle' },
    { id: 'sudoku-top', label: 'Sudoku — Below the puzzle', group: 'sudoku' },
    { id: 'sudoku-bottom', label: 'Sudoku — Below How to play', group: 'sudoku' },
    { id: 'wordsearch-top', label: 'Word Search — Below the puzzle', group: 'wordsearch' },
    { id: 'wordsearch-bottom', label: 'Word Search — Below How to play', group: 'wordsearch' },
    { id: 'connections-top', label: 'Skyglow — Below the puzzle', group: 'connections' },
    { id: 'connections-bottom', label: 'Skyglow — Below How to play', group: 'connections' },
    { id: 'quilt-top', label: 'Quilt — Below the puzzle', group: 'quilt' },
    { id: 'quilt-bottom', label: 'Quilt — Below How to play', group: 'quilt' },
    { id: 'pounce-top', label: 'Pounce — Below the puzzle', group: 'pounce' },
    { id: 'pounce-bottom', label: 'Pounce — Below How to play', group: 'pounce' },
    { id: 'waypoint-top', label: 'Waypoint — Below the puzzle', group: 'waypoint' },
    { id: 'waypoint-bottom', label: 'Waypoint — Below How to play', group: 'waypoint' },
    { id: 'tally-top', label: 'Tally — Below the puzzle', group: 'tally' },
    { id: 'tally-bottom', label: 'Tally — Below How to play', group: 'tally' },
    { id: 'bygone-top', label: 'Bygone — Below the puzzle', group: 'bygone' },
    { id: 'bygone-bottom', label: 'Bygone — Below How to play', group: 'bygone' },
];

function defaultSlotSettings() {
    return { enabled: true, type: 'google', imageUrl: '', linkUrl: '' };
}

export const DEFAULT_ADS_CONFIG = {
    description: 'Per-slot ad settings -- enabled, type (google placeholder or manual image+link), imageUrl, linkUrl.',
    slots: Object.fromEntries(AD_SLOTS.map((s) => [s.id, defaultSlotSettings()])),
};

/**
 * Applies admin-configured ad settings to every [data-ad-slot="<id>"] element under `root`.
 * In the HTML every slot is empty and `hidden`, so a visitor (or an ad reviewer) never sees an unused
 * one, not even while the settings load. Only enabled slots are shown: "image" slots with a URL as a
 * linked ad image; "google" slots (or "image" slots with no imageUrl set yet) as a plain placeholder,
 * because there's no real AdSense integration yet.
 */
export async function applyAdSlots(root = document) {
    const els = root.querySelectorAll('[data-ad-slot]');
    if (els.length === 0) return;

    const { slots } = await getConfig('ads', DEFAULT_ADS_CONFIG);

    els.forEach((el) => {
        const slotId = el.getAttribute('data-ad-slot');
        const slot = slots?.[slotId] || defaultSlotSettings();

        el.hidden = !slot.enabled;
        el.closest('.ad-block')?.toggleAttribute('hidden', !slot.enabled); // its "Advertisement" label too
        if (!slot.enabled) return;

        if (slot.type === 'image' && slot.imageUrl) {
            el.classList.add('ad-image');
            el.innerHTML = `<a href="${escapeHtml(slot.linkUrl || '#')}" target="_blank" rel="noopener noreferrer sponsored"><img src="${escapeHtml(slot.imageUrl)}" alt="Advertisement"></a>`;
        } else {
            el.classList.remove('ad-image');
            el.textContent = 'Ad space';
        }
    });
}
