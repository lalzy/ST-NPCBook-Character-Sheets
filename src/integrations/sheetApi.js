// window.NPCBookSheet: what other extensions (Combat Mode, Progression) may read and change on a scene character's sheet.
// key: 'user' (you) or an NPC id, as in the Roll Dice character entries this sheet sends.
// v1: getHeld, setHeld, setAttackCharges. v2.1: setCurrent, setItemQty, setItemCharges (Combat Mode, after a fight). v2.2: setLoadedWith. v2: getSheet, getComputed, getRules, getLibrary, canAcquire, getRequirements, applyChanges.
// (+ setAttr, setSkill, addTrait, addAbility), skillLevelFor, skillPointsFor, openCreator, and the npcbooksheet:changed event.
// v2.3: raceSheet (a new sheet of a race, for Combat Mode's Bestiary creatures) and extId (where a card keeps its sheet).
// v2.4: registerOverview / unregisterOverview (a section on the scene cards' Overview tab, which the sheet owns: Progression's).
// v2.5: the character's level (sheet `level`, computed `level`, applyChanges { level }): the sheet owns it, Progression raises it.
// v2.6: playmode(): Playmode is on (with Progression on): nothing new is made by hand; openCreator then resolves null.
// v2.7: canAcquire(key, kind, entry, vars, { patch }): checked against the sheet with `patch` (applyChanges' patch: a
// level-up's staged attributes, skills and picks) applied, nothing saved.
// v2.8: creatureSheet(build): a new sheet of a creature (a race plus a level, attributes, skills, traits, abilities,
// reactions, items and what it holds: Combat Mode's Bestiary entries).
// v2.9: formCharacter(key, race, { keepOwn }): keepOwn keeps the character's own traits, abilities and items and only
// changes its race (a lich risen from The Ritual). Hidden traits (hidden: true) send their macros marked hidden.
// v2 writes go to this chat's copy (an NPC's instance, your chat copy cloned from the persona's on first write), so a
// swipe or a deleted message rolls them back; library cards are never changed.
import { normalizeSheet, heldOf, holdable, handLabels, setHeld as putHeld, combatActions, compute, rules, secondaryList, skillsUsePoints, skillAttrs, resourceNames, relativeLevel, pointsForRelative, skillBaseLevel, canTake, applyPatch, parseRequires, pickableAbility, formSheet, setRace, raceSheet as newRaceSheet, creatureSheet as newCreatureSheet, isEarnable, wornOf, setWorn as putWorn, armorSlots, setCurrent as putCurrent, setLoadedWith as putLoadedWith } from '../engine/index.js';
import { sheetOfKey, storeSheetOfKey } from './npcBook/register.js';
import { cardVarsOf } from './npcBook/owner.js';
import { entryFor } from './rollDice/source.js';
import { playmode } from '../ui/sheet/viewOnly.js';
import { LIBRARY_KINDS, library, libraryEntry, libraryScopeId } from '../library/store.js';
import { createLibraryEntry } from '../ui/library.js';
import { librarySection } from '../ui/sheet/library.js';
import { EXT_ID } from '../core/constants.js';
import { registerOverview, unregisterOverview } from '../ui/sheet/overview.js';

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
        spellKinds: r.spellKinds, // the ability kinds that are spells ([] = no split): only these can be picked
        equipFlag: r.equipFlag, // the per-item carry state ({ label, on, off, default }), or null
        skillBase: r.skillBase,
        levels: r.levels, // { start } when the game has character levels (the sheet's `level`), else null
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
 * `opts.patch` (v2.7): checked as if that patch (see applyChanges) were applied: a level-up's staged changes.
 * No requirements: { allowed: true }.
 */
export function canAcquire(key, kind, entryOrName, vars = {}, opts = {}) {
    const f = sheetOfKey(key);
    if (!f?.data?.enabled) return { allowed: false, reason: 'No sheet' };
    const entry = typeof entryOrName === 'string' ? libraryEntry(kind, entryOrName) : entryOrName;
    if (!entry) return { allowed: false, reason: `"${entryOrName}" is not in the ${kind} library` };
    let sheet = f.data;
    if (opts?.patch && Object.keys(opts.patch).length) {
        const r = applyPatch(f.data, opts.patch, (k, name) => libraryEntry(k, name));
        if (r.ok) sheet = r.sheet;
    }
    // "card:" requirements read the character's NPC Book card
    return canTake(sheet, kind, entry, { ...cardVarsOf(key), ...vars });
}

/**
 * The requirements of a library entry (or a name in the library of `kind`), as blocks:
 * [{ type: 'attr', key, min } | { type: 'skill', name, min | null } | { type: 'trait' | 'ability', name } | { type: 'other', text }],
 * and whether a level-up may give it (`earnable`: false for a non-earnable trait, and for an ability that is not a spell when
 * the rules split spells). null when there is no such entry.
 */
export function getRequirements(kind, entryOrName) {
    const entry = typeof entryOrName === 'string' ? libraryEntry(kind, entryOrName) : entryOrName;
    if (!entry) return null;
    return { name: String(entry.name ?? ''), requires: parseRequires(entry.requires), earnable: kind === 'traits' ? isEarnable(entry) : kind !== 'abilities' || pickableAbility(entry) };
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

/**
 * A scene character (key: 'user' or an NPC id) as it is while transformed into race `race` (Combat Mode's
 * transformations): a Roll Dice character from formSheet (its attributes and skills; the race's traits, skills and
 * natural attacks; none of its own traits, abilities or items). `keepOwn`: it keeps all of its own rows and only its race
 * changes (a lich risen from The Ritual: setRace on a copy). Nothing is written. null without a sheet or that race.
 */
export function formCharacter(key, race, { keepOwn = false } = {}) {
    const f = sheetOfKey(key);
    if (!f) return null;
    if (keepOwn) {
        if (!libraryEntry('races', race)) return null;
        const g = normalizeSheet(copy(f.data));
        delete g.current;
        setRace(g, race, { keepSkills: true });
        return entryFor(g, key, '', '');
    }
    const form = formSheet(f.data, race);
    return form ? entryFor(form, key, '', '') : null;
}

/** A new sheet of race `race` (made and enabled: the race's rows, base attributes) to put on a card as card.ext[extId], or null. */
export const raceSheet = (race) => copy(newRaceSheet(race));

/** A new sheet of a creature (engine/creature.js: a race plus its build) to put on a card as card.ext[extId], or null. */
export const creatureSheet = (build) => copy(newCreatureSheet(build));

export function exposeSheetApi() {
    window.NPCBookSheet = {
        apiVersion: SHEET_API_VERSION,
        getHeld, setHeld, setAttackCharges, setCurrent, setItemQty, setItemCharges, setLoadedWith, getWorn, setWorn,
        getSheet, getComputed, getRules, getLibrary, canAcquire, getRequirements, skillLevelFor, skillPointsFor, skillBaseFor,
        applyChanges, setAttr, setSkill, addTrait, addAbility, openCreator, formCharacter, raceSheet, creatureSheet, extId: EXT_ID,
        registerOverview, unregisterOverview, playmode,
    };
    document.dispatchEvent(new CustomEvent('npcbooksheet:ready', { detail: window.NPCBookSheet }));
}
