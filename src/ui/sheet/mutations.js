// Edits to the sheet draft (pure data, no DOM).
import { secondaryList, attrBase, defaultAttr, compute, rules, NEW_BLOCK, skillBaseLevel, equipFlag } from '../../engine/index.js';
import { isLibraryDraft } from '../library.js';
import { num } from '../../utils/number.js';

/** Set a secondary stat from the value typed in (stored as steps from its base). */
export function setSecFromValue(data, key, value) {
    const c = compute(data);
    const x = secondaryList().find(s => s.key === key);
    const step = x?.step || 1;
    data.sec[key] = Math.round((num(value) - num(c.bases[key])) / step);
}

/** Step an attribute or secondary stat by ±1. Returns the attribute's new value (for attrs). */
export function stepValue(data, cls, key, dir) {
    if (cls === 'attr') { data.attrs[key] = Math.max(1, num(data.attrs[key], attrBase()) + dir); return data.attrs[key]; }
    data.sec[key] = num(data.sec[key]) + dir;
    return undefined;
}

/**
 * Step skill i's level (or `points`) by ±1. A level never goes below the skill's baseline (rules skillBase: a newly
 * learned skill), points never below 0. Returns the new value.
 */
export function stepSkill(data, i, field, dir) {
    const sk = data.skills?.[i];
    if (!sk) return undefined;
    if (field === 'points') { sk.points = Math.max(0, num(sk.points) + dir); return sk.points; }
    const b = skillBaseOn(data, sk);
    const cur = String(sk.level ?? '').trim() === '' ? (b ?? 0) : num(sk.level);
    sk.level = b === null ? cur + dir : Math.max(b, cur + dir);
    return sk.level;
}

/** Can skill i step that way? (−: above its baseline / 0 points; +: always, the budget is checked apart) */
export function canStepSkill(data, i, field, dir) {
    const sk = data.skills?.[i];
    if (!sk) return false;
    if (dir > 0) return true;
    if (field === 'points') return num(sk.points) > 0;
    const b = skillBaseOn(data, sk);
    return b === null || String(sk.level ?? '').trim() === '' ? b === null : num(sk.level) > b;
}

const NUMERIC_FIELDS = ['qty', 'weight', 'value', 'range', 'cost', 'mod', 'duration', 'castTime'];

export function setListField(data, list, i, field, raw) {
    if (list === 'skills' && (field === 'level' || field === 'points')) {
        data[list][i][field] = String(raw).trim() === '' ? '' : num(raw);
        // a race's skill never goes below its baseline (empty = the baseline)
        const sk = data[list][i];
        const b = field === 'level' && String(sk.race ?? '').trim() ? skillBaseOn(data, sk) : null;
        if (b !== null && (sk.level === '' || sk.level < b)) sk.level = b;
        return;
    }
    // a skill still at its baseline follows its attribute: Brawling at Vigor x 5 moved to Acuity is at Acuity x 5
    if (list === 'skills' && field === 'attr') {
        const sk = data.skills[i];
        const was = skillBaseOn(data, sk);
        sk.attr = raw;
        if (was !== null && Number(sk.level) === was && String(sk.level).trim() !== '') sk.level = skillBaseOn(data, sk) ?? sk.level;
        return;
    }
    data[list][i][field] = NUMERIC_FIELDS.includes(field) ? num(raw) : raw;
}

const NEW_ROW = {
    traits: () => ({ name: '', effect: '', kind: '', stats: '', effects: '' }),
    skills: () => ({ name: '', attr: defaultAttr(), level: '', points: '', diff: rules().skillDifficulties[0]?.name || '', effect: '', stats: '', effects: '' }),
    // no carry state: an item has one only when the rules define an equipFlag (addItem sets the rules' default)
    equipment: () => ({ name: '', qty: 1, weight: 0, value: 0, category: '', effect: '', blocks: [] }),
    abilities: () => ({ name: '', kind: '', use: '', aim: '', skill: '', damage: '', resist: '', dc: '', save: 'none', defendWith: '', castTime: 0, hits: 'roll', range: 0, cost: 0, resource: '', effect: '' }),
    reactions: () => ({ name: '', groups: [{ who: 'everyone', mod: 1 }] }),
};

export function addRow(data, list, sign) {
    if (!NEW_ROW[list]) return;
    const row = NEW_ROW[list](sign);
    data[list].push(row);
    if (list === 'skills') startSkillAtBase(data, row);
}

/** This sheet's baseline level for a skill (rules.skillBase with its attribute), or null. */
export function skillBaseOn(data, sk) {
    try { return skillBaseLevel(sk?.attr || defaultAttr(), compute(data).attrVal); } catch { return null; }
}

/** A skill just put on a sheet with no level starts at the baseline (not on a library entry: no character). */
export function startSkillAtBase(data, sk) {
    if (!sk || isLibraryDraft(data) || String(sk.level ?? '').trim() !== '' || String(sk.points ?? '').trim() !== '') return;
    const b = skillBaseOn(data, sk);
    if (b !== null) sk.level = b;
}

export function removeRow(data, list, i) {
    if (list === 'equipment') { removeItem(data, data.equipment?.[i]); return; }
    data[list].splice(i, 1);
}

/**
 * Take item `item` (the row object) off the sheet. When no other item of its name is left, it is also taken out of
 * the hands and the armor slots, so a new item of that name doesn't start held or worn. Returns true when removed.
 */
export function removeItem(data, item) {
    const list = Array.isArray(data?.equipment) ? data.equipment : null;
    const i = list && item ? list.indexOf(item) : -1;
    if (i < 0) return false;
    list.splice(i, 1);
    const n = String(item.name ?? '').trim().toLowerCase();
    if (!n || list.some(e => String(e?.name ?? '').trim().toLowerCase() === n)) return true;
    const gone = (v) => String(v ?? '').trim().toLowerCase() === n;
    if (data.held && typeof data.held === 'object') for (const k of ['primary', 'off']) if (gone(data.held[k])) data.held[k] = '';
    if (data.worn && typeof data.worn === 'object' && !Array.isArray(data.worn)) for (const k of Object.keys(data.worn)) if (gone(data.worn[k])) data.worn[k] = '';
    return true;
}

const BLOCK_NUMERIC = ['range', 'cost', 'mod', 'duration', 'castTime', 'per'];

/** Add an item from a preset (empty blocks only). Returns the new item. */
export function addItem(data, preset) {
    const e = NEW_ROW.equipment();
    const flag = equipFlag();
    if (flag) e.equipped = flag.default !== 'off';
    if (preset) {
        e.category = preset.category || '';
        if (preset.qty) e.qty = preset.qty;
        if (preset.effect) e.effect = preset.effect;
        if (preset.hands) e.hands = preset.hands;
        e.blocks = (preset.blocks || []).filter(b => NEW_BLOCK[b.type]).map(b => ({ ...NEW_BLOCK[b.type](), ...JSON.parse(JSON.stringify(b)) }));
    }
    data.equipment.push(e);
    return e;
}

/** Add a block of `type` to item i. */
export function addBlock(data, i, type, use = '') {
    const e = data.equipment[i];
    if (!e || !NEW_BLOCK[type]) return;
    if (!Array.isArray(e.blocks)) e.blocks = [];
    e.blocks.push({ ...NEW_BLOCK[type](), ...(type === 'attack' && ['melee', 'ranged'].includes(use) ? { use } : {}) });
}

export function removeBlock(data, i, bi) {
    const e = data.equipment[i];
    if (Array.isArray(e?.blocks)) e.blocks.splice(bi, 1);
}

export function setBlockField(data, i, bi, field, raw) {
    const b = data.equipment[i]?.blocks?.[bi];
    if (b) b[field] = BLOCK_NUMERIC.includes(field) ? num(raw) : raw;
}

export function addGroup(reaction) {
    reaction.groups = reaction.groups || [];
    reaction.groups.push({ who: '', mod: 1 });
}

/** Roll the HP dice not rolled yet (rules hpRoll), or all of them again with `all`. */
export function rollHp(data, all = false) {
    const info = compute(data).hpRoll;
    if (!info) return;
    const { n, sides, add } = info.dice;
    const die = () => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return (a[0] % sides) + 1; };
    const rolls = Array.isArray(data.hpRolls) ? data.hpRolls.slice(0, info.count) : [];
    for (let i = 0; i < info.count; i++) {
        if (!all && Number.isFinite(Number(rolls[i])) && rolls[i] !== null) continue;
        let t = add;
        for (let k = 0; k < n; k++) t += die();
        rolls[i] = t;
    }
    data.hpRolls = rolls;
}
