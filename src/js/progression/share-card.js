import { trackEvent } from '../utils/game-events.js';

// The two picture cards players share (docs/home-page-revamp.md, "Share cards"), drawn in the browser
// at 1080×1350, and the popup that shares them. Full card: the whole picture. Teaser: the hidden
// squares stay blurred, so a shared card never gives the picture away.

const W = 1080;
const H = 1350;
const PICTURE = { x: 120, y: 206, size: 840, radius: 30 };
const GOLD = '#FFC22E';
const INK = '#1F1950';

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`image not loaded: ${src}`));
        img.src = src;
    });
}

// Built by hand: older iPhones have no ctx.roundRect().
function roundedPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Centred text, made smaller if it wouldn't fit. */
function centredText(ctx, text, y, { size, weight = 800, color = 'white', maxWidth = W - 100 }) {
    const font = (px) => `${weight} ${px}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.font = font(size);
    const width = ctx.measureText(text).width;
    if (width > maxWidth) ctx.font = font(Math.floor(size * (maxWidth / width)));
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, y);
}

/** One hidden square: its quarter shrunk to 6×6 pixels and stretched back in smooth steps. That
 * throws the detail away for good and, unlike ctx.filter, works in every Safari. */
function drawHint(ctx, img, side, col, row, x, y, size) {
    let from = makeCanvas(6, 6);
    const half = side / 2;
    const sx = (img.naturalWidth - side) / 2 + col * half;
    const sy = (img.naturalHeight - side) / 2 + row * half;
    // Halve step by step first, so the 6×6 pixels are true averages.
    let small = makeCanvas(384, 384);
    small.getContext('2d').drawImage(img, sx, sy, half, half, 0, 0, 384, 384);
    while (small.width > 12) {
        const next = makeCanvas(small.width / 2, small.width / 2);
        next.getContext('2d').drawImage(small, 0, 0, next.width, next.width);
        small = next;
    }
    from.getContext('2d').drawImage(small, 0, 0, 6, 6);
    for (const step of [24, 96]) {
        const next = makeCanvas(step, step);
        const c = next.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(from, 0, 0, step, step);
        from = next;
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(from, x, y, size, size);
}

function drawPill(ctx, text, centre, y) {
    ctx.font = `800 30px ${getComputedStyle(document.body).fontFamily}`;
    const w = ctx.measureText(text).width + 56;
    roundedPath(ctx, centre - w / 2, y - 31, w, 62, 31);
    ctx.fillStyle = '#2B2370';
    ctx.fill();
    ctx.strokeStyle = '#4A3FA0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, centre, y + 1);
    return w;
}

/**
 * Draws a card and resolves to a JPEG Blob. `state` = my-games.js#pictureState(); a complete one
 * gives the full card, otherwise the teaser. `imageUrl` must be on this site (a canvas can't export
 * other sites' images).
 */
export async function makeShareCard({ state, imageUrl, title, streak = 0 }) {
    const [img, logo] = await Promise.all([loadImage(imageUrl), loadImage('/assets/images/logo-header.png')]);
    const canvas = makeCanvas(W, H);
    const ctx = canvas.getContext('2d');
    const full = state.complete;

    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    for (let x = 13; x < W; x += 26) for (let y = 13; y < H; y += 26) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill(); }

    // Logo and name, centred together.
    ctx.font = `800 30px ${getComputedStyle(document.body).fontFamily}`;
    const nameWidth = ctx.measureText('Daily Mind Challenge').width;
    const left = (W - (64 + 16 + nameWidth)) / 2;
    roundedPath(ctx, left, 36, 64, 64, 16);
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.drawImage(logo, left + 6, 42, 52, 52);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Daily Mind Challenge', left + 80, 69);

    centredText(ctx, full ? "I REVEALED TODAY'S PICTURE" : "CAN YOU GUESS TODAY'S PICTURE?", 152, { size: 44, weight: 900, color: GOLD, maxWidth: 900 });

    // The picture: a centred square of the image, quarter by quarter.
    const { x, y, size, radius } = PICTURE;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const half = size / 2;
    ctx.save();
    roundedPath(ctx, x, y, size, size, radius);
    ctx.clip();
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, x, y, size, size);
    state.squares.forEach(({ revealed }, i) => {
        if (full || revealed) return;
        drawHint(ctx, img, side, i % 2, i >> 1, x + (i % 2) * half, y + (i >> 1) * half, half);
    });
    if (!full) {
        ctx.fillStyle = INK;
        ctx.fillRect(x + half - 3, y, 6, size);
        ctx.fillRect(x, y + half - 3, size, 6);
    }
    ctx.restore();
    state.squares.forEach(({ revealed }, i) => {
        if (full || revealed) return;
        const cx = x + (i % 2) * half + half / 2;
        const cy = y + (i >> 1) * half + half / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 55, 0, 7);
        ctx.fillStyle = '#3C3489';
        ctx.fill();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.font = `900 64px ${getComputedStyle(document.body).fontFamily}`;
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', cx, cy + 3);
    });
    roundedPath(ctx, x, y, size, size, radius);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = state.goldFrame ? 14 : 6;
    ctx.stroke();

    if (full) {
        centredText(ctx, title, 1096, { size: 42 });
        const solved = 'All 4 puzzles solved';
        if (streak > 1) {
            drawPill(ctx, solved, W / 2 - 150, 1172);
            drawPill(ctx, `${streak}-day streak`, W / 2 + 190, 1172);
        } else drawPill(ctx, solved, W / 2, 1172);
    } else {
        centredText(ctx, `I've revealed ${state.revealedCount} of 4 pieces`, 1100, { size: 42 });
        centredText(ctx, 'Each puzzle you solve reveals one more', 1164, { size: 32, weight: 600, color: '#E4E2F7' });
    }

    ctx.fillStyle = GOLD;
    ctx.fillRect(0, H - 126, W, 126);
    centredText(ctx, full ? 'Reveal yours free \u2192' : 'Play free and see it all \u2192', H - 82, { size: 42, weight: 900, color: INK });
    centredText(ctx, full ? 'dailymindchallenge.com \u00b7 a new picture every day' : 'dailymindchallenge.com \u00b7 no download, no sign-up', H - 34, { size: 28, weight: 700, color: INK });

    return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('card not made'))), 'image/jpeg', 0.92));
}

/* ---------- The share popup (#share-modal in index.html) ---------- */

const el = (id) => document.getElementById(id);
let current = null; // { file, text, link, kind } of the open popup
let previewUrl = null;
let opener = null;

function closeShare() {
    el('share-modal').hidden = true;
    current = null;
    opener?.focus();
}

function track(method) {
    trackEvent('share', { method, content_type: 'picture', item_id: current.kind });
}

/** Once per page. */
export function wireShareModal() {
    el('share-modal-close').addEventListener('click', closeShare);
    el('share-modal').addEventListener('click', (e) => { if (e.target.id === 'share-modal') closeShare(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el('share-modal').hidden) closeShare(); });

    // The card is already made, so the phone's share sheet opens straight from the tap (iPhones
    // refuse it otherwise). It offers WhatsApp, Facebook and the rest, with the picture attached.
    el('share-send').addEventListener('click', async () => {
        const { file, text } = current;
        try {
            await navigator.share({ files: [file], text });
            if (current) track('sheet');
        } catch (err) {
            if (err.name === 'AbortError') return; // closed by the player
            showButtons(false);
        }
    });
    el('share-whatsapp').addEventListener('click', () => track('whatsapp'));
    el('share-facebook').addEventListener('click', () => track('facebook'));
    el('share-save').addEventListener('click', () => track('save'));
}

/** With a share sheet that takes pictures: one button. Without: WhatsApp and Facebook links. */
function showButtons(canSend) {
    el('share-send').hidden = !canSend;
    el('share-whatsapp').hidden = canSend;
    el('share-facebook').hidden = canSend;
}

/** Opens the popup and makes the card. `card` = makeShareCard()'s options. */
export async function openShare(card, openedBy) {
    opener = openedBy;
    const kind = card.state.complete ? 'picture_full' : 'picture_teaser';
    const link = `${window.location.origin}/?utm_source=share&utm_campaign=${kind}`;
    const text = card.state.complete
        ? `I revealed today's picture on Daily Mind Challenge! Reveal yours free: ${link}`
        : `Can you guess today's picture? I've revealed ${card.state.revealedCount} of 4 pieces. Play free: ${link}`;
    const mine = { kind, link, text, file: null };
    current = mine;

    el('share-title').textContent = card.state.complete ? "Share today's picture" : 'Can your friends guess it?';
    el('share-status').textContent = 'Making your card\u2026';
    el('share-status').hidden = false;
    el('share-ready').hidden = true;
    el('share-modal').hidden = false;
    el('share-modal-close').focus();
    try {
        const blob = await makeShareCard(card);
        if (current !== mine) return; // closed meanwhile
        mine.file = new File([blob], 'todays-picture.jpg', { type: 'image/jpeg' });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(blob);
        el('share-preview').src = previewUrl;
        el('share-save').href = previewUrl;
        el('share-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(text)}`;
        el('share-facebook').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
        showButtons(!!navigator.canShare?.({ files: [mine.file] }));
        el('share-status').hidden = true;
        el('share-ready').hidden = false;
    } catch {
        if (current === mine) el('share-status').textContent = "The card couldn't be made. Please check your connection and try again.";
    }
}
