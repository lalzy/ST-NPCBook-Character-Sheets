// Core spells, trait-granted abilities, racial abilities, creature abilities, and item abilities.
import { SCHOOL_COLOR, SPELL_TIER_SKILL, SPELLSWORD_SCHOOLS } from './skills.js';
import { ITEM_ABILITIES } from './items.js';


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
  spell('Cauterize', 'Fire', 1, 2, { aim: 'any', damage: '1', hits: 'auto', range: 1, effects: 'first-aid; tourniquet', notes: 'Sears a wound shut: 1 fire damage, stops bleeding and one severed limb; on a hydra\'s bloody head stump, permanently cauterizes it so the head cannot regrow.' }),
  spell('Summon Fire Spirit', 'Fire', 3, 7, { aim: 'self', effects: 'summon Fire Spirit, 1, 5', notes: 'A fire spirit fights for the caster for 5 rounds (a Bestiary creature named Fire Spirit).' }),
  // ── Cold ──
  spell('Frost Shard', 'Cold', 1, 1, { damage: '1d4', range: 20, effects: 'damage 1d4 damage-cut', notes: 'A sharp shard of ice: 1d4 cold and 1d4 cut.' }),
  spell('Freezing Grasp', 'Cold', 1, 2, { use: 'melee', damage: '1d6', effects: 'chill', notes: 'Numbs the one touched: no minor action, no move next turn.' }),
  spell('Ice Bind', 'Cold', 2, 3, { aim: 'enemy', hits: 'direct', range: 15, effects: 'bind', notes: "Ice locks the target's feet: Rooted for 2 rounds." }),
  spell('Frost Armor', 'Cold', 2, 3, { aim: 'self', range: 0, effects: 'armor-buff', notes: 'A coat of ice: +10 Defense for 3 turns.' }),
  spell('Ice Slick', 'Cold', 2, 2, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 2; knockdown; slow; ground', notes: 'Ice over the ground: everyone on it falls prone and is Slowed (ground hazard).' }),
  spell('Ice Lance', 'Cold', 2, 3, { damage: '1d6', range: 25, effects: 'damage 1d6 damage-pierce; chill', notes: 'A spear of ice: 1d6 cold and 1d6 pierce, Chilled (no minor action, no move next turn).' }),
  spell('Blizzard', 'Cold', 3, 8, { anywhere: true, damage: '3d6', range: 30, castTime: 2, effects: 'blast 4; slow; zone 4 3 1d6', notes: 'Freezing wind and ice over a wide area; everyone hit is Slowed. The storm stays 3 rounds: whoever is inside at the end of a round takes 1d6 cold and is Slowed.' }),
  spell('Snowball', 'Cold', 1, 1, { damage: '1d6', range: 20, effects: 'slow', notes: 'A hard-packed snowball: 1d6 cold and Slowed.' }),
  spell('Freeze', 'Cold', 1, 1, { aim: 'any', hits: 'auto', range: 10, effects: 'cure Burning', notes: 'Freezes water and puts out fire: ends Burning on the target; on a hydra\'s bloody head stump, freezes it to halt regrowth (until shattered by a blunt attack). Out of combat: freezes a pond, a puddle, a flame.' }),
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
  spell('Divine Wrath', 'Holy', 3, 4, { anywhere: true, damage: '4d6', range: 30, castTime: 2, effects: 'blast 3; smite', notes: 'Holy fire from above.' }),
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

const innate = (name, skill, dmg, type, o = {}) => ({
  name, kind: 'innate', use: o.use || 'melee', aim: o.aim || 'enemy', skill, damage: '', dmgType: '', stat: '', mod: 0, duration: 0,
  resist: '', dc: '', save: 'none', defendWith: '', castTime: 0, hits: o.hits || 'roll', range: o.use === 'ranged' ? (o.range ?? 10) : 0,
  cost: o.cost || 0, resource: o.cost ? 'Fatigue' : '', effect: o.notes || '',
  effects: [dmg ? `damage ${dmg} damage-${type}` : '', o.effects || ''].filter(Boolean).join('; '),
  ...(o.anywhere ? { anywhere: true } : {}),
  ...(o.color ? { color: o.color } : {}),
});

/**
 * A race (engine/race.js): what a character is born with. Its stats and effects go on a trait named after it; traits,
 * skills and abilities are library names or whole rows. All of it is free at creation and locked on the sheet.
 * playable: a player can pick it (the others are creatures, for NPCs).
 */
// undead bones (Skeleton, Lich): a lost limb or head is picked up and put back (Combat effect regrow)
const reattach = () => power('Reattach', '', { aim: 'self', effects: 'regrow', notes: 'Puts its lost bones back: every severed or crippled limb (its head too) is whole again.' });
const beastkinWeapon = (name, type) => innate(name, 'Brawling', '1d6+1', type, { effects: 'minor-action; beast-weapon', notes: "The minor action. It can't hurt through medium or heavy armor (Feral: it can)." });

const TRAIT_ABILITIES = [
  power('Smash', 'Maces', { effects: 'with-weapon; push 1', notes: 'A strike with the weapon in hand that throws the target back 1 yard.' }),
  power('Pin', 'Brawling', { effects: 'pin', notes: 'Pins the one hit: rooted and -20 until it breaks free (its primary action). Empty hands; one at a time.' }),
  power('Prayer', '', { kind: 'prayer', aim: 'self', effects: 'full-action; prayer', notes: 'Its next holy spell has one more die.' }),
  power('Hide', 'Stealth', { aim: 'self', hits: 'direct', effects: 'hide', notes: 'A Stealth roll: on success you are hidden.' }),
  power('Grant Success', '', { aim: 'self', effects: 'free-action; grant-success', notes: 'Its next necrotic spell is cast at once (a spell of several turns in one). Twice a fight.' }),
  power('Shield Bash', 'Shield', { damage: '1d4', type: 'blunt', cost: 1, effects: 'minor-action; shield-bash; knockdown; push 1', notes: 'Knocks the target down and 1 yard back.' }),
  power('Command', '', { use: 'ranged', aim: 'ally', range: 20, cost: 2, effects: 'minor-action; command', notes: 'An ally gets an extra minor action on its next turn. Once a turn.' }),
  power('Disarm', '', { effects: 'with-weapon; disarm-strike', notes: 'A weapon roll against its Defense: no damage, the target drops its weapon (it resists with the weapon\'s skill).' }),
  power('Distraction', 'Persuasion', { use: 'ranged', range: 10, hits: 'direct', effects: 'distract; mental', notes: 'The target loses its next turn (resisted with Acuity; a strong mind, a dragon\'s, rarely falls for it).' }),
  power('Eat Corpse', '', { range: 1, aim: 'any', effects: 'eat-corpse', notes: 'Eats from a fresh corpse within reach: 2d6 temporary Health.' }),
  power('Bite', 'Brawling', { damage: '1d3', type: 'pierce', effects: 'minor-action; venom-chance 25', notes: 'A festering bite: 25% chance to Poison.' }),
  power('Sermon', '', { aim: 'self', effects: 'burst-allies 4; heal 3d6; once-a-fight', notes: 'Its own side within 4 yards (itself too) heals 3d6 Health. Once a fight.' }),
  power('Field Surgery', '', { aim: 'ally', cost: 1, effects: 'field-surgery', notes: 'An ally gains 2d6 temporary health, and every bleeding stops (a severed limb\'s too).' }),
  power('Transplant', '', { aim: 'ally', cost: 4, effects: 'transplant', notes: 'A fresh limb in place of an arm or leg an ally lost this round or the last; left with Numbness of that limb. Can only replace a select limb once.' }),
  power('Feint', 'Deception', { cost: 2, effects: 'minor-action; feint', notes: "A Deception roll against the target's Defense: on a success it can't block, parry or dodge for a turn." }),
  power('Summon Patron', '', { aim: 'self', cost: 6, effects: 'summon Patron, 1, 5', notes: 'The patron (a Bestiary creature named Patron: rename it on the ability) fights for the summoner for 5 rounds.' }),
  { ...power('Maiden Song', 'Holy Magic', { kind: 'spell', aim: 'self', hits: 'auto', effects: 'raise-fallen 4 0.25; regrow; once-a-day', notes: 'Tier 3 holy spell, once a day (no Fatigue). Every fallen ally within 4 yards (fresh or decayed body) lives again with a quarter of its Health; severed and crippled limbs grow back.' }),
    category: 'Holy Magic', color: SCHOOL_COLOR.Holy, noEarn: true },
  power('Shed Shell', '', { aim: 'self', effects: 'shed-shell', notes: 'Sheds its silicone shell by choice: a smaller doll steps out at half Health, +10 Defense, every condition gone, and whole (lost and crippled limbs back). Only while it still has its shell.' }),
  // New trait innate abilities (NOT spells!)
  power('Berserker Rage', '', { kind: 'innate', aim: 'self', hits: 'auto', cost: 2, effects: 'berserker-rage', notes: '2 Fatigue: enter controlled Berserker rage (+10 attack, +3 damage) without the compulsion.' }),
  power('Sit a while and listen', 'Instrument', { kind: 'innate', aim: 'self', hits: 'auto', effects: 'play-music; sit-and-listen; once-a-fight', notes: 'Requires a held instrument. Once per battle: reduces Fatigue by 5 for everyone within 5 yards (allies only with Quiet....).' }),
  power('Let me spin you a tale', 'Instrument', { kind: 'innate', aim: 'self', hits: 'auto', effects: 'play-music; spin-a-tale', notes: 'Requires a held instrument. All enemies within 20 yards suffer -10 to attacks and defenses for 1 turn (non-stacking).' }),
  power('By the power of my Quil!', 'Instrument', { kind: 'innate', aim: 'self', hits: 'auto', effects: 'play-music; power-of-quil; once-a-fight', notes: 'Requires a held instrument. Once per battle: take control of all enemies on the battlefield (Awesome Beasts: reaction once/battle to stop 1 action).' }),
  power('Counter-spell (Innate)', '', { kind: 'innate', aim: 'enemy', hits: 'auto', effects: 'counter-spell-innate', notes: 'Innate ability (not a spell), 5 times per battle, no Fatigue: counters an enemy spell.' }),
  power("Commander's Order", '', { kind: 'innate', use: 'ranged', aim: 'ally', range: 20, hits: 'auto', effects: 'commander-order', notes: 'Twice per battle (no Fatigue): grants up to 2 allies an additional primary action on their next turn.' }),
  power('Killing Monsters', '', { kind: 'innate', aim: 'self', hits: 'auto', effects: 'killing-monsters', notes: '3 charges per battle (no Fatigue): your next aimed limb strike guarantees severing that body part (against Awesome Beasts: 3x limb damage and half aim penalty).' }),
  power('Deny-transformation', '', { kind: 'innate', aim: 'enemy', hits: 'auto', effects: 'deny-transformation', notes: 'Reaction (no limits, no Fatigue): triggers when an enemy attempts to transform (vampires, mages, shapeshifters, etc.), cancelling the transformation and blocking further transformations for the battle.' }),
  // Spellsword's Channel <school> to weapon
  ...SPELLSWORD_SCHOOLS.map(x => ({ ...power(`Channel ${x} to weapon`, `${x} Magic`, { kind: 'spell', aim: 'self', hits: 'direct', cost: 2, effects: `minor-action; channel-${x.toLowerCase()}`,
    notes: `Tier 2 ${x.toLowerCase()} spell, 2 Fatigue. The weapon in hand does +1d6 ${x.toLowerCase()} on its melee hits for 3 turns.` }), requires: `skill: ${x} Magic >= 50`, category: `${x} Magic`, color: SCHOOL_COLOR[x], noEarn: true })),
];

const raceSpell = (name, school, tier, cost, o) => { const r = { ...spell(name, school, tier, cost, o), noEarn: true }; delete r.requires; return r; };
const RACE_ABILITIES = [
  raceSpell('Divine Heal', 'Holy', 1, 2, { range: 1, effects: 'heal 3d6; first-aid', notes: 'Heals the one touched for 3d6 and stops bleeding (not a severed limb).' }),
  raceSpell('Life Drain (Lich)', 'Necrotic', 2, 2, { damage: '2d6', range: 15, effects: 'drain', notes: 'The caster heals by the damage done.' }),
  raceSpell('Dread (Lich)', 'Necrotic', 2, 1, { aim: 'enemy', hits: 'direct', range: 15, effects: 'fear', notes: 'Frightened of the caster for 2 turns (resisted with Guile).' }),
  raceSpell('Raise Dead (Lich)', 'Necrotic', 2, 4, { aim: 'any', hits: 'auto', range: 10, castTime: 1, effects: 'animate-corpse Zombie Skeleton', notes: 'A corpse rises as a Zombie (retaining its own stats and abilities under the caster\'s control) or Skeleton.' }),
  beastkinWeapon('Bite (Wolfkin)', 'pierce'),
  beastkinWeapon('Claws (Catkin)', 'cut'),
  innate('Bite (Wolf)', 'Brawling', '1d6', 'pierce', { effects: 'knockdown', notes: 'Drags the one bitten to the ground.' }),
  innate('Bite (Dog)', 'Brawling', '1d4+1', 'pierce', { notes: 'A quick hound bite.' }),
  innate('Claws (Bear)', 'Brawling', '1d8', 'cut'),
  innate('Bite (Bear)', 'Brawling', '1d6', 'pierce', { effects: 'grapple', notes: 'Holds on: Grappled.' }),
  innate('Claws (Cat)', 'Brawling', '1d3', 'cut'),
  innate('Peck', 'Brawling', '1d3', 'pierce'),
  innate('Bite (Rat)', 'Brawling', '1d4', 'pierce', { effects: 'bleed', notes: 'A dirty bite that bleeds.' }),
  innate('Venomous Bite (Snake)', 'Brawling', '1d4', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Venomous Bite (Spider)', 'Brawling', '1d6', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Web', 'Athletics', '', '', { use: 'ranged', range: 10, effects: 'bind; web', notes: 'Shoots a sticky web: Rooted for 2 rounds (spiders and arachne walk webs: Web-walk).' }),
  innate('Tusks', 'Brawling', '1d6', 'pierce', { effects: 'knockdown', notes: 'A goring charge knocks the target down.' }),
  innate('Slam (Ogre)', 'Brawling', '1d6', 'blunt', { effects: 'knockdown; reach 1', notes: 'A huge fist knocks the target down (2-yard reach).' }),
  innate('Claws (Troll)', 'Brawling', '1d8', 'cut', { effects: 'reach 1', notes: 'Long rending claws (2-yard reach).' }),
  innate('Stomp', 'Brawling', '2d6', 'blunt', { effects: 'knockdown; push 3; reach 2', notes: 'Throws the target 3 yards and down (3-yard reach).' }),
  innate('Boulder Throw', 'Throwing', '2d6', 'blunt', { use: 'ranged', range: 20, effects: 'knockdown', notes: 'Hurls a massive boulder up to 20 yards: 2d6 blunt and knocks the target down.' }),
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
  innate('Slam (Earth Elemental)', 'Brawling', '1d8', 'blunt', { effects: 'knockdown; reach 1', notes: 'A stone fist knocks the target down (2-yard reach).' }),
  innate('Grasping Earth', 'Brawling', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'bind; ground', notes: 'The ground closes on the target\'s feet: Rooted for 2 rounds (ground hazard).' }),
  innate('Spore Burst', 'Brawling', '', '', { use: 'ranged', range: 10, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; poison', notes: 'Poisonous spores from the soil: everyone near the spot is Poisoned (3 Fatigue).' }),
  innate('Shock Touch', 'Brawling', '1d6', 'shock', { effects: 'stun', notes: 'The one touched loses its next primary action.' }),
  innate('Lightning Arc', 'Throwing', '1d8', 'shock', { use: 'ranged', range: 20, effects: 'armor-pierce 10', notes: 'Goes through armor.' }),
  innate('Gust', 'Brawling', '1d4', 'blunt', { use: 'ranged', range: 10, effects: 'push 4; knockdown', notes: 'A blast of wind throws the target 4 yards and down.' }),
  innate('Whirlwind', 'Brawling', '1d6', 'blunt', { use: 'ranged', range: 10, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; push 3', notes: 'A whirlwind at a spot: everyone near it is hit and thrown 3 yards (3 Fatigue).' }),
  innate('Venomous Bite (Lamia)', 'Brawling', '1d4', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Constrict', 'Brawling', '1d6', 'blunt', { effects: 'grapple', notes: 'Coils around the target: Grappled.' }),
  innate('Talons', 'Brawling', '1d6', 'cut'),
  innate('Shriek', 'Intimidation', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'fear', notes: 'Frightened for 2 turns (resisted with Guile).' }),
  innate('Lullaby', 'Persuasion', '', '', { use: 'ranged', range: 15, hits: 'direct', effects: 'sleep; mental', notes: 'A haunting song that puts the target to sleep (Asleep until hurt).' }),
  innate('Venomous Bite (Arachne)', 'Brawling', '1d6', 'pierce', { effects: 'poison', notes: 'Poisoned for 3 turns.' }),
  innate('Bite (Dragon)', 'Brawling', '2d6', 'pierce', { effects: 'reach 1', notes: 'Great dragon jaws (2-yard reach).' }),
  innate('Claws (Dragon)', 'Brawling', '1d8+2', 'cut', { effects: 'reach 1', notes: 'Rending dragon claws (2-yard reach).' }),
  innate('Fire Breath', 'Brawling', '3d6', 'fire', { use: 'ranged', range: 15, hits: 'direct', cost: 4, anywhere: true, effects: 'cone 15; burn', notes: 'A 15-yard cone of flame (4 Fatigue).' }),
  innate('Bite (Maw)', 'Brawling', '3d6', 'pierce', { effects: 'bleed; reach 1', notes: 'Hundreds of razor teeth: Bleeding (2-yard reach).' }),
  innate('Tongue', 'Brawling', '', '', { use: 'ranged', range: 6, effects: 'minor-action; pull 6; pin', notes: 'A tongue lashes out up to 6 yards and drags the one it catches right into the mouth: Pinned.' }),
  innate('Bite (Hydra)', 'Brawling', '1d8', 'pierce', { effects: 'reach 1', notes: 'Serpentine neck bite (2-yard reach).' }),
  innate('Bite Off Head', '', '', '', { aim: 'self', hits: 'auto', effects: 'self-sever-head', notes: 'Bites off its own injured head to start 2-turn regrowth for a fresh head (never its last head), or shatters ice on a frozen head stump.' }),
  innate('Slam (Golem)', 'Brawling', '1d10', 'blunt', { effects: 'knockdown; reach 1', notes: 'A stone fist knocks the target down (2-yard reach).' }),
  innate('Chilling Touch (Wraith)', 'Brawling', '1d8', 'cold', { effects: 'chill', notes: 'A cold that numbs: Chilled.' }),
  innate('Wail (Wraith)', 'Intimidation', '', '', { use: 'ranged', range: 10, hits: 'direct', effects: 'fear; mental', notes: 'Frightened for 2 turns (resisted with Guile).' }),
  innate('Storm Touch', 'Brawling', '2d6', 'shock', { effects: 'stun', notes: 'The one touched loses its next primary action.' }),
  innate('Lightning Bolt (Greater Lightning Elemental)', 'Throwing', '2d6', 'shock', { use: 'ranged', range: 30, effects: 'armor-pierce 10', notes: 'Goes through armor.' }),
  innate('Root-bind', 'Brawling', '', '', { effects: 'bind; reach 7; ground', notes: 'Roots burst up under someone up to 8 yards away: Rooted (ground hazard).' }),
  innate('Branch-slam', 'Brawling', '1d6', 'blunt', { effects: 'reach 1', notes: 'A heavy branch (2-yard reach).' }),
  // New race abilities: Fenrir, Nekomata, Shapeshifter, Dryad, Neck
  innate('Razor Fangs', 'Brawling', '3d6', 'pierce', { effects: 'poison; sunder', notes: 'Fenrir bite: 3d6 pierce + Poison + Sunder armor.' }),
  innate('Jump-back', 'Athletics', '', '', { aim: 'self', hits: 'auto', cost: 4, effects: 'jump-back 4 4', notes: 'Reaction only (4 Fatigue): jump back 4 yards, completely avoiding an incoming blow or hit-spell (cannot react to unseen/hidden attacks).' }),
  innate('Razor Sharp Claws', 'Brawling', '3d6', 'cut', { effects: 'bleed 1; dismember: Brawling', notes: 'Nekomata claws: 3d6 cut + Bleeding + halves dismembering requirement.' }),
  innate('Tail Grab', 'Brawling', '', '', { use: 'ranged', range: 3, cost: 3, effects: 'grapple; tail-grab; tail-only', notes: 'Tail-only action (3 Fatigue, 3 yd): grapples the target. Disabled if tail (grab) is crippled/severed.' }),
  innate('Tail Smash', 'Brawling', '2d6', 'blunt', { use: 'ranged', range: 3, effects: 'knockdown; tail-smash; tail-only', notes: 'Tail-only action (3 yd): smashes the target with the second tail. Disabled if tail (smash) is crippled/severed.' }),
  innate('Coating', 'Stealth', '', '', { aim: 'self', use: 'ranged', range: 3, hits: 'auto', cost: 4, effects: 'invisible; tail-only', notes: 'Tail-only action (4 Fatigue, 3 yd): grants Invisibility.' }),
  innate('Clone Form', 'Deception', '', '', { use: 'ranged', range: 15, hits: 'auto', effects: 'clone-target', notes: 'Clones a target — copying its weapons, traits, and stats while retaining the Shapeshifter\'s own racial traits.' }),
  innate("Nature's Grasp", 'Primal Magic', '', '', { use: 'ranged', range: 15, hits: 'direct', effects: 'bind; ground', color: SCHOOL_COLOR.Primal, notes: 'Forest roots burst up to Root the target (ground hazard).' }),
  innate('Water Lure', 'Persuasion', '', '', { use: 'ranged', range: 20, hits: 'direct', effects: 'charm; mental', notes: 'A seductive melody that charms the target toward the water.' }),
  // Flight innate abilities (Bird, Bat, Harpy, Fairy, Dragon, Air Elemental)
  power('Fly', '', { aim: 'self', hits: 'auto', effects: 'minor-action; flight', notes: 'Takes to the air (Flying): immune to melee attacks and ground hazards, passes over solid obstacles; cannot use melee attacks while airborne (ranged attacks, spells, and breath still work).' }),
  power('Land', '', { aim: 'self', hits: 'auto', effects: 'free-action; cure Flying', notes: 'Lands back on the ground, ending Flying so melee attacks can be used again.' }),
  // Vampire & Bat abilities
  innate('Bite (Bat)', 'Brawling', '1d3', 'pierce'),
  innate('Vampire Bite', 'Brawling', '1d8', 'pierce', { effects: 'vampire-bite; drain; vampirism-chance 25', notes: 'Life-draining bite (heals by damage dealt) with a 25% chance to inflict incurable Vampirism.' }),
  innate('Vampire Bite (Monstrous)', 'Brawling', '2d6+2', 'pierce', { effects: 'vampire-bite; drain; vampirism-chance 25', notes: 'Monstrous life-draining bite (heals by damage dealt) with a 25% chance to inflict incurable Vampirism.' }),
  innate('Vampire Claws (Monstrous)', 'Brawling', '2d6+2', 'cut', { effects: 'bleed 1', notes: 'Sharp monstrous claws that inflict Bleeding.' }),
  power('Transform to Bat', '', { kind: 'innate', aim: 'self', hits: 'auto', effects: 'bat-form', notes: 'Transforms into a fast-moving bat for 5 turns (ignores battlefield ground hazards and obstacles).' }),
  power('Monstrous Form', '', { kind: 'innate', aim: 'self', hits: 'auto', effects: 'monstrous-vampire-form', notes: 'Transforms from human guise into a monstrous Lv12-14 vampire with sharp claws and a deadlier life-draining bite.' }),
  // ── Chimera abilities ──
  innate('Bite (Lion)', 'Brawling', '1d8+2', 'pierce', { effects: 'knockdown', notes: 'Powerful lion jaws: knocks the target prone.' }),
  innate('Claws (Lion)', 'Brawling', '1d8', 'cut', { effects: 'bleed 1', notes: 'Heavy lion claws: inflicts Bleeding.' }),
  innate('Venomous Bite (Chimera)', 'Brawling', '1d4', 'pierce', { effects: 'reach 2; poison; chimera-snake; tail-only', notes: 'Independent snake-tail strike (3-yard reach, tail action): 1d4 pierce + Poisoned for 3 turns. Disabled if the snake tail is crippled or severed.' }),
  // ── Succubus / Incubus abilities ──
  innate('Charm (Fiend)', 'Persuasion', '', '', { use: 'ranged', range: 15, hits: 'direct', effects: 'charm; mental', notes: 'Beguiling gaze and voice: target is Charmed for 3 turns (resisted with Guile).' }),
  innate('Draining Kiss', 'Brawling', '2d6', 'necrotic', { effects: 'drain; charm; mental', notes: 'Life-stealing kiss: heals the fiend by damage dealt and Charms the target (resisted with Guile).' }),
  innate('Claws (Fiend)', 'Brawling', '1d6', 'cut', { notes: 'Sharp fiendish claws.' }),
  // ── Slime & Slime-girl abilities ──
  innate('Devour', 'Brawling', '', '', { hits: 'direct', effects: 'devour', notes: 'Engulfs the target (resisted with Vigor): Devoured for 3 turns (cannot act, defend, or move; rolls Vigor each turn to break free, or dissolves on turn 3 — dead, unrecoverable). Ends if the slime dies.' }),
  innate('Acid Pseudopod', 'Brawling', '1d6', 'poison', { effects: 'poison; sunder', notes: 'Corrosive pseudopod: Poisoned and Sunders armor (-5 Defense).' }),
  innate('Frost Pseudopod', 'Brawling', '1d6', 'cold', { effects: 'chill', notes: 'Freezing pseudopod: Chilled (no minor action, no move next turn).' }),
  innate('Flame Pseudopod', 'Brawling', '1d6', 'fire', { effects: 'burn', notes: 'Molten pseudopod: sets the target Burning.' }),
  innate('Acid Bolt', 'Brawling', '1d6', 'poison', { use: 'ranged', range: 20, effects: 'poison; sunder', notes: 'Innate toxic glob (not a spell): 1d6 poison, Poisoned, and Sunders armor.' }),
  innate('Caustic Burst', 'Brawling', '2d6', 'poison', { use: 'ranged', range: 15, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; poison', notes: 'Innate acid burst (not a spell, 3 Fatigue): 2-yard blast of 2d6 poison + Poisoned.' }),
  innate('Frost Bolt', 'Brawling', '1d6', 'cold', { use: 'ranged', range: 20, effects: 'chill', notes: 'Innate lance of rime (not a spell): 1d6 cold + Chilled.' }),
  innate('Rime Burst', 'Brawling', '2d6', 'cold', { use: 'ranged', range: 15, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; slow', notes: 'Innate freezing burst (not a spell, 3 Fatigue): 2-yard blast of 2d6 cold + Slowed.' }),
  innate('Ember Bolt', 'Brawling', '1d6', 'fire', { use: 'ranged', range: 20, effects: 'burn', notes: 'Innate bolt of magma (not a spell): 1d6 fire + Burning.' }),
  innate('Cinder Burst', 'Brawling', '2d6', 'fire', { use: 'ranged', range: 15, hits: 'direct', anywhere: true, cost: 3, effects: 'blast 2; burn', notes: 'Innate fiery burst (not a spell, 3 Fatigue): 2-yard blast of 2d6 fire + Burning.' }),
  // ── Centaur abilities ──
  innate('Hoof Kick', 'Brawling', '1d8', 'blunt', { effects: 'knockdown; push 2', notes: 'Rear-hoof kick: 1d8 blunt, knocks target prone and pushes 2 yards back to open space for kiting.' }),
];
/**
 * The abilities of Combat Mode's Core creatures (its Bestiary): an older dragon's breath, in place of the Dragon race's
 * Fire Breath (the creature's build names it with `replaces`).
 */
// more: effects of its own (the Ancient Dragon's: whoever it kills is burned to a crisp, never brought back)
const breath = (age, dice, range, cost, notes, more = '') => innate(`Fire Breath (${age})`, 'Brawling', dice, 'fire', { use: 'ranged', range, hits: 'direct', cost, anywhere: true, effects: [`cone ${range}; burn`, more].filter(Boolean).join('; '), notes });
const CREATURE_ABILITIES = [
  breath('Young Dragon', '4d6', 20, 4, 'A 20-yard cone of flame (4 Fatigue).'),
  breath('Adult Dragon', '5d6', 25, 5, 'A 25-yard cone of flame (5 Fatigue).'),
  breath('Ancient Dragon', '6d6', 30, 8, 'A 30-yard cone of flame (8 Fatigue). Whoever it kills is burned to a crisp: the body can never be raised or brought back.', 'corpse destroyed'),
  innate('Bite (Adult Hydra)', 'Brawling', '1d8', 'pierce', { effects: 'reach 3', notes: 'Long-necked adult/ancient hydra bite (4-yard reach).' }),
  innate('Bite (Elder Dragon)', 'Brawling', '2d6', 'pierce', { effects: 'reach 2', notes: 'Massive elder dragon jaws (3-yard reach).' }),
];
// an item's ability rolled with a school (a wand, a scroll) has the school's outline like its spells
const schoolColored = (a) => { const c = SCHOOL_COLOR[String(a.skill || '').replace(/ Magic$/, '')]; return c ? { ...a, color: c } : a; };
CORE_ABILITIES.push(...TRAIT_ABILITIES, ...RACE_ABILITIES, ...CREATURE_ABILITIES, ...ITEM_ABILITIES.map(schoolColored));
// the library's sections: a spell under its school, an item's use under Items, every other ability (a trait's, a race's) under Innate
for (const a of CORE_ABILITIES) if (!a.category) a.category = ITEM_ABILITIES.some(x => x.name === a.name) ? 'Items' : 'Innate';
