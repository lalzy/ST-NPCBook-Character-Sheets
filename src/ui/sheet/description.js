// Descriptions: a row's flavor text (traits, skills, abilities, items: [+] Description, the field `description`). It is
// for people only: never sent to the AI (the AI reads Notes / Story notes), never read by Combat Mode. It shows under
// the name in the library pickers, and on the sheet's closed cards while the Descriptions toggle is on (then instead of
// the effects summary; open the card for everything).
import { esc } from '../../utils/html.js';
import { settings, ctx } from '../../core/context.js';

const str = (v) => String(v ?? '').trim();

/** Does the row have a Description block (added, even if still empty)? */
export const hasDescription = (row) => typeof row?.description === 'string';

/** The Descriptions toggle is on (a setting: every sheet). */
export const showDescriptions = () => settings().showDescriptions === true;

/** A row's description as a line under its name ('' when it has none). */
export const descLine = (row, cls = 'gs-desc') => (str(row?.description) ? `<div class="${cls}">${esc(str(row.description))}</div>` : '');

/** A closed card's summary: the description while the toggle is on and the row has one, else `summary` (html). */
export const cardSummary = (row, summary) => (showDescriptions() && str(row?.description) ? `<i class="gs-descsum">${esc(str(row.description))}</i>` : summary);

/** The Description block of an open row (`list`: 'traits' | 'skills' | 'abilities'). */
export const descBlock = (list, row) => (hasDescription(row) ? `<div class="gs-rblock gs-rb-desc"><span>Description</span>
            <textarea class="text_pole gs-f gs-descf" data-list="${list}" data-field="description" rows="2" placeholder="Flavor text: how it looks and feels (shown, never sent to the AI)">${esc(row.description)}</textarea>
            <button class="menu_button gs-descdel" data-list="${list}" title="Remove the description">✕</button></div>` : '');

/** The [+] Description button (only while the row has none). */
export const descAddButton = (list, row) => (hasDescription(row) ? '' : `<button class="menu_button gs-descadd" data-list="${list}" title="Flavor text: shown under its name, never sent to the AI">+ Description</button>`);

/** The sheet's Descriptions toggle. */
export const descToggle = () => `<button type="button" class="menu_button gs-desctoggle${showDescriptions() ? ' on' : ''}" title="${showDescriptions() ? 'Descriptions shown: closed rows show their description instead of their effects (open a row for everything). Click to show effects.' : 'Show descriptions (flavor text) on closed rows instead of their effects'}"><i class="fa-solid fa-feather"></i> Descriptions ${showDescriptions() ? 'on' : 'off'}</button>`;

/** Wire [+] / ✕ Description and the toggle (delegated; once per host). */
export function bindDescriptions(host, data, draw) {
    const rowOf = (el) => data[$(el).data('list')]?.[Number($(el).closest('[data-i]').data('i'))];
    host.on('click.gs', '.gs-descadd', (e) => { e.preventDefault(); const r = rowOf(e.currentTarget); if (!r) return; r.description = ''; draw(); });
    host.on('click.gs', '.gs-descdel', (e) => { e.preventDefault(); const r = rowOf(e.currentTarget); if (!r) return; delete r.description; draw(); });
    host.on('click.gs', '.gs-desctoggle', (e) => {
        e.preventDefault();
        settings().showDescriptions = !showDescriptions();
        ctx().saveSettingsDebounced();
        draw();
    });
}
