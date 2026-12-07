// An item's Ability block names an abilities library entry; the item adds only how it pays for it ("Paid from" one of
// its charge pools, and the cost). Everything else (roll, aim, range, effects, notes) is the library entry's.
import { libraryEntry, libraryRow } from '../library/store.js';

/** The ability an item's Ability block uses: the library entry with the block's payment, or null (no such entry). */
export function itemAbilityRow(b) {
    const e = libraryEntry('abilities', String(b?.name ?? '').trim());
    if (!e) return null;
    const r = libraryRow('abilities', e);
    return { ...r, type: 'ability', ...(String(b.resource ?? '').trim() ? { resource: b.resource, cost: b.cost } : {}) };
}
