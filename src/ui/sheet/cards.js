// Traits, skills and abilities as cards: one line when closed (name and a short summary), the full editor when
// opened (click the line or its arrow). The "save to library" button only shows when the row is not in the library
// or differs from it (a signature Fireball stays on its wizard until you save it).
import { esc } from '../../utils/html.js';
import { libraryEntry, libraryRow } from '../../library/store.js';

/** Rows shown open (the row objects themselves). New rows are opened by whoever makes them. */
export const openRows = new WeakSet();
export const isOpen = (row) => !!row && openRows.has(row);
/**
 * Open cards of abilities a trait brings (they are made anew on each draw, so kept by key: the trait and the ability).
 * Such a card opens to read what the ability does; it is not edited on the sheet.
 */
export const openGranted = new Set();
export const grantedKey = (a) => `${String(a?.grantedBy ?? '')}::${String(a?.name ?? '')}`;

/** The arrow that opens / closes a card. */
export const cardToggle = (open) => `<button type="button" class="menu_button gs-cardtoggle" title="${open ? 'Collapse' : 'Expand'}" aria-expanded="${open}"><i class="fa-solid fa-chevron-${open ? 'down' : 'right'}"></i></button>`;

/** A closed card: the arrow, the name, a summary, and the row's buttons (roll, save, remove). */
export const cardLine = ({ name, afterName = '', placeholder = 'Unnamed', summary = '', right = '', buttons = '' }) => `
              <div class="gs-cardline" title="Click to expand">
                ${cardToggle(false)}
                <b class="gs-cardname">${esc(String(name || '').trim()) || `<i class="gs-dim">${esc(placeholder)}</i>`}</b>${afterName}
                <span class="gs-cardsum gs-dim">${summary}</span>
                ${right ? `<span class="gs-cardright">${right}</span>` : ''}
                <span class="gs-itembtns">${buttons}</span>
              </div>`;

// fields that belong to one character, not to the library entry
const OWN = { skills: ['level', 'points'], items: ['equipped', 'qty', 'worn', 'charges', 'left', 'loaded', 'loadedWith'], traits: [], abilities: [] };
const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
function canon(v, drop = []) {
    if (Array.isArray(v)) return v.map(x => canon(x)).filter(x => !empty(x));
    if (v && typeof v === 'object') {
        const out = {};
        for (const k of Object.keys(v).sort()) {
            if (drop.includes(k) || k === 'auto') continue;
            const c = canon(v[k]);
            if (!empty(c)) out[k] = c;
        }
        return out;
    }
    return typeof v === 'string' ? v.trim() : v;
}

/** A reaction modifier's sign: its groups' modifiers added up (1 positive, -1 negative, 0 neither). */
export const reactionSign = (r) => Math.sign((Array.isArray(r?.groups) ? r.groups : []).reduce((n, g) => n + (Number(g?.mod) || 0), 0));

/** The outline color of a library entry or sheet row: a trait green (positive) or red (negative), a reaction modifier
 *  green or red by its sign, a skill or ability its own [+] Color. '' = none. */
export const entryColor = (kind, r) => {
    // a trait: its own color when it has one (Core: the level 10 perks' purple), else green (positive) or red (negative)
    if (kind === 'traits') return /^#[0-9a-f]{6}$/i.test(String(r?.color ?? '').trim()) ? String(r.color).trim() : r?.kind === 'negative' ? '#e53935' : '#4caf50';
    if (kind === 'reactions') { const s = reactionSign(r); return s > 0 ? '#4caf50' : s < 0 ? '#e53935' : ''; }
    const c = String(r?.color ?? '').trim();
    return ['skills', 'abilities'].includes(kind) && /^#[0-9a-f]{6}$/i.test(c) ? c : '';
};

/** A row's own outline color (skills and abilities: [+] Color, `#rrggbb`), as a class + style for its card ('' = none). */
export const outline = (row) => {
    const c = String(row?.color ?? '').trim();
    return /^#[0-9a-f]{6}$/i.test(c) ? { cls: ' gs-outlined', style: ` style="--gs-outline:${c}"` } : { cls: '', style: '' };
};

/** Is this sheet row the same as library entry `lib` (the fields one character has of its own left out)? */
export const sameAsLibrary = (kind, row, lib) => JSON.stringify(canon(libraryRow(kind, row), OWN[kind] || [])) === JSON.stringify(canon(libraryRow(kind, lib), OWN[kind] || []));

/** Is this sheet row new to its library, or different from the library entry of that name? */
export function differsFromLibrary(kind, row) {
    const name = String(row?.name ?? '').trim();
    if (!name) return false;
    // a race's own trait (named after the race) belongs in the races library
    if (String(row?.race ?? '').trim().toLowerCase() === name.toLowerCase()) return false;
    const lib = libraryEntry(kind, name);
    if (!lib) return true;
    const drop = OWN[kind] || [];
    return JSON.stringify(canon(libraryRow(kind, row), drop)) !== JSON.stringify(canon(libraryRow(kind, lib), drop));
}

const LABEL = { traits: 'traits', skills: 'skills', abilities: 'abilities', items: 'items', reactions: 'reaction modifiers' };
/** The save-to-library button, only when saving would change the library. */
export const libSaveBtn = (kind, row) => (differsFromLibrary(kind, row)
    ? `<button class="menu_button gs-libsave" data-kind="${kind}" title="${libraryEntry(kind, String(row?.name ?? '').trim()) ? `Differs from the ${LABEL[kind]} library: save this version there` : `Save to the ${LABEL[kind]} library`}"><i class="fa-solid fa-bookmark"></i></button>`
    : '');

/** Open / close cards: click the arrow or the closed line (not its buttons or inputs). */
export function bindCards(host, data, draw) {
    const rowOf = (el) => {
        const box = $(el).closest('[data-i]');
        const list = box.hasClass('gs-trait') ? 'traits' : box.hasClass('gs-skillrow') ? 'skills' : box.hasClass('gs-ability') ? 'abilities' : '';
        return list ? (data[list] || [])[Number(box.data('i'))] : null;
    };
    // on mousedown, not click: a field being edited would redraw the card on blur (its change event) and swallow the click.
    // preventDefault keeps the focus where it is; what was typed is already in the data (input events).
    // a granted ability's card (read only): opened and closed by its key
    const grantedOf = (el) => $(el).closest('[data-granted]').attr('data-granted');
    const flipGranted = (k) => { if (openGranted.has(k)) openGranted.delete(k); else openGranted.add(k); draw(); };
    const toggle = (e) => {
        if (e.type === 'mousedown' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const g = grantedOf(e.currentTarget);
        if (g !== undefined) { flipGranted(g); return; }
        const r = rowOf(e.currentTarget);
        if (!r) return;
        if (openRows.has(r)) openRows.delete(r); else openRows.add(r);
        draw();
    };
    host.on('mousedown.gs', '.gs-cardtoggle', toggle);
    host.on('keydown.gs', '.gs-cardtoggle', (e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); });
    host.on('click.gs', '.gs-cardtoggle', (e) => { e.preventDefault(); e.stopPropagation(); });
    // an open card's head row: a click on its empty space closes it
    host.on('mousedown.gs', '.gs-card:not(.gs-closed) > .gs-row:first-child, .gs-card:not(.gs-closed) .gs-abhead', (e) => {
        if (e.button !== 0 || e.target !== e.currentTarget) return;
        const r = rowOf(e.currentTarget);
        if (!r || !openRows.has(r)) return;
        e.preventDefault();
        openRows.delete(r);
        draw();
    });
    host.on('click.gs', '.gs-cardline', (e) => {
        if ($(e.target).closest('button, input, select, a').length) return;
        const g = grantedOf(e.currentTarget);
        if (g !== undefined) { flipGranted(g); return; }
        const r = rowOf(e.currentTarget);
        if (!r) return;
        openRows.add(r);
        draw();
    });
}

/**
 * A row's remove button: ✕, or a lock for a row a race put on the sheet (engine/race.js: it stays while the character
 * is of that race).
 */
export const delBtn = (list, row, title = 'Remove') => (String(row?.race ?? '').trim()
    ? `<span class="gs-racelock" title="From the race ${esc(row.race)}: can't be removed"><i class="fa-solid fa-lock"></i> ${esc(row.race)}</span>`
    : `<button class="menu_button gs-del" data-list="${list}" title="${title}">✕</button>`);
