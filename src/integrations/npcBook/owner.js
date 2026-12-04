// Whose sheet a drawn sheet object is (who.key: 'user' or an NPC id), so requirements on the character's NPC Book card
// ("card: gender = female") can be checked where the sheet is edited. Set when a sheet is drawn (renderSheet) and for
// the New character window's draft; a copy ({ ...data }) has no owner, so callers pass the drawn object.
import { cardFieldsOf } from './register.js';

const owners = new WeakMap();

/** `data` is the sheet of `key`. */
export const setOwner = (data, key) => { if (data && typeof data === 'object' && key) owners.set(data, String(key)); };

/** The requirement vars for the sheet `data`: { card } (its character's card fields), or {} when unknown. */
export function cardVars(data) {
    const key = data && typeof data === 'object' ? owners.get(data) : null;
    const card = key ? cardFieldsOf(key) : null;
    return card ? { card } : {};
}

/** The requirement vars for the character `key` (Sheet API: a key, no drawn sheet). */
export function cardVarsOf(key) {
    const card = cardFieldsOf(key);
    return card ? { card } : {};
}
