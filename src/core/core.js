// The "Core rules" built-in: the default rules the sheet ships with (for anyone not making their own system).
// Plays with Roll Dice's "Core d100" pack and Combat Mode's "Core rules".
//
//   Body, Mind, Personality: 5 = average (no maximum). An attribute rolls at score x 5 on 1d100 (roll at or under).
//   Health = 5 + Body · Limb Health = Health / 3 (each arm and leg) · Max Fatigue = 10 + (Body + Mind) / 2
//   Appearance: -20, 0 or +20 on social rolls · Move: 5 yards
//   Skills: training only, a new skill 20, at most 99. The skill's attribute adds (attribute - 5) x 5 to its rolls
//   (never to the level): Perception 20 with Mind 8 rolls at 35. No skills are defined here: you or the LLM name them.
//   Defense comes from armor: 0 (none), 10 (light), 15 (medium), 20 (heavy)
//   A level-1 character: Body 5, Mind 5, Personality 5, 12 skill points, 2 traits, 0 abilities, with the exchanges
//   below allowed at creation only (default-ruleset/CORE-RULES.md → Building a character)
import { CORE_SKILLS, CORE_ABILITIES, CORE_TRAITS, CORE_REACTIONS } from '../library/core.js';
import { CORE_ITEMS } from '../library/items.js';

export const CORE_RULES = {
    name: 'Core rules',
    attributes: [
        { key: 'Body', label: 'Body' },
        { key: 'Mind', label: 'Mind' },
        { key: 'Personality', label: 'Personality' },
    ],
    attrBase: 5,
    secondary: [
        { key: 'Health', label: 'Health', base: '5 + Body', step: 1, roll: '' },
        { key: 'LimbHealth', label: 'Limb Health', base: 'floor(Health / 3)', step: 1, roll: '' },
        { key: 'Fatigue', label: 'Max Fatigue', base: '10 + floor((Body + Mind) / 2)', step: 1, roll: '' },
        { key: 'Initiative', label: 'Initiative (Body + Mind)', base: 'Body + Mind', step: 1, roll: '' },
        { key: 'Move', label: 'Move (yards)', base: '5', step: 1, roll: '' },
        { key: 'Appearance', label: 'Appearance (social)', base: '0', step: 20, roll: '' },
    ],
    // no defense roll: the Defense number (from worn armor) comes off the attacker's skill
    defenses: [{ key: 'defense', label: 'Defense', from: 'passive', formula: 'armor' }],
    unskilled: 'Body * 5',
    unarmedLevel: 'Body * 5',
    unarmedAttacks: [{ name: 'Unarmed', levelMod: 0, damage: '1d3 blunt' }],
    // the damage types (all ×1: types change nothing by themselves; effects such as resist / weak / immune name them)
    woundMultipliers: { cut: 1, pierce: 1, blunt: 1, fire: 1, cold: 1, shock: 1, poison: 1, arcane: 1, necrotic: 1, holy: 1 },
    armorCategories: ['armor'],
    // the Equipment tab's paperdoll: where armor is worn (an armor item's slots name them; with the hands, the paperdoll)
    armorSlots: ['Head', 'Torso', 'Arms', 'Hands', 'Legs', 'Feet'],
    resources: [{ name: 'Fatigue', max: 'Fatigue' }],
    // an ability's Kind is picked from these
    abilityKinds: ['spell', 'prayer', 'power', 'innate'],
    targetAnywhere: true,
    reactionGroups: ['everyone', 'attracted', 'others', 'same race', 'other races', 'authorities'],
    skillHint: 'skill level = training only, never the attribute (a newly learned skill 20, a trained one usually 30-60, a master 70-90), at most 99; the attribute only changes the roll',
    skillExample: 45,
    // a newly learned skill starts at 20 (attributes never add to a skill's level)
    skillBase: '20',
    // a skill's attribute is a modifier on its rolls: (attribute - 5) x 5 (Mind 8: +15, Mind 3: -10)
    skillRollBonus: '(ATTR - 5) * 5',
    // character creation (new-game mode): what a level-1 character starts with, and the exchanges allowed at creation.
    // attributes = points above 5 (lowering one gives its point back) · skills = skill points (a new skill costs 1 and
    // starts at 20, each point after that +1 level) · reaction = the reaction modifier in steps of +2 (a negative
    // modifier gives back at most 2 steps: refundMax)
    creation: {
        pools: [
            { key: 'attributes', label: 'Attribute points', start: 0 },
            { key: 'skills', label: 'Skill points', start: 12 },
            { key: 'traits', label: 'Traits', start: 2 },
            { key: 'abilities', label: 'Abilities', start: 0 },
            { key: 'reaction', label: 'Reaction modifier (+2 steps)', start: 0, refundMax: 2 },
        ],
        newSkillCost: 1,
        skillStep: 1,
        reactionStep: 2,
        // a negative trait (a flaw) gives back 1 trait point
        negativeTraitGain: 1,
        // at most 2 flaws
        maxNegativeTraits: 2,
        // secondary stats come from the attributes only: not adjusted by hand in new-game mode
        lockSecondary: true,
        exchanges: [
            { from: 'attributes', to: 'skills', cost: 1, gain: 5 },
            { from: 'attributes', to: 'traits', cost: 2, gain: 1 },
            { from: 'attributes', to: 'abilities', cost: 2, gain: 1 },
            { from: 'skills', to: 'attributes', cost: 5, gain: 1 },
            { from: 'skills', to: 'abilities', cost: 10, gain: 1 },
            { from: 'skills', to: 'reaction', cost: 5, gain: 1 },
            { from: 'reaction', to: 'skills', cost: 1, gain: 5 },
            { from: 'traits', to: 'attributes', cost: 1, gain: 2 },
            { from: 'traits', to: 'abilities', cost: 1, gain: 1 },
            { from: 'abilities', to: 'skills', cost: 1, gain: 10 },
            { from: 'abilities', to: 'attributes', cost: 1, gain: 2 },
            { from: 'abilities', to: 'traits', cost: 1, gain: 1 },
        ],
    },
    roles: { defaultAttr: 'Body', health: 'Health', stamina: 'Fatigue', speed: 'Initiative', move: 'Move' },
    // the Core rules' library: its items (default-ruleset/CORE-ITEMS.md), skills, spells and traits (each template has its own libraries)
    library: { items: CORE_ITEMS, skills: CORE_SKILLS, abilities: CORE_ABILITIES, traits: CORE_TRAITS, reactions: CORE_REACTIONS },
    sheetXml: {
        stats: [
            [{ tag: 'Body', of: 'Body' }, { tag: 'Mind', of: 'Mind' }, { tag: 'Personality', of: 'Personality' }],
            [{ tag: 'Health', of: 'Health' }, { tag: 'LimbHealth', of: 'LimbHealth' }, { tag: 'Fatigue', of: 'Fatigue' }, { tag: 'Appearance', of: 'Appearance' }, { tag: 'Move', of: 'Move' }],
        ],
        level: 'level',
        cost: '',
    },
};
