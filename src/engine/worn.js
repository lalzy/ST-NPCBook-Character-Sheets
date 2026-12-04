// What a character wears (the Inventory tab's paperdoll): one armor item per armor slot. The slots come from the rules
// (rules.armorSlots); the hands (held.js) are the paperdoll's other two slots.
// An armor item is an item with an armor Defense block; its blocks' `slots` ("torso, arms") say where it goes, by a
// slot's key or label. One with no slots (or "all") fits any slot. Worn in one of its slots, it fills all of them.
// With armor slots in the rules, an armor item that fits a slot counts (is equipped) only while it is worn.
import { rules } from '../rules/ruleset.js';
import { isCarried, itemBlocks, slotList } from './items.js';
import { forbiddenArmor } from './traits.js';

/** Is slot `key` closed to this sheet (a trait's `forbids`: "armor", "armor: Head")? */
export function slotForbidden(sheet, key) {
    const f = forbiddenArmor(sheet?.traits);
    return f.includes('*') || f.some(n => slotOf(n)?.key === key);
}

const str = (v) => String(v ?? '').trim();
const lc = (v) => str(v).toLowerCase();

/** The rules' armor slots: [{ key, label }]. */
export const armorSlots = () => rules().armorSlots || [];

/** The rule slot a slot name ("Torso", "torso") means, or null. */
export const slotOf = (name) => armorSlots().find(s => s.key === lc(name) || lc(s.label) === lc(name)) || null;

const armorBlocks = (e) => itemBlocks(e).filter(b => b.type === 'defense' && (b.kind || 'armor') === 'armor');

/** Is it armor (an item with an armor Defense block)? */
export const isArmor = (e) => armorBlocks(e).length > 0;

/** The rule slots an armor item goes in: [keys]; ['*'] = any one slot; [] = none (not armor, or only unknown slots). */
export function itemSlots(e) {
    if (!isArmor(e) || !armorSlots().length) return [];
    const names = armorBlocks(e).flatMap(b => slotList(b));
    if (!names.length || names.includes('all')) return ['*'];
    return [...new Set(names.map(n => slotOf(n)?.key).filter(Boolean))];
}

/** Does item e go in slot `key`? */
export const fits = (e, key) => { const s = itemSlots(e); return s.includes('*') || s.includes(key); };

/** Is this item put on through the paperdoll (armor that fits one of the rules' slots)? */
export const isSlotted = (e) => itemSlots(e).length > 0;

const carriedArmor = (sheet) => (Array.isArray(sheet?.equipment) ? sheet.equipment : []).filter(e => str(e?.name) && isCarried(e) && isSlotted(e));
const findItem = (sheet, name) => carriedArmor(sheet).find(e => lc(e.name) === lc(name)) || null;

/** Carried armor that fits slot `key`: [{ name, slots: [labels] }] (first of each name). */
export function wearable(sheet, key) {
    if (slotForbidden(sheet, key)) return [];
    const seen = new Set();
    const out = [];
    for (const e of carriedArmor(sheet)) {
        if (!fits(e, key) || seen.has(lc(e.name)) || itemSlots(e).filter(k => k !== '*').some(k => slotForbidden(sheet, k))) continue;
        seen.add(lc(e.name));
        const s = itemSlots(e);
        out.push({ name: str(e.name), slots: s.includes('*') ? [] : s.map(k => slotOf(k)?.label || k) });
    }
    return out;
}

/**
 * What is worn now: { [slot key]: item name } for every rule slot ('' = empty), checked against what it carries.
 * A sheet that never used the paperdoll starts from its equipped armor (each piece in its slots, first come first).
 */
export function wornOf(sheet) {
    const out = Object.fromEntries(armorSlots().map(s => [s.key, '']));
    const W = sheet?.worn && typeof sheet.worn === 'object' && !Array.isArray(sheet.worn) ? sheet.worn : null;
    if (W) {
        for (const s of armorSlots()) { const e = findItem(sheet, W[s.key]); if (e && fits(e, s.key)) out[s.key] = str(e.name); }
        return dropForbidden(sheet, out);
    }
    for (const e of carriedArmor(sheet)) {
        if (e.equipped === false) continue;
        const s = itemSlots(e);
        const keys = s.includes('*') ? [armorSlots().find(x => !out[x.key])?.key].filter(Boolean) : s;
        if (keys.length && keys.every(k => !out[k])) for (const k of keys) out[k] = str(e.name);
    }
    return dropForbidden(sheet, out);
}

/** Take off what a trait forbids: a piece in any forbidden slot comes off all its slots. */
function dropForbidden(sheet, out) {
    const off = new Set(Object.keys(out).filter(k => out[k] && slotForbidden(sheet, k)).map(k => lc(out[k])));
    for (const k of Object.keys(out)) if (off.has(lc(out[k]))) out[k] = '';
    return out;
}

/**
 * Put an item on in slot `key` ('' takes off what is there). It fills all its slots and takes off what was in them.
 * Armor items that go in slots are equipped exactly while worn. Returns the new worn state.
 */
export function setWorn(sheet, key, name) {
    if (!slotOf(key) && !armorSlots().some(s => s.key === key)) return wornOf(sheet);
    const k = slotOf(key)?.key ?? key;
    const w = wornOf(sheet);
    const off = (item) => { for (const s of Object.keys(w)) if (lc(w[s]) === lc(item)) w[s] = ''; };
    if (w[k]) off(w[k]);
    const e = str(name) ? findItem(sheet, name) : null;
    if (e && fits(e, k) && !(itemSlots(e).includes('*') ? [k] : itemSlots(e)).some(x => slotForbidden(sheet, x))) {
        const s = itemSlots(e);
        const keys = s.includes('*') ? [k] : s;
        for (const x of keys) if (w[x]) off(w[x]);
        for (const x of keys) w[x] = str(e.name);
    }
    sheet.worn = w;
    syncEquipped(sheet);
    return wornOf(sheet);
}

/** Armor that goes in slots is in use exactly while worn: its stored `equipped` follows the paperdoll. */
export function syncEquipped(sheet) {
    const w = wornOf(sheet);
    const on = new Set(Object.values(w).filter(Boolean).map(lc));
    for (const e of carriedArmor(sheet)) e.equipped = on.has(lc(e.name));
}
