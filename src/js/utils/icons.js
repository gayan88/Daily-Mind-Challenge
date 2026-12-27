// Single source of truth for every emoji/icon used across pages.
// Kept as explicit Unicode escapes (not pasted glyphs) so a bad copy/paste
// or editor re-encoding can never turn these into mojibake again.
export const ICONS = {
    CHECK: '✅',          // ✅
    TROPHY: '\u{1F3C6}',      // 🏆
    GEAR: '⚙️',     // ⚙️
    ARROW_RIGHT: '→',    // →
    LINK: '\u{1F517}',        // 🔗
    STAR: '⭐',           // ⭐
    FLAME: '\u{1F525}',       // 🔥 streak
    LOCK: '\u{1F512}',        // 🔒
    CALENDAR: '\u{1F4C5}',    // 📅
    PEOPLE: '\u{1F465}',      // 👥
    GLOBE: '\u{1F310}',       // 🌐
    CLIPBOARD: '\u{1F4CB}',   // 📋
    WORDS: '\u{1F524}',       // 🔤
    TARGET: '\u{1F3AF}',      // 🎯
    STOPWATCH: '\u{23F1}\u{FE0F}', // ⏱️
    WARNING: '\u{26A0}\u{FE0F}',   // ⚠️
    GOLD_MEDAL: '\u{1F947}',       // 🥇
    SILVER_MEDAL: '\u{1F948}',     // 🥈
    BRONZE_MEDAL: '\u{1F949}',     // 🥉
    SUN: '\u{2600}\u{FE0F}',       // ☀️ Daily mode
    PLAY: '\u{25B6}\u{FE0F}',      // ▶️ Classic mode
    THREAD: '\u{1F9F5}',           // 🧵 Quilt
    COMPASS: '\u{1F9ED}',          // 🧭
    BOLT: '\u{26A1}',              // ⚡
    PUZZLE: '\u{1F9E9}',           // 🧩
    UNDO: '\u{21A9}\u{FE0F}',      // ↩️
};

export function icon(name) {
    return ICONS[name] || '';
}

/** Fills every [data-icon="NAME"] element under root with its mapped emoji via textContent. */
export function applyIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach((el) => {
        el.textContent = icon(el.getAttribute('data-icon'));
    });
}
