// Inventory items built from blocks. An item is name, qty, weight, value, category (a free-text label only),
// equipped (only used when the rules define an equipFlag, or for armor worn on the paperdoll; see isEquipped), effect (story notes for the AI) and any number of blocks, each optional and repeatable:
//   attack    { type, label, roll: skill|fixed, skill (a sheet skill's name), attr (an attribute), level, damage, dmgType, use: melee|ranged, range, hits: roll|direct|auto, effects }
//             (use is set by how the attack was made: a melee or a ranged weapon; hits direct = rolled, but no defense)
//   defense   { type, kind: armor|block, value, slots, skill }
//   modifier  { type, amount, target, when: equipped|carried|always }
//   ability   { type, …the fields of an ability, roll: skill|fixed, level }
//   charges   { type, name, left, max }
//   consumes  { type, from: type|item|pool, ammo, item, pool, per }  (an ammo type such as arrow: the weapon shoots whichever
//             carried item of that type it is loaded with (loadedWith); one named item; or a resource pool such as FP / mana / HP)
// An item with an ammoType ("arrow") is ammo of that type: "Arrows" and "Fire arrows" are both type arrow. Its Modifier
// blocks and effects go on the shot it is loaded in, never on the one carrying it.
// Nothing here depends on a rule set: lists (attributes, skills, pools) come from the active rules.
// Items the LLM writes (category / damage / armor / skill text) are turned into blocks when the sheet is made (itemFromText).
import { rules, attrKeys, secondaryList, role, statLabel, defenseList, equipFlag } from '../rules/ruleset.js';
import { isSlotted } from './worn.js';
import { evalFormula } from '../rules/formula.js';
import { resourceNames } from './abilities.js';
import { num } from '../utils/number.js';

export const BLOCK_TYPES = ['attack', 'defense', 'modifier', 'ability', 'charges', 'consumes'];
export const DEFENSE_KINDS = ['armor', 'block'];
export const MOD_WHEN = ['equipped', 'carried', 'always'];
/** Fixed modifier targets; attributes, secondary stats and skills are added from the rules and the sheet. */
export const MOD_TARGETS_ITEM = ['item:attack', 'item:damage', 'item:both', 'item:armor', 'item:block'];
/** Modifier targets for the whole sheet: attacks, damage, total armor, and each of the rules' defenses (by key). */
export const modTargetsAll = () => ['attack', 'damage', 'armor', ...defenseList().map(d => d.key)];
/** Armor slot suggestions (free text; any rule set may use its own names). */

const lc = (s) => String(s ?? '').trim().toLowerCase();


export const NEW_BLOCK = {
    attack: () => ({ type: 'attack', label: '', roll: 'skill', skill: '', attr: '', level: '', damage: '', dmgType: '', use: 'melee', range: 0, hits: 'roll' }),
    defense: () => ({ type: 'defense', kind: 'armor', value: '', slots: '', skill: '' }),
    modifier: () => ({ type: 'modifier', amount: '', target: 'item:attack', when: 'equipped' }),
    ability: () => ({ type: 'ability', name: '', kind: '', roll: 'fixed', level: '', skill: '', use: 'ranged', aim: '', damage: '', dmgType: '', resist: '', dc: '', save: 'none', defendWith: '', castTime: 0, hits: 'roll', range: 0, cost: 0, resource: '', effect: '' }),
    charges: () => ({ type: 'charges', name: 'Charges', left: '', max: '' }),
    consumes: () => ({ type: 'consumes', from: 'type', ammo: '', item: '', pool: '', per: 1 }),
};

/** Does an item's category match one of `words` (whole words, case ignored)? An empty list matches any item. */
function categoryIs(e, list) {
    if (!list.length) return true;
    const cat = lc(e?.category);
    return list.some(w => cat.split(/[^a-z0-9]+/).includes(w) || cat === w);
}

/** Armor item by category: the rules' armorCategories, else categories with "armor" in them. */
function textArmorItem(e) {
    const list = rules().armorCategories;
    if (!list.length) return /armou?r/.test(lc(e?.category));
    return categoryIs(e, list);
}

const parseDR = (stat) => { const m = String(stat ?? '').match(/\b(?:DR|armou?r)\s*(\d+)/i); return m ? Number(m[1]) : 0; };

function textCovers(stat) {
    const m = /\bcovers?\s*:?\s*([^;.()\d]+)/i.exec(String(stat ?? ''));
    if (!m) return [];
    return m[1].split(/\s*(?:,|\/|&|\band\b)\s*/i).map(x => x.trim().toLowerCase()).filter(Boolean);
}

/** Categories that mean a ranged weapon (a label the LLM writes: "ranged weapon", "bow", "firearm"…). */

const hasDice = (stat) => /^\s*(?:sw|swing|thr|thrust|\d+d\d*|[+-]?\d+(?!\s*(?:d|%)))/i.test(String(stat ?? '')) && !/^\s*(?:DR|armou?r|DB|AC)\b/i.test(String(stat ?? ''));

/** Blocks for an item described by text (category, stat and skill), as the LLM writes it. */
export function blocksFromText(e) {
    const out = [];
    const cat = String(e?.category || '');
    const stat = String(e?.stat || '');
    const useSaid = lc(e?.use ?? e?.delivery);
    const dmgType = lc(e?.damageType ?? e?.damage_type ?? e?.dmgType);
    const range = num(e?.range, 0) > 0 ? num(e.range) : 0;
    const reach = num(e?.reach, 0) > 0 ? num(e.reach) : 0;
    const ammo = String(e?.ammo ?? '').trim();
    // how it attacks: what the LLM said ("use"), else ranged when it has a range or ammo, or its category is "ranged"
    const use = ['melee', 'ranged'].includes(useSaid) ? useSaid
        : (range || ammo || /\branged\b/i.test(cat)) ? 'ranged' : 'melee';
    const direct = useSaid === 'direct';
    const weapon = String(e?.name || '').trim() && (/weapon|shield|ranged|melee/i.test(cat) || ['melee', 'ranged'].includes(useSaid) || range > 0 || !!ammo);
    const shield = /shield/i.test(cat);
    if (weapon) {
        if (!shield || hasDice(stat)) {
            out.push({ ...NEW_BLOCK.attack(), skill: String(e.skill || ''), damage: stat, dmgType, use, range: use === 'melee' ? reach : range, ...(direct ? { hits: 'direct' } : {}) });
            if (ammo) out.push({ ...NEW_BLOCK.consumes(), from: 'item', item: ammo, per: Math.max(1, num(e.ammoPer ?? e.ammo_per, 1)) });
        }
        if (shield) out.push({ ...NEW_BLOCK.defense(), kind: 'block', value: '', skill: String(e.skill || '') });
    }
    if (textArmorItem(e) && parseDR(stat) > 0) out.push({ ...NEW_BLOCK.defense(), kind: 'armor', value: parseDR(stat), slots: textCovers(stat).join(', ') });
    for (const g of rules().gearBonuses || []) {
        if (!categoryIs(e, g.categories)) continue;
        const rx = new RegExp(`(?:^|[^A-Za-z0-9])${g.word.replace(/[-]/g, '\\-')}\\s*:?\\s*([+-]?\\s*\\d+(?:\\.\\d+)?)(?![A-Za-z0-9])`, 'i');
        const m = rx.exec(stat);
        if (!m) continue;
        const n = Number(m[1].replace(/\s+/g, ''));
        for (const k of g.adds) out.push({ ...NEW_BLOCK.modifier(), amount: n, target: k, when: 'carried' });
    }
    return out;
}

/**
 * An item with blocks from one described by text ({ name, category, stat, skill, … }). Macros in the stat text move to
 * the story notes, so they still apply. stat and skill are not kept.
 */
export function itemFromText(e) {
    const { stat = '', skill, use, range, reach, ammo, ammoPer, ammo_per, delivery, damageType, damage_type, dmgType, ...item } = e || {};
    item.blocks = blocksFromText(e);
    const macros = String(stat).match(/\{\{[^}]*\}\}/g);
    if (macros) {
        item.effect = `${String(item.effect || '').trim()} ${macros.join(' ')}`.trim();
        for (const b of item.blocks) if (b.type === 'attack') b.damage = String(b.damage || '').replace(/\{\{[^}]*\}\}/g, '').trim();
    }
    return item;
}

/** An item's blocks. */
export const itemBlocks = (e) => (Array.isArray(e?.blocks) ? e.blocks.filter(b => b && BLOCK_TYPES.includes(b.type)) : []);

/** Carried: qty above 0. */
export const isCarried = (e) => num(e?.qty, 1) > 0;

/**
 * The item's own carry state (rules.equipFlag), when the rules define one: true = on (e.g. sheathed, at hand),
 * false = off (e.g. in the pack). An item with none stored has the rules' default. Without an equipFlag: true.
 */
export function equipFlagOn(e) {
    const f = equipFlag();
    if (!f) return true;
    return e?.equipped === true ? true : e?.equipped === false ? false : f.default !== 'off';
}

/**
 * In use: its "in use" modifiers, armor, block defenses and abilities count. A carried item is in use, except:
 * armor that goes in the rules' armor slots is in use only while worn (the paperdoll keeps `equipped` in step), and,
 * when the rules define an equipFlag, an item switched off there (in the pack) is not. With no equipFlag there is no
 * per-item switch: a stored `equipped: false` is ignored.
 */
export const isEquipped = (e) => isCarried(e) && (isSlotted(e) ? e?.equipped !== false : equipFlagOn(e));

/** Is a modifier active for its item right now? */
export const modActive = (e, b) => (b.when === 'always' ? true : b.when === 'carried' ? isCarried(e) : isEquipped(e));

/** Every active modifier on the sheet: [{ item index, target, amount }]. */
export function activeMods(equipment) {
    const out = [];
    (equipment || []).forEach((e, i) => {
        // ammo's modifiers go on the shot it is loaded in (ammoBonus), never on the one carrying it
        if (isAmmo(e)) return;
        for (const b of itemBlocks(e)) if (b.type === 'modifier' && modActive(e, b) && num(b.amount)) out.push({ i, target: String(b.target || ''), amount: num(b.amount) });
    });
    return out;
}

/** Sum of the active modifiers to `target` (optionally only from item `i`). */
export const modSum = (mods, target, i = null) => mods.filter(m => m.target === target && (i === null || m.i === i)).reduce((s, m) => s + m.amount, 0);

/** Modifier targets to offer: this item, defenses, then every attribute, secondary stat and skill of the rules / sheet. */
export function modTargets(skills = []) {
    return [
        ...MOD_TARGETS_ITEM,
        ...modTargetsAll(),
        ...attrKeys().map(k => `attr:${k}`),
        ...secondaryList().map(x => `sec:${x.key}`),
        ...[...new Set(skills.map(s => String(s.name || '').trim()).filter(Boolean))].map(n => `skill:${n}`),
    ];
}

/** Armor slots of a defense block: "torso, arms" → ['torso', 'arms']. */
export const slotList = (b) => String(b?.slots ?? '').split(/\s*(?:,|\/|&|\band\b)\s*/i).map(x => x.trim().toLowerCase()).filter(Boolean);

/** Singular form of one word ("arrows" → "arrow", "bolts" → "bolt"), for loose name matches. */
const single = (w) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/s$/, '') : w);
const words = (s) => lc(s).split(/[^a-z0-9]+/).filter(Boolean).map(single);

/**
 * Find an inventory item by name: the exact name first (case ignored), else the same words with plurals ignored
 * ("Arrow" finds "Arrows"), else an item whose name holds all of those words ("Arrows" finds "Bundle of arrows").
 */
export function findItem(equipment, name) {
    const list = (equipment || []).filter(e => lc(e.name));
    const want = lc(name);
    if (!want) return null;
    const exact = list.find(e => lc(e.name) === want);
    if (exact) return exact;
    const w = words(want);
    if (!w.length) return null;
    const key = w.join(' ');
    const same = list.find(e => words(e.name).join(' ') === key);
    if (same) return same;
    return list.find(e => { const ew = words(e.name); return w.every(x => ew.includes(x)); }) || null;
}

/** An item's ammo type ("arrow", "bolt"…), lower case; '' when it isn't ammo. */
export const ammoTypeOf = (e) => lc(e?.ammoType);

/** Is item `e` ammo (it has an ammo type)? Its modifiers and effects then go on the shot it is loaded in, never on the carrier. */
export const isAmmo = (e) => !!ammoTypeOf(e);

/** Ammo types known on this sheet (and in `more` items, e.g. the library): their first spelling, sorted. */
export function ammoTypes(equipment, more = []) {
    const seen = new Map();
    for (const e of [...(equipment || []), ...(more || [])]) { const t = String(e?.ammoType ?? '').trim(); if (t && !seen.has(lc(t))) seen.set(lc(t), t); }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** Carried inventory items of ammo type `type` (qty above 0): what a weapon that consumes that type can be loaded with. */
export const ammoItemsOf = (equipment, type) => (equipment || []).filter(e => lc(type) && ammoTypeOf(e) === lc(type) && String(e.name || '').trim() && num(e.qty, 1) > 0);

/** What ammo of type `type` weapon `e` is loaded with: its last pick (e.loadedWith[type]) while carried, else the first carried one. */
export function loadedAmmo(equipment, e, type) {
    const list = ammoItemsOf(equipment, type);
    const want = lc(e?.loadedWith?.[lc(type)]);
    return list.find(x => lc(x.name) === want) || list[0] || null;
}

/** Pick the ammo item weapon `e` loads for ammo type `type` (stored on the inventory entry; '' clears it). */
export function setLoadedWith(e, type, name) {
    if (!e || !lc(type)) return;
    const m = e.loadedWith && typeof e.loadedWith === 'object' ? { ...e.loadedWith } : {};
    if (String(name || '').trim()) m[lc(type)] = String(name).trim(); else delete m[lc(type)];
    if (Object.keys(m).length) e.loadedWith = m; else delete e.loadedWith;
}

/**
 * What one shot with ammo item `a` adds: { mod (to hit), dmg (damage) } from its Modifier blocks (this item's attack /
 * damage, or all attacks / damage). Its effects are sent with it too (see combat.js).
 */
export function ammoBonus(a) {
    let mod = 0, dmg = 0;
    for (const b of itemBlocks(a).filter(x => x.type === 'modifier' && num(x.amount))) {
        const t = String(b.target || '');
        if (['item:attack', 'item:both', 'attack'].includes(t)) mod += num(b.amount);
        if (['item:damage', 'item:both', 'damage'].includes(t)) dmg += num(b.amount);
    }
    return { mod, dmg };
}

/**
 * A Consumes ({ from: type | item | pool, ammo, item, pool, per }) as ammo: { item, per, left } or, for an ammo type,
 * { type, item (the loaded one, '' when none is carried), per, left, choices: [{ item, left }] }; null for a pool.
 */
export function consumesAmmo(equipment, weapon, x) {
    if (!x || x.from === 'pool') return null;
    const per = Math.max(0, num(x.per, 1));
    if (x.from === 'type') {
        const type = String(x.ammo || '').trim();
        if (!type) return null;
        const list = ammoItemsOf(equipment, type);
        const cur = loadedAmmo(equipment, weapon, type);
        return { type, item: cur ? String(cur.name).trim() : '', per, left: cur ? Math.max(0, num(cur.qty, 1)) : 0,
            choices: list.map(a => ({ item: String(a.name).trim(), left: Math.max(0, num(a.qty, 1)), ...ammoBonus(a) })) };
    }
    const item = String(x.item || '').trim();
    if (!item) return null;
    const src = findItem(equipment, item);
    return { item, per, left: src ? Math.max(0, num(src.qty, 1)) : 0 };
}

/** Ammo a weapon's Consumes blocks use: [{ item, per, left }] (left = that item's qty; 0 when it is missing), with type / choices for an ammo type. */
export function ammoOf(equipment, e) {
    return itemBlocks(e).filter(b => b.type === 'consumes').map(b => consumesAmmo(equipment, e, b)).filter(Boolean);
}

/** The ammo types weapon `e` shoots (its Consumes blocks and attack [+] Consumes set to a type), lower case, once each. */
export function ammoTypesUsed(e) {
    const out = [];
    for (const b of itemBlocks(e)) {
        const x = b.type === 'consumes' ? b : b.type === 'attack' ? b.consumes : null;
        const t = x && x.from === 'type' ? String(x.ammo || '').trim() : '';
        if (t && !out.some(y => lc(y) === lc(t))) out.push(t);
    }
    return out;
}

/** Resource pools an attack spends: [{ pool, per }] (Consumes blocks set to a pool, e.g. 2 FP per swing). */
export const poolCostsOf = (e) => itemBlocks(e).filter(b => b.type === 'consumes' && b.from === 'pool' && String(b.pool || '').trim())
    .map(b => ({ pool: String(b.pool).trim(), per: Math.max(0, num(b.per, 1)) }));

/** Pools a Consumes block can spend: the rules' resources, plus the health and stamina stats (by label). */
export function consumablePools() {
    const out = [...resourceNames()];
    for (const r of ['health', 'stamina']) { const k = role(r); if (k && !out.includes(statLabel(k))) out.push(statLabel(k)); }
    return out;
}

/**
 * Formulas in [brackets] inside a damage or level text, worked out from the character's values:
 * "1d8+[floor((Str-10)/2)]" with Str 14 → "1d8+2"; a negative result turns "+" into "-". Text without brackets is unchanged.
 */
export function expandFormulas(text, vars) {
    const s = String(text ?? '');
    if (!s.includes('[')) return s;
    const out = s.replace(/\[([^\]]*)\]/g, (m, f) => {
        const v = evalFormula(f, vars || {}, null);
        return v === null ? '0' : String(Math.floor(v));
    });
    return out.replace(/\+\s*-/g, '-').replace(/-\s*-/g, '+');
}

/** Charge pools of an item: [{ name, left, max }]. An empty left means unlimited (null). */
export function chargesOf(e) {
    return itemBlocks(e).filter(b => b.type === 'charges').map(b => ({
        name: String(b.name || '').trim() || 'Charges',
        left: String(b.left ?? '').trim() === '' ? null : Math.max(0, num(b.left)),
        max: String(b.max ?? '').trim() === '' ? null : Math.max(0, num(b.max)),
    }));
}

/** "charges:Charges" → the item's pool named so. */
export const chargePool = (e, resource) => {
    const m = /^charges:(.*)$/i.exec(String(resource || ''));
    if (!m) return null;
    return chargesOf(e).find(p => lc(p.name) === lc(m[1])) || null;
};

/** Spend one use of an item weapon (ammo) or item ability (charges) on the sheet itself. Returns true when anything changed. */
export function spendUse(sheet, i, block) {
    const e = sheet?.equipment?.[i];
    if (!e) return false;
    let changed = false;
    if (block?.type === 'attack') {
        // the attack's own charges (block: its index in e.blocks), unless they refill after each fight
        const own = Number.isInteger(block.index) && Array.isArray(e.blocks) ? e.blocks[block.index] : null;
        if (own?.charges && typeof own.charges === 'object' && num(own.charges.max, 0) > 0 && own.charges.recharge !== 'after-combat') {
            const max = Math.floor(num(own.charges.max, 0));
            const left = String(own.charges.left ?? '').trim() === '' ? max : num(own.charges.left, max);
            own.charges.left = Math.max(0, left - 1);
            changed = true;
        }
        // the ammo it shoots: the loaded item of an ammo type, else the named item
        const srcOf = (x) => (x.from === 'type' ? loadedAmmo(sheet.equipment, e, x.ammo) : x.from === 'pool' ? null : findItem(sheet.equipment, x.item));
        if (own?.consumes && typeof own.consumes === 'object') {
            const src = srcOf(own.consumes);
            if (src) { src.qty = Math.max(0, num(src.qty, 1) - Math.max(0, num(own.consumes.per, 1))); changed = true; }
            return changed;
        }
        for (const b of itemBlocks(e).filter(x => x.type === 'consumes')) {
            const src = srcOf(b);
            if (!src) continue;
            src.qty = Math.max(0, num(src.qty, 1) - Math.max(0, num(b.per, 1)));
            changed = true;
        }
    }
    if (block?.type === 'ability' && Array.isArray(e.blocks)) {
        const m = /^charges:(.*)$/i.exec(String(block.resource || ''));
        const pool = m ? e.blocks.find(b => b.type === 'charges' && lc(b.name || 'Charges') === lc(m[1])) : null;
        if (pool && String(pool.left ?? '').trim() !== '') {
            pool.left = Math.max(0, num(pool.left) - Math.max(0, num(block.cost)));
            changed = true;
        }
    }
    return changed;
}

/** Label of a modifier target for menus and XML. */
export function modTargetLabel(t, statLabel = (k) => k) {
    const fixed = {
        'item:attack': "this item's attack", 'item:damage': "this item's damage", 'item:both': "this item's attack and damage",
        'item:armor': "this item's armor", 'item:block': "this item's block",
        attack: 'all attacks', damage: 'all damage', armor: 'armor (total)',
    };
    if (fixed[t]) return fixed[t];
    const def = defenseList().find(d => d.key === t);
    if (def) return def.label;
    const m = /^(attr|sec|skill):(.*)$/.exec(String(t || ''));
    if (m) return m[1] === 'skill' ? `skill ${m[2]}` : statLabel(m[2]);
    return String(t || '');
}

/** Item names a weapon might use as ammo (every other named item). */
export const ammoCandidates = (equipment, self) => (equipment || []).filter(x => x !== self && String(x.name || '').trim()).map(x => String(x.name).trim());
