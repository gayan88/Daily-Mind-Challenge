import { getPicture } from './picture-data.js';
import { PICTURE_SQUARES } from './my-games.js';

// The collected pictures as small squares, on the home page and the profile, and the popup that shows one
// large. The page has the #picture-modal markup (see index.html). Styles: components.css ("Album").

export const FIRST_PICTURES = 4;
export const MORE_PICTURES = 12;

const el = (id) => document.getElementById(id);
const formatDate = (date, options) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', options);

/** `folder`: "paintings" for a finished Splotch painting, else a picture of the day. */
export const pictureUrl = (picture) => `/assets/${picture.folder ?? 'pictures'}/${encodeURIComponent(picture.file)}`;

/** One quarter of a picture (nothing while there is none). Hidden quarters are blurred under a lavender
 * tint: colours and shapes, not what it is. */
export function pieceHtml(picture, index, hidden) {
    if (!picture) return '';
    return `<span class="picture-piece picture-piece-${index}${hidden ? ' picture-piece-hidden' : ''}" style="background-image: url('${pictureUrl(picture)}')"></span>${hidden ? '<span class="picture-tint"></span>' : ''}`;
}

/**
 * Fills `album` with these collected pictures ([{ date, goldFrame, painting? }], newest first; `painting` = a finished
 * Splotch painting, { file, title, folder }). With fewer than 4 the
 * row is completed by today's picture as far as it is revealed, and "?" places still to fill, so it
 * never looks empty. `today` = { state, picture, href }, null when today's is collected already.
 */
export async function fillAlbum(album, entries, today) {
    const pictures = await Promise.all(entries.map((entry) => entry.painting ?? getPicture(entry.date).catch(() => null)));
    album.replaceChildren(...entries.map((entry, i) => {
        const picture = pictures[i];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `album-picture${entry.goldFrame ? ' album-picture-gold' : ''}`;
        button.innerHTML = `<span class="album-image"></span><span>${entry.painting ? 'Splotch' : formatDate(entry.date, { day: 'numeric', month: 'short' })}</span>`;
        button.setAttribute('aria-label', `${picture?.title ?? 'Picture of the day'}, ${formatDate(entry.date, { day: 'numeric', month: 'long' })}${entry.goldFrame ? ', gold frame' : ''}${entry.painting ? ', Splotch painting' : ''}`);
        if (picture) {
            button.firstElementChild.style.backgroundImage = `url('${pictureUrl(picture)}')`;
            button.addEventListener('click', () => openPicture(entry, picture, button));
        }
        return button;
    }));
    if (entries.length >= FIRST_PICTURES) return;
    if (today) {
        const link = document.createElement('a');
        link.href = today.href;
        link.className = 'album-picture';
        link.setAttribute('aria-label', `Today's picture, ${today.state.revealedCount} of ${PICTURE_SQUARES} pieces`);
        link.innerHTML = `<span class="album-image album-today">${today.state.squares.map(({ revealed }, i) => `<span>${pieceHtml(today.picture, i, !revealed)}</span>`).join('')}</span><span>Today</span>`;
        album.prepend(link);
    }
    while (album.children.length < FIRST_PICTURES) {
        const place = document.createElement('span');
        place.className = 'album-image album-place';
        place.setAttribute('aria-hidden', 'true');
        place.textContent = '?';
        album.append(place);
    }
}

let opener = null;

function openPicture(entry, picture, openedBy) {
    opener = openedBy;
    el('picture-dialog-img').src = pictureUrl(picture);
    el('picture-dialog-img').classList.toggle('album-picture-gold', Boolean(entry.goldFrame));
    el('picture-dialog-title').textContent = picture.title;
    el('picture-dialog-date').textContent = entry.painting ? `Splotch painting, finished in the week to ${formatDate(entry.date, { day: 'numeric', month: 'long', year: 'numeric' })}`
        : formatDate(entry.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    el('picture-modal').hidden = false;
    el('picture-modal-close').focus();
}

export function wirePictureModal() {
    const close = () => { el('picture-modal').hidden = true; opener?.focus(); };
    el('picture-modal-close').addEventListener('click', close);
    el('picture-modal').addEventListener('click', (e) => { if (e.target.id === 'picture-modal') close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el('picture-modal').hidden) close(); });
}
