// The active rules config. It ships EMPTY: every table and formula is typed in by the user
// from their own rulebook (Extensions → NPC Book - Character Sheet → Rules). The engine only does generic math.
import { num } from '../utils/number.js';


/** Engine fallback for the attribute a blank sheet starts at, when the rules don't set one. */
export const FALLBACK_ATTR = 10;

export const EMPTY_RULES = Object.freeze({
    name: '',
    attributes: [],          // [{ key, label }]: the main stats, all named by the user
    attrBase: null,          // value a blank sheet starts at
    secondary: [],           // [{ key, label, base: "formula", step, roll: "roll name" }]
    basicLift: '',           // formula (vars: attributes and secondary keys)
    liftUnit: '',            // shown after the lift / carried weight, e.g. "lb" or "kg"
    damageTable: [],         // [{ at, thrust: "NdM", swing: "NdM" }] (row with the highest at ≤ the roles.damage attribute)
    encumbrance: [],         // [{ name, load (× lift), move (× Move), defense (modifier to the defenses marked encumbered) }]
    defenses: [],            // [{ key, label, from, formula, encumbered }]: the defenses of this game, all named by the user.
                             // from: self (one roll: vars attributes, secondary keys, lift, armor) · weapon (one per melee weapon
                             // and the unarmed skill: var skill) · shield (one per equipped item with a block-kind Defense block:
                             // var skill, plus that block's value) · passive (a fixed number attacks must reach, e.g. an armor
                             // class: vars as self). encumbered: the encumbrance level's defense modifier applies
    unskilled: '',           // formula for an untrained attack (vars: attributes, secondary keys)
    unarmedLevel: '',        // formula for unarmed attacks when no unarmed skill is on the sheet, or when it is higher than that skill
                             // ('' = the roles.defaultAttr attribute)
    armorCategories: [],     // equipment categories whose "armor N" counts toward armor, e.g. ["armor", "shield"] ([] = "armor" only)
    resources: [],           // [{ name, max: "formula" }]: what abilities spend (FP, mana, spell slots…). [] = the roles.stamina value
    levels: null,            // { start }: the game has character levels (the sheet keeps the level: the Overview shows it,
                             // formulas and requirements read it as Level). start = a new character's level. null = no levels
    hpRoll: { per: '', dice: '', first: '' }, // HP gained by dice: one roll of `dice` per point of `per` (a key such as a level);
                             // first: 'max' = the first roll is the most the dice can show. The sum is the formula variable HPRolls
    defenseTraits: [],       // [{ name, bonus }]: a trait with this name adds bonus to all defenses
    gearBonuses: [],         // [{ word, categories, adds }]: an item whose stat text has "<word> N" adds N to `adds`
                             // (defense keys); categories limits which items count ([] = any)
    skillCosts: [],          // [{ pts, level }]: points spent → level above the skill's attribute ([] = levels are typed in)
    skillCostEach: null,     // { pts, level }: past the last row, every `pts` more points add `level`
    skillDifficulties: [],   // [{ name, base }]: a skill's difficulty adds `base` to the level from points
    categorySkills: [],      // [{ category, skill }]: an item of that category without a skill field uses that skill
    unarmedSkills: [],       // [{ name, bonus: [{ over, perDie }] }]: over = skill − the roles.defaultAttr attribute
    unarmedAttacks: [],      // [{ name, levelMod, damage: "thr-1 type" }]
    woundMultipliers: {},    // { damageType: multiplier }
    defaultDamageType: '',
    sheetXml: { stats: [], level: '', cost: '' }, // what the LLM gets: stat lines [[{ tag, of }]], tag names (cost = an ability's use cost)
    roles: {},               // which of your keys does what: { damage, defaultAttr, health, stamina, speed, move }
    itemPresets: [],         // [{ name, category, qty, blocks: [{ type, …block fields }] }]: the "New item" buttons of this rule set
                             // (e.g. a melee weapon with swing + thrust attacks); damage / level fields may use formulas in [brackets]
    armorSlots: [],          // the Equipment tab's paperdoll slots for armor: ["Head", "Torso"…] or [{ key, label }]. An armor item's
                             // `slots` name them; [] = no paperdoll armor (armor is equipped on the Inventory)
    abilityKinds: [],        // the Kind choices of an ability ("spell", "prayer"…): picked from this list, never typed in
    spellKinds: [],          // the ability kinds that are spells (["spell"]): set, the sheet splits Spells from the other
                             // Abilities, and only spells can be picked (library, creation, level-up); the rest are earned
                             // (a trait's, a race's, given by the GM). [] = no split: every ability is one, and can be picked
    materialCosts: false,    // true: an ability's Cost may also use up inventory items ([+] Item: a material component)
    targetAnywhere: false,   // true: abilities offer [+] Can target anywhere (aimed at a spot, a number of yards away)
    reactionGroups: [],      // the groups a reaction modifier can name, offered on the sheet ("everyone", "same race"…)
    traitCategories: [],     // the sections traits are sorted into, in this order (a trait's `category` names one; feats in D&D:
                             // "Metamagic", "Racial"…). Lists of traits show a collapsible section each; [] = one plain list
    abilityCategories: [],   // the same for abilities (an ability's `category`; Core: the magic schools)
    attrReaction: '',        // formula (ATTR = an attribute's value): a reaction modifier from everyone each attribute gives by
                             // itself (Core: a very low one, 1 or 2, makes people react worse); '' = none
    creation: null,          // character creation (new-game mode): { pools: [{ key, label, start, refundMax? }], newSkillCost, skillStep,
                             // reactionStep, lockSecondary, exchanges: [{ from, to, cost, gain }] }. Pool keys: attributes, skills, traits,
                             // abilities, reaction. refundMax: at most this much of a pool is given back by spending below 0
                             // (e.g. a negative reaction modifier); unset = no limit. null = no starting budget (new-game mode checks nothing)
                             // reactionCost: { pool, cost, gain }: reaction modifiers are paid from `pool` instead of the reaction
                             // pool: a positive one (its groups' mods add up above 0) costs `cost`, a negative one gives `gain` back.
                             // maxNegativeReactions: the most negative reaction modifiers a new character can take (null = no limit)
    hands: { primary: '', off: '', handedness: [] }, // the Equipment tab's hands: names of the primary hand and the off-hand
                             // ('' = "Primary hand" / "Off-hand"); handedness: [{ name, primary, off }] = a choice per character
                             // (e.g. right- / left-handed) that names its hands. Labels only: nothing is enforced
    equipFlag: null,         // an optional carry state per item, for games where it matters where a carried item is (sheathed
                             // vs in the pack): { label, on, off, default: 'on' | 'off' }. null = no such state: every carried
                             // item counts and the inventory has no Equipped / Unequipped toggle
    hideAbilitiesOnSheet: false, // true: hide inline Spells & Abilities on the Sheet tab by default (accessed via Overview Spellbook/Abilities icons; optional in settings)
});

/** Structure-only starter: the common keys with no numbers or formulas. The user fills in the values. */
export const BLANK_TEMPLATE = {
    name: 'My table',
    attributes: [{ key: '', label: '' }],
    attrBase: null,
    secondary: [{ key: '', label: '', base: '', step: 1, roll: '' }],
    basicLift: '', liftUnit: '',
    damageTable: [{ at: null, thrust: '', swing: '' }],
    encumbrance: [{ name: '', load: null, move: null, defense: null }],
    defenses: [{ key: '', label: '', from: 'self', formula: '', encumbered: false }],
    unskilled: '', unarmedLevel: '', armorCategories: [], resources: [],
    hpRoll: { per: '', dice: '', first: '' },
    defenseTraits: [], gearBonuses: [], unarmedSkills: [], unarmedAttacks: [],
    skillCosts: [], skillCostEach: null, skillDifficulties: [], categorySkills: [],
    woundMultipliers: {}, defaultDamageType: '',
    sheetXml: { stats: [[{ tag: '', of: '' }]], level: '', cost: '' },
    roles: { damage: '', defaultAttr: '', health: '', stamina: '', speed: '', move: '' },
    itemPresets: [{ name: '', category: '', blocks: [{ type: 'attack', use: 'melee', damage: '' }] }],
    skillHint: '', skillExample: null, skillBase: '', skillRollBonus: '', attrReaction: '',
    armorSlots: [''],
    equipFlag: null,
    abilityKinds: [''],
    spellKinds: [''],
    materialCosts: false,
    targetAnywhere: false,
    reactionGroups: [''],
    traitCategories: [''],
    abilityCategories: [''],
    creation: { pools: [], newSkillCost: null, skillStep: null, reactionStep: null, negativeTraitGain: 0, maxNegativeTraits: null, reactionCost: null, maxNegativeReactions: null, lockSecondary: false, exchanges: [] },
};

const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** Where a defense comes from (see EMPTY_RULES.defenses). */
export const DEFENSE_FROM = ['self', 'weapon', 'shield', 'passive'];
const arr = (v) => (Array.isArray(v) ? v : []);
const str = (v) => String(v ?? '').trim();
const tagOr = (v) => (KEY_RE.test(str(v)) ? str(v) : '');
const ROLE_KEYS = ['damage', 'defaultAttr', 'health', 'stamina', 'speed', 'move'];
/** Block types an item preset may hold (see engine/items.js). */
const PRESET_BLOCKS = ['attack', 'defense', 'modifier', 'ability', 'charges', 'consumes'];
const plainObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
/** Item presets: kept as written (block fields are the sheet's own); entries without a name and unknown block types are dropped. */
const itemPresets = (v) => arr(v).filter(x => plainObj(x) && str(x.name)).map(x => ({
    name: str(x.name), category: str(x.category), ...(nOrNull(x.qty) !== null ? { qty: Number(x.qty) } : {}),
    ...([1, 2].includes(Number(x.hands)) ? { hands: Number(x.hands) } : {}),
    ...(str(x.effect) ? { effect: str(x.effect) } : {}),
    blocks: arr(x.blocks).filter(b => plainObj(b) && PRESET_BLOCKS.includes(str(b.type))).map(b => ({ ...JSON.parse(JSON.stringify(b)), type: str(b.type) })),
}));
const nOrNull = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** Validate and fill a rules object (from settings or an imported file). Unknown keys are dropped. */
/** Armor slots: names or { key, label } → [{ key (lowercase), label }], each key once. */
function armorSlotList(v) {
    const out = [];
    for (const x of Array.isArray(v) ? v : []) {
        const label = String((x && typeof x === 'object' ? x.label || x.key : x) ?? '').trim();
        const key = String((x && typeof x === 'object' ? x.key || x.label : x) ?? '').trim().toLowerCase();
        if (key && key !== 'all' && !out.some(s => s.key === key)) out.push({ key, label: label || key });
    }
    return out;
}

/** A list of names (kinds, restore types): trimmed, each once (case ignored), empty ones dropped. */
function wordList(v) {
    const out = [];
    for (const x of Array.isArray(v) ? v : []) { const w = str(x); if (w && !out.some(o => o.toLowerCase() === w.toLowerCase())) out.push(w); }
    return out;
}

/** The pool keys a creation budget can use, in display order. */
export const CREATION_POOLS = ['attributes', 'skills', 'traits', 'abilities', 'reaction'];
export const CREATION_POOL_LABEL = { attributes: 'Attribute points', skills: 'Skill points', traits: 'Traits', abilities: 'Abilities', reaction: 'Reaction modifier' };

const finite = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

/** A creation `reactionCost` ({ pool, cost, gain }) naming one of `keys`, else null. */
function reactionCostOf(o, keys) {
    if (!o || typeof o !== 'object' || !keys.includes(str(o.pool)) || str(o.pool) === 'reaction') return null;
    return { pool: str(o.pool), cost: finite(o.cost) ? Math.max(0, Number(o.cost)) : 0, gain: finite(o.gain) ? Math.max(0, Number(o.gain)) : 0 };
}

/** Normalize a rules `creation` value: null when it has no pools. */
export function normalizeCreation(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    const pools = [];
    for (const p of Array.isArray(o.pools) ? o.pools : []) {
        const key = str(p?.key);
        if (!CREATION_POOLS.includes(key) || pools.some(x => x.key === key)) continue;
        pools.push({ key, label: str(p.label) || CREATION_POOL_LABEL[key], start: finite(p.start) ? Number(p.start) : 0, ...(finite(p.refundMax) && Number(p.refundMax) >= 0 ? { refundMax: Number(p.refundMax) } : {}) });
    }
    if (!pools.length) return null;
    const keys = pools.map(p => p.key);
    const exchanges = (Array.isArray(o.exchanges) ? o.exchanges : [])
        .map(x => ({ from: str(x?.from), to: str(x?.to), cost: Number(x?.cost), gain: Number(x?.gain) }))
        .filter(x => keys.includes(x.from) && keys.includes(x.to) && x.from !== x.to && x.cost > 0 && x.gain > 0);
    return {
        pools,
        newSkillCost: finite(o.newSkillCost) ? Math.max(0, Number(o.newSkillCost)) : 1,
        skillStep: finite(o.skillStep) && Number(o.skillStep) > 0 ? Number(o.skillStep) : 1,
        reactionStep: finite(o.reactionStep) && Number(o.reactionStep) > 0 ? Number(o.reactionStep) : 1,
        // trait points a negative trait gives back (a flaw pays for a positive trait, or is exchanged)
        negativeTraitGain: finite(o.negativeTraitGain) ? Math.max(0, Number(o.negativeTraitGain)) : 0,
        // the most negative traits (flaws) a new character can take; null = no limit
        maxNegativeTraits: finite(o.maxNegativeTraits) && Number(o.maxNegativeTraits) >= 0 ? Math.floor(Number(o.maxNegativeTraits)) : null,
        // reaction modifiers paid from another pool, per modifier (Core: 5 skill points each way); null = the reaction pool
        reactionCost: reactionCostOf(o.reactionCost, keys),
        // the most negative reaction modifiers a new character can take; null = no limit
        maxNegativeReactions: finite(o.maxNegativeReactions) && Number(o.maxNegativeReactions) >= 0 ? Math.floor(Number(o.maxNegativeReactions)) : null,
        lockSecondary: o.lockSecondary === true,
        exchanges,
    };
}

/**
 * The optional per-item carry state (rules.equipFlag): null when the rules don't define one. `true` = the plain
 * Equipped / Unequipped toggle. An object names it: { label: the inventory field, on / off: what the two states are
 * called ("Sheathed" / "In the pack"), default: the state of an item that has none stored ('on' unless 'off') }.
 */
function equipFlagOf(v) {
    if (v === true) v = {};
    if (!plainObj(v)) return null;
    const label = str(v.label) || str(v.on) || 'Equipped';
    return { label, on: str(v.on) || label, off: str(v.off) || `Not ${label.toLowerCase()}`, default: str(v.default).toLowerCase() === 'off' ? 'off' : 'on' };
}

export function normalizeRules(r) {
    const o = r && typeof r === 'object' ? r : {};
    const seen = new Set();
    const attributes = arr(o.attributes).filter(x => KEY_RE.test(str(x?.key)) && !seen.has(str(x.key)) && seen.add(str(x.key)))
        .map(x => ({ key: str(x.key), label: str(x.label) || str(x.key) }));
    const ATTRS = attributes.map(x => x.key);
    const roles = {};
    for (const k of ROLE_KEYS) roles[k] = tagOr(o.roles?.[k]);
    const wound = {};
    for (const [k, v] of Object.entries(o.woundMultipliers || {})) { const m = nOrNull(v); if (str(k) && m !== null) wound[str(k).toLowerCase()] = m; }
    const defenses = [];
    for (const x of arr(o.defenses)) {
        const key = str(x?.key) || str(x?.label).toLowerCase();
        if (!KEY_RE.test(key) || defenses.some(d => d.key === key) || ATTRS.includes(key)) continue;
        defenses.push({ key, label: str(x.label) || key, from: DEFENSE_FROM.includes(str(x.from)) ? str(x.from) : 'self', formula: str(x.formula), encumbered: x.encumbered === true });
    }
    return {
        name: str(o.name),
        attributes,
        attrBase: nOrNull(o.attrBase),
        secondary: arr(o.secondary).filter(x => KEY_RE.test(str(x?.key)) && !ATTRS.includes(str(x.key)))
            .map(x => ({ key: str(x.key), label: str(x.label) || str(x.key), base: str(x.base), step: num(x.step, 1) || 1, roll: str(x.roll) })),
        basicLift: str(o.basicLift),
        liftUnit: str(o.liftUnit),
        damageTable: arr(o.damageTable).filter(x => nOrNull(x?.at ?? x?.st) !== null && (str(x.thrust) || str(x.swing)))
            .map(x => ({ at: Number(x.at ?? x.st), thrust: str(x.thrust), swing: str(x.swing) })).sort((a, b) => a.at - b.at),
        encumbrance: arr(o.encumbrance).filter(x => str(x?.name) && nOrNull(x.load) !== null)
            .map(x => ({ name: str(x.name), load: Number(x.load), move: num(x.move, 1), defense: num(x.defense) })).sort((a, b) => a.load - b.load),
        defenses,
        unskilled: str(o.unskilled),
        unarmedLevel: str(o.unarmedLevel),
        armorCategories: arr(o.armorCategories).map(x => str(x).toLowerCase()).filter(Boolean),
        resources: arr(o.resources).filter(x => str(x?.name)).map(x => ({ name: str(x.name), max: str(x.max) })),
        levels: plainObj(o.levels) ? { start: Math.max(0, Math.floor(num(o.levels.start, 1))) } : null,
        hpRoll: { per: tagOr(o.hpRoll?.per), dice: str(o.hpRoll?.dice), first: str(o.hpRoll?.first) === 'max' ? 'max' : '' },
        defenseTraits: arr(o.defenseTraits).filter(x => str(x?.name)).map(x => ({ name: str(x.name), bonus: num(x.bonus) })),
        gearBonuses: arr(o.gearBonuses).filter(x => /^[A-Za-z][A-Za-z0-9_-]*$/.test(str(x?.word)))
            .map(x => ({ word: str(x.word), categories: arr(x.categories).map(c => str(c).toLowerCase()).filter(Boolean), adds: arr(x.adds).map(a => str(a)).filter(a => defenses.some(d => d.key === a)) }))
            .filter(x => x.adds.length),
        skillCosts: arr(o.skillCosts).filter(x => nOrNull(x?.pts) !== null && nOrNull(x?.level) !== null)
            .map(x => ({ pts: Number(x.pts), level: Number(x.level) })).sort((a, b) => a.pts - b.pts),
        skillCostEach: nOrNull(o.skillCostEach?.pts) > 0 && nOrNull(o.skillCostEach?.level) !== null ? { pts: Number(o.skillCostEach.pts), level: Number(o.skillCostEach.level) } : null,
        skillDifficulties: arr(o.skillDifficulties).filter(x => str(x?.name)).map(x => ({ name: str(x.name), base: num(x.base) })),
        categorySkills: arr(o.categorySkills).filter(x => str(x?.category) && str(x?.skill)).map(x => ({ category: str(x.category).toLowerCase(), skill: str(x.skill) })),
        unarmedSkills: arr(o.unarmedSkills).filter(x => str(x?.name))
            .map(x => ({ name: str(x.name), bonus: arr(x.bonus).map(b => ({ over: num(b?.over), perDie: num(b?.perDie) })).sort((a, b) => b.over - a.over) })),
        unarmedAttacks: arr(o.unarmedAttacks).filter(x => str(x?.name)).map(x => ({ name: str(x.name), levelMod: num(x.levelMod), damage: str(x.damage) })),
        woundMultipliers: wound,
        defaultDamageType: str(o.defaultDamageType).toLowerCase(),
        sheetXml: {
            stats: arr(o.sheetXml?.stats).map(line => arr(line).filter(e => KEY_RE.test(str(e?.tag)) && str(e.of)).map(e => ({ tag: str(e.tag), of: str(e.of) }))).filter(l => l.length),
            level: tagOr(o.sheetXml?.level),
            cost: tagOr(o.sheetXml?.cost),
        },
        roles,
        itemPresets: itemPresets(o.itemPresets),
        // what a skill level means, told to the LLM writing sheets, and the level its examples use
        skillHint: str(o.skillHint),
        skillExample: nOrNull(o.skillExample),
        // the level a newly learned skill starts at (ATTR = its attribute's value; '' = typed in)
        skillBase: str(o.skillBase),
        // what a skill's attribute adds to its rolls (ATTR = its value); never to the skill's level
        skillRollBonus: str(o.skillRollBonus),
        // the reaction modifier (from everyone) each attribute gives by itself (ATTR = its value)
        attrReaction: str(o.attrReaction),
        // the template's own library entries (items, abilities, traits, skills, reaction modifiers, races): put in this template's libraries once
        library: Object.fromEntries(['items', 'abilities', 'traits', 'skills', 'reactions', 'races'].map(k => [k, arr(o.library?.[k]).filter(x => plainObj(x) && str(x.name)).map(x => JSON.parse(JSON.stringify(x)))])),
        armorSlots: armorSlotList(o.armorSlots),
        abilityKinds: wordList(o.abilityKinds),
        spellKinds: wordList(o.spellKinds).map(x => x.toLowerCase()),
        materialCosts: o.materialCosts === true,
        targetAnywhere: o.targetAnywhere === true,
        hideAbilitiesOnSheet: o.hideAbilitiesOnSheet === true,
        reactionGroups: wordList(o.reactionGroups),
        traitCategories: wordList(o.traitCategories),
        // the sections abilities are listed under (an ability names its own `category`; Core: the magic schools)
        abilityCategories: wordList(o.abilityCategories),
        // character creation: the starting budget and the exchanges allowed at creation (new-game mode); null = none
        creation: normalizeCreation(o.creation),
        equipFlag: equipFlagOf(o.equipFlag),
        hands: {
            primary: str(o.hands?.primary) || 'Primary hand',
            off: str(o.hands?.off) || 'Off-hand',
            handedness: arr(o.hands?.handedness).filter(x => plainObj(x) && str(x.name)).map(x => ({ name: str(x.name), primary: str(x.primary), off: str(x.off) })),
        },
    };
}

let active = normalizeRules(EMPTY_RULES);

/** Set the rules the engine uses (called by the extension from settings, or by tests). */
export function setRules(r) { active = normalizeRules(r); return active; }

/** The rules the engine uses now (normalized). */
export const rules = () => active;

/** True when the user has filled in anything at all. */
export function rulesConfigured(r = active) {
    return r.attributes.length > 0 || r.attrBase !== null || r.secondary.length > 0 || !!r.basicLift
        || r.damageTable.length > 0 || r.encumbrance.length > 0 || r.defenses.length > 0 || r.sheetXml.stats.length > 0;
}

export const attrBase = () => active.attrBase ?? FALLBACK_ATTR;
export const secondaryList = () => active.secondary;
/** The user's attribute keys, in their order. */
export const attrKeys = () => active.attributes.map(x => x.key);
/** Label of an attribute or secondary key. */
export const statLabel = (k) => active.attributes.find(x => x.key === k)?.label ?? active.secondary.find(x => x.key === k)?.label ?? k;
/** The key the rules give a role (damage, defaultAttr, health, stamina, speed, move), or ''. */
export const role = (k) => active.roles[k] || '';
/** Attribute used when a skill names none: roles.defaultAttr, else the first attribute. */
export const defaultAttr = () => role('defaultAttr') || attrKeys()[0] || '';
/** Attributes a skill can be based on: the four attributes plus every secondary key. */
export const skillAttrs = () => [...attrKeys(), ...active.secondary.map(x => x.key)];
export const woundMult = (type) => active.woundMultipliers[String(type || '').toLowerCase()] ?? 1;

/** The damage types the rules name (their wound multipliers, then the default type): the Damage type field's list. */
export const damageTypes = () => [...new Set([...Object.keys(active.woundMultipliers), active.defaultDamageType].map(x => String(x || '').trim().toLowerCase()).filter(Boolean))];

/** Skill levels come from points spent (the rules have a skillCosts table). */
export const skillsUsePoints = () => active.skillCosts.length > 0;

/** The level modifier of a skill difficulty (0 for none / an unknown one). */
export const diffBase = (name) => active.skillDifficulties.find(d => d.name.toLowerCase() === String(name ?? '').trim().toLowerCase())?.base ?? 0;

/** The ability kinds the rules allow (an ability's Kind is picked from these). */
export const abilityKinds = () => active.abilityKinds;
/** The ability kinds that are spells (the rules' spellKinds, lower case); [] = no split. */
export const spellKinds = () => active.spellKinds || [];
/** True when the rules split spells from the other abilities (spellKinds set). */
export const splitsSpells = () => spellKinds().length > 0;
/** Is this ability a spell (its kind is one of spellKinds)? Without a split: false. */
export const isSpell = (a) => splitsSpells() && spellKinds().includes(String(a?.kind ?? '').trim().toLowerCase());
/**
 * Can this ability be learned (picked: + Spell, creation, a level-up)? Not one set as not learnable (`noEarn`), and with a
 * split only a spell; the rest only come from a trait or a race (or by hand).
 */
export const pickableAbility = (a) => a?.noEarn !== true && (!splitsSpells() || isSpell(a));
/** True when an ability's Cost may also use up inventory items (the rules' materialCosts). */
export const materialCosts = () => active.materialCosts;
/** True when abilities may target anywhere (a spot on the field) with [+] Can target anywhere (the rules' targetAnywhere). */
export const targetAnywhere = () => active.targetAnywhere;
/** The rules' per-item carry state ({ label, on, off, default }), or null when the rules define none. */
export const equipFlag = () => active.equipFlag;
/** The groups a reaction modifier can name (suggestions on the sheet). */
export const reactionGroups = () => active.reactionGroups;
/** The rules' trait sections, in order ([] = none). */
export const traitCategories = () => active.traitCategories;
/** The rules' ability sections, in order ([] = none). */
export const abilityCategories = () => active.abilityCategories;
/**
 * Sort rows into sections by their `category`: [{ name, rows }] in `order`, then sections named only by rows, then
 * "Other" (no category). One section with name '' when there is no order and no row names one.
 */
export function sectionsOf(rows, order = []) {
    const key = (r) => str(r?.category);
    const named = [...new Set(rows.map(key).filter(Boolean))];
    if (!order.length && !named.length) return [{ name: '', rows }];
    const lcOrder = order.map(x => x.toLowerCase());
    const names = [...order, ...named.filter(n => !lcOrder.includes(n.toLowerCase()))];
    const out = names.map(name => ({ name, rows: rows.filter(r => key(r).toLowerCase() === name.toLowerCase()) })).filter(s => s.rows.length);
    const other = rows.filter(r => !key(r));
    if (other.length) out.push({ name: 'Other', rows: other });
    return out;
}
/** Traits in the rules' trait sections (traitCategories). */
export const traitSections = (rows) => sectionsOf(rows, active.traitCategories);
/** Abilities in the rules' ability sections (abilityCategories). */
export const abilitySections = (rows) => sectionsOf(rows, active.abilityCategories);
/** The rules' defenses, all of them or those from one source (self / weapon / shield / passive). */
export const defenseList = (from = '') => active.defenses.filter(d => !from || d.from === from);
