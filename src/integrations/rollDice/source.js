// Registers the character-sheet source with Roll Dice.
import { EXT_ID } from '../../core/constants.js';
import { settings } from '../../core/context.js';
import { normalizeSheet, combatActions, totalDR, compute, role, sheetMacros, armorList, heldOf, holdable, handLabels, wornOf, armorSlots, stowedOf, currentEntry } from '../../engine/index.js';
import { rollDice } from './api.js';
import { rollablesFor } from './rollables.js';
import { userSheetData } from '../npcBook/register.js';

/** The sheet's reaction modifiers, one per group they apply to ("Attractive (everyone)" +2). */
export function modifiersFor(sheet) {
    const out = [];
    for (const r of Array.isArray(sheet.reactions) ? sheet.reactions : []) {
        const name = String(r?.name ?? '').trim();
        if (!name) continue;
        for (const g of Array.isArray(r.groups) ? r.groups : []) {
            const who = String(g?.who ?? '').trim();
            const mod = Math.trunc(Number(g?.mod) || 0);
            out.push({ group: 'Reaction modifiers', name: who ? `${name} (${who})` : name, mod, note: who ? `with ${who}` : '' });
        }
    }
    return out;
}

/** A sheet as a Roll Dice character (what Combat Mode builds a combatant from). */
export function entryFor(sheet, key, name, prefix, live = {}) {
    const c = compute(sheet);
    const h = heldOf(sheet);
    return {
        key, name, prefix, race: String(sheet?.race || ''), // its race (Combat Mode's stage 'summoned' reads it: Divinity's celestial patron)
        level: c.level ?? 0, // its level (Combat Mode's fight variables: {SELF_LEVEL}, {FOE_LEVEL_MAX}…)
        rollables: rollablesFor(sheet), combat: combatActions(sheet), dr: totalDR(sheet),
        modifiers: modifiersFor(sheet), // [{ group, name, mod, note }]: reaction modifiers the roll window can switch on
        armor: armorList(sheet), // [{ name, dr, covers }]: worn armor and where ("DR 4 covers torso"), for armor by hit location
        hp: c.values[role('health')] ?? null, hpName: role('health') || '', fp: c.values[role('stamina')] ?? null, move: c.move, speed: c.values[role('speed')] ?? null,
        ac: c.ac ?? null, // armor class, when the rules define one (passive defense)
        attrs: { ...c.attrVal }, // for resistance rolls
        resources: c.resources, // [{ name, max }]: what abilities spend (FP, mana, slots…)
        macros: sheetMacros(sheet), // [{ name, arg, args, from }]: effect macros in trait / item text, e.g. {{haste}}, {{immunity cold}}
        // the Equipment tab: what it holds now (item names), what its hands are called, and what it could hold
        held: { primary: h.primary, off: h.off }, hands: handLabels(sheet), holdable: holdable(sheet),
        // what the rules' equipFlag has put away (in the pack): Combat Mode's economy.costs.ready_stowed. [] without one
        stowed: stowedOf(sheet),
        // what is left after the last fight (Combat Mode starts the next one from it): { hp, resources: { name: n } }
        current: currentEntry(sheet),
        // the paperdoll's armor: { [slot key]: item name } and the rules' slots [{ key, label }]
        worn: wornOf(sheet), slots: armorSlots(),
        posture: live.posture || '', // its live posture in NPC Book's scene (Standing, Lying down…): Combat Mode starts a fight in it
    };
}

function getCharacters() {
    const api = window.NPCBook;
    if (!api || !settings().enabled) return [];
    const out = [];
    const scene = api.getScene();
    const me = userSheetData(); // this chat's copy of your sheet, else the persona's
    if (me && normalizeSheet(me).enabled) out.push(entryFor(normalizeSheet(me), 'user', `${scene.userName || 'You'} (you)`, '', { posture: api.getUser?.()?.posture }));
    for (const npc of scene.roster) {
        const sh = npc.instance?.ext?.[EXT_ID];
        if (sh && normalizeSheet(sh).enabled) out.push(entryFor(normalizeSheet(sh), npc.id, npc.name, `${npc.name}'s`, { posture: npc.instance?.posture }));
    }
    return out;
}

export function registerRollSource() {
    const rd = rollDice();
    if (!rd?.registerSource) return;
    rd.registerSource({ id: EXT_ID, label: 'Character sheet', getCharacters });
}

/** Register now if Roll Dice is already loaded, and again whenever it announces itself. */
export function initRollDice() {
    if (window.RollDice) registerRollSource();
    document.addEventListener('rolldice:ready', registerRollSource);
}
