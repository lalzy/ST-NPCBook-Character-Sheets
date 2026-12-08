// The "Core rules" built-in: the default rules the sheet ships with (for anyone not making their own system).
// Plays with Roll Dice's "Core d100" pack and Combat Mode's "Core rules".
//
//   Vigor, Acuity, Guile: 5 = average (no maximum). An attribute rolls at score x 5 on 1d100 (roll at or under).
//   Health = 5 + Vigor · Limb Health = Health / 3 (each arm and leg) · Max Fatigue = 10 + Acuity (Vigor gives none)
//   Appearance: -20, 0 or +20 on social rolls · Move: 5 yards
//   Skills: training only, a new skill 5, at most 99. The skill's attribute adds (attribute - 5) x 5 to its rolls
//   (never to the level): Perception 5 with Acuity 8 rolls at 20. A very low attribute costs more: 2 is a further -10,
//   1 a further -20 (on its skills' rolls, and on how everyone reacts to the character). No skills are defined here: you
//   or the LLM name them.
//   Defense comes from armor: 0 (none), 10 (light), 15 (medium), 20 (heavy)
//   A level-1 character: Vigor 5, Acuity 5, Guile 5, 30 skill points, 2 traits, 0 abilities, with the exchanges
//   below allowed at creation only (default-ruleset/CORE-RULES.md → Building a character)
import { CORE_SKILLS, CORE_ABILITIES, CORE_TRAITS, CORE_REACTIONS, CORE_RACES } from '../library/core.js';
import { CORE_ITEMS } from '../library/items.js';

export const CORE_RULES = {
    name: 'Core rules',
    attributes: [
        { key: 'Vigor', label: 'Vigor' },
        { key: 'Acuity', label: 'Acuity' },
        { key: 'Guile', label: 'Guile' },
    ],
    attrBase: 5,
    secondary: [
        { key: 'Health', label: 'Health', base: '5 + Vigor', step: 1, roll: '' },
        { key: 'LimbHealth', label: 'Limb Health', base: 'floor(Health / 3)', step: 1, roll: '' },
        { key: 'Fatigue', label: 'Max Fatigue', base: '10 + Acuity', step: 1, roll: '' },
        { key: 'Initiative', label: 'Initiative (Guile)', base: 'Guile', step: 1, roll: '' },
        { key: 'Move', label: 'Move (yards)', base: '5', step: 1, roll: '' },
        { key: 'Appearance', label: 'Appearance (social)', base: '0', step: 20, roll: '' },
    ],
    // no defense roll: the Defense number (from worn armor) comes off the attacker's skill
    defenses: [{ key: 'defense', label: 'Defense', from: 'passive', formula: 'armor' }],
    unskilled: 'Vigor * 5',
    unarmedLevel: 'Vigor * 5',
    // bare hands roll Brawling (Vigor x 5 while that is higher)
    unarmedSkills: [{ name: 'Brawling', bonus: [] }],
    unarmedAttacks: [{ name: 'Unarmed', levelMod: 0, damage: '1d3 blunt' }],
    // the damage types (all ×1: types change nothing by themselves; effects such as resist / weak / immune name them)
    woundMultipliers: { cut: 1, pierce: 1, blunt: 1, fire: 1, cold: 1, shock: 1, poison: 1, arcane: 1, necrotic: 1, holy: 1 },
    armorCategories: ['armor'],
    // the Equipment tab's paperdoll: where armor is worn (an armor item's slots name them; with the hands, the paperdoll)
    armorSlots: ['Head', 'Torso', 'Arms', 'Hands', 'Legs', 'Feet'],
    resources: [{ name: 'Fatigue', max: 'Fatigue' }],
    // character levels: a new character is level 1 (Progression raises it; traits read it: Healthy boy, Archmage)
    levels: { start: 1 },
    // an ability's Kind is picked from these
    abilityKinds: ['spell', 'prayer', 'power', 'innate'],
    // spells are picked (creation, level-ups); every other ability (a prayer, a power, a natural attack) is earned: a
    // trait's, a race's. The sheet lists them apart: Spells, Abilities
    spellKinds: ['spell'],
    // in Core rules, Spells & Abilities live in the Overview Spellbook / Abilities modals by default (optional on the Sheet tab)
    hideAbilitiesOnSheet: true,
    targetAnywhere: true,
    // the sections the Core traits are sorted into (each Core trait names one: library/core.js TRAIT_SECTIONS)
    // the sections the Core abilities are listed under: the magic schools (each Core spell names its school: library/core.js)
    abilityCategories: [...CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => s.name), 'Items', 'Innate'],
    traitCategories: ['Combat', 'Physical', 'Magic', 'Skills and knowledge', 'Social and will', 'Creature nature', 'Physical flaws', 'Mental flaws', 'Magic flaws'],
    reactionGroups: ['everyone', 'attracted', 'others', 'same race', 'other races', 'authorities'],
    skillHint: 'skill level = training only, never the attribute (a newly learned skill 5, a trained one usually 30-60, a master 70-90), at most 99; the attribute only changes the roll',
    skillExample: 45,
    // a newly learned skill starts at 5 (attributes never add to a skill's level)
    skillBase: '5',
    // a skill's attribute is a modifier on its rolls: (attribute - 5) x 5 (Acuity 8: +15, Acuity 3: -10), and a very low
    // one a further -10 a point under 3 (Acuity 2: -15 - 10 = -25, Acuity 1: -20 - 20 = -40): min-maxing costs outside a fight
    skillRollBonus: '(ATTR - 5) * 5 - 10 * max(0, 3 - ATTR)',
    // a very low attribute makes everyone react worse: 2 → -10, 1 → -20 (each attribute on its own; they add up)
    attrReaction: '-10 * max(0, 3 - ATTR)',
    // character creation (new-game mode): what a level-1 character starts with, and the exchanges allowed at creation.
    // attributes = points above 5 (lowering one gives its point back) · skills = skill points (a new skill costs 1 and
    // starts at 5, each point after that +1 level) · reaction modifiers are paid in skill points (reactionCost): a positive
    // one costs 5, a negative one gives 5 back, at most 2 negative ones (maxNegativeReactions); not part of the exchanges
    creation: {
        pools: [
            { key: 'attributes', label: 'Attribute points', start: 0 },
            { key: 'skills', label: 'Skill points', start: 30 },
            { key: 'traits', label: 'Traits', start: 2 },
            { key: 'abilities', label: 'Abilities', start: 0 },
        ],
        newSkillCost: 1,
        skillStep: 1,
        reactionStep: 10,
        // reaction modifiers: a positive one costs 5 skill points, a negative one gives 5 back
        reactionCost: { pool: 'skills', cost: 5, gain: 5 },
        // at most 2 negative reaction modifiers
        maxNegativeReactions: 2,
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
            { from: 'traits', to: 'attributes', cost: 1, gain: 2 },
            { from: 'traits', to: 'abilities', cost: 1, gain: 1 },
            { from: 'abilities', to: 'skills', cost: 1, gain: 10 },
            { from: 'abilities', to: 'attributes', cost: 1, gain: 2 },
            { from: 'abilities', to: 'traits', cost: 1, gain: 1 },
        ],
    },
    roles: { defaultAttr: 'Vigor', health: 'Health', stamina: 'Fatigue', speed: 'Initiative', move: 'Move' },
    // the Core rules' library: its items (default-ruleset/CORE-ITEMS.md), skills, spells, traits, reaction modifiers and races (each template has its own libraries)
    library: { items: CORE_ITEMS, skills: CORE_SKILLS, abilities: CORE_ABILITIES, traits: CORE_TRAITS, reactions: CORE_REACTIONS, races: CORE_RACES },
    sheetXml: {
        stats: [
            [{ tag: 'Vigor', of: 'Vigor' }, { tag: 'Acuity', of: 'Acuity' }, { tag: 'Guile', of: 'Guile' }],
            [{ tag: 'Health', of: 'Health' }, { tag: 'LimbHealth', of: 'LimbHealth' }, { tag: 'Fatigue', of: 'Fatigue' }, { tag: 'Appearance', of: 'Appearance' }, { tag: 'Move', of: 'Move' }],
        ],
        level: 'level',
        cost: '',
    },
};
