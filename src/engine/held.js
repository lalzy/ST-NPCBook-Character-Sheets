// What a character holds (the Inventory tab's Worn & held side): one item in the primary hand and one in the off-hand.
// Weapons (items with an Attack block) and shields (items with a block Defense block) are held. A shield only blocks
// while it is held (Combat Mode: the block effect needs it in hand). An item takes 1 or 2 hands (its own `hands` field; not set = 1). A two-handed item in the primary hand fills both.
// Hand names and handedness come from the rules (rules.hands); nothing about them is enforced here: it is a record
// that Combat Mode reads (what is ready to use, what has to be readied first).
import { rules, equipFlag } from '../rules/ruleset.js';
import { isCarried, itemBlocks, equipFlagOn } from './items.js';
import { isSlotted } from './worn.js';

const str = (v) => String(v ?? '').trim();

const hasWildWildWest = (sheet) => Array.isArray(sheet?.traits) && sheet.traits.some(t => /wild-wild-west/i.test(String(t?.effects || '')) || /^wild wild west$/i.test(str(t?.name)));
const isCrossbow = (e) => /crossbow/i.test(str(e?.name)) || itemBlocks(e).some(b => b.type === 'attack' && str(b.skill).toLowerCase() === 'crossbows');

/** How many hands an item takes: 2, else 1 (also when not set). Wild Wild West makes crossbows 1-handed. */
export const itemHands = (e, sheet = null) => (Number(e?.hands) === 2 && !(hasWildWildWest(sheet) && isCrossbow(e)) ? 2 : 1);

/** Is it a weapon (an item with an Attack block, melee or ranged)? Weapons and shields are held in the hands. */
export const isWeapon = (e) => itemBlocks(e).some(b => b.type === 'attack');

/** Is it a shield (an item with a block Defense block)? Shields are held, and block only while held. */
export const isShield = (e) => itemBlocks(e).some(b => b.type === 'defense' && b.kind === 'block');

/** Can it be held in a hand: a weapon, a shield, or a musical instrument (lute, flute). */
export const isHoldable = (e) => isWeapon(e) || isShield(e) || str(e?.category).toLowerCase() === 'instrument' || /\binstrument\b/i.test(String(e?.effects || ''));

/** Carried weapons and shields that can be held: [{ name, hands }] (first of each name). Other items are never held. */
export function holdable(sheet) {
    const seen = new Set();
    const out = [];
    for (const e of Array.isArray(sheet?.equipment) ? sheet.equipment : []) {
        const name = str(e?.name);
        if (!name || !isCarried(e) || !isHoldable(e) || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        out.push({ name, hands: itemHands(e, sheet) });
    }
    return out;
}

/**
 * What it holds now, checked against what it carries: { primary, off } (item names, '' = empty).
 * A two-handed item is only in the primary hand and fills the off-hand too (off = ''); an item no longer carried is dropped.
 */
export function heldOf(sheet) {
    const list = holdable(sheet);
    const find = (n) => list.find(x => x.name.toLowerCase() === str(n).toLowerCase()) || null;
    const H = sheet?.held && typeof sheet.held === 'object' ? sheet.held : {};
    let primary = find(H.primary);
    let off = find(H.off);
    if (off && off.hands === 2) off = null;
    if (primary && primary.hands === 2) off = null;
    // the same single item can't be in both hands (unless it is carried more than once: a pair of daggers)
    if (primary && off && primary.name === off.name && !twoOf(sheet, primary.name)) off = null;
    return { primary: primary?.name || '', off: off?.name || '', twoHanded: primary?.hands === 2 };
}

/** Is item `name` carried more than once (a pair of daggers: one in each hand)? */
export function twoOf(sheet, name) {
    const e = (Array.isArray(sheet?.equipment) ? sheet.equipment : []).find(x => str(x?.name).toLowerCase() === str(name).toLowerCase());
    return Number(e?.qty ?? 1) > 1;
}

/** The handedness entry the character has (rules.hands.handedness), or null. */
export function handednessOf(sheet) {
    const list = rules().hands.handedness;
    if (!list.length) return null;
    return list.find(h => h.name.toLowerCase() === str(sheet?.handedness).toLowerCase()) || list[0];
}

/** What its hands are called: { primary, off } (from its handedness when the rules have one, else rules.hands). */
export function handLabels(sheet) {
    const H = rules().hands;
    const h = handednessOf(sheet);
    return { primary: h?.primary || H.primary, off: h?.off || H.off };
}

/** Put items in its hands (names; '' empties a hand). Returns the sheet's new held state. */
export function setHeld(sheet, { primary, off } = {}) {
    const before = sheet.held && typeof sheet.held === 'object' ? sheet.held : {};
    sheet.held = { primary: str(primary ?? before.primary), off: str(off ?? before.off) };
    const h = heldOf(sheet);
    sheet.held = { primary: h.primary, off: h.off };
    // with the rules' equipFlag, what is taken in hand is out of the pack: its flag goes on
    if (equipFlag()) {
        const inHand = new Set([h.primary, h.off].filter(Boolean).map(n => n.toLowerCase()));
        for (const e of Array.isArray(sheet.equipment) ? sheet.equipment : []) if (inHand.has(str(e?.name).toLowerCase())) e.equipped = true;
    }
    return h;
}

/** Take item `name` out of its hands (both), e.g. when it is put away in the pack. Returns the new held state. */
export function letGo(sheet, name) {
    const n = str(name).toLowerCase();
    const h = heldOf(sheet);
    if (!n || (h.primary.toLowerCase() !== n && h.off.toLowerCase() !== n)) return h;
    return setHeld(sheet, { primary: h.primary.toLowerCase() === n ? '' : h.primary, off: h.off.toLowerCase() === n ? '' : h.off });
}

/**
 * Switch item `e`'s carry state (rules.equipFlag) on or off. Put away (off), it is also taken out of its hands.
 * Does nothing when the rules have no equipFlag. Returns true when it changed something.
 */
export function setEquipFlag(sheet, e, on) {
    if (!equipFlag() || !e) return false;
    e.equipped = !!on;
    if (!on) letGo(sheet, e.name);
    return true;
}

/**
 * Items put away by the rules' equipFlag (switched off: in the pack, not sheathed), not in hand: [names]. Combat Mode
 * reads it as `stowed` (readying one can cost more: its economy.costs.ready_stowed). [] when the rules have no equipFlag.
 */
export function stowedOf(sheet) {
    if (!equipFlag()) return [];
    const h = heldOf(sheet);
    const inHand = new Set([h.primary, h.off].filter(Boolean).map(n => n.toLowerCase()));
    const out = [];
    for (const e of Array.isArray(sheet?.equipment) ? sheet.equipment : []) {
        const name = str(e?.name);
        if (!name || !isCarried(e) || isSlotted(e) || equipFlagOn(e) || inHand.has(name.toLowerCase()) || out.includes(name)) continue;
        out.push(name);
    }
    return out;
}
