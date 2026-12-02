// window.NPCBookSheet: what other extensions (Combat Mode, Progression) may read and change on a scene character's sheet.
// key: 'user' (you) or an NPC id, as in the Roll Dice character entries this sheet sends.
// v1: getHeld, setHeld, setAttackCharges. v2.1: setCurrent, setItemQty, setItemCharges (Combat Mode, after a fight). v2.2: setLoadedWith. v2: getSheet, getComputed, getRules, getLibrary, canAcquire, getRequirements, applyChanges
// (+ setAttr, setSkill, addTrait, addAbility), skillLevelFor, skillPointsFor, openCreator, and the npcbooksheet:changed event.
// v2 writes go to this chat's copy (an NPC's instance, your chat copy cloned from the persona's on first write), so a
// swipe or a deleted message rolls them back; library cards are never changed.
import { normalizeSheet, heldOf, holdable, handLabels, setHeld as putHeld, combatActions, compute, rules, secondaryList, skillsUsePoints, skillAttrs, resourceNames, relativeLevel, pointsForRelative, skillBaseLevel, canTake, applyPatch, parseRequires, isEarnable, wornOf, setWorn as putWorn, armorSlots, setCurrent as putCurrent, setLoadedWith as putLoadedWith } from '../engine/index.js';
import { sheetOfKey, storeSheetOfKey } from './npcBook/register.js';
import { LIBRARY_KINDS, library, libraryEntry, libraryScopeId } from '../library/store.js';
import { createLibraryEntry } from '../ui/library.js';
import { librarySection } from '../ui/sheet/library.js';

export const SHEET_API_VERSION = 2;

const copy = (o) => JSON.parse(JSON.stringify(o ?? null));

/** What a character holds now: { primary, off, twoHanded, labels: { primary, off }, items: [{ name, hands }] }, or null. */
export function getHeld(key) {
    const f = sheetOfKey(key);
    if (!f) return null;
    return { ...heldOf(f.data), labels: handLabels(f.data), items: holdable(f.data) };
}

/**
 * Put items in a character's hands ({ primary, off }: item names, '' = empty, left out = unchanged) and store it.
 * Returns the new held state, or null when the character has no sheet.
 */
export function setHeld(key, held = {}) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return null;
    const data = normalizeSheet(f.data);
    const h = putHeld(data, held);
    return storeSheetOfKey(f, data) ? h : null;
}

/**
 * Charges left on an item's attack after a fight (Combat Mode): `item` the item's name, `attack` the attack's name as
 * the sheet sends it ("Sword Thrust"), `left` the charges left. Stored on the item. Returns true when stored.
 */
export function setAttackCharges(key, item, attack, left) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return false;
    const data = normalizeSheet(f.data);
    const act = combatActions(data).find(a => a.group === 'Attack' && a.name === attack && a.item === item);
    const e = data.equipment.find(x => String(x.name || '').trim() === String(item || '').trim());
    const b = act && e && Array.isArray(e.blocks) ? e.blocks[act.blockIndex] : null;
    if (!b?.charges) return false;
    b.charges.left = Math.max(0, Math.floor(Number(left) || 0));
    return !!storeSheetOfKey(f, data);
}

/**
 * What is left after a fight: { [health key or resource name]: value } (Combat Mode, on End & send summary). Stored on
 * the sheet until it is restored; the next fight starts from it. Returns the stored values, or null.
 */
export function setCurrent(key, values = {}) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return null;
    const data = normalizeSheet(f.data);
    const out = putCurrent(data, values);
    return storeSheetOfKey(f, data) ? copy(out) : null;
}

/** An inventory item's quantity after a fight (ammo shot, potions drunk): 0 keeps the item at 0. Returns true when stored. */
export function setItemQty(key, item, qty) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return false;
    const data = normalizeSheet(f.data);
    const e = data.equipment.find(x => String(x.name || '').trim().toLowerCase() === String(item || '').trim().toLowerCase());
    if (!e) return false;
    e.qty = Math.max(0, Math.floor(Number(qty) || 0));
    return !!storeSheetOfKey(f, data);
}

/** Charges left in an item's Uses / charges block (`name`, default the first) after a fight. Returns true when stored. */
export function setItemCharges(key, item, name, left) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return false;
    const data = normalizeSheet(f.data);
    const e = data.equipment.find(x => String(x.name || '').trim().toLowerCase() === String(item || '').trim().toLowerCase());
    const blocks = (Array.isArray(e?.blocks) ? e.blocks : []).filter(b => b?.type === 'charges');
    const b = blocks.find(x => String(x.name || 'Charges').trim().toLowerCase() === String(name || '').trim().toLowerCase()) || (name ? null : blocks[0]);
    if (!b || String(b.left ?? '') === '') return false; // unlimited stays unlimited
    b.left = Math.max(0, Math.floor(Number(left) || 0));
    return !!storeSheetOfKey(f, data);
}

/**
 * What weapon `item` is loaded with for ammo type `type` (Combat Mode, after a fight: the ammo last loaded), so the
 * sheet's "Loaded with" list and the next fight start with it. Returns true when stored.
 */
export function setLoadedWith(key, item, type, ammo) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return false;
    const data = normalizeSheet(f.data);
    const e = data.equipment.find(x => String(x.name || '').trim().toLowerCase() === String(item || '').trim().toLowerCase());
    if (!e || !String(type || '').trim()) return false;
    putLoadedWith(e, type, ammo);
    return !!storeSheetOfKey(f, data);
}

/** What a character wears (the paperdoll): { slots: [{ key, label }], worn: { [slot key]: item name } }, or null. */
export function getWorn(key) {
    const f = sheetOfKey(key);
    return f ? { slots: copy(armorSlots()), worn: wornOf(f.data) } : null;
}

/** Put an armor item on in a slot ('' takes it off), as on the Inventory tab, and store it. Returns the new worn, or null. */
export function setWorn(key, slot, item) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return null;
    const data = normalizeSheet(f.data);
    const w = putWorn(data, slot, item);
    return storeSheetOfKey(f, data) ? w : null;
}

// ── v2: reads ──

/** A copy of the character's sheet as it is used now (normalized), or null when it has none / it is off. */
export function getSheet(key) {
    const f = sheetOfKey(key);
    return f?.data?.enabled ? copy(f.data) : null;
}

/** compute(sheet): attrs, values (secondary), bases, skills (level / points / diff), abilities, lift, defenses (self and passive), move, resources… */
export function getComputed(key) {
    const f = sheetOfKey(key);
    return f?.data?.enabled ? copy(compute(f.data)) : null;
}

/** The active rules template's structure (read-only copies). */
export function getRules() {
    const r = rules();
    return copy({
        templateId: libraryScopeId(),
        attributes: r.attributes.map(a => ({ key: a.key, label: a.label })),
        secondary: secondaryList().map(x => ({ key: x.key, label: x.label, step: x.step, roll: x.roll })),
        skillAttrs: skillAttrs(),
        skillsUsePoints: skillsUsePoints(),
        skillDifficulties: r.skillDifficulties,
        skillCosts: r.skillCosts,
        skillCostEach: r.skillCostEach,
        resourceNames: resourceNames(),
        hpRoll: r.hpRoll,
        attrBase: r.attrBase,
        abilityKinds: r.abilityKinds,
        equipFlag: r.equipFlag, // the per-item carry state ({ label, on, off, default }), or null
        skillBase: r.skillBase,
    });
}

/** Level above the attribute that `points` buy at difficulty `diff` (null below the first row). */
export const skillLevelFor = (diff, points) => relativeLevel(diff, points);
/** Fewest points that reach relative level `level` at difficulty `diff`. */
export const skillPointsFor = (diff, level) => pointsForRelative(diff, level);
/** The level a newly learned skill starts at (rules.skillBase; ATTR = attribute `attr` of `attrs`), or null. */
export const skillBaseFor = (attr, attrs = {}) => skillBaseLevel(attr, attrs);

/** Copies of the active rules template's library: 'skills' | 'traits' | 'abilities' | 'items' | 'reactions'. */
export function getLibrary(kind) {
    return LIBRARY_KINDS[kind] ? copy(library(kind)) : [];
}

/**
 * Can the character take this entry (a library entry, or a name in the library of `kind`)? Its `requires` are checked
 * against the sheet; a trait / ability it has already is refused. `vars`: extra formula names, e.g. { Level: 3 }.
 * No requirements: { allowed: true }.
 */
export function canAcquire(key, kind, entryOrName, vars = {}) {
    const f = sheetOfKey(key);
    if (!f?.data?.enabled) return { allowed: false, reason: 'No sheet' };
    const entry = typeof entryOrName === 'string' ? libraryEntry(kind, entryOrName) : entryOrName;
    if (!entry) return { allowed: false, reason: `"${entryOrName}" is not in the ${kind} library` };
    return canTake(f.data, kind, entry, vars);
}

/**
 * The requirements of a library entry (or a name in the library of `kind`), as blocks:
 * [{ type: 'attr', key, min } | { type: 'skill', name, min | null } | { type: 'trait' | 'ability', name } | { type: 'other', text }],
 * and whether a level-up may give it (`earnable`: false for a non-earnable trait). null when there is no such entry.
 */
export function getRequirements(kind, entryOrName) {
    const entry = typeof entryOrName === 'string' ? libraryEntry(kind, entryOrName) : entryOrName;
    if (!entry) return null;
    return { name: String(entry.name ?? ''), requires: parseRequires(entry.requires), earnable: kind !== 'traits' || isEarnable(entry) };
}

// ── v2: writes ──

/**
 * Apply a batch of changes in one save (see engine/advance.js applyPatch for the patch). All or nothing.
 * Returns { ok: true, sheet, computed } or { ok: false, error }.
 */
export function applyChanges(key, patch = {}) {
    const f = sheetOfKey(key, { chat: true });
    if (!f) return { ok: false, error: 'No sheet' };
    if (!f.data.enabled) return { ok: false, error: 'The sheet is off' };
    const r = applyPatch(f.data, patch, (kind, name) => libraryEntry(kind, name));
    if (!r.ok) return r;
    if (!storeSheetOfKey(f, r.sheet)) return { ok: false, error: key === 'user' ? 'No chat open' : 'Not stored' };
    return { ok: true, sheet: copy(r.sheet), computed: copy(compute(r.sheet)) };
}

export const setAttr = (key, attrKey, value) => applyChanges(key, { attrs: { [attrKey]: value }, mode: 'set' });
export const setSkill = (key, skill) => applyChanges(key, { skills: [skill] });
export const addTrait = (key, traitOrName) => applyChanges(key, { traits: { add: [traitOrName] } });
export const addAbility = (key, abilityOrName) => applyChanges(key, { abilities: { add: [abilityOrName] } });

/**
 * The sheet's own editor for a new library entry ('skills' | 'traits' | 'abilities' | 'items' | 'reactions'). Resolves with the saved
 * entry (a copy), or null when cancelled.
 */
export function openCreator(kind) {
    if (!LIBRARY_KINDS[kind]) return Promise.resolve(null);
    return createLibraryEntry(kind, librarySection(kind));
}

export function exposeSheetApi() {
    window.NPCBookSheet = {
        apiVersion: SHEET_API_VERSION,
        getHeld, setHeld, setAttackCharges, setCurrent, setItemQty, setItemCharges, setLoadedWith, getWorn, setWorn,
        getSheet, getComputed, getRules, getLibrary, canAcquire, getRequirements, skillLevelFor, skillPointsFor, skillBaseFor,
        applyChanges, setAttr, setSkill, addTrait, addAbility, openCreator,
    };
    document.dispatchEvent(new CustomEvent('npcbooksheet:ready', { detail: window.NPCBookSheet }));
}
