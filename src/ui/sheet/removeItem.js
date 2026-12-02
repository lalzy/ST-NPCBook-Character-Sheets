// Removing an item from the inventory always asks first (the sheet's ✕, the Inventory tab's tiles and item view).
// The question is asked inline, right under what is being removed, never in a separate pop-up: NPC Book's scene card
// closes when a click lands outside it (or on Escape), which would throw away what was edited on it.
import { esc } from '../../utils/html.js';
import { removeItem } from './mutations.js';

/**
 * Ask "Remove X from the inventory?" inline, after `anchor`'s row (an item card, a tile, the item view). Resolves true
 * on yes. Without a DOM (tests) it resolves true.
 */
export function confirmRemoveItem(item, anchor) {
    const name = String(item?.name ?? '').trim() || 'this unnamed item';
    const qty = Number(item?.qty ?? 1);
    const $a = anchor && globalThis.$ ? $(anchor) : null;
    if (!$a || !$a.length) return Promise.resolve(true);
    const row = $a.closest('.gs-card, .gs-invtile, .gs-itemview, .gs-chead').first();
    const where = row.length ? row : $a;
    where.parent().find('> .gs-confirm').remove();
    return new Promise((resolve) => {
        const box = $(`<div class="gs-confirm" role="alertdialog" aria-label="Remove ${esc(name)}">
            <span>Remove <b>${esc(name)}</b>${qty > 1 ? ` (all ${esc(qty)})` : ''} from the inventory?</span>
            <button type="button" class="menu_button gs-confirm-yes"><i class="fa-solid fa-trash-can"></i> Remove</button>
            <button type="button" class="menu_button gs-confirm-no">Keep it</button></div>`);
        const done = (v) => (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); box.remove(); resolve(v); };
        box.on('click', '.gs-confirm-yes', done(true));
        box.on('click', '.gs-confirm-no', done(false));
        box.on('click', (e) => e.stopPropagation());
        box.on('keydown', (e) => { if (e.key === 'Escape') done(false)(e); });
        where.after(box);
        box.find('.gs-confirm-no').trigger('focus');
    });
}

/** Ask, then remove `item` from `data`. Resolves true when it was removed. */
export async function askRemoveItem(data, item, anchor) {
    if (!item || !Array.isArray(data?.equipment) || data.equipment.indexOf(item) < 0) return false;
    if (!(await confirmRemoveItem(item, anchor))) return false;
    return removeItem(data, item);
}
