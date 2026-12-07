// The core library entries: skills, spells (abilities) and traits for the Core rules, put in the libraries once
// (seedCoreLibraries in store.js). Edit or delete them like your own; a deleted one doesn't come back.
//
// Skills are passive: a skill's level is what the combat rolls use (a weapon's "Skill used", a spell's skill). Magic schools are skills too, one per magical damage type (Primal Magic's is poison): every spell rolls its school.
// Abilities are spells only. A spell costs Fatigue (it raises Fatigue): low 1-2, mid 3-5, high 6-9. Fatigue lasts past the
// fight, so high spells that take 2 turns to cast (the risk) cost less: 4-5 (Blizzard, a lasting zone, keeps 8).
// Summon spells bring in a Bestiary creature by name; the Summoned trait (the temporary effect) makes it vanish.

import { CORE_TRAIT_TEXT } from './traitText.js';
import { ITEM_ABILITIES } from './items.js';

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
  skill('Blades', 'Vigor', 'Swords, daggers and knives.'),
  skill('Axes and Maces', 'Vigor', 'Axes, maces, hammers and clubs.'),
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
  // ── magic schools (one per magical damage type, Primal for poison; every spell rolls its school). Each needs the Magic Capacity trait ──
  school('Fire Magic', 'Acuity', 'Magic school: flame, heat and burning.'),
  school('Cold Magic', 'Acuity', 'Magic school: frost, ice and binding cold.'),
  school('Shock Magic', 'Acuity', 'Magic school: lightning, speed and movement.'),
  school('Primal Magic', 'Acuity', 'Magic school of nature: venom and spores, beasts called to fight, and the caster\'s own shape changed (crow, bear). Its damage is poison.'),
  school('Arcane Magic', 'Acuity', 'Magic school: raw magic, wards, dispelling and teleporting.'),
  school('Necrotic Magic', 'Guile', 'Magic school: decay, fear, curses and the dead.'),
  school('Holy Magic', 'Guile', 'Magic school: healing, blessing, cleansing and holy fire.'),
];

/**
 * A spell row (listed under its school: its `category`, the rules' abilityCategories). tier: 1 · 2 · 3 (SPELL_TIER_SKILL; shown first in the notes). use: ranged (default) · melee. What it does is
 * all in effects: damage is a "damage <dice> damage-<school>" effect (so immunity to the school ignores it). aim: enemy · ally · self · any. hits: roll (the target can
 * defend) · direct (rolled, no defense) · auto (always). anywhere: it can be aimed at a spot (the rules' targetAnywhere).
 */
/** A school whose damage type isn't its name. */
export const SCHOOL_DAMAGE = { Primal: 'poison' };
const spell = (name, school, tier, cost, o = {}) => ({
  name, kind: 'spell', use: o.use || 'ranged', aim: o.aim || (o.damage ? 'enemy' : 'ally'),
  skill: `${school} Magic`, category: `${school} Magic`, damage: '', dmgType: '', stat: '', mod: 0, duration: 0,
  resist: o.resist || '', dc: '', save: 'none', defendWith: '', castTime: o.castTime || 0,
  hits: o.hits || (o.damage ? 'roll' : 'auto'), range: o.use === 'melee' ? 0 : (o.range ?? 20), cost, resource: 'Fatigue',
  effect: `Tier ${tier} ${school.toLowerCase()} spell, ${cost} Fatigue${o.castTime ? `, ${o.castTime} turn${o.castTime > 1 ? 's' : ''} to cast` : ''}. ${o.notes || ''}`.trim(),
  // the school's damage type (a school named for its type), or its own (Primal Magic: poison)
  effects: [o.damage ? `damage ${o.damage} damage-${SCHOOL_DAMAGE[school] || school.toLowerCase()}` : '', o.effects || ''].filter(Boolean).join('; '),
  requires: `skill: ${school} Magic >= ${SPELL_TIER_SKILL[tier]}`,
  ...(o.anywhere ? { anywhere: true } : {}),
  color: SCHOOL_COLOR[school],
});

export const CORE_ABILITIES = [
  // ── Fire ──
  spell('Firebolt', 'Fire', 1, 1, { damage: '1d6', range: 20, notes: 'A bolt of flame.' }),
  spell('Searing Touch', 'Fire', 1, 2, { use: 'melee', damage: '1d8', effects: 'burn', notes: 'A burning hand sets the one touched on fire.' }),
  spell('Kindle', 'Fire', 1, 1, { aim: 'any', range: 10, effects: 'cure Frozen', notes: 'Lights a fire, a torch or a lantern, or makes a small flame in the hand for light; thaws the one touched (ends Frozen). Out of combat: narrated.' }),
  spell('Fireball', 'Fire', 2, 4, { anywhere: true, damage: '2d6', range: 25, effects: 'blast 2; burn', notes: 'Explodes where it lands.' }),
  spell('Fire Ward', 'Fire', 2, 3, { effects: 'resist fire', notes: 'Takes half damage from fire for the fight.' }),
  spell('Inferno', 'Fire', 3, 4, { anywhere: true, damage: '4d6', range: 30, castTime: 2, effects: 'blast 4; burn', notes: 'A storm of fire over a wide area.' }),
  spell('Wall of Fire', 'Fire', 2, 4, { anywhere: true, damage: '1d6', range: 25, hits: 'direct', effects: 'wall-line; blast 1; zone 1 3 1d6; burn', notes: 'A wall of flame for 3 rounds (on the line 1 yard wide; on a map 1 yard thick and 10 yards long): 1d6 fire and Burning on whoever is in it.' }),
  spell('Meteors', 'Fire', 3, 8, { anywhere: true, damage: '1d6', range: 100, castTime: 3, hits: 'auto', effects: 'damage 1d6 damage-blunt; meteors 2d6 20; outdoors', notes: '2d6 meteors fall on the target, each 1d6 fire and 1d6 blunt; each has a 20% chance to miss, and where one misses the ground burns for a round (Burning on whoever is on it). Only under the open sky (outside).' }),
  spell('Ignite', 'Fire', 1, 2, { aim: 'any', hits: 'auto', range: 15, effects: 'ignite', notes: "On an ally: its weapon burns for 3 turns (+1d3 fire and Burning on hits). On an enemy: the metal it holds turns red-hot (1d3 at the end of each of its turns while it holds it, 3 turns): it can drop it." }),
  spell('Explode', 'Fire', 1, 1, { aim: 'self', range: 0, damage: '10d6', hits: 'auto', effects: 'blast 2; explode', notes: 'The caster bursts into flame: 10d6 fire on everyone within 2 yards. The caster dies, and nothing is left of it (no corpse, it can never be raised).' }),
  spell('Cauterize', 'Fire', 1, 2, { aim: 'ally', damage: '1', hits: 'auto', range: 1, effects: 'first-aid; tourniquet', notes: 'Sears a wound shut: 1 fire damage, stops bleeding and one severed limb.' }),
  spell('Summon Fire Spirit', 'Fire', 3, 7, { aim: 'self', effects: 'summon Fire Spirit, 1, 5', notes: 'A fire spirit fights for the caster for 5 rounds (a Bestiary creature named Fire Spirit).' }),
  // ── Cold ──
  spell('Frost Shard', 'Cold', 1, 1, { damage: '1d4', range: 20, effects: 'damage 1d4 damage-cut', notes: 'A sharp shard of ice: 1d4 cold and 1d4 cut.' }),
  spell('Freezing Grasp', 'Cold', 1, 2, { use: 'melee', damage: '1d6', effects: 'chill', notes: 'Numbs the one touched: no minor action, no move next turn.' }),
  spell('Ice Bind', 'Cold', 2, 3, { aim: 'enemy', hits: 'direct', range: 15, effects: 'bind', notes: "Ice locks the target's feet: Rooted for 2 rounds." }),
  spell('Frost Armor', 'Cold', 2, 3, { aim: 'self', range: 0, effects: 'armor-buff', notes: 'A coat of ice: +10 Defense for 3 turns.' }),
  spell('Ice Slick', 'Cold', 2, 2, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 2; knockdown; slow', notes: 'Ice over the ground: everyone on it falls prone and is Slowed.' }),
  spell('Ice Lance', 'Cold', 2, 3, { damage: '1d6', range: 25, effects: 'damage 1d6 damage-pierce; chill', notes: 'A spear of ice: 1d6 cold and 1d6 pierce, Chilled (no minor action, no move next turn).' }),
  spell('Blizzard', 'Cold', 3, 8, { anywhere: true, damage: '3d6', range: 30, castTime: 2, effects: 'blast 4; slow; zone 4 3 1d6', notes: 'Freezing wind and ice over a wide area; everyone hit is Slowed. The storm stays 3 rounds: whoever is inside at the end of a round takes 1d6 cold and is Slowed.' }),
  spell('Snowball', 'Cold', 1, 1, { damage: '1d6', range: 20, effects: 'slow', notes: 'A hard-packed snowball: 1d6 cold and Slowed.' }),
  spell('Freeze', 'Cold', 1, 1, { aim: 'any', hits: 'auto', range: 10, effects: 'cure Burning', notes: 'Freezes water and puts out fire: ends Burning on the target. Out of combat: freezes a pond, a puddle, a flame.' }),
  spell('Glacial Spike', 'Cold', 3, 5, { damage: '1d6', range: 30, castTime: 1, effects: 'damage 2d6 damage-pierce; impale 60 10', notes: 'A spike of ice: 2d6 pierce and 1d6 cold. 60% of hits impale: 10 of the armor does not count, and the target is Impaled (rooted until it breaks free with its primary action).' }),
  spell('Flash Freeze', 'Cold', 3, 5, { damage: '1d6', range: 15, effects: 'freeze', notes: 'Frozen solid for 1 turn (resisted with Vigor): it cannot act, defend or move, and a blunt blow of more than 10 shatters it (it dies).' }),
  spell('Summon Ice Wraith', 'Cold', 3, 6, { aim: 'self', effects: 'summon Ice Wraith, 1, 5', notes: 'An ice wraith fights for the caster for 5 rounds (a Bestiary creature named Ice Wraith).' }),
  // ── Shock ──
  spell('Spark', 'Shock', 1, 1, { damage: '1d6', range: 20, notes: 'A crackling spark.' }),
  spell('Arc Jolt', 'Shock', 1, 2, { damage: '1d4', range: 15, effects: 'sunder', notes: 'Fuses armor: -5 Defense for the rest of the fight.' }),
  spell('Blink', 'Shock', 1, 2, { aim: 'self', range: 0, effects: 'teleport 10', notes: 'A flash, and the caster is 10 yards away from the nearest enemy.' }),
  spell('Lightning Bolt', 'Shock', 2, 4, { damage: '2d6+2', range: 30, effects: 'armor-pierce 10; stun', notes: 'Goes through armor and stuns.' }),
  spell('Thunderclap', 'Shock', 2, 3, { anywhere: true, aim: 'enemy', hits: 'direct', range: 15, effects: 'blast 2; push 4; knockdown', notes: 'A blast of sound: everyone near is thrown 4 yards and falls prone.' }),
  spell('Haste', 'Shock', 2, 5, { effects: 'haste', range: 10, notes: 'An extra primary action each turn for 3 turns.' }),
  spell('Chain Lightning', 'Shock', 3, 4, { damage: '3d6+2', range: 30, castTime: 2, effects: 'blast 3; armor-pierce 10; cleave', notes: 'Arcs through everyone near the target and through their armor, and on into the next enemy.' }),
  spell('Snap Bolt', 'Shock', 1, 2, { damage: '1d4', range: 15, effects: 'armor-pierce 5; minor-action', notes: 'A quick bolt (the minor action) that slips through armor.' }),
  spell('Storm Shield', 'Shock', 2, 3, { aim: 'self', range: 0, effects: 'storm-shield', notes: 'Lightning around the caster for 3 turns: melee attackers take 1d6 shock, and +2 initiative.' }),
  spell('Lightning Whip', 'Shock', 2, 2, { aim: 'self', range: 0, effects: 'lightning-whip', notes: 'Needs empty hands to cast. A whip of pure lightning held in both hands for 3 turns (its attack is the one used while it lasts): 2d6 shock, reach 2, every hit stuns. Its attacks roll half the Shock Magic and half the Blades skill.' }),
  spell('Summon Lightning Elemental', 'Shock', 3, 7, { aim: 'self', castTime: 1, effects: 'summon Lightning Elemental, 1, 5', notes: 'A lightning elemental fights for the caster for 5 rounds (a Bestiary creature named Lightning Elemental).' }),
  spell('Wrath of the Heavens', 'Shock', 3, 8, { aim: 'self', range: 0, damage: '3d6', castTime: 3, hits: 'auto', effects: 'heaven-wrath 3d6; outdoors', notes: 'It can not be aimed: 3d6 lightning bolts fall from the sky, each 3d6 shock, on random targets anywhere on the battlefield: anyone in metal armor first, then anyone holding a metal weapon, then constructs, then awesome beasts, then anyone else (the caster too). Controlled Chaos does not spare anyone. Only under the open sky (outside).' }),
  // ── Primal (nature: venom, spores, beasts, shapeshifting; its damage is poison) ──
  spell('Toxic Dart', 'Primal', 1, 1, { damage: '1d4', range: 20, effects: 'poison', notes: 'A dart of venom: Poisoned for 3 turns.' }),
  spell('Venom Weapon', 'Primal', 1, 2, { aim: 'ally', hits: 'auto', range: 5, effects: 'venom-coat', notes: "Coats the weapon in an ally's hand: its next hit Poisons." }),
  spell('Purge', 'Primal', 1, 2, { range: 1, effects: 'cure Poisoned', notes: 'Draws the poison out of the one touched.' }),
  spell('Sleep Mist', 'Primal', 2, 3, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 2; sleep', notes: 'Everyone in the mist falls Asleep until hurt (resisted with Acuity).' }),
  spell('Summon Wolf', 'Primal', 2, 4, { aim: 'self', effects: 'summon Wolf, 1, 5', notes: 'A wolf answers the call and fights for the caster for 5 rounds (a Bestiary creature named Wolf).' }),
  spell('Summon Spider', 'Primal', 2, 4, { aim: 'self', effects: 'summon Giant Spider, 1, 5', notes: 'A giant spider crawls in and fights for the caster for 5 rounds (a Bestiary creature named Giant Spider).' }),
  spell('Crow Form', 'Primal', 2, 3, { aim: 'self', range: 0, effects: 'crow-form', notes: 'The caster becomes a crow (the Bird race) for 5 turns: its stats, traits and peck; none of its own traits, spells or items until it changes back (free: Cancel transformation).' }),
  spell('Mushroom Cloud', 'Primal', 2, 4, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 3; dazzle', notes: 'A burst of spores: everyone within 3 yards is Dazzled (blinded, -40) for 2 turns.' }),
  spell('Venom Cloud', 'Primal', 2, 5, { anywhere: true, damage: '1d6', range: 20, hits: 'direct', effects: 'blast 3; poison', notes: 'A choking green cloud.' }),
  spell('Charm Animal', 'Primal', 2, 3, { aim: 'enemy', hits: 'direct', range: 15, effects: 'charm-animal; mental', notes: 'An animal fights for the caster for the rest of the fight (resisted with Acuity). Only animals. When only charmed creatures are left against the caster, the fight ends.' }),
  spell('Paralyzing Toxin', 'Primal', 3, 7, { damage: '2d6', range: 15, effects: 'paralyze', notes: 'Paralyzed for 1 turn (resisted with Vigor).' }),
  spell('Bear Form', 'Primal', 3, 6, { aim: 'self', range: 0, effects: 'bear-form', notes: 'The caster becomes a bear (the Bear race) for 5 turns: its stats, traits, claws and bite; none of its own traits, spells or items until it changes back (free: Cancel transformation).' }),
  // ── Arcane ──
  spell('Arcane Missile', 'Arcane', 1, 1, { damage: '1d6', range: 25, hits: 'direct', notes: "A bolt of raw magic that can't be dodged or blocked." }),
  spell('Arcane Shield', 'Arcane', 1, 2, { range: 10, effects: 'shield', notes: 'Blocks the next 1 incoming hit, then dissipates (up to 3 turns).' }),
  spell('Breach', 'Arcane', 1, 2, { aim: 'enemy', hits: 'direct', range: 20, effects: 'break-guard', notes: "Breaks the target's guard: its next reaction (block, parry, dodge, counter-spell) fails." }),
  spell('Reveal', 'Arcane', 1, 1, { aim: 'any', hits: 'auto', range: 20, effects: 'reveal', notes: 'True sight: ends Invisible on the target, and senses magic nearby (spells, enchanted items, the summoned; out of combat: narrated).' }),
  spell('Counter-spell', 'Arcane', 2, 3, { aim: 'self', range: 0, effects: 'counter-spell', notes: "Learned, it lets the caster cancel an enemy's spell as a reaction: it needs an action left unused from its own turn, and spends it (3 Fatigue, once a round)." }),
  spell('Silence', 'Arcane', 2, 3, { aim: 'enemy', hits: 'direct', range: 20, effects: 'silence', notes: "Silenced: can't cast spells for 2 rounds." }),
  spell('Dispel Magic', 'Arcane', 2, 4, { aim: 'any', range: 20, hits: 'direct', effects: 'dispel', notes: 'Ends every magic effect on the target.' }),
  spell('Invisibility', 'Arcane', 2, 4, { range: 1, effects: 'invisible', notes: '-40 to attacks against the one touched for 3 turns.' }),
  spell('Teleport', 'Arcane', 3, 6, { aim: 'self', range: 0, effects: 'teleport 30', notes: 'The caster moves 30 yards away from the nearest enemy.' }),
  spell('Arcane Wave', 'Arcane', 2, 4, { damage: '2d6', range: 3, hits: 'direct', effects: 'wave; push 3', notes: 'A wave of force rolls out up to 3 yards toward the target and hits the first one not on the caster\'s side in its way: 2d6 arcane, pushed 3 yards.' }),
  spell('Arcane Storm', 'Arcane', 3, 5, { anywhere: true, damage: '4d6', range: 30, castTime: 2, hits: 'direct', effects: 'blast 3', notes: 'A torrent of raw magic.' }),
  spell('Summon Golem', 'Arcane', 3, 6, { aim: 'self', castTime: 2, effects: 'summon Golem, 1, 6', notes: 'A golem of stone rises and fights for the caster for 6 rounds (a Bestiary creature named Golem, the Golem race).' }),
  // ── Necrotic ──
  spell('Grave Touch', 'Necrotic', 1, 1, { use: 'melee', damage: '1d6', effects: 'drain', notes: 'Steals life: the caster heals by the damage done.' }),
  spell('Wither', 'Necrotic', 1, 2, { damage: '1d4', range: 15, effects: 'rot', notes: 'Rotting for 3 turns: 1 a turn and -5 to all rolls.' }),
  spell('Speak with Dead', 'Necrotic', 1, 1, { aim: 'any', range: 1, notes: 'A corpse answers a few questions. Out of combat: narrated.' }),
  spell('Dread', 'Necrotic', 2, 3, { aim: 'enemy', hits: 'direct', range: 15, effects: 'fear', notes: 'Frightened of the caster for 2 turns (resisted with Guile).' }),
  spell('Hex', 'Necrotic', 2, 4, { aim: 'enemy', hits: 'direct', range: 20, effects: 'curse', notes: 'Cursed: -10 to all rolls for 3 turns.' }),
  spell('Raise Dead', 'Necrotic', 2, 5, { aim: 'any', hits: 'auto', range: 10, castTime: 2, effects: 'animate-corpse Zombie Skeleton', notes: 'A corpse rises and fights for the caster until it is killed: a fresh one as a Zombie, a decayed one as a Skeleton (Bestiary creatures). A destroyed corpse cannot rise; a corpse rises again once the one it became is killed.' }),
  spell('Life Drain', 'Necrotic', 2, 5, { damage: '2d6', range: 15, effects: 'drain', notes: 'The caster heals by the damage done.' }),
  // batch 12: every living thing around the caster dies and rises as a zombie (its own side too: Controlled Chaos doesn't spare it)
  spell('All Life Must End', 'Necrotic', 3, 10, { aim: 'self', range: 0, castTime: 5, hits: 'roll', resist: 'Acuity', effects: 'burst-others 30; end-life; unsparing',
    notes: 'Everyone within 30 yards of the caster, friend or foe (not the caster), whose Acuity does not beat the necrotic roll dies at once and rises as a Zombie for the caster. The dead are past it. Controlled Chaos does not spare the caster\'s side.' }),
  spell('Transform to Shade', 'Necrotic', 3, 6, { aim: 'self', range: 0, effects: 'shade-form', notes: 'The caster becomes a wraith (the Wraith race) for 5 turns: immaterial, a chilling touch, a wail and Blight; none of its own traits, spells or items until it changes back (free: Cancel transformation).' }),
  spell('Siphon Life-force', 'Necrotic', 2, 3, { damage: '2d4', range: 10, aim: 'any', effects: 'siphon', notes: 'The caster gets back Fatigue equal to the injury done. It can be cast on oneself: Health for Fatigue.' }),
  spell('Discarding the Body', 'Necrotic', 3, 1, { aim: 'any', hits: 'auto', range: 1, effects: 'discard-body', notes: 'The one touched gives up an arm or a leg for good, and the caster casts two spells it knows at once this turn. On itself it always agrees; anyone else must agree (its reaction table, a deep bond in Relationships, or the AI decides; most refuse).' }),
  spell('Blight', 'Necrotic', 3, 5, { anywhere: true, damage: '4d6', range: 25, castTime: 2, effects: 'blast 3; rot', notes: 'A wave of decay.' }),
  // ── Holy ──
  spell('Mend', 'Holy', 1, 2, { range: 1, effects: 'heal 1d6', notes: 'Heals the one touched.' }),
  spell('Seal Wound', 'Holy', 1, 2, { aim: 'ally', hits: 'auto', range: 1, effects: 'first-aid; tourniquet', notes: 'Stops bleeding and one severed limb.' }),
  spell('Holy Spark', 'Holy', 1, 2, { damage: '1d6', range: 20, effects: 'smite', notes: 'Holy fire: Smitten for 2 turns.' }),
  spell('Second Wind', 'Holy', 1, 1, { range: 1, effects: 'rest 4', notes: 'Takes 4 Fatigue off the one touched (not the caster: they pay 1).' }),
  spell('Bless', 'Holy', 2, 3, { range: 10, effects: 'bless', notes: '+10 to all rolls for 3 turns.' }),
  spell('Cleanse', 'Holy', 2, 3, { range: 1, effects: 'cleanse', notes: 'Ends every harmful condition (not a severed limb).' }),
  spell('Revive', 'Holy', 2, 4, { range: 1, effects: 'revive', notes: 'Wakes someone who is down.' }),
  spell('Greater Heal', 'Holy', 3, 6, { range: 1, effects: 'heal 3d6; first-aid', notes: 'Heals a lot and stops bleeding.' }),
  spell('Consecrate', 'Holy', 3, 5, { anywhere: true, damage: '2d6', range: 20, hits: 'direct', effects: 'blast 4; consecrate 1d6', notes: 'Holy ground 4 yards around the spot: enemies take 2d6 holy (the undead are Frightened too), and the caster\'s side inside is healed 1d6 instead.' }),
  spell('Protection', 'Holy', 2, 3, { aim: 'ally', range: 10, effects: 'protection', notes: 'A ward for 2 turns: -15 to attacks against the one warded, and half damage from necrotic. On an ally or the caster.' }),
  spell('Divine Wrath', 'Holy', 3, 4, { damage: '4d6', range: 30, castTime: 2, effects: 'blast 3; smite', notes: 'Holy fire from above.' }),
  spell('Summon Guardian Spirit', 'Holy', 3, 8, { aim: 'self', effects: 'summon Guardian Spirit, 1, 6', notes: 'A guardian spirit fights for the caster for 6 rounds (a Bestiary creature named Guardian Spirit).' }),
  // ── third batch (CORE-RULES-2.md) ──
  spell('Resurrect', 'Holy', 3, 6, { aim: 'any', hits: 'direct', range: 1, castTime: 2, effects: 'resurrect 0.25', notes: 'Brings someone back from the dead, with a quarter of their Health, if the body can still be raised (not burned to ash, eaten or shattered). Touch. Rolled like any spell: if it fails, the soul is lost for good (Beyond Return) and nothing can ever bring that one back to life.' }),
  spell('Living Lightning', 'Shock', 3, 4, { aim: 'self', range: 0, castTime: 1, effects: 'living-lightning', notes: 'The caster becomes a greater lightning elemental for good (the Greater Lightning Elemental race): it can never change back, and after the fight its sheet is that race.' }),
  spell('Wall of Ice', 'Cold', 2, 4, { anywhere: true, range: 20, hits: 'direct', effects: 'place Ice Wall, 0; wall-line', notes: 'A block of ice one yard wide on an empty spot (nobody standing there, friend or foe): nothing can pass through it until its 15 Health are gone (a Bestiary creature named Ice Wall, the Ice Wall race). On a map it is 1 yard thick and 10 yards long.' }),
  spell('Rotting Flesh', 'Necrotic', 3, 4, { aim: 'enemy', range: 20, hits: 'direct', effects: 'rotting-flesh', notes: 'Unless it resists (Vigor), the target\'s flesh rots: in 3 turns it dies and rises as a skeleton for the caster (a Bestiary creature named Skeleton). Cleanse cures it in time; an Awesome Beast is immune.' }),
  spell('Fatherland', 'Fire', 3, 8, { aim: 'self', range: 0, damage: '1d6', hits: 'direct', effects: 'hellscape 10 6 1d6', notes: 'Everything within 10 yards of the caster, both ways, becomes a fiery hellscape for 6 rounds: 1d6 fire to everyone in it now and at the end of every round. The caster\'s own spot (ground zero) is spared, until it steps off it or is pushed. Controlled Chaos: it spares the caster and its side.' }),
  spell("Nature's Revenge", 'Primal', 3, 6, { anywhere: true, range: 10, hits: 'direct', effects: 'place Living Tree, 0', notes: 'A living tree rises on an empty spot up to 10 yards away and fights for the caster: rooted for good, 30 Health, weak to fire; two attacks a turn (Root-bind reaching 8 yards, Branch-slam 1d6 blunt). A Bestiary creature named Living Tree, the Living Tree race.' }),
  spell('Stop-time', 'Arcane', 3, 4, { aim: 'self', range: 0, effects: 'stop-time', notes: 'Time stops for everyone but the caster: one more turn right after this one. Once a round.' }),
];

/**
 * An ability a trait brings (its grants): a power of kind innate, rolled with `skill` (none: it just works). o: use,
 * aim, hits, range, damage + type, cost (Fatigue), effects, notes.
 */
const power = (name, skill, o = {}) => ({
  name, kind: o.kind || 'innate', use: o.use || 'melee', aim: o.aim || 'enemy', skill: skill || '', damage: '', dmgType: '', stat: '', mod: 0, duration: 0,
  resist: '', dc: '', save: 'none', defendWith: '', castTime: 0, hits: o.hits || (skill ? 'roll' : 'auto'), range: o.range ?? (o.use === 'ranged' ? 10 : 0),
  cost: o.cost || 0, resource: o.cost ? 'Fatigue' : '', effect: o.notes || '',
  effects: [o.damage ? `damage ${o.damage} damage-${o.type}` : '', o.effects || ''].filter(Boolean).join('; '),
});
/** A trait with more to it (o: requires, grants, cost, pools, countsAs, locksTraits, forbids, creationOnly, noEarn, kind, stats). */
const traitX = (name, effect, effects, o = {}) => {
  const { kind = '', stats = '', ...more } = o;
  return { name, effect, kind, stats, effects, ...more };
};

const trait = (name, effect, effects, kind = '', stats = '', noEarn = false, requires = '') => ({ name, effect, kind, stats, effects, ...(noEarn ? { noEarn: true } : {}), ...(requires ? { requires } : {}) });
/** A trait a level-up can never give (a creature's nature): non-earnable. */
const nature = (name, effect, effects, kind = '', stats = '') => trait(name, effect, effects, kind, stats, true);

/** The schools a spellsword channels into its weapon (not Primal or Necrotic). */
const SPELLSWORD_SCHOOLS = ['Fire', 'Cold', 'Shock', 'Arcane', 'Holy'];

/** Core traits shipped in the Core rules library (added once; edit or delete like your own). */
export const CORE_TRAITS = [
  // ── magic ──
  trait(MAGIC_TRAIT, 'Can learn magic: without it no magic school (Fire Magic…) can be learned, and without a school no spell.', ''),
  // ── summons ──
  nature('Summoned', 'A summoned creature: it vanishes (desummoned) after 5 rounds.', 'temporary 5 vanish'),
  nature('Short-lived', 'Exists only briefly: it dies after 3 rounds.', 'temporary 3 die', 'negative'),

  // ── physical & martial ──
  trait('Tough', 'Hard to put down: +3 Health and +1 Limb Health.', '', '', 'Health +3; LimbHealth +1'),
  trait('Fleet-footed', 'Fast on their feet: +2 yards Move and +10 Athletics (including Dodge).', '', '', 'Move +2; Athletics +10'),
  trait('Nimble', 'Evasive and agile: +5 passive Defense and +10 Athletics.', '', '', 'Defense +5; Athletics +10'),
  trait('Combat Reflexes', 'Quick to react: +2 Initiative and an extra minor action each turn.', 'extra-minor', '', 'Initiative +2'),
  trait('Relentless', 'Overwhelming tempo: minor action becomes a second primary action.', 'minor-to-primary'),
  trait('Iron Grip', 'Vice-like hold: +1 Limb Health and cannot be disarmed.', 'no-condition Disarmed', '', 'LimbHealth +1'),
  trait('Fast Reload', 'Practiced hands: reloading costs one action less (a crossbow: the minor action instead of the primary; a bow: no action).', 'fast-reload', '', '', false, 'skill: Bows >= 60 | skill: Crossbows >= 60'),
  trait('Thick-skinned', 'Dense hide or muscle: +5 Defense and takes half damage from blunt hits.', 'resist blunt', '', 'Defense +5'),
  trait('Tireless', 'Deep stamina reserves: +4 Max Fatigue.', '', '', 'Fatigue +4'),
  trait('Guardian', "A wall for the party: enemies can't get past it. Their attacks and single-target spells at an ally standing behind it (farther along the line) go at the Guardian instead; allies in front of it are not covered.", 'guardian'),
  trait('Duelist', 'One blade, one free hand: +5 Defense while the off-hand is empty (no shield, no two-handed weapon), and it can Parry with a melee weapon in hand (a reaction).', 'duelist 5; parry'),
  { ...trait('Armored Veteran', 'Used to the weight: armor and shields give only half their Athletics and Stealth penalties.', ''), penalties: 'Athletics x0.5; Stealth x0.5' },
  trait('Quick Draw', 'Swaps the weapon in hand (Swap held) as a minor action instead of a primary.', 'quick-draw'),
  trait('Deadeye', 'Aimed attacks lose 10 less: an arm or leg -10, the head -30.', 'marksman 10'),
  trait('Hardy', 'Catches a second wind: once a fight, gets 2 Fatigue back at the start of its turn (once it has gained at least 2).', 'second-wind 2'),
  trait('Pathfinder', 'At home in the wild: +15 Survival and +1 yard Move.', '', '', 'Survival +15; Move +1'),

  // ── mental, social & magic ──
  trait('Double-spells', 'Rapid spellweaving: casting spells takes a minor action instead of a primary action.', 'double-spells'),
  trait('Alert', 'Sharp senses: +1 Initiative and +15 Perception.', '', '', 'Initiative +1; Perception +15'),
  trait('Quick Study', 'Learns fast: +10 skill points on every level-up after it is taken (not for the levels before).', ''),
  trait('Iron Will', 'Unshakeable resolve: immune to Frightened and Charmed.', 'no-condition Frightened; no-condition Charmed'),
  trait('Battle Cry', 'Commanding presence: +10 Intimidation, and allies within 2 yards gain Inspired (+5 to all rolls).', 'aura Inspired 2', '', 'Intimidation +10'),
  trait('Silver-tongued', 'Natural talker: +15 to its Persuasion and Deception rolls (not to the skills themselves): a show or a lie that holds up when it is hardest.', 'silver-tongue'),
  // one weapon skill each: a strong arm and a trained edge take limbs off (a cutting strike, at half the usual injury)
  ...['Blades', 'Axes and Maces', 'Polearms'].map(w => trait(`Executioner (${w})`, `Strong enough to take a limb with one blow: a cutting strike with a ${w} weapon severs a limb at half the usual injury.`, `dismember: ${w}`, '', '', false, `Vigor >= 11; skill: ${w} >= 61`)),
  // one school each: specializing pays (no focus on every school at once)
  // level 10 (only at it): a school's signature, +1 die on its spells' main roll (Combat Mode's signature-school)
  ...['Fire', 'Cold', 'Shock', 'Primal', 'Arcane', 'Necrotic', 'Holy'].map(s => trait(`Signature School (${s})`, `The signature of ${s} Magic: +1 die on its spells' main roll. A damage spell one more of its own element's die (Glacial Spike 2d6 pierce and 2d6 cold); a volley one more strike die (Meteors 3d6); a summon one more damage die on what it brings in.`, `signature-school: ${s} Magic`, '', '', false, `Level == 10; trait: ${MAGIC_TRAIT}; skill: ${s} Magic >= 99`)),
  ...['Fire', 'Cold', 'Shock', 'Primal', 'Arcane', 'Necrotic', 'Holy'].map(s => trait(`Focused Caster (${s})`, `Specialized in ${s} Magic: its spells cost 1 less Fatigue (never below 1).`, `focus: ${s} Magic`, '', '', false, `trait: ${MAGIC_TRAIT}; skill: ${s} Magic`)),
  trait('Spellwarded', 'Innate resistance to magic: takes half damage from arcane, fire, cold, and shock.', 'resist arcane; resist fire; resist cold; resist shock'),

  // ── negative / flaws ──
  trait('Frail', 'Fragile build: -2 Health and -1 Limb Health.', '', 'negative', 'Health -2; LimbHealth -1'),
  trait('Sluggish', 'Slow to react and move: -2 Initiative and -1 yard Move.', '', 'negative', 'Initiative -2; Move -1'),
  trait('Cowardly', 'Easily terrified: -15 Intimidation and takes double necrotic damage.', 'weak necrotic', 'negative', 'Intimidation -15'),
  trait('Hemophiliac', 'Wounds refuse to clot: takes double damage from cutting attacks.', 'weak cut', 'negative'),
  trait('Clumsy', 'Poor coordination: -15 Athletics (including Dodge) and -15 Stealth.', '', 'negative', 'Athletics -15; Stealth -15'),
  trait('Mana-drained', 'Cut off from magic: can never gain Magic Capacity (so no magic school and no spell).', '', 'negative', '', true, `not trait: ${MAGIC_TRAIT}`),
  trait('Berserker', 'Blood-frenzy: whenever anyone else starts bleeding it goes Berserk (+10 attack, +3 damage) and must fight that one, ally or not, until it is dead.', 'berserk', 'negative'),

  // ── creature & ancestry ──
  nature('Immaterial', 'Has no solid body: physical damage (cut, pierce, blunt, plain weapons) passes through it, and it can do no physical damage itself. Magic and other kinds of damage still work both ways.', 'immaterial'),
  nature('Undead', 'Animated by dark magic: cannot bleed, immune to poison, necrotic, fear, and sleep, but takes double holy damage.', 'undead; bloodless; immune poison; immune necrotic; no-condition Frightened; no-condition Asleep; weak holy', '', 'LimbHealth +2'),
  nature('Construct', 'Animated stone, metal, or force: +10 Defense, +4 Health, cannot bleed or sleep, weak to shock.', 'construct; bloodless; immune poison; immune necrotic; no-condition Poisoned; no-condition Asleep; no-condition Frightened; weak shock', '', 'Defense +10; Health +4'),
  trait('Regenerating', 'Knits wounds rapidly: heals 6 Health at the start of each turn, but takes double fire damage, and fire (or Burning) stops the healing until the end of its next turn.', 'regeneration 6; weak fire; seared-by fire', '', '', false, 'Level == 10'),
  trait('Thorn-hide', 'Barbed hide or reactive ward: +5 Defense and reflects half of melee/ranged injury back to the attacker.', 'reflect', '', 'Defense +5'),
  nature('Frost-born', 'Creature of winter: immune to cold and Chilled, takes double fire damage.', 'immune cold; no-condition Chilled; weak fire'),
  nature('Flame-born', 'Creature of flame: immune to fire and Burning, takes double cold damage.', 'immune fire; no-condition Burning; weak cold'),
  // ── audit additions (CORE-RULES-2.md) ──
  traitX("Smith's Prodigy", 'Forge-strong arms: a blunt hit that does at least 3/4 of the target\'s Limb Health stuns it. Comes with Smash (a strike with the weapon in hand that pushes 1 yard; primary action).', 'smith-stun', {
    requires: 'Vigor >= 10', grants: ['Smash'] }),
  traitX('Iron Fist', 'Hands like hammers: +4 damage unarmed, and it can parry with empty hands (Brawling).', 'iron-fist 4', { requires: 'Vigor >= 8; skill: Brawling' }),
  traitX('Grappler', 'A wrestler: comes with Pin (empty hands, one at a time: Pinned, rooted and -20 to attacks and skills until it breaks free with its primary action).', '', {
    requires: 'Vigor >= 8; skill: Brawling', grants: ['Pin'] }),
  traitX('Gangster', 'Shoot and step back: once a turn, after a ranged attack, it steps 3 yards back (free; the step draws no opportunity attack).', 'step-back 3', { requires: 'Level == 10; Vigor >= 8; skill: Bows >= 99 | skill: Throwing >= 99' }),
  traitX('Bridge-cover', 'Holds the line with a polearm: a reaction attack on each enemy that comes into the reach of its polearm; the first a round is free, each after it costs 1 Fatigue (free again from its own turn).', 'bridge-cover', { requires: 'Level == 10; Vigor >= 8; skill: Polearms >= 99' }),
  traitX('Trigger-discipline', 'Finger on the trigger: once a fight, a reaction shot (bow or thrown) at an enemy that moves.', 'trigger-discipline', { requires: 'skill: Bows >= 99 | skill: Throwing >= 99' }),
  traitX('Fast batter', 'Swings at anything that turns its back: an opportunity attack on every enemy that steps away from it, every time, without being asked.', 'fast-batter', { requires: 'Vigor >= 12; skill: Blades >= 99 | skill: Axes and Maces >= 99 | skill: Polearms >= 99' }),
  traitX('Devout', 'Faithful: comes with Prayer (the primary and the minor action): its next holy spell has one more die.', '', {
    grants: ['Prayer'] }),
  traitX('Sneakily', 'Hard to see: comes with Hide (a Stealth roll, primary action): -40 to attacks against it until it attacks.', '', {
    requires: 'skill: Stealth >= 50', grants: ['Hide'] }),
  traitX('Assassin', 'Strikes from the shadows: its attack rolls hit for sure while it is not seen (Hidden or Invisible), aimed shots (a headshot) too.', 'assassin', { requires: 'Level == 10; Acuity >= 8; Vigor >= 10; skill: Stealth >= 99' }),
  traitX(SOLD_SOUL, 'A pact with a dark power: it counts as Magic Capacity, but no other trait can be taken (its race\'s don\'t count), and Holy and Primal Magic are shut to it. Comes with Grant Success (no action, twice a fight): its next necrotic spell is cast at once.', '', {
    countsAs: MAGIC_TRAIT, locksTraits: true, requires: 'not skill: Holy Magic; not skill: Primal Magic',
    grants: ['Grant Success'] }),
  traitX('Bulwark', 'A wall with a shield: +10 to resist a hooked shield or a disarm. Comes with Shield Bash (the minor action, shield in hand, 1 Fatigue): 1d4, knocks down and pushes 1 yard.', 'shield-hold 10', {
    requires: 'Vigor >= 8; skill: Shield >= 50', grants: ['Shield Bash'] }),
  traitX("War God's Favor", "The war god's chosen: +2 Vigor, +5 Health, +1 Limb Health and one more damage die on melee attacks, but it can't block, parry or dodge and wears no armor.", 'no-defense-reactions; melee-die 1', {
    requires: 'Vigor >= 8', stats: 'Vigor +2; Health +5; LimbHealth +1', forbids: 'armor' }),
  traitX('Armored Caster', 'Used to casting in armor: armor hinders its spells 10 less (light none, medium -10, heavy -30).', 'armored-caster', { requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Strategist', 'Commands the field: comes with Command (the minor action, once a turn, 2 Fatigue): an ally gets an extra minor action on its next turn.', '', {
    requires: 'Acuity >= 10', grants: ['Command'] }),
  traitX('Feral', 'More beast than most: its natural bites and claws go through armor.', 'feral', { requires: 'trait: Beastkin (Wolf) | trait: Beastkin (Cat)' }),
  traitX('Controlled Chaos', 'Shapes its spells around friends: its spells never harm its own side or itself.', 'spare-allies spell', { requires: `Acuity >= 12; trait: ${MAGIC_TRAIT}` }),
  traitX(SYNERGY_TRAIT, 'Balances opposed forces: it can learn opposed schools (Fire and Cold, Necrotic and Holy, Arcane and Primal).', '', { requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Disarm Specialist', 'Takes the weapon, not the life: comes with Disarm (a strike with the weapon in hand, no damage: the target drops its weapon unless it makes a roll with it).', '', {
    grants: ['Disarm'] }),
  traitX('Performer', 'A show that stops a fight: comes with Distraction (a Persuasion roll, primary action): the target loses its next turn (resisted with Acuity).', '', {
    grants: ['Distraction'] }),
  traitX('Learned', 'Well taught: starts with two more spells.', '', { requires: 'Acuity >= 10', pools: 'Abilities +2' }),
  traitX('Ambidextrous', 'Both hands alike: using the off-hand weapon (or its item ability) is a minor action.', 'ambidextrous', { requires: 'Vigor >= 8' }),
  traitX('Need Friends', 'Never fights alone: what it summons stays 5 rounds longer and has +10 Health.', 'summoner 5 10', { requires: `trait: ${MAGIC_TRAIT}; Guile >= 8` }),
  traitX('Quick Hands', 'Fast fingers: using a consumable (a potion, a bomb) is a minor action.', 'quick-hands'),
  traitX('Fortunous', 'Born lucky: +20 to every roll. Only when the character is made.', 'luck 20', { creationOnly: true }),
  traitX('Caretaker', 'Tends its dead: the zombies and skeletons it raises have +5 Health and +4 damage.', 'caretaker', { requires: `Acuity >= 8; skill: Necrotic Magic >= 90; not race: Orc` }),
  traitX('Necromancer', 'Master of the dead: Raise Dead is cast at once (1 turn less) and takes the minor action.', 'necromancer', { requires: 'Acuity >= 10; trait: Caretaker' }),

  // ── audit additions: flaws (negative) ──
  traitX('Gourmet', 'A taste for flesh: when anyone starts bleeding (itself too) it must bite them. Comes with Eat Corpse (primary: 2d6 temporary Health from a fresh corpse) and Bite (minor, 1d3, 25% Poison, Brawling). Out of a fight the craving shows too (the AI plays it).', 'gourmet', {
    kind: 'negative', grants: ['Eat Corpse', 'Bite'] }),
  traitX('Claustrophobic', 'Walls close in: -10 to every roll inside, and it wears no helmet.', 'claustrophobic', { kind: 'negative', forbids: 'armor: Head' }),
  traitX('Brittle Bones', 'Breaks easily: takes double blunt damage and -1 Limb Health.', 'weak blunt', { kind: 'negative', stats: 'LimbHealth -1', requires: 'LimbHealth > 1' }),
  traitX('Jinxed', 'Bad luck all round: its rolls fail critically on 96-100, and so do rolls made against it.', 'jinxed', { kind: 'negative' }),
  traitX('Honourbound', 'Fights fair: no critical hits, no poison, no ambush.', 'honourbound', { kind: 'negative' }),
  traitX('Weak Constitution', 'Sickly: -4 Max Fatigue and takes double poison damage.', 'weak poison', { kind: 'negative', stats: 'Fatigue -4' }),
  traitX('Blood Magic', 'Pays in blood: its spells cost Health instead of Fatigue.', 'blood-magic', { kind: 'negative', requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Magic Anomaly', 'Wild magic: half its spells backfire (a harmful one hits the caster, a heal hurts).', 'magic-anomaly 50', { kind: 'negative', requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Allergic to Metal', 'Metal burns its skin: worn metal armor hurts it 1d6 a turn, and a metal weapon does 1d6 more to it.', 'metal-allergy', { kind: 'negative' }),
  traitX('Pacifist', 'Will not harm: deals no damage, nor does anything it summons, raises or places (control and help are fine).', 'pacifist', { kind: 'negative', requires: 'not race: Orc' }),
  traitX('Weak Willed', 'Easily overwhelmed: one minor action less each turn.', 'fewer-minor', { kind: 'negative' }),
  traitX('Loner', 'Works alone: -20 to every roll while it has allies in the fight (summons not counted).', 'loner', { kind: 'negative' }),
  traitX('Corrupted', 'Tainted: no magic heals it.', 'corrupted', { kind: 'negative' }),
  traitX('Missing Arm', 'Only one arm: one hand to hold with.', 'missing arm', { kind: 'negative' }),
  traitX('Numbness (arm)', 'A transplanted arm that never woke up: -40 to everything done with it (in a fight, its off hand).', 'numb-arm', { kind: 'negative', noEarn: true }),
  traitX('Numbness (leg)', 'A transplanted leg that never woke up: -2 yards Move.', 'numb-leg', { kind: 'negative', noEarn: true, stats: 'Move -2' }),
  traitX('Missing Leg', 'Only one leg: -2 yards Move.', 'missing leg', { kind: 'negative', stats: 'Move -2' }),
  traitX('Missing Eye', 'One eye: -10 to ranged attacks and -10 Perception.', 'one-eyed', { kind: 'negative', stats: 'Perception -10' }),
  traitX('Mage-phobic', 'Distrusts magic: will not use magic items or magic consumables.', 'mage-phobic', { kind: 'negative' }),
  traitX("War God's Curse", 'Cursed to fight: never flees or surrenders, and moves only toward its nearest enemy, never away from it or past it.', 'no-retreat; must-fight', { kind: 'negative' }),
  // ── batch 8 ──
  traitX('Healthy boy', 'Built to last: +1 Health for every level (+10 at level 10).', '', { stats: 'Health +1 per Level' }),
  traitX('Big brain', 'A deep well of focus: +1 Max Fatigue for every level (+10 at level 10).', '', { stats: 'Fatigue +1 per Level' }),
  traitX("Can't catch me!", 'Quick off the mark and quick on the move: +5 Initiative and +2 yards Move.', '', { stats: 'Initiative +5; Move +2', requires: 'trait: Pathfinder; trait: Fleet-footed' }),
  traitX('I am the wind!', 'Faster still: another +5 Initiative and +2 yards Move.', '', { stats: 'Initiative +5; Move +2', requires: "trait: Can't catch me!" }),
  traitX('Shipped', 'Speed beyond reason: Move becomes 20 yards (set, whatever else changes it).', '', { stats: 'Move = 20', requires: 'race: Human; trait: I am the wind!; trait: Heavy-feet' }),
  // batch 12: holy gifts of the faithful (Sermon, Maiden Song)
  traitX('Blessed', 'Touched by the divine: comes with Sermon (once a fight): everyone on its side within 4 yards, itself too, heals 3d6 Health.', '', {
    requires: 'race: Human; trait: Devout', grants: ['Sermon'] }),
  // Blessed Virgin (hidden, the level-10 step of the celestial path): no power of its own, only what lets it ascend. Its
  // hidden trial: summoning its patron, if the patron is a Celestial (the hidden clause), it tries to win it over (Combat
  // effect celestial-calling: a Persuasion roll, signal "celestial-calling"; Progression's milestone answers: the
  // Celestial, whose race brings Divinity)
  traitX('Blessed Virgin', 'Are you truly devoted?', 'celestial-calling', {
    hidden: true, requires: 'race: Human | race: Celestial; card: gender = female; card: sexual experience = virgin; trait: Blessed; Level == 10' }),
  traitX('Archmage', 'Master of three schools: gains six spells of its choosing.', '', { requires: `Acuity >= 12; Level == 10; 3 of: ${CORE_SKILLS.filter(x => / Magic$/.test(x.name)).map(x => `skill: ${x.name} >= 99`).join(' | ')}` }),
  // the level 10 fallback: only when no other level 10 perk can be taken. Its workings are Progression's (Core Threshold
  // XP's respec): once in a lifetime, taking it sends the character back to level 1, its Experience back, to level up
  // again to 10. Taken again after that, it is Are you... Serious? instead (nothing)
  traitX('What a horrid mess', 'What have you done...', '', { requires: 'Level == 10; no other: Level == 10' }),
  traitX('Are you... Serious?', "You couldn't help it could you?", '', { noEarn: true }),
  traitX('Heavy-feet', 'Slow and heavy-footed: moving takes the primary action, never the minor one.', 'heavy-feet', { kind: 'negative' }),
  traitX('Bunny lover', 'Simple and strong: each melee attack costs 8 Fatigue, but all the damage it deals is doubled.', 'bunny-lover', { requires: 'Acuity < 2' }),
  // Lenny, NO! (Bunny lover's next step, before It was so fluffy...): a melee attack a shield (a held item) blocks destroys it
  traitX('Lenny, NO!', 'Its melee attacks smash what blocks them: a shield (or another held item) that blocks one is destroyed.', 'lenny-no', { requires: 'trait: Bunny lover; Level >= 4; Acuity < 1' }),
  traitX('It was so fluffy...', 'Its attacks cost no Fatigue (Bunny lover\'s neither), and its melee damage rolls one more die.', 'so-fluffy; melee-die 1', { requires: 'Level == 10; trait: Bunny lover; trait: Lenny, NO!; Acuity < 2; not trait: Relentless' }),
  // ── batch 9 ──
  traitX('Let me just put that back...', 'A surgeon of the battlefield: Field Surgery (1 Fatigue: an ally gains 2d6 temporary health, every bleeding stops) and Transplant (4 Fatigue: a fresh limb in place of one an ally lost this round or the last; it is left numb).', '',
    { requires: 'Level == 10; Acuity >= 12; skill: First Aid >= 99', grants: ['Field Surgery', 'Transplant'] }),
  traitX('Field medic', 'Quick with a bandage: one bandage a turn is a free action (on itself or anyone in reach).', 'field-medic', { requires: 'skill: First Aid >= 50' }),
  traitX('Magic trick', 'Sleight of hand in a fight: comes with Feint (the minor action, 2 Fatigue): a Deception roll against the target\'s Defense, and the target can\'t block, parry or dodge for a turn.', '', {
    requires: 'skill: Deception >= 50', grants: ['Feint'] }),
  traitX('Juggler', 'Throws straight from the belt: a thrown weapon or item needn\'t be in hand.', 'juggler', { requires: 'skill: Throwing >= 50' }),
  traitX('Ninja', 'Throwing is the minor action.', 'ninja', { requires: 'trait: Juggler; skill: Throwing >= 90' }),
  traitX('Spellsword', 'Magic through the blade: comes with Channel <school> to weapon (a spell, the minor action, 2 Fatigue: +1d6 of that school\'s damage on its melee hits for 3 turns) for each of Fire, Cold, Shock, Arcane and Holy Magic it has at 50 or more.', '', {
    requires: `trait: ${MAGIC_TRAIT}; ${SPELLSWORD_SCHOOLS.map(x => `skill: ${x} Magic >= 50`).join(' | ')}; skill: Blades >= 50 | skill: Axes and Maces >= 50`,
    grants: SPELLSWORD_SCHOOLS.map(x => `Channel ${x} to weapon`) }),
  traitX('Standing-wall', "Nobody gets past: enemies can't walk past it (on a map, an enemy next to it can't move away) while it stands.", 'standing-wall', { requires: 'trait: Guardian' }),
  traitX('Madman', 'Drinks and daubs without a second thought: drinking a potion or coating a weapon is a free action.', 'madman', { requires: 'skill: Lore >= 30; Acuity < 4 | Acuity > 12' }),
  traitX('Insanity', "A broken mind: its Acuity counts as 1, and 25% of its turns are lost to madness (a d6 table: hits itself, hits an ally, flees, drops its weapon, stands still, or gives up). Its non-holy spells roll twice (the best counts) and have one more damage die.", 'insanity', { kind: 'negative', stats: 'Acuity = 1' }),
  traitX('Near-sighted', 'Poor eyes: -20 to ranged attacks and -10 Perception.', 'near-sighted', { kind: 'negative', stats: 'Perception -10' }),
  // ── batch 15 (newchanges.md) ──
  // scrolls and wands need these: the items' read-scrolls / wield-wands needs (Combat Mode's scroll and wand effects)
  traitX('Booksmart', 'Reads the arcane script: it can use spell scrolls. Nobody without it can.', 'read-scrolls', { requires: 'Acuity >= 14' }),
  traitX("You're a wizard Harry!", 'Wand-wise: it can use wands. Nobody without it can.', 'wield-wands', { requires: 'Acuity >= 16' }),
  // an archer's eye for the organs: a ranged pierce hit on the torso that isn't critical rolls 4d100 more for a critical
  traitX('Makes your teeth go gray', "Aims for the organs: a ranged piercing hit on the torso that isn't a critical rolls 4d100 more, and any critical success among them makes it a critical hit.", 'torso-shot 4', {
    requires: 'Acuity >= 10; skill: Bows >= 99 | skill: Crossbows >= 99' }),
  traitX('Not my table!', 'Its critical successes come one sooner: 01-02 instead of 01 (the 4d100 of Makes your teeth go gray too).', 'crit-range 1', {
    requires: 'Level == 10; trait: Makes your teeth go gray' }),

  // ── audit additions: special (non-earnable) ──
  traitX('Necrotic Blood', 'Dead blood: necrotic damage heals it, and healing hurts it.', 'necrotic-blood', { noEarn: true }),
  traitX('Charm-immune', "Its mind is its own: it can't be charmed or turned to the other side.", 'no-condition Charmed; no-condition Charmed animal', { noEarn: true }),
  traitX('Patron Contract', 'Bound to a patron (a twin trait: the patron has it too). Comes with Summon Patron (no school): the patron answers for 5 rounds (a Bestiary creature named in the notes; set it on the ability).', '', {
    noEarn: true, grants: ['Summon Patron'] }),
  traitX('Many Heads', 'A hydra: one bite per head each turn, and it dies only when every head is cut off.', 'heads 3', { noEarn: true }),
  traitX('Awesome Beast', 'Too mighty to fall in one stroke: it is never frozen solid, shattered or otherwise killed outright, and its limbs are never severed (crippled, they still become useless).', 'deathless; awesome-beast; no-sever', { noEarn: true }),
  // a failed resurrection (Combat Mode puts it on the sheet after the fight): nothing ever brings it back to life
  traitX('Beyond Return', 'A resurrection failed: the soul is lost for good. Nothing can ever bring this one back to life.', 'no-resurrect', { kind: 'negative', noEarn: true }),
  // spiders and arachne walk their own webs (and anyone else's): a web (an attack with the web tag) does nothing to them
  // a raid boss: more primary actions each turn (`legendary <n>`; a creature sets its own n, see Combat Mode's Core Bestiary)
  traitX('Legendary', 'A legendary beast: it acts like several creatures (more primary actions each turn). A raid boss.', 'legendary 1', { noEarn: true }),
  traitX('Web-walk', 'At home on webs: a web never holds it (no web roots or binds it).', 'immune web', { noEarn: true }),
  // batch 14: a human necromancer's path to lichdom. The Ritual's workings are hidden (hidden: the sheet and the pickers show
  // its notes only; Combat Mode neither shows nor tells it). Its Combat effect (the-ritual) sends the signal "the-ritual"
  // when one All Life Must End kills 10 or more living beings; Progression's milestone answers it (the lich, CORE-RULES-2)
  traitX('The Ritual', 'All life end', 'the-ritual', {
    hidden: true, requires: `ability: All Life Must End; not trait: ${SOLD_SOUL}; skill: Necrotic Magic >= 99; Level == 10` }),
  // Divinity: every Celestial's (the race brings it), so one raised up by its patron has it too
  traitX('Divinity', 'Chosen of the divine: comes with Maiden Song (once a week): every fallen ally within 4 yards whose body can still be raised lives again, and lost limbs grow back.', '', { noEarn: true,
    grants: ['Maiden Song'] }),
  traitX('Ascended', 'The calling is answered: raised up by its patron, a celestial now. It can grow past the usual last level (two more levels).', '', { noEarn: true }),
  // War God's Trial (hidden): dealing the killing blow to an awesome beast (its own hand, not just its party's) sends
  // "war-gods-trial" (Combat effect war-gods-trial): the War God Incarnate
  traitX("War God's Trial", 'The war god judges you. Prove yourself worthy', 'war-gods-trial', {
    hidden: true, requires: `trait: War God's Favor; trait: War God's Curse; not trait: ${MAGIC_TRAIT}; not trait: ${SOLD_SOUL}; Level == 10; skill: Blades >= 99 | skill: Axes and Maces >= 99 | skill: Polearms >= 99 | skill: Brawling >= 99` }),
  // Mail order bride! (hidden, the level-10 step): no effect of its own (an ascension perk: its Initiative 99 is the
  // Living Doll's). Fleeing alone, leaving a party of at least 4 (players or allies) behind in the fight, sends
  // "express-shipping" (Combat effect express-shipping): the Russian Doll
  traitX('Mail order bride!', 'Flee, Flee and seek freedom', 'express-shipping', { hidden: true, requires: 'trait: Shipped; trait: Sluggish; skill: Athletics >= 99; Level == 10' }),
  traitX('Incarnate', "The war god's trial is passed: a war god made flesh. It can grow past the usual last level (two more levels).", '', { noEarn: true }),
  traitX('Living Doll', 'Delivered: a Russian doll now. Initiative becomes 99 (set, whatever else changes it). It can grow past the usual last level (two more levels).', '', { noEarn: true, stats: 'Initiative = 99' }),
  traitX('Deathless', "Can't be killed outright: no instant-death ability (frozen solid, shattered, life ended, rotted away) kills it. Once a fight, when it dies the war god breathes new life into it: it rises again at full Health, every condition gone and its wounds closed (crippled limbs whole); a lost limb stays lost, and without its head it can't come back.", 'deathless; rise-again', { noEarn: true }),
  traitX('Doll-body', 'A doll, not a living thing: moving toward or away is a free action.', 'non-living; free-moves', { noEarn: true }),
  traitX('Matryoshka', 'Once a fight, the first time it drops to 0 HP, its silicone shell splits open and a smaller doll pops out at half Health, +10 Defense, every condition gone, and whole: a limb the outer shell lost or had crippled is back. Comes with Shed Shell: it can shed the shell by choice (the same, once its shell is still on). Growing the outer shell back will take 2 full rests (no rest rules yet).', 'nesting-shell', { noEarn: true,
    grants: ['Shed Shell'] }),
  // the ghoul's path (CORE-RULES-2.md): Endless Hunger (a flaw on top of Gourmet: no healing, no temporary health),
  // The Last Supper (level 10, an ascension perk: no effect of its own). Its ascension is told by the story, never
  // fought: having had all four limbs, it cuts off three of its own and eats them (Progression's narrative milestone
  // the-last-supper): the Maw, and Devoured (a corpse it eats gives it the corpse's max health, kept between fights; its own max Health is 1 for good)
  traitX('Endless Hunger', 'The hunger never closes: healing has no effect on it, and temporary health has no effect on it.', 'no-heal; no-temp-health', { kind: 'negative', requires: 'trait: Gourmet' }),
  traitX('The Last Supper', 'To consume That which you should not', '', {
    requires: 'Level == 10; trait: Gourmet; trait: Endless Hunger; no effect: heal; no effect: regeneration; no effect: drain; no effect: consecrate; no gain: Health; no gain: LimbHealth' }),
  traitX('Devoured', "The last supper is eaten: a maw now. Consuming the dead gives it their max Health as health of its own, on top of what it has and with no limit; it never wears off (only damage takes it). Its max Health is 1 for good. It can grow past the usual last level (two more levels).", 'last-supper', { noEarn: true, stats: 'Health = 1', overMax: 'Health' }),
  // the pacifist's path (CORE-RULES-2.md): Pacifist (a flaw, level 1) > Disarm Specialist > Grappler > Peacekeeper at
  // level 10, for a body of pure strength that never learned to kill: no combat skill but Brawling, no magic, nothing
  // that changes its actions (PEACEKEEPER_BARS). Its hidden trial (the stone-vow effect): a Golem kept pinned
  traitX('Peacekeeper', 'Hold hands with your own visage', 'stone-vow', {
    requires: 'Level == 10; Vigor >= 14; trait: Pacifist; trait: Disarm Specialist; trait: Grappler; not race: Part-golem; not race: Golem' }),
  traitX('Clubbish hands', "Hands of stone like clubs: it can't hold anything (no weapon, shield or item in hand). Unarmed it fights on.", 'no-hold', { kind: 'negative', noEarn: true }),
  traitX('Part stone disfigurement', 'Half its face and body are grey stone: -20 Appearance.', '', { kind: 'negative', noEarn: true, stats: 'Appearance -20' }),
  traitX('Unbroken', 'The hold outlasted the stone: a golem now, but one that was a person. Its hold is unbreakable: what it pins breaks free only with a Vigor roll at minus half its Brawling. It can grow past the usual last level (two more levels).', 'peacekeeper', { noEarn: true }),
  traitX('Monster', 'Seen as a monster: adventurers seek it out to kill it, and town folk and villagers take it for a beast made to kill them (the AI plays it).', '', { kind: 'negative', noEarn: true }),
  traitX('Lichdom', 'The Ritual is done: flesh torn away, a lich risen from it. It can grow past the usual last level (two more levels).', '', { noEarn: true }),
];

// the level 10 perks (asking level 10 exactly: the most important pick of a character): a color of their own, purple
export const LEVEL10_COLOR = '#b026ff';
for (const t of CORE_TRAITS) if (String(t.requires || '').split(';').some(x => /^level\s*==\s*10$/i.test(x.trim()))) t.color = LEVEL10_COLOR;
// what every Core trait says (traitText.js): its lore (flavor) and description (what it does, for the player), and its
// story note (`effect`, for the AI) only where it matters outside a fight and isn't on the sheet already
for (const tr of CORE_TRAITS) {
  const x = CORE_TRAIT_TEXT[tr.name];
  if (!x) continue;
  tr.description = x.description;
  if (x.lore) tr.lore = x.lore;
  tr.effect = x.note;
}
// what What a horrid mess becomes when taken again: in its place, the same purple
CORE_TRAITS.find(t => t.name === 'Are you... Serious?').color = LEVEL10_COLOR;

/**
 * The attribute each earnable positive trait needs (5 is average, 5/5/5; a level-1 character specializes by moving
 * points between attributes, 8/2/5, so 6-8 is a specialization): martial traits Vigor,
 * learned and perceptive ones Acuity, social and willful ones Guile, a school's focus the school's attribute. It
 * goes first in the trait's requires, before its own (skills, traits). Flaws and creature natures need none.
 */
const SCHOOL_ATTR = Object.fromEntries(CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => [s.name, s.attr]));
const TRAIT_ATTRS = {
  [MAGIC_TRAIT]: 'Acuity >= 6 | Guile >= 6',
  // Vigor: 6 light, 7 trained, 8 a fighter's build
  'Fleet-footed': 'Vigor >= 6', 'Iron Grip': 'Vigor >= 6', 'Fast Reload': 'Vigor >= 6', 'Tireless': 'Vigor >= 6', 'Quick Draw': 'Vigor >= 6',
  'Hardy': 'Vigor >= 6',
  'Tough': 'Vigor >= 7', 'Nimble': 'Vigor >= 7', 'Combat Reflexes': 'Vigor >= 8', 'Duelist': 'Vigor >= 7', 'Armored Veteran': 'Vigor >= 7',
  'Relentless': 'Vigor >= 10', 'Thick-skinned': 'Vigor >= 8', 'Guardian': 'Vigor >= 8', 'Thorn-hide': 'Vigor >= 8', 'Regenerating': 'Vigor >= 14',
  // Acuity
  'Quick Study': 'Acuity >= 6', 'Pathfinder': 'Acuity >= 6', 'Alert': 'Acuity >= 6',
  'Deadeye': 'Acuity >= 7', 'Double-spells': 'Acuity >= 8',
  // Guile
  'Silver-tongued': 'Guile >= 6', 'Battle Cry': 'Guile >= 7', 'Spellwarded': 'Guile >= 7',
  'Iron Will': 'Guile >= 8',
  // audit additions without an attribute in the audit: the closest fit, at the usual level-1 range (CORE-RULES-2.md)
  'Quick Hands': 'Vigor >= 6', 'Feral': 'Vigor >= 6', 'Sneakily': 'Vigor >= 6', 'Disarm Specialist': 'Vigor >= 7', 'Armored Caster': 'Vigor >= 7', 'Magic Synergy': 'Acuity >= 8',
  'Blessed': 'Guile >= 7', 'Blessed Virgin': 'Guile >= 8',
  'Devout': 'Guile >= 6', [SOLD_SOUL]: 'Guile >= 6', 'Performer': 'Guile >= 7', 'Fortunous': 'Guile >= 6',
  // batch 8: a great build for the per-level stat traits
  'Healthy boy': 'Vigor >= 14', 'Big brain': 'Acuity >= 14',
  ...Object.fromEntries(Object.entries(SCHOOL_ATTR).map(([school, attr]) => [`Focused Caster (${school.replace(/ Magic$/, '')})`, `${attr} >= 7`])),
};
for (const t of CORE_TRAITS) if (TRAIT_ATTRS[t.name]) t.requires = [TRAIT_ATTRS[t.name], t.requires].filter(Boolean).join('; ');
// Double-spells is magic: it needs Magic Capacity too
for (const t of CORE_TRAITS) if (['Double-spells'].includes(t.name)) t.requires += `; trait: ${MAGIC_TRAIT}`;
// Mana-drained shuts magic out: Magic Capacity can't be gained with it
for (const t of CORE_TRAITS) if (t.name === MAGIC_TRAIT) t.requires += '; not trait: Mana-drained';
// Peacekeeper: no combat skill but Brawling, no magic, and nothing that changes its actions (an extra or swapped
// action, something done for a cheaper action or none, an action less)
export const COMBAT_SKILLS = ['Blades', 'Axes and Maces', 'Polearms', 'Bows', 'Crossbows', 'Throwing', 'Brawling', 'Shield', 'Athletics'];
export const ACTION_CHANGE_EFFECTS = ['extra-primary', 'minor-to-primary', 'extra-minor', 'legendary', 'fewer-minor', 'double-spells', 'field-medic', 'madman',
  'ninja', 'heavy-feet', 'quick-draw', 'ambidextrous', 'quick-hands', 'necromancer', 'free-moves', 'fast-reload', 'step-back'];
export const PEACEKEEPER_BARS = [`not trait: ${MAGIC_TRAIT}`, ...COMBAT_SKILLS.filter(x => x !== 'Brawling').map(x => `not skill: ${x}`), ...ACTION_CHANGE_EFFECTS.map(x => `no effect: ${x}`)].join('; ');
for (const t of CORE_TRAITS) if (t.name === 'Peacekeeper') t.requires += `; ${PEACEKEEPER_BARS}`;

/**
 * The section each Core trait is sorted into (rules traitCategories, in the Core rules' order). A trait that names none
 * shows under Other; a test keeps every Core trait in one.
 */
const TRAIT_SECTIONS = {
  Combat: ['Makes your teeth go gray', 'Not my table!', 'Juggler', 'Ninja', 'Standing-wall', 'Bunny lover', 'Lenny, NO!', 'Combat Reflexes', 'Relentless', 'Iron Grip', 'Fast Reload', 'Guardian', 'Duelist', 'Armored Veteran', 'Quick Draw', 'Deadeye',
    'Executioner (Blades)', 'Executioner (Axes and Maces)', 'Executioner (Polearms)', "Smith's Prodigy", 'Iron Fist', 'Grappler', 'Gangster',
    'Bridge-cover', 'Trigger-discipline', 'Fast batter', 'It was so fluffy...', 'Assassin', 'Bulwark', "War God's Favor", "War God's Trial", 'Strategist', 'Disarm Specialist', 'Ambidextrous', 'Quick Hands', 'Battle Cry', 'Peacekeeper'],
  Physical: ['Tough', 'Fleet-footed', 'Nimble', 'Thick-skinned', 'Tireless', 'Hardy', 'Regenerating', 'Thorn-hide', 'Feral', 'Healthy boy', 'Big brain',
    "Can't catch me!", 'I am the wind!', 'Shipped', 'Mail order bride!', 'The Last Supper'],
  Magic: [MAGIC_TRAIT, 'Booksmart', "You're a wizard Harry!", 'Double-spells', 'Focused Caster (Fire)', 'Focused Caster (Cold)', 'Focused Caster (Shock)',
    'Focused Caster (Primal)', 'Focused Caster (Arcane)', 'Focused Caster (Necrotic)', 'Focused Caster (Holy)',
    'Signature School (Fire)', 'Signature School (Cold)', 'Signature School (Shock)', 'Signature School (Primal)', 'Signature School (Arcane)',
    'Signature School (Necrotic)', 'Signature School (Holy)', 'Spellwarded', 'Armored Caster',
    'Controlled Chaos', 'Magic Synergy', 'Need Friends', 'Caretaker', 'Necromancer', 'Sold Soul', 'Patron Contract', 'Archmage', 'Spellsword', 'The Ritual', 'Blessed Virgin'],
  'Skills and knowledge': ['Pathfinder', 'Alert', 'Quick Study', 'Sneakily', 'Learned', 'Field medic', 'Let me just put that back...', 'Madman', 'What a horrid mess', 'Are you... Serious?'],
  'Social and will': ['Iron Will', 'Silver-tongued', 'Devout', 'Blessed', 'Divinity', 'Performer', 'Fortunous', 'Magic trick'],
  'Creature nature': ['Devoured', 'Unbroken', 'Summoned', 'Short-lived', 'Immaterial', 'Undead', 'Construct', 'Frost-born', 'Flame-born', 'Necrotic Blood', 'Charm-immune', 'Many Heads', 'Awesome Beast', 'Beyond Return', 'Web-walk', 'Legendary', 'Lichdom', 'Ascended', 'Incarnate', 'Living Doll', 'Deathless', 'Doll-body', 'Matryoshka'],
  'Physical flaws': ['Clubbish hands', 'Part stone disfigurement', 'Frail', 'Sluggish', 'Heavy-feet', 'Hemophiliac', 'Clumsy', 'Brittle Bones', 'Weak Constitution', 'Allergic to Metal', 'Missing Arm', 'Missing Leg', 'Numbness (arm)', 'Numbness (leg)', 'Missing Eye', 'Near-sighted'],
  'Mental flaws': ['Monster', 'Cowardly', 'Berserker', 'Gourmet', 'Endless Hunger', 'Claustrophobic', 'Jinxed', 'Honourbound', 'Pacifist', 'Weak Willed', 'Loner', 'Corrupted', 'Mage-phobic', "War God's Curse", 'Insanity'],
  'Magic flaws': ['Mana-drained', 'Blood Magic', 'Magic Anomaly'],
};
for (const [category, names] of Object.entries(TRAIT_SECTIONS)) for (const n of names) { const t = CORE_TRAITS.find(x => x.name === n); if (t) t.category = category; }

/** Core reaction modifiers (added once): how others react to the character. A negative one gives back creation points. */
const reaction = (name, mod, effect) => ({ name, effect, groups: [{ who: 'everyone', mod }] });
export const CORE_REACTIONS = [
    reaction('Ugly', -10, 'Unpleasant to look at.'),
    reaction('Beautiful', 10, 'Striking looks.'),
    reaction('Life of the crowd', 10, 'Charming and fun company.'),
    reaction('Socially awkward', -10, 'Says the wrong thing at the wrong time.'),
    reaction('Severely disfigured', -20, 'Terrible scars or deformities.'),
    reaction('Poor hygiene', -5, 'Smells, and looks it.'),
    { ...reaction('Arrogant', -5, 'Looks down on everyone: -10 to its own social skill rolls too.'), stats: 'Persuasion -10; Deception -10; Intimidation -10' },
    // an Orc's and a wolf beastkin's (their race brings it)
    reaction('Unsettling', -10, 'Something about it is off: people are wary of it.'),
];

/**
 * A natural attack or innate power of a race (an ability of kind innate): rolled with `skill`, `dmg` of damage type
 * `type` (an effect, as a spell's). o: use (melee default · ranged), range, hits, cost + resource, effects, notes.
 */
const innate = (name, skill, dmg, type, o = {}) => ({
  name, kind: 'innate', use: o.use || 'melee', aim: 'enemy', skill, damage: '', dmgType: '', stat: '', mod: 0, duration: 0,
  resist: '', dc: '', save: 'none', defendWith: '', castTime: 0, hits: o.hits || 'roll', range: o.use === 'ranged' ? (o.range ?? 10) : 0,
  cost: o.cost || 0, resource: o.cost ? 'Fatigue' : '', effect: o.notes || '',
  effects: [dmg ? `damage ${dmg} damage-${type}` : '', o.effects || ''].filter(Boolean).join('; '),
  ...(o.anywhere ? { anywhere: true } : {}),
});

/**
 * A race (engine/race.js): what a character is born with. Its stats and effects go on a trait named after it; traits,
 * skills and abilities are library names or whole rows. All of it is free at creation and locked on the sheet.
 * playable: a player can pick it (the others are creatures, for NPCs).
 */
// undead bones (Skeleton, Lich): a lost limb or head is picked up and put back (Combat effect regrow)
const reattach = () => power('Reattach', '', { aim: 'self', effects: 'regrow', notes: 'Puts its lost bones back: every severed or crippled limb (its head too) is whole again.' });
const race = (name, playable, effect, o = {}) => ({ name, playable, effect, stats: o.stats || '', effects: o.effects || '', traits: o.traits || [], skills: o.skills || [], abilities: o.abilities || [], reactions: o.reactions || [], ...(o.noArms ? { noArms: true } : {}) });
/** A creature without arms (a wolf, a bear): no unarmed attacks, only its natural ones. */
// no arms: no weapons or armor, and hit locations without arms (Combat Mode's `body beast`: head, torso, four legs)
// an animal (the animal tag: Charm Animal works on it); o.notAnimal: a beast that is no animal (a dragon)
const beast = (name, effect, o = {}) => race(name, false, effect, { ...o, noArms: true, effects: [o.effects, 'body beast', o.notAnimal ? '' : 'animal'].filter(Boolean).join('; ') });
/** A beastkin's natural weapon: as strong as a fighter's weapon, rolled with Brawling, the minor action; medium or heavy armor stops it (Feral: it doesn't). */
const beastkinWeapon = (name, type) => innate(name, 'Brawling', '1d6+1', type, { effects: 'minor-action; beast-weapon', notes: "The minor action. It can't hurt through medium or heavy armor (Feral: it can)." });

/** Core races shipped in the Core rules library (added once; edit or delete like your own). */
export const CORE_RACES = [
  // ── playable ──
  race('Human', true, ''),
  race('Elf', true, 'Elf: keen-minded and fair, an archer born (aimed bow shots lose 10 less), but slight of build.', { stats: 'Acuity +1; Appearance +20', effects: 'aim-bonus skill-bows 10', skills: ['Bows'], traits: ['Frail'] }),
  race('Dwarf', true, 'Dwarf: stout and hard to poison, gruff, at home with axe and hammer, but slow.', { stats: 'Vigor +1; Guile -1; LimbHealth +1', effects: 'resist poison', skills: ['Axes and Maces'], traits: ['Sluggish'] }),
  race('Orc', true, 'Orc: big and strong, quick to threaten, but dull, off-putting to others, and blood sends it berserk.', { stats: 'Vigor +2; Acuity -1; Guile -1; Health +6', skills: ['Intimidation'], traits: ['Berserker'], reactions: ['Unsettling'] }),
  // beastkin: a wolf or a cat made humanoid (hands, speech, weapons), with a little of the beast left
  // no magic (Mana-drained); the bite or claws are a real weapon (Brawling, the minor action), stopped by medium or heavy armor
  race('Beastkin (Wolf)', true, 'Wolf beastkin: a wolf made humanoid; keen nose, sharp teeth, unsettling to others, and no magic.', { stats: 'Vigor +1; Acuity -1; Move +1', skills: ['Brawling', 'Survival', 'Perception'], traits: ['Mana-drained'], reactions: ['Unsettling'],
    abilities: ['Bite (Wolfkin)'] }),
  race('Beastkin (Cat)', true, 'Cat beastkin: a cat made humanoid; quick, quiet and clawed, but slight, and no magic.', { stats: 'Move +1; Initiative +1', skills: ['Brawling', 'Stealth', 'Athletics'], traits: ['Frail', 'Mana-drained'],
    abilities: ['Claws (Catkin)'] }),

  // ── creatures (not playable) ──
  race('Goblin', false, 'Goblin: small, quick and sneaky; weak in a fair fight.', { stats: 'Vigor -1; Move +1; Appearance -20', skills: ['Stealth'] }),
  beast('Wolf', 'Wolf: a fast pack hunter. No hands: no weapons or armor, does not speak.', { stats: 'Move +4; Initiative +2', skills: ['Brawling', 'Survival', 'Perception'],
    abilities: ['Bite (Wolf)'] }),
  beast('Bear', 'Bear: huge and strong, thick-hided. No hands: no weapons or armor, does not speak.', { stats: 'Vigor +3; Acuity -2; Health +4', skills: ['Brawling', 'Survival'], traits: ['Thick-skinned'],
    abilities: ['Claws (Bear)', 'Bite (Bear)'] }),
  beast('Cat', 'Cat: small, silent and quick. No hands: no weapons or armor, does not speak.', { stats: 'Vigor -3; Move +3; Initiative +2', skills: ['Stealth', 'Athletics', 'Perception'], traits: ['Nimble'],
    abilities: ['Claws (Cat)'] }),
  beast('Bird', 'Bird (crow, raven, hawk): tiny and flying, hard to hit. No hands: no weapons or armor.', { stats: 'Vigor -4; Move +10; Defense +15', skills: ['Perception'],
    abilities: ['Peck'] }),
  beast('Rat', 'Rat (a giant one): small, sneaky, comes in swarms. No hands.', { stats: 'Vigor -3; Move +1', skills: ['Stealth', 'Brawling'],
    abilities: ['Bite (Rat)'] }),
  beast('Snake', 'Snake: silent and venomous. No hands.', { stats: 'Vigor -2', skills: ['Stealth', 'Brawling'],
    abilities: ['Venomous Bite (Snake)'] }),
  beast('Spider', 'Giant spider: venomous, spins webs, climbs anywhere; no web holds it. No hands.', { stats: 'Vigor +1; Move +2', skills: ['Stealth', 'Athletics', 'Brawling'], traits: ['Web-walk'],
    abilities: ['Venomous Bite (Spider)', 'Web'] }),
  beast('Boar', 'Boar: stubborn and charging. No hands.', { stats: 'Vigor +1; Health +2', skills: ['Brawling', 'Survival'],
    abilities: ['Tusks'] }),
  race('Ogre', false, 'Ogre: huge, brutish and dull; swings clubs and fists.', { stats: 'Vigor +4; Acuity -2; Health +4; Appearance -20', skills: ['Axes and Maces', 'Brawling', 'Intimidation'], traits: ['Sluggish'],
    abilities: ['Slam (Ogre)'] }),
  race('Troll', false, 'Troll: tall, clawed and regenerating; fire stops its healing.', { stats: 'Vigor +4; Acuity -2; Health +3', skills: ['Brawling', 'Intimidation'], traits: ['Regenerating'],
    abilities: ['Claws (Troll)'] }),
  race('Giant', false, 'Giant: as tall as a house; every blow throws people around.', { stats: 'Vigor +6; Acuity -1; Health +6; LimbHealth +2', skills: ['Brawling', 'Intimidation', 'Throwing'], traits: ['Sluggish'],
    abilities: ['Stomp'] }),
  race('Demon', false, 'Demon: a fiend of fire and fear; holy power burns it.', { stats: 'Vigor +2; Guile +1; Health +2', effects: 'immune fire; no-condition Burning; weak holy', skills: ['Brawling', 'Intimidation', 'Deception'],
    abilities: ['Claws (Demon)'] }),
  race('Ghost', false, 'Ghost: an immaterial dead spirit; weapons pass through it.', { stats: 'Vigor -2; Move +2', skills: ['Stealth', 'Intimidation'], traits: ['Immaterial', 'Undead'],
    abilities: ['Chilling Touch (Ghost)', 'Wail (Ghost)'] }),
  race('Skeleton', false, 'Skeleton: animated bones; arrows and blades find little to hit. Losing its head does not stop it, and it can put lost bones back (Reattach).', { stats: 'Acuity -2', effects: 'resist pierce; survive-sever: head', traits: ['Undead'], abilities: ['Reattach'] }),
  race('Zombie', false, 'Zombie: a shambling animated corpse.', { stats: 'Acuity -3; Health +2', traits: ['Undead', 'Sluggish'], skills: ['Brawling'],
    abilities: ['Bite (Zombie)'] }),
  race('Fire Elemental', false, 'Fire elemental: living flame; water and cold hurt it.', { stats: 'Move +2', traits: ['Flame-born', 'Construct'],
    abilities: ['Burning Touch'] }),
  race('Ice Elemental', false, 'Ice elemental: living ice; fire melts it.', { stats: 'Move +1', traits: ['Frost-born', 'Construct'],
    abilities: ['Frost Touch', 'Ice Shard'] }),
  race('Water Elemental', false, 'Water elemental: a body of water; crushes, drowns and sweeps away. Lightning runs through it.', { stats: 'Move +1', effects: 'resist fire', traits: ['Construct'],
    abilities: ['Engulf', 'Water Jet', 'Crashing Wave'] }),
  race('Earth Elemental', false, 'Earth elemental: living stone and soil; slow, heavy, and the earth itself grabs and poisons.', { stats: 'Vigor +3; Health +4', traits: ['Construct', 'Thick-skinned', 'Sluggish'],
    abilities: ['Slam (Earth Elemental)', 'Grasping Earth', 'Spore Burst'] }),
  race('Lightning Elemental', false, 'Lightning elemental: living lightning; fast, and every touch stuns.', { stats: 'Move +4; Initiative +3', effects: 'immune shock; bloodless; immune poison',
    abilities: ['Shock Touch', 'Lightning Arc'] }),
  race('Air Elemental', false, 'Air elemental: living wind, with no body to cut or pierce; it hits with force and throws people around.', { stats: 'Vigor -1; Move +6; Defense +10', effects: 'immune physical; bloodless; immune poison',
    abilities: ['Gust', 'Whirlwind'] }),
  race('Lamia', false, 'Lamia: a woman above, a great snake below; a beguiling sorceress with a venomous bite.', { stats: 'Acuity +2; Guile +1; Appearance +20', skills: ['Persuasion', 'Deception', 'Stealth'], traits: [MAGIC_TRAIT],
    abilities: ['Venomous Bite (Lamia)', 'Constrict'] }),
  race('Harpy', false, 'Harpy: a winged woman with a bird\'s talons; quick-witted, cruel, and hard to catch.', { stats: 'Vigor -1; Acuity +2; Move +6; Defense +5', skills: ['Perception', 'Intimidation'], traits: [MAGIC_TRAIT],
    abilities: ['Talons', 'Shriek'] }),
  race('Arachne', false, 'Arachne: a spider below, a human above; a cunning weaver of webs and spells; no web holds her.', { stats: 'Vigor +1; Acuity +2; Move +1', skills: ['Stealth', 'Athletics'], traits: [MAGIC_TRAIT, 'Web-walk'],
    abilities: ['Venomous Bite (Arachne)', 'Web'] }),
  // a dragon's mind is hard to sway (strong-mind: an ancient one more), and its fire spares its own side
  beast('Dragon', 'Dragon: an ancient winged terror; breathes fire. Its mind is hard to sway, and its breath spares its own side.', { notAnimal: true, stats: 'Vigor +6; Acuity +2; Guile +2; Health +10; LimbHealth +2; Defense +10; Move +5', effects: 'immune fire; no-condition Burning; no-condition Frightened; strong-mind 30; spare-allies', skills: ['Brawling', 'Intimidation', 'Perception', 'Lore'], traits: ['Awesome Beast'],
    abilities: ['Bite (Dragon)', 'Claws (Dragon)', 'Fire Breath'] }),
  // ── audit additions (CORE-RULES-2.md) ──
  race('Fairy', false, 'Fairy: tiny, winged and fey; hard to hit, quick with primal magic, frail.', { stats: 'Vigor -4; Acuity +2; Guile +1; Move +6; Defense +15; Appearance +20', skills: ['Primal Magic', 'Perception', 'Stealth'], traits: [MAGIC_TRAIT, 'Frail'],
    abilities: ['Mushroom Cloud', 'Sleep Mist', 'Purge'] }),
  race('Celestial', false, 'Celestial: a being of the heavens; holy fire and healing, and necrotic power wounds it.', { stats: 'Vigor +2; Guile +3; Health +4; Appearance +20', effects: 'immune holy; weak necrotic; death-ward', skills: ['Holy Magic', 'Blades', 'Persuasion'], traits: [MAGIC_TRAIT, 'Iron Will', 'Divinity'],
    abilities: ['Holy Spark', 'Divine Heal', 'Bless'] }),
  // batch 14: the ascensions' race templates (a character keeps its own rows on top)
  race('War God Incarnate', false, 'War god incarnate: the war god made flesh; no instant death takes it. Its wounds never heal back: a lost limb stays lost, even when it rises from death. Losing its head is the end: nothing ever brings it back.', { stats: 'Vigor +4; Guile +2; Health +10; LimbHealth +2', effects: 'no-regrow; final-sever: head', skills: ['Blades', 'Axes and Maces', 'Polearms', 'Intimidation'], traits: ['Deathless', 'Iron Will'] }),
  race('Russian Doll', false, 'Russian doll: a painted silicone doll come alive, soft as skin, hollow and lovely; its silicone mends, so it heals like flesh. It moves as if it weighs nothing.', { stats: 'Appearance +20', traits: ['Doll-body', 'Matryoshka'] }),
  // The Last Supper's ascension: no limbs, no eyes, one gigantic mouth with hundreds of razor teeth (Combat Mode's maw
  // body: nothing to aim at but the maw). An old maw that ate its way through the centuries is an awesome beast: nothing
  // kills it outright while its health is above 30 (ancient-maw)
  race('Maw', false, 'Maw: no limbs, no eyes, only one gigantic mouth ringed with hundreds of razor teeth. Nothing but hunger.', { noArms: true, effects: 'body maw; ancient-maw 60 30',
    abilities: ['Bite (Maw)', 'Tongue'] }),
  race('Spirit', false, 'Spirit: a primal celestial, a nature spirit of wood and beast; no body to cut, primal magic in its voice.', { stats: 'Acuity +2; Guile +2; Move +3', effects: 'immune poison; weak necrotic', skills: ['Primal Magic', 'Perception'], traits: ['Immaterial', MAGIC_TRAIT],
    abilities: ['Toxic Dart', 'Purge', 'Summon Wolf'] }),
  // the hydra body (Combat Mode: heads that can be cut off, one bite each; it dies only when they are all gone)
  race('Hydra', false, 'Hydra: a many-headed serpent; one bite for every head, and it dies only when the last head is cut off. No hands.', { noArms: true, stats: 'Vigor +4; Acuity -2; Health +6; LimbHealth +1', effects: 'animal', skills: ['Brawling', 'Perception'], traits: ['Many Heads', 'Awesome Beast', 'Regenerating'],
    abilities: ['Bite (Hydra)'] }),
  race('Golem', false, 'Golem: a giant of animated stone; slow, heavy and very hard to hurt.', { stats: 'Vigor +5; Acuity -3; Health +6; LimbHealth +2', effects: 'resist cut; resist pierce', traits: ['Construct', 'Sluggish'], skills: ['Brawling'],
    abilities: ['Slam (Golem)'] }),
  // the pacifist's failed trial (Progression's part-golem milestone): the hold broke after 5 turns, half stone for good
  race('Part-golem', false, 'Part-golem: half flesh, half stone; slow, club-handed and disfigured, left halfway for good.', { stats: 'Acuity -2', traits: ['Sluggish', 'Part stone disfigurement', 'Clubbish hands'] }),
  race('Lich', false, 'Lich: an undead sorcerer who cheated death; necrotic and cold magic, and holy power burns it. Losing its head does not stop it, and it can put lost limbs back (Reattach).', { stats: 'Acuity +3; Guile +2; Health +2', effects: 'survive-sever: head', skills: [{ name: 'Necrotic Magic', level: 99 }, { name: 'Cold Magic', level: 99 }, { name: 'Lore', level: 99 }], traits: ['Undead', MAGIC_TRAIT],
    abilities: ['Life Drain (Lich)', 'Dread (Lich)', 'Frost Shard', 'Raise Dead (Lich)', 'Reattach'] }),
  race('Wraith', false, 'Wraith: a stronger ghost, a shade of hate; immaterial, a chilling touch, a wail, and Blight.', { stats: 'Acuity +1; Guile +2; Move +2; Health +2', skills: ['Stealth', 'Intimidation', 'Necrotic Magic'], traits: ['Immaterial', 'Undead'],
    abilities: ['Chilling Touch (Wraith)', 'Wail (Wraith)', 'Blight'] }),
  // ── third batch (CORE-RULES-2.md): what the new spells bring ──
  race('Greater Lightning Elemental', false, 'Greater lightning elemental: a storm given a body; faster and deadlier than a lightning elemental, and every touch stuns.', { stats: 'Vigor +2; Move +5; Initiative +4; Health +6', effects: 'immune shock; bloodless; immune poison',
    abilities: ['Storm Touch', 'Lightning Bolt (Greater Lightning Elemental)'] }),
  beast('Ice Wall', 'Ice wall: a block of ice one yard wide; nothing passes through it. It does not move or act.', { notAnimal: true, stats: 'Health = 15; Move = 0', effects: 'wall; immune cold; immune poison; bloodless' }),
  beast('Living Tree', 'Living tree: an angry tree, rooted for good and solid (only the immaterial pass through it); it binds with its roots and slams with its branches, two attacks a turn. Fire hurts it.', { notAnimal: true, stats: 'Vigor +3; Health = 30; Move = 0', effects: 'solid; weak fire; extra-primary; bloodless', skills: ['Brawling'],
    abilities: ['Root-bind', 'Branch-slam'] }),
];

// ── the abilities traits and races bring (every ability is in the library; a trait's grants and a race's abilities name
// them). None of them is a spell that can be picked: a trait or a race gives them.
/** The abilities traits bring (their grants). */
const TRAIT_ABILITIES = [
  power('Smash', 'Axes and Maces', { effects: 'with-weapon; push 1', notes: 'A strike with the weapon in hand that throws the target back 1 yard.' }),
  power('Pin', 'Brawling', { effects: 'pin', notes: 'Pins the one hit: rooted and -20 until it breaks free (its primary action). Empty hands; one at a time.' }),
  power('Prayer', '', { kind: 'prayer', aim: 'self', effects: 'full-action; prayer', notes: 'Its next holy spell has one more die.' }),
  power('Hide', 'Stealth', { aim: 'self', hits: 'direct', effects: 'hide', notes: '-40 to attacks against it until it attacks (2 turns).' }),
  power('Grant Success', '', { aim: 'self', effects: 'free-action; grant-success', notes: 'Its next necrotic spell is cast at once (a spell of several turns in one). Twice a fight.' }),
  power('Shield Bash', 'Shield', { damage: '1d4', type: 'blunt', cost: 1, effects: 'minor-action; shield-bash; knockdown; push 1', notes: 'Knocks the target down and 1 yard back.' }),
  power('Command', '', { use: 'ranged', aim: 'ally', range: 20, cost: 2, effects: 'minor-action; command', notes: 'An ally gets an extra minor action on its next turn. Once a turn.' }),
  power('Disarm', '', { effects: 'with-weapon; disarm-strike', notes: 'A weapon roll against its Defense: no damage, the target drops its weapon (it resists with the weapon\'s skill).' }),
  power('Distraction', 'Persuasion', { use: 'ranged', range: 10, hits: 'direct', effects: 'distract; mental', notes: 'The target loses its next turn (resisted with Acuity; a strong mind, a dragon\'s, rarely falls for it).' }),
  power('Eat Corpse', '', { range: 1, aim: 'any', effects: 'eat-corpse', notes: 'Eats from a fresh corpse within reach: 2d6 temporary Health.' }),
  power('Bite', 'Brawling', { damage: '1d3', type: 'pierce', effects: 'minor-action; venom-chance 25', notes: 'A festering bite: 25% chance to Poison.' }),
  power('Sermon', '', { aim: 'self', effects: 'burst-allies 4; heal 3d6; once-a-fight', notes: 'Its own side within 4 yards (itself too) heals 3d6 Health. Once a fight.' }),
  power('Field Surgery', '', { aim: 'ally', cost: 1, effects: 'field-surgery', notes: 'An ally gains 2d6 temporary health, and every bleeding stops (a severed limb\'s too).' }),
  power('Transplant', '', { aim: 'ally', cost: 4, effects: 'transplant', notes: 'A fresh limb in place of an arm or leg another lost this round or the last. It is left with Numbness of that limb; never a second numb arm, or leg.' }),
  power('Feint', 'Deception', { cost: 2, effects: 'minor-action; feint', notes: "A Deception roll against the target's Defense: on a success it can't block, parry or dodge for a turn." }),
  power('Summon Patron', '', { aim: 'self', cost: 6, effects: 'summon Patron, 1, 5', notes: 'The patron (a Bestiary creature named Patron: rename it on the ability) fights for the summoner for 5 rounds.' }),
  // a Holy spell every Celestial has (Divinity, the race's), never learned: no roll, once a day
  { ...power('Maiden Song', 'Holy Magic', { kind: 'spell', aim: 'self', hits: 'auto', effects: 'raise-fallen 4 0.25; regrow; once-a-day', notes: 'Tier 3 holy spell, once a day (no Fatigue). Every fallen ally within 4 yards (fresh or decayed body) lives again with a quarter of its Health; severed and crippled limbs grow back.' }),
    category: 'Holy Magic', color: SCHOOL_COLOR.Holy, noEarn: true },
  power('Shed Shell', '', { aim: 'self', effects: 'shed-shell', notes: 'Sheds its silicone shell by choice: a smaller doll steps out at half Health, +10 Defense, every condition gone, and whole (lost and crippled limbs back). Only while it still has its shell.' }),
  // Spellsword's Channel <school> to weapon: spells, but never learned (only Spellsword gives them, each while its school is at 50)
  ...SPELLSWORD_SCHOOLS.map(x => ({ ...power(`Channel ${x} to weapon`, `${x} Magic`, { kind: 'spell', aim: 'self', hits: 'direct', cost: 2, effects: `minor-action; channel-${x.toLowerCase()}`,
    notes: `Tier 2 ${x.toLowerCase()} spell, 2 Fatigue. The weapon in hand does +1d6 ${x.toLowerCase()} on its melee hits for 3 turns.` }), requires: `skill: ${x} Magic >= 50`, category: `${x} Magic`, color: SCHOOL_COLOR[x], noEarn: true })),
];
/**
 * The abilities races bring: natural attacks and innate powers. A name several races share with other numbers is
 * named after its race ("Bite (Wolf)", "Bite (Rat)").
 */
// a race's own spells (never learned, no school level asked): the Celestial's Divine Heal, the Lich's cheaper
// necromancy (Life Drain, Dread and Raise Dead at a lower Fatigue)
const raceSpell = (name, school, tier, cost, o) => { const r = { ...spell(name, school, tier, cost, o), noEarn: true }; delete r.requires; return r; };
const RACE_ABILITIES = [
  raceSpell('Divine Heal', 'Holy', 1, 2, { range: 1, effects: 'heal 3d6; first-aid', notes: 'Heals the one touched for 3d6 and stops bleeding (not a severed limb).' }),
  raceSpell('Life Drain (Lich)', 'Necrotic', 2, 2, { damage: '2d6', range: 15, effects: 'drain', notes: 'The caster heals by the damage done.' }),
  raceSpell('Dread (Lich)', 'Necrotic', 2, 1, { aim: 'enemy', hits: 'direct', range: 15, effects: 'fear', notes: 'Frightened of the caster for 2 turns (resisted with Guile).' }),
  raceSpell('Raise Dead (Lich)', 'Necrotic', 2, 4, { aim: 'any', hits: 'auto', range: 10, castTime: 1, effects: 'animate-corpse Zombie Skeleton', notes: 'A corpse rises and fights for the caster until it is killed: a fresh one as a Zombie, a decayed one as a Skeleton (Bestiary creatures). A destroyed corpse cannot rise; a corpse rises again once the one it became is killed.' }),
  beastkinWeapon('Bite (Wolfkin)', 'pierce'),
  beastkinWeapon('Claws (Catkin)', 'cut'),
  innate('Bite (Wolf)', 'Brawling', '1d6', 'pierce', { effects: 'knockdown', notes: 'Drags the one bitten to the ground.' }),
  innate('Claws (Bear)', 'Brawling', '1d8', 'cut'),
  innate('Bite (Bear)', 'Brawling', '1d6', 'pierce', { effects: 'grapple', notes: 'Holds on: Grappled.' }),
  innate('Claws (Cat)', 'Brawling', '1d3', 'cut'),
  innate('Peck', 'Brawling', '1d3', 'pierce'),
  innate('Bite (Rat)', 'Brawling', '1d4', 'pierce', { effects: 'bleed', notes: 'A dirty bite that bleeds.' }),
  innate('Venomous Bite (Snake)', 'Brawling', '1d4', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Venomous Bite (Spider)', 'Brawling', '1d6', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Web', 'Athletics', '', '', { use: 'ranged', range: 10, effects: 'bind; web', notes: 'Shoots a sticky web: Rooted for 2 rounds (spiders and arachne walk webs: Web-walk).' }),
  innate('Tusks', 'Brawling', '1d6', 'pierce', { effects: 'knockdown', notes: 'A goring charge knocks the target down.' }),
  innate('Slam (Ogre)', 'Brawling', '1d6', 'blunt', { effects: 'knockdown', notes: 'A huge fist knocks the target down.' }),
  innate('Claws (Troll)', 'Brawling', '1d8', 'cut'),
  innate('Stomp', 'Brawling', '2d6', 'blunt', { effects: 'knockdown; push 3', notes: 'Throws the target 3 yards and down.' }),
  innate('Claws (Demon)', 'Brawling', '1d8', 'cut', { effects: 'burn', notes: 'Burning claws set the one hit on fire.' }),
  innate('Chilling Touch (Ghost)', 'Brawling', '1d6', 'cold', { effects: 'chill', notes: 'A cold that numbs: Chilled.' }),
  innate('Wail (Ghost)', 'Intimidation', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'fear', notes: 'Frightened for 2 turns (resisted with Guile).' }),
  reattach(),
  innate('Bite (Zombie)', 'Brawling', '1d4', 'pierce', { effects: 'rot', notes: 'A rotting bite: Rotting for 3 turns.' }),
  innate('Burning Touch', 'Brawling', '1d6', 'fire', { effects: 'burn', notes: 'Sets the one touched on fire.' }),
  innate('Frost Touch', 'Brawling', '1d6', 'cold', { effects: 'chill', notes: 'Numbs the one touched: Chilled.' }),
  innate('Ice Shard', 'Throwing', '1d6', 'cold', { use: 'ranged', range: 15 }),
  innate('Engulf', 'Brawling', '1d6', 'blunt', { effects: 'grapple', notes: 'Pulls the one hit inside to drown: Grappled.' }),
  innate('Water Jet', 'Throwing', '1d4', 'blunt', { use: 'ranged', range: 15, effects: 'push 2', notes: 'A blast of water throws the target back 2 yards.' }),
  innate('Crashing Wave', 'Brawling', '1d6', 'blunt', { use: 'ranged', range: 10, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; push 3; knockdown', notes: 'A wave over everyone near the spot: thrown 3 yards and down (3 Fatigue).' }),
  innate('Slam (Earth Elemental)', 'Brawling', '1d8', 'blunt', { effects: 'knockdown', notes: 'A stone fist knocks the target down.' }),
  innate('Grasping Earth', 'Brawling', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'bind', notes: 'The ground closes on the target\'s feet: Rooted for 2 rounds.' }),
  innate('Spore Burst', 'Brawling', '', '', { use: 'ranged', range: 10, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; poison', notes: 'Poisonous spores from the soil: everyone near the spot is Poisoned (3 Fatigue).' }),
  innate('Shock Touch', 'Brawling', '1d6', 'shock', { effects: 'stun', notes: 'The one touched loses its next primary action.' }),
  innate('Lightning Arc', 'Throwing', '1d8', 'shock', { use: 'ranged', range: 20, effects: 'armor-pierce 10', notes: 'Goes through armor.' }),
  innate('Gust', 'Brawling', '1d4', 'blunt', { use: 'ranged', range: 10, effects: 'push 4; knockdown', notes: 'A blast of wind throws the target 4 yards and down.' }),
  innate('Whirlwind', 'Brawling', '1d6', 'blunt', { use: 'ranged', range: 10, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; push 3', notes: 'A whirlwind at a spot: everyone near it is hit and thrown 3 yards (3 Fatigue).' }),
  innate('Venomous Bite (Lamia)', 'Brawling', '1d4', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Constrict', 'Brawling', '1d6', 'blunt', { effects: 'grapple', notes: 'Coils around the target: Grappled.' }),
  innate('Talons', 'Brawling', '1d6', 'cut'),
  innate('Shriek', 'Intimidation', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'fear', notes: 'Frightened for 2 turns (resisted with Guile).' }),
  innate('Venomous Bite (Arachne)', 'Brawling', '1d6', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Bite (Dragon)', 'Brawling', '2d6', 'pierce'),
  innate('Claws (Dragon)', 'Brawling', '1d8+2', 'cut'),
  innate('Fire Breath', 'Brawling', '3d6', 'fire', { use: 'ranged', range: 15, hits: 'direct', cost: 4, anywhere: true, effects: 'blast 3; burn', notes: 'A cone of flame (4 Fatigue).' }),
  innate('Bite (Maw)', 'Brawling', '3d6', 'pierce', { effects: 'bleed', notes: 'Hundreds of razor teeth: Bleeding.' }),
  innate('Tongue', 'Brawling', '', '', { use: 'ranged', range: 6, effects: 'minor-action; pull 6; pin', notes: 'A tongue lashes out up to 6 yards and drags the one it catches right into the mouth: Pinned.' }),
  innate('Bite (Hydra)', 'Brawling', '1d8', 'pierce'),
  innate('Slam (Golem)', 'Brawling', '1d10', 'blunt', { effects: 'knockdown', notes: 'A stone fist knocks the target down.' }),
  innate('Chilling Touch (Wraith)', 'Brawling', '1d8', 'cold', { effects: 'chill', notes: 'A cold that numbs: Chilled.' }),
  innate('Wail (Wraith)', 'Intimidation', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'fear; mental', notes: 'Frightened for 2 turns (resisted with Guile).' }),
  innate('Storm Touch', 'Brawling', '2d6', 'shock', { effects: 'stun', notes: 'The one touched loses its next primary action.' }),
  innate('Lightning Bolt (Greater Lightning Elemental)', 'Throwing', '2d6', 'shock', { use: 'ranged', range: 30, effects: 'armor-pierce 10', notes: 'Goes through armor.' }),
  innate('Root-bind', 'Brawling', '', '', { effects: 'bind; reach 7', notes: 'Roots burst up under someone up to 8 yards away: Rooted.' }),
  innate('Branch-slam', 'Brawling', '1d6', 'blunt', { notes: 'A heavy branch.' }),
];
/**
 * The abilities of Combat Mode's Core creatures (its Bestiary): an older dragon's breath, in place of the Dragon race's
 * Fire Breath (the creature's build names it with `replaces`).
 */
// more: effects of its own (the Ancient Dragon's: whoever it kills is burned to a crisp, never brought back)
const breath = (age, dice, range, cost, blast, notes, more = '') => innate(`Fire Breath (${age})`, 'Brawling', dice, 'fire', { use: 'ranged', range, hits: 'direct', cost, anywhere: true, effects: [`blast ${blast}; burn`, more].filter(Boolean).join('; '), notes });
const CREATURE_ABILITIES = [
  breath('Young Dragon', '4d6', 20, 4, 4, 'A cone of flame (4 Fatigue).'),
  breath('Adult Dragon', '5d6', 25, 5, 5, 'A cone of flame (5 Fatigue).'),
  breath('Ancient Dragon', '6d6', 30, 8, 5, 'A storm of flame (8 Fatigue). Whoever it kills is burned to a crisp: the body can never be raised or brought back.', 'corpse destroyed'),
];
// an item's ability rolled with a school (a wand, a scroll) has the school's outline like its spells
const schoolColored = (a) => { const c = SCHOOL_COLOR[String(a.skill || '').replace(/ Magic$/, '')]; return c ? { ...a, color: c } : a; };
CORE_ABILITIES.push(...TRAIT_ABILITIES, ...RACE_ABILITIES, ...CREATURE_ABILITIES, ...ITEM_ABILITIES.map(schoolColored));
// the library's sections: a spell under its school, an item's use under Items, every other ability (a trait's, a race's) under Innate
for (const a of CORE_ABILITIES) if (!a.category) a.category = 'Innate';

