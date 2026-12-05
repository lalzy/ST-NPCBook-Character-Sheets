// Lore: a row's flavor text (traits, skills, abilities, items: [+] Lore, the field `lore`). It is for people only: never
// sent to the AI (the AI reads Story notes), never read by Combat Mode. It shows next to the name in the library pickers,
// on a trait's card (Name | Lore), and on the other closed cards while the Lore toggle is on (then instead of the effects
// summary; open the card for everything).
// A trait's Description (the field `description`) is something else: what it does, in plain words, for the player. It is
// what the trait listings show (never the Story note, which is for the AI only), and it is not sent to the AI either.
import { esc } from '../../utils/html.js';
import { settings, ctx } from '../../core/context.js';

const str = (v) => String(v ?? '').trim();

/** Does the row have a Lore block (added, even if still empty)? */
export const hasLore = (row) => typeof row?.lore === 'string';

/** The Lore toggle is on (a setting: every sheet). */
export const showLore = () => settings().showLore === true;

/** A row's lore as a line under its name ('' when it has none). */
export const loreLine = (row, cls = 'gs-lore') => (str(row?.lore) ? `<div class="${cls}">${esc(str(row.lore))}</div>` : '');

/** A closed card's summary: the lore while the toggle is on and the row has one, else `summary` (html). */
export const cardSummary = (row, summary) => (showLore() && str(row?.lore) ? `<i class="gs-loresum">${esc(str(row.lore))}</i>` : summary);

/** What follows a trait's name: " | Lore" (html; the lore dim and italic), '' when it has none. */
export const loreAfterName = (row) => (str(row?.lore) ? ` <span class="gs-lorebar">|</span> <i class="gs-lorename">${esc(str(row.lore))}</i>` : '');

/** A trait's Description as a line (what it does, in plain words; '' when it has none). */
export const descriptionLine = (row, cls = 'gs-tdesc') => (str(row?.description) ? `<div class="${cls}">${esc(str(row.description))}</div>` : '');

/** The Lore block of an open row (`list`: 'traits' | 'skills' | 'abilities'). */
export const loreBlock = (list, row) => (hasLore(row) ? `<div class="gs-rblock gs-rb-lore"><span>Lore</span>
            <textarea class="text_pole gs-f gs-loref" data-list="${list}" data-field="lore" rows="2" placeholder="Flavor text: how it looks and feels (shown, never sent to the AI)">${esc(row.lore)}</textarea>
            <button class="menu_button gs-loredel" data-list="${list}" title="Remove the lore">✕</button></div>` : '');

/** The [+] Lore button (only while the row has none). */
export const loreAddButton = (list, row) => (hasLore(row) ? '' : `<button class="menu_button gs-loreadd" data-list="${list}" title="Flavor text: shown next to its name, never sent to the AI">+ Lore</button>`);

/** The sheet's Lore toggle. */
export const loreToggle = () => `<button type="button" class="menu_button gs-loretoggle${showLore() ? ' on' : ''}" title="${showLore() ? 'Lore shown: closed rows show their lore instead of their effects (open a row for everything). Click to show effects.' : 'Show lore (flavor text) on closed rows instead of their effects'}"><i class="fa-solid fa-feather"></i> Lore ${showLore() ? 'on' : 'off'}</button>`;

/** Wire [+] / ✕ Lore and the toggle (delegated; once per host). */
export function bindLore(host, data, draw) {
    const rowOf = (el) => data[$(el).data('list')]?.[Number($(el).closest('[data-i]').data('i'))];
    host.on('click.gs', '.gs-loreadd', (e) => { e.preventDefault(); const r = rowOf(e.currentTarget); if (!r) return; r.lore = ''; draw(); });
    host.on('click.gs', '.gs-loredel', (e) => { e.preventDefault(); const r = rowOf(e.currentTarget); if (!r) return; delete r.lore; draw(); });
    host.on('click.gs', '.gs-loretoggle', (e) => {
        e.preventDefault();
        settings().showLore = !showLore();
        ctx().saveSettingsDebounced();
        draw();
    });
}
