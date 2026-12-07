// Core skills, magic schools, and school constants.
const skill = (name, attr, effect, requires = '', effects = '') => ({ name, attr, level: '', points: '', diff: '', effect, stats: '', effects, ...(requires ? { requires } : {}) });
/** The trait every magic school needs (no magic capacity: no magic skills, so no spells). */
export const MAGIC_TRAIT = 'Magic Capacity';
/** Each school's outline color (its skill and every spell of it): fire red, cold soft cyan, shock purple… */
export const SCHOOL_COLOR = { Fire: '#e53935', Cold: '#4dd0e1', Shock: '#9c6ade', Primal: '#66bb6a', Arcane: '#5c8df6', Necrotic: '#8d9a7a', Holy: '#fbc02d' };
/** Schools that shut each other out: one of a pair can't be learned with the other (the Magic Synergy trait can). */
export const SCHOOL_OPPOSITE = { Fire: 'Cold', Cold: 'Fire', Necrotic: 'Holy', Holy: 'Necrotic', Arcane: 'Primal', Primal: 'Arcane' };
/** The trait that lets a caster learn opposed schools. */
export const SYNERGY_TRAIT = 'Magic Synergy';
/** A pact that brings magic (it counts as Magic Capacity) and shuts out the schools of life. */
export const SOLD_SOUL = 'Sold Soul';
/** A magic school: a skill that needs the magic trait, outlined in its school's color. */
const school = (name, attr, effect) => {
    const s = name.replace(/ Magic$/, '');
    const req = [`trait: ${MAGIC_TRAIT}`, SCHOOL_OPPOSITE[s] ? `not skill: ${SCHOOL_OPPOSITE[s]} Magic | trait: ${SYNERGY_TRAIT}` : '', ['Holy', 'Primal'].includes(s) ? `not trait: ${SOLD_SOUL}` : ''].filter(Boolean).join('; ');
    return { ...skill(name, attr, effect, req), color: SCHOOL_COLOR[s] };
};
/** The school skill a spell of each tier needs (Firebolt, tier 1: Fire Magic >= 20; Fireball, tier 2: >= 50). */
export const SPELL_TIER_SKILL = { 1: 20, 2: 50, 3: 80 };

export const CORE_SKILLS = [
  // ── combat ──
  // Parry (a reaction, with a melee weapon in hand) comes with the Duelist trait; Athletics grants Dodge
  skill('One-Handed Swords', 'Vigor', 'Shortswords, arming swords, rapiers and whips.'),
  skill('Two-Handed Swords', 'Vigor', 'Longswords and greatswords.'),
  skill('Daggers', 'Vigor', 'Daggers and knives.'),
  skill('Axes', 'Vigor', 'Hand axes, battle axes, greataxes and hooked axes.'),
  skill('Maces', 'Vigor', 'Clubs, maces, warhammers, mauls and flails.'),
  skill('Polearms', 'Vigor', 'Spears, staves and halberds.'),
  skill('Bows', 'Vigor', 'Bows.'),
  skill('Crossbows', 'Acuity', 'Crossbows.'),
  skill('Throwing', 'Vigor', 'Thrown knives, axes, javelins and rocks.'),
  skill('Brawling', 'Vigor', 'Fists, kicks, grapples and unarmed fighting.'),
  skill('Shield', 'Vigor', 'Blocking and bashing with a shield.'),
  skill('Athletics', 'Vigor', 'Running, climbing, swimming, jumping. Lets you Dodge (rolled with Athletics).', '', 'dodge'),
  // ── general ──
  skill('Stealth', 'Vigor', 'Moving unseen and unheard.'),
  skill('Perception', 'Acuity', 'Noticing ambushes, traps and details.'),
  skill('First Aid', 'Acuity', 'Bandaging and stopping bleeding.'),
  skill('Survival', 'Acuity', 'Tracking, foraging and finding the way.'),
  skill('Lore', 'Acuity', 'History, monsters, magic and the world.'),
  skill('Persuasion', 'Guile', 'Convincing, bargaining and charming.'),
  skill('Intimidation', 'Guile', 'Threats and frightening presence.'),
  skill('Deception', 'Guile', 'Lies, disguises and bluffs.'),
  skill('Instrument', 'Guile', 'Playing musical instruments (lute, flute) for performance and bardic abilities.'),
  // ── magic schools (one per magical damage type, Primal for poison; every spell rolls its school). Each needs the Magic Capacity trait ──
  school('Fire Magic', 'Acuity', 'Magic school: flame, heat and burning.'),
  school('Cold Magic', 'Acuity', 'Magic school: frost, ice and binding cold.'),
  school('Shock Magic', 'Acuity', 'Magic school: lightning, speed and movement.'),
  school('Primal Magic', 'Acuity', 'Magic school of nature: venom and spores, beasts called to fight, and the caster\'s own shape changed (crow, bear). Its damage is poison.'),
  school('Arcane Magic', 'Acuity', 'Magic school: raw magic, wards, dispelling and teleporting.'),
  school('Necrotic Magic', 'Guile', 'Magic school: decay, fear, curses and the dead.'),
  school('Holy Magic', 'Guile', 'Magic school: healing, blessing, cleansing and holy fire.'),
];
export const SPELLSWORD_SCHOOLS = ['Fire', 'Cold', 'Shock', 'Arcane', 'Holy'];
