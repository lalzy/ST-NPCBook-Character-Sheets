// The "Core rules" built-in: the default rules the sheet ships with (for anyone not making their own system).
// Plays with Roll Dice's "Core d100" pack and Combat Mode's "Core rules".
//
//   Body, Mind, Personality: 1-10, 5 = average. An attribute rolls at score x 5 on 1d100 (roll at or under).
//   Health = 5 + Body · Limb Health = Health / 3 (each arm and leg) · Max Fatigue = 10 + (Body + Mind) / 2
//   Appearance: -20, 0 or +20 on social rolls · Move: 5 yards
//   Skills: attribute x 5 plus training, at most 99 (no skills are defined here: you or the LLM name them)
//   Defense comes from armor: 0 (none), 10 (light), 15 (medium), 20 (heavy)
import { CORE_SKILLS, CORE_ABILITIES, CORE_TRAITS } from '../library/core.js';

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
    dodge: '',
    parry: '',
    block: '',
    armorClass: 'armor',
    unskilled: 'Body * 5',
    unarmedLevel: 'Body * 5',
    unarmedAttacks: [{ name: 'Unarmed', levelMod: 0, damage: '1d3 blunt' }],
    // the damage types (all ×1: types change nothing by themselves; effects such as resist / weak / immune name them)
    woundMultipliers: { cut: 1, pierce: 1, blunt: 1, fire: 1, cold: 1, shock: 1, poison: 1, arcane: 1, necrotic: 1, holy: 1 },
    armorCategories: ['armor'],
    // the Equipment tab's paperdoll: where armor is worn (an armor item's slots name them; with the hands, the paperdoll)
    armorSlots: ['Head', 'Torso', 'Arms', 'Hands', 'Legs', 'Feet'],
    resources: [{ name: 'Fatigue', max: 'Fatigue' }],
    // an ability's Kind is picked from these; a Restore ability restores one of these
    abilityKinds: ['spell', 'prayer', 'power', 'innate'],
    restoreTypes: ['Health', 'Fatigue'],
    skillHint: 'skill level = its attribute x 5 plus training (an untrained skill is the attribute x 5, a trained one usually 30-60, a master 70-90), at most 99',
    skillExample: 45,
    // a newly learned skill starts at its attribute x 5 (Brawling with Body 5: 25)
    skillBase: 'ATTR * 5',
    roles: { defaultAttr: 'Body', health: 'Health', stamina: 'Fatigue', speed: 'Initiative', move: 'Move' },
    // the Core rules' library: its skills, spells and summon traits (each template has its own libraries)
    library: { items: [], skills: CORE_SKILLS, abilities: CORE_ABILITIES, traits: CORE_TRAITS },
    sheetXml: {
        stats: [
            [{ tag: 'Body', of: 'Body' }, { tag: 'Mind', of: 'Mind' }, { tag: 'Personality', of: 'Personality' }],
            [{ tag: 'Health', of: 'Health' }, { tag: 'LimbHealth', of: 'LimbHealth' }, { tag: 'Fatigue', of: 'Fatigue' }, { tag: 'Appearance', of: 'Appearance' }, { tag: 'Move', of: 'Move' }],
        ],
        level: 'level',
        cost: '',
    },
};
