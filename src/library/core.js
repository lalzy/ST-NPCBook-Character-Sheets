// The core library entries: skills, spells (abilities) and traits for the Core rules, put in the libraries once
// (seedCoreLibraries in store.js). Edit or delete them like your own; a deleted one doesn't come back.
//
// Skills are passive: a skill's level is what the combat rolls use (a weapon's "Skill used", a spell's skill). Magic schools are skills too, one per magical damage type (Primal Magic's is poison): every spell rolls its school.
// Abilities are spells only. A spell costs Fatigue (it raises Fatigue): low 1-2, mid 3-5, high 6-9. Fatigue lasts past the
// fight, so high spells that take 2 turns to cast (the risk) cost less: 4-5 (Blizzard, a lasting zone, keeps 8).
// Summon spells bring in a Bestiary creature by name; the Summoned trait (the temporary effect) makes it vanish.

const skill = (name, attr, effect, requires = '', effects = '') => ({ name, attr, level: '', points: '', diff: '', effect, stats: '', effects, ...(requires ? { requires } : {}) });
/** The trait every magic school needs (no magic capacity: no magic skills, so no spells). */
export const MAGIC_TRAIT = 'Magic Capacity';
/** Each school's outline color (its skill and every spell of it): fire red, cold soft cyan, shock purple… */
export const SCHOOL_COLOR = { Fire: '#e53935', Cold: '#4dd0e1', Shock: '#9c6ade', Primal: '#66bb6a', Arcane: '#5c8df6', Necrotic: '#8d9a7a', Holy: '#fbc02d' };
/** A magic school: a skill that needs the magic trait, outlined in its school's color. */
const school = (name, attr, effect) => ({ ...skill(name, attr, effect, `trait: ${MAGIC_TRAIT}`), color: SCHOOL_COLOR[name.replace(/ Magic$/, '')] });
/** The school skill a spell of each tier needs (Fireball, a low fire spell: Fire Magic >= 20). */
export const SPELL_TIER_SKILL = { low: 20, mid: 40, high: 60 };

export const CORE_SKILLS = [
  // ── combat ──
  // the melee weapon skills grant Parry (a reaction, with a melee weapon in hand); Athletics grants Dodge
  skill('Blades', 'Body', 'Swords, daggers and knives. Lets you Parry with a melee weapon in hand.', '', 'parry'),
  skill('Axes and Maces', 'Body', 'Axes, maces, hammers and clubs. Lets you Parry with a melee weapon in hand.', '', 'parry'),
  skill('Polearms', 'Body', 'Spears, staves and halberds. Lets you Parry with a melee weapon in hand.', '', 'parry'),
  skill('Bows', 'Body', 'Bows.'),
  skill('Crossbows', 'Mind', 'Crossbows.'),
  skill('Throwing', 'Body', 'Thrown knives, axes, javelins and rocks.'),
  skill('Brawling', 'Body', 'Fists, kicks, grapples and unarmed fighting.'),
  skill('Shield', 'Body', 'Blocking and bashing with a shield.'),
  skill('Athletics', 'Body', 'Running, climbing, swimming, jumping. Lets you Dodge (rolled with Athletics).', '', 'dodge'),
  // ── general ──
  skill('Stealth', 'Body', 'Moving unseen and unheard.'),
  skill('Perception', 'Mind', 'Noticing ambushes, traps and details.'),
  skill('First Aid', 'Mind', 'Bandaging and stopping bleeding.'),
  skill('Survival', 'Mind', 'Tracking, foraging and finding the way.'),
  skill('Lore', 'Mind', 'History, monsters, magic and the world.'),
  skill('Persuasion', 'Personality', 'Convincing, bargaining and charming.'),
  skill('Intimidation', 'Personality', 'Threats and frightening presence.'),
  skill('Deception', 'Personality', 'Lies, disguises and bluffs.'),
  // ── magic schools (one per magical damage type, Primal for poison; every spell rolls its school). Each needs the Magic Capacity trait ──
  school('Fire Magic', 'Mind', 'Magic school: flame, heat and burning.'),
  school('Cold Magic', 'Mind', 'Magic school: frost, ice and binding cold.'),
  school('Shock Magic', 'Mind', 'Magic school: lightning, speed and movement.'),
  school('Primal Magic', 'Mind', 'Magic school of nature: venom and spores, beasts called to fight, and the caster\'s own shape changed (crow, bear). Its damage is poison.'),
  school('Arcane Magic', 'Mind', 'Magic school: raw magic, wards, dispelling and teleporting.'),
  school('Necrotic Magic', 'Personality', 'Magic school: decay, fear, curses and the dead.'),
  school('Holy Magic', 'Personality', 'Magic school: healing, blessing, cleansing and holy fire.'),
];

/**
 * A spell row. tier: low · mid · high (shown first in the notes). use: ranged (default) · melee. What it does is
 * all in effects: damage is a "damage <dice> damage-<school>" effect (so immunity to the school ignores it). aim: enemy · ally · self · any. hits: roll (the target can
 * defend) · direct (rolled, no defense) · auto (always). anywhere: it can be aimed at a spot (the rules' targetAnywhere).
 */
/** A school whose damage type isn't its name. */
export const SCHOOL_DAMAGE = { Primal: 'poison' };
const spell = (name, school, tier, cost, o = {}) => ({
  name, kind: 'spell', use: o.use || 'ranged', aim: o.aim || (o.damage ? 'enemy' : 'ally'),
  skill: `${school} Magic`, damage: '', dmgType: '', stat: '', mod: 0, duration: 0,
  resist: o.resist || '', dc: '', save: 'none', defendWith: '', castTime: o.castTime || 0,
  hits: o.hits || (o.damage ? 'roll' : 'auto'), range: o.use === 'melee' ? 0 : (o.range ?? 20), cost, resource: 'Fatigue',
  effect: `${tier[0].toUpperCase()}${tier.slice(1)} ${school.toLowerCase()} spell, ${cost} Fatigue${o.castTime ? `, ${o.castTime} turns to cast` : ''}. ${o.notes || ''}`.trim(),
  // the school's damage type (a school named for its type), or its own (Primal Magic: poison)
  effects: [o.damage ? `damage ${o.damage} damage-${SCHOOL_DAMAGE[school] || school.toLowerCase()}` : '', o.effects || ''].filter(Boolean).join('; '),
  requires: `skill: ${school} Magic >= ${SPELL_TIER_SKILL[tier]}`,
  ...(o.anywhere ? { anywhere: true } : {}),
  color: SCHOOL_COLOR[school],
});

export const CORE_ABILITIES = [
  // ── Fire ──
  spell('Firebolt', 'Fire', 'low', 1, { damage: '1d6', range: 20, notes: 'A bolt of flame.' }),
  spell('Searing Touch', 'Fire', 'low', 2, { use: 'melee', damage: '1d8', effects: 'burn', notes: 'A burning hand sets the one touched on fire.' }),
  spell('Kindle', 'Fire', 'low', 1, { aim: 'any', range: 10, notes: 'Lights a fire, a torch or a lantern, or makes a small flame in the hand for light. Out of combat: narrated.' }),
  spell('Fireball', 'Fire', 'low', 4, { anywhere: true, damage: '2d6', range: 25, effects: 'blast 2; burn', notes: 'Explodes where it lands.' }),
  spell('Fire Ward', 'Fire', 'mid', 3, { effects: 'resist fire', notes: 'Takes half damage from fire for the fight.' }),
  spell('Inferno', 'Fire', 'high', 4, { anywhere: true, damage: '4d6', range: 30, castTime: 2, effects: 'blast 4; burn', notes: 'A storm of fire over a wide area.' }),
  spell('Cauterize', 'Fire', 'low', 2, { aim: 'ally', damage: '1', hits: 'auto', range: 1, effects: 'first-aid; tourniquet', notes: 'Sears a wound shut: 1 fire damage, stops bleeding and one severed limb.' }),
  spell('Summon Fire Spirit', 'Fire', 'high', 7, { aim: 'self', effects: 'summon Fire Spirit, 1, 5', notes: 'A fire spirit fights for the caster for 5 rounds (a Bestiary creature named Fire Spirit).' }),
  // ── Cold ──
  spell('Frost Shard', 'Cold', 'low', 1, { damage: '1d6', range: 20, notes: 'A shard of ice.' }),
  spell('Freezing Grasp', 'Cold', 'low', 2, { use: 'melee', damage: '1d6', effects: 'chill', notes: 'Numbs the one touched: no minor action, no move next turn.' }),
  spell('Ice Bind', 'Cold', 'mid', 3, { aim: 'enemy', hits: 'direct', range: 15, effects: 'bind', notes: "Ice locks the target's feet: Rooted for 2 rounds." }),
  spell('Frost Armor', 'Cold', 'mid', 3, { aim: 'self', range: 0, effects: 'armor-buff', notes: 'A coat of ice: +10 Defense for 3 turns.' }),
  spell('Ice Slick', 'Cold', 'low', 2, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 2; knockdown; slow', notes: 'Ice over the ground: everyone on it falls prone and is Slowed.' }),
  spell('Ice Lance', 'Cold', 'mid', 3, { damage: '2d6', range: 25, effects: 'chill', notes: 'A spear of ice: Chilled (no minor action, no move next turn).' }),
  spell('Blizzard', 'Cold', 'high', 8, { anywhere: true, damage: '3d6', range: 30, castTime: 2, effects: 'blast 4; slow; zone 4 3 1d6', notes: 'Freezing wind and ice over a wide area; everyone hit is Slowed. The storm stays 3 rounds: whoever is inside at the end of a round takes 1d6 cold and is Slowed.' }),
  spell('Summon Ice Wraith', 'Cold', 'high', 6, { aim: 'self', effects: 'summon Ice Wraith, 1, 5', notes: 'An ice wraith fights for the caster for 5 rounds (a Bestiary creature named Ice Wraith).' }),
  // ── Shock ──
  spell('Spark', 'Shock', 'low', 1, { damage: '1d6', range: 15, notes: 'A crackling spark.' }),
  spell('Arc Jolt', 'Shock', 'low', 2, { damage: '1d4', range: 15, effects: 'sunder', notes: 'Fuses armor: -5 Defense for the rest of the fight.' }),
  spell('Blink', 'Shock', 'low', 2, { aim: 'self', range: 0, effects: 'teleport 10', notes: 'A flash, and the caster is 10 yards away from the nearest enemy.' }),
  spell('Lightning Bolt', 'Shock', 'mid', 4, { damage: '2d6+2', range: 30, effects: 'armor-pierce 10; stun', notes: 'Goes through armor and stuns.' }),
  spell('Thunderclap', 'Shock', 'mid', 3, { anywhere: true, aim: 'enemy', hits: 'direct', range: 15, effects: 'blast 2; push 4; knockdown', notes: 'A blast of sound: everyone near is thrown 4 yards and falls prone.' }),
  spell('Haste', 'Shock', 'mid', 5, { effects: 'haste', range: 10, notes: 'An extra primary action each turn for 3 turns.' }),
  spell('Chain Lightning', 'Shock', 'high', 4, { damage: '3d6+2', range: 30, castTime: 2, effects: 'blast 3; armor-pierce 10; cleave', notes: 'Arcs through everyone near the target and through their armor, and on into the next enemy.' }),
  // ── Primal (nature: venom, spores, beasts, shapeshifting; its damage is poison) ──
  spell('Toxic Dart', 'Primal', 'low', 1, { damage: '1d4', range: 20, effects: 'poison', notes: 'A dart of venom: Poisoned for 3 turns.' }),
  spell('Venom Weapon', 'Primal', 'low', 2, { aim: 'ally', hits: 'auto', range: 5, effects: 'venom-coat', notes: "Coats the weapon in an ally's hand: its next hit Poisons." }),
  spell('Purge', 'Primal', 'low', 2, { range: 1, effects: 'cure Poisoned', notes: 'Draws the poison out of the one touched.' }),
  spell('Sleep Mist', 'Primal', 'mid', 3, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 2; sleep', notes: 'Everyone in the mist falls Asleep until hurt (resisted with Mind).' }),
  spell('Blinding Spores', 'Primal', 'mid', 3, { aim: 'enemy', hits: 'roll', range: 15, effects: 'dazzle', notes: 'Dazzled: blinded (-40) for 2 turns.' }),
  spell('Summon Wolf', 'Primal', 'mid', 4, { aim: 'self', effects: 'summon Wolf, 1, 5', notes: 'A wolf answers the call and fights for the caster for 5 rounds (a Bestiary creature named Wolf).' }),
  spell('Summon Spider', 'Primal', 'mid', 4, { aim: 'self', effects: 'summon Giant Spider, 1, 5', notes: 'A giant spider crawls in and fights for the caster for 5 rounds (a Bestiary creature named Giant Spider).' }),
  spell('Crow Form', 'Primal', 'mid', 3, { aim: 'self', range: 0, effects: 'crow-form', notes: 'The caster becomes a crow for 5 turns: +10 Move, +20 Defense (hard to hit), -20 to attacks, no spells.' }),
  spell('Mushroom Cloud', 'Primal', 'mid', 4, { anywhere: true, aim: 'enemy', hits: 'direct', range: 20, effects: 'blast 3; dazzle', notes: 'A burst of spores: everyone within 3 yards is Dazzled (blinded, -40) for 2 turns.' }),
  spell('Venom Cloud', 'Primal', 'mid', 5, { anywhere: true, damage: '1d6', range: 20, hits: 'direct', effects: 'blast 3; poison', notes: 'A choking green cloud.' }),
  spell('Paralyzing Toxin', 'Primal', 'high', 7, { damage: '2d6', range: 15, effects: 'paralyze', notes: 'Paralyzed for 1 turn (resisted with Body).' }),
  spell('Bear Form', 'Primal', 'high', 6, { aim: 'self', range: 0, effects: 'bear-form', notes: 'The caster becomes a bear for 5 turns: 10 temporary health, +10 to attacks, +3 damage, +5 Defense, no spells.' }),
  // ── Arcane ──
  spell('Arcane Missile', 'Arcane', 'low', 1, { damage: '1d6', range: 25, hits: 'direct', notes: "A bolt of raw magic that can't be dodged or blocked." }),
  spell('Arcane Shield', 'Arcane', 'low', 2, { range: 10, effects: 'shield', notes: 'Blocks the next 1 incoming hit, then dissipates (up to 3 turns).' }),
  spell('Breach', 'Arcane', 'low', 2, { aim: 'enemy', hits: 'direct', range: 20, effects: 'break-guard', notes: "Breaks the target's guard: its next reaction (block, parry, dodge, counter-spell) fails." }),
  spell('Reveal', 'Arcane', 'low', 1, { aim: 'any', hits: 'auto', range: 20, effects: 'reveal', notes: 'True sight: ends Invisible on the target.' }),
  spell('Detect Magic', 'Arcane', 'low', 1, { aim: 'self', range: 0, notes: 'Senses magic nearby: spells, enchanted items, the summoned. Out of combat: narrated.' }),
  spell('Counter-spell', 'Arcane', 'mid', 3, { aim: 'self', range: 0, effects: 'counter-spell', notes: "Learned, it lets the caster cancel an enemy's spell as a reaction (3 Fatigue, once a round)." }),
  spell('Silence', 'Arcane', 'mid', 3, { aim: 'enemy', hits: 'direct', range: 20, effects: 'silence', notes: "Silenced: can't cast spells for 2 rounds." }),
  spell('Dispel Magic', 'Arcane', 'mid', 4, { aim: 'any', range: 20, hits: 'direct', effects: 'dispel', notes: 'Ends every magic effect on the target.' }),
  spell('Invisibility', 'Arcane', 'mid', 4, { range: 1, effects: 'invisible', notes: '-40 to attacks against the one touched for 3 turns.' }),
  spell('Teleport', 'Arcane', 'high', 6, { aim: 'self', range: 0, effects: 'teleport 30', notes: 'The caster moves 30 yards away from the nearest enemy.' }),
  spell('Arcane Storm', 'Arcane', 'high', 5, { anywhere: true, damage: '4d6', range: 30, castTime: 2, hits: 'direct', effects: 'blast 3', notes: 'A torrent of raw magic.' }),
  spell('Summon Arcane Construct', 'Arcane', 'high', 8, { aim: 'self', effects: 'summon Arcane Construct, 1, 6', notes: 'A construct of force fights for the caster for 6 rounds (a Bestiary creature named Arcane Construct).' }),
  // ── Necrotic ──
  spell('Grave Touch', 'Necrotic', 'low', 1, { use: 'melee', damage: '1d6', effects: 'drain', notes: 'Steals life: the caster heals by the damage done.' }),
  spell('Wither', 'Necrotic', 'low', 2, { damage: '1d4', range: 15, effects: 'rot', notes: 'Rotting for 3 turns: 1 a turn and -5 to all rolls.' }),
  spell('Speak with Dead', 'Necrotic', 'low', 1, { aim: 'any', range: 1, notes: 'A corpse answers a few questions. Out of combat: narrated.' }),
  spell('Dread', 'Necrotic', 'mid', 3, { aim: 'enemy', hits: 'direct', range: 15, effects: 'fear', notes: 'Frightened of the caster for 2 turns (resisted with Personality).' }),
  spell('Hex', 'Necrotic', 'mid', 4, { aim: 'enemy', hits: 'direct', range: 20, effects: 'curse', notes: 'Cursed: -10 to all rolls for 3 turns.' }),
  spell('Shroud of Darkness', 'Necrotic', 'mid', 3, { anywhere: true, aim: 'any', hits: 'auto', range: 20, effects: 'darkness 3', notes: 'Everyone within 3 yards is In darkness (-20 to attacks and skills), 2 turns.' }),
  spell('Animate Corpse', 'Necrotic', 'mid', 5, { aim: 'any', hits: 'auto', range: 10, castTime: 2, effects: 'animate-corpse Zombie Skeleton', notes: 'A corpse rises and fights for the caster until it is killed: a fresh one as a Zombie, a decayed one as a Skeleton (Bestiary creatures). A destroyed corpse cannot rise; a corpse rises again once the one it became is killed.' }),
  spell('Life Drain', 'Necrotic', 'mid', 5, { damage: '2d6', range: 15, effects: 'drain', notes: 'The caster heals by the damage done.' }),
  spell('Raise Dead', 'Necrotic', 'high', 7, { aim: 'self', effects: 'summon Skeleton, 2, 5', notes: 'Two skeletons rise and fight for the caster for 5 rounds (a Bestiary creature named Skeleton).' }),
  spell('Blight', 'Necrotic', 'high', 5, { anywhere: true, damage: '4d6', range: 25, castTime: 2, effects: 'blast 3; rot', notes: 'A wave of decay.' }),
  // ── Holy ──
  spell('Mend', 'Holy', 'low', 2, { range: 1, effects: 'heal 1d6', notes: 'Heals the one touched.' }),
  spell('Seal Wound', 'Holy', 'low', 2, { aim: 'ally', hits: 'auto', range: 1, effects: 'first-aid; tourniquet', notes: 'Stops bleeding and one severed limb.' }),
  spell('Holy Spark', 'Holy', 'low', 2, { damage: '1d6', range: 20, effects: 'smite', notes: 'Holy fire: Smitten for 2 turns.' }),
  spell('Second Wind', 'Holy', 'low', 1, { range: 1, effects: 'rest 4', notes: 'Takes 4 Fatigue off the one touched (not the caster: they pay 1).' }),
  spell('Bless', 'Holy', 'mid', 3, { range: 10, effects: 'bless', notes: '+10 to all rolls for 3 turns.' }),
  spell('Cleanse', 'Holy', 'mid', 3, { range: 1, effects: 'cleanse', notes: 'Ends every harmful condition (not a severed limb).' }),
  spell('Revive', 'Holy', 'mid', 4, { range: 1, effects: 'revive', notes: 'Wakes someone who is down.' }),
  spell('Greater Heal', 'Holy', 'high', 6, { range: 1, effects: 'heal 3d6; first-aid', notes: 'Heals a lot and stops bleeding.' }),
  spell('Divine Wrath', 'Holy', 'high', 4, { damage: '4d6', range: 30, castTime: 2, effects: 'blast 3; smite', notes: 'Holy fire from above.' }),
  spell('Summon Guardian Spirit', 'Holy', 'high', 8, { aim: 'self', effects: 'summon Guardian Spirit, 1, 6', notes: 'A guardian spirit fights for the caster for 6 rounds (a Bestiary creature named Guardian Spirit).' }),
];

const trait = (name, effect, effects, kind = '', stats = '', noEarn = false, requires = '') => ({ name, effect, kind, stats, effects, ...(noEarn ? { noEarn: true } : {}), ...(requires ? { requires } : {}) });
/** A trait a level-up can never give (a creature's nature): non-earnable. */
const nature = (name, effect, effects, kind = '', stats = '') => trait(name, effect, effects, kind, stats, true);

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
  trait('Duelist', 'One blade, one free hand: +5 Defense while the off-hand is empty (no shield, no two-handed weapon).', 'duelist 5'),
  { ...trait('Armored Veteran', 'Used to the weight: armor and shields give only half their Athletics and Stealth penalties.', ''), penalties: 'Athletics x0.5; Stealth x0.5' },
  trait('Quick Draw', 'Swaps the weapon in hand (Swap held) as a minor action instead of a primary.', 'quick-draw'),
  trait('Deadeye', 'Aimed attacks lose 10 less: an arm or leg -10, the head -30.', 'marksman 10'),
  trait('Hardy', 'Shakes off strain: gets 1 Fatigue back at the start of each of its turns in a fight.', 'second-wind 1'),
  trait('Field Medic', 'Trained hands: +15 First Aid.', '', '', 'First Aid +15'),
  trait('Shadow', 'Unseen and unheard: +15 Stealth.', '', '', 'Stealth +15'),
  trait('Scholar', 'Well read: +15 Lore.', '', '', 'Lore +15'),
  trait('Pathfinder', 'At home in the wild: +15 Survival and +1 yard Move.', '', '', 'Survival +15; Move +1'),

  // ── mental, social & magic ──
  trait('Double-spells', 'Rapid spellweaving: casting spells takes a minor action instead of a primary action.', 'double-spells'),
  trait('Alert', 'Sharp senses: +1 Initiative and +15 Perception.', '', '', 'Initiative +1; Perception +15'),
  trait('Iron Will', 'Unshakeable resolve: immune to Frightened and Charmed.', 'no-condition Frightened; no-condition Charmed'),
  trait('Battle Cry', 'Commanding presence: +10 Intimidation, and allies within 2 yards gain Inspired (+5 to all rolls).', 'aura Inspired 2', '', 'Intimidation +10'),
  trait('Striking', 'Notable bearing and looks: +20 Appearance and +10 Persuasion.', '', '', 'Appearance +20; Persuasion +10'),
  trait('Silver-tongued', 'Natural talker: +15 Persuasion and +15 Deception.', '', '', 'Persuasion +15; Deception +15'),
  trait('Arcane Conduit', 'Attuned to magic: +3 Max Fatigue and +10 Arcane Magic.', '', '', 'Fatigue +3; Arcane Magic +10'),
  // one weapon skill each: a strong arm and a trained edge take limbs off (a cutting strike, at half the usual injury)
  ...['Blades', 'Axes and Maces', 'Polearms'].map(w => trait(`Executioner (${w})`, `Strong enough to take a limb with one blow: a cutting strike with a ${w} weapon severs a limb at half the usual injury.`, `dismember: ${w}`, '', '', false, `Body >= 11; skill: ${w} >= 61`)),
  // one school each: specializing pays (no focus on every school at once)
  ...['Fire', 'Cold', 'Shock', 'Primal', 'Arcane', 'Necrotic', 'Holy'].map(s => trait(`Focused Caster (${s})`, `Specialized in ${s} Magic: its spells cost 1 less Fatigue (never below 1).`, `focus: ${s} Magic`, '', '', false, `trait: ${MAGIC_TRAIT}; skill: ${s} Magic`)),
  trait('Spellwarded', 'Innate resistance to magic: takes half damage from arcane, fire, cold, and shock.', 'resist arcane; resist fire; resist cold; resist shock'),

  // ── negative / flaws ──
  trait('Frail', 'Fragile build: -2 Health and -1 Limb Health.', '', 'negative', 'Health -2; LimbHealth -1'),
  trait('Sluggish', 'Slow to react and move: -2 Initiative and -1 yard Move.', '', 'negative', 'Initiative -2; Move -1'),
  trait('Cowardly', 'Easily terrified: -15 Intimidation and takes double necrotic damage.', 'weak necrotic', 'negative', 'Intimidation -15'),
  trait('Hemophiliac', 'Wounds refuse to clot: takes double damage from cutting attacks.', 'weak cut', 'negative'),
  trait('Unsettling', 'Off-putting or scarred demeanor: -20 Appearance and -10 Persuasion.', '', 'negative', 'Appearance -20; Persuasion -10'),
  trait('Clumsy', 'Poor coordination: -15 Athletics (including Dodge) and -15 Stealth.', '', 'negative', 'Athletics -15; Stealth -15'),
  trait('Mana-drained', 'Easily exhausted: -4 Max Fatigue.', '', 'negative', 'Fatigue -4'),
  trait('Berserker', 'Blood-frenzy: goes Berserk (+10 attack, fixated until target dies) whenever anyone starts bleeding.', 'berserk', 'negative'),

  // ── creature & ancestry ──
  nature('Immaterial', 'Has no solid body: physical damage (cut, pierce, blunt, plain weapons) passes through it, and it can do no physical damage itself. Magic and other kinds of damage still work both ways.', 'immaterial'),
  nature('Undead', 'Animated by dark magic: cannot bleed, immune to poison, necrotic, fear, and sleep, but takes double holy damage.', 'bloodless; immune poison; immune necrotic; no-condition Frightened; no-condition Asleep; weak holy', '', 'LimbHealth +2'),
  nature('Construct', 'Animated stone, metal, or force: +10 Defense, +4 Health, cannot bleed or sleep, weak to shock.', 'bloodless; immune poison; immune necrotic; no-condition Poisoned; no-condition Asleep; no-condition Frightened; weak shock', '', 'Defense +10; Health +4'),
  trait('Regenerating', 'Knits wounds rapidly: heals 2 Health at the start of each turn, but takes double fire damage.', 'regeneration 2; weak fire'),
  trait('Thorn-hide', 'Barbed hide or reactive ward: +5 Defense and reflects half of melee/ranged injury back to the attacker.', 'reflect', '', 'Defense +5'),
  nature('Frost-born', 'Creature of winter: immune to cold and Chilled, takes double fire damage.', 'immune cold; no-condition Chilled; weak fire'),
  nature('Flame-born', 'Creature of flame: immune to fire and Burning, takes double cold damage.', 'immune fire; no-condition Burning; weak cold'),
];

/**
 * The attribute each earnable positive trait needs (5 is average, 5/5/5; a level-1 character specializes by moving
 * points between attributes, 8/2/5, so 6-8 is a specialization): martial traits Body,
 * learned and perceptive ones Mind, social and willful ones Personality, a school's focus the school's attribute. It
 * goes first in the trait's requires, before its own (skills, traits). Flaws and creature natures need none.
 */
const SCHOOL_ATTR = Object.fromEntries(CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => [s.name, s.attr]));
const TRAIT_ATTRS = {
  [MAGIC_TRAIT]: 'Mind >= 6 | Personality >= 6',
  // Body: 6 light, 7 trained, 8 a fighter's build
  'Fleet-footed': 'Body >= 6', 'Iron Grip': 'Body >= 6', 'Fast Reload': 'Body >= 6', 'Tireless': 'Body >= 6', 'Quick Draw': 'Body >= 6',
  'Hardy': 'Body >= 6', 'Shadow': 'Body >= 6',
  'Tough': 'Body >= 7', 'Nimble': 'Body >= 7', 'Combat Reflexes': 'Body >= 7', 'Duelist': 'Body >= 7', 'Armored Veteran': 'Body >= 7',
  'Relentless': 'Body >= 8', 'Thick-skinned': 'Body >= 8', 'Guardian': 'Body >= 8', 'Thorn-hide': 'Body >= 8', 'Regenerating': 'Body >= 8',
  // Mind
  'Field Medic': 'Mind >= 6', 'Scholar': 'Mind >= 6', 'Pathfinder': 'Mind >= 6', 'Alert': 'Mind >= 6',
  'Deadeye': 'Mind >= 7', 'Arcane Conduit': 'Mind >= 7', 'Double-spells': 'Mind >= 8',
  // Personality
  'Striking': 'Personality >= 6', 'Silver-tongued': 'Personality >= 6', 'Battle Cry': 'Personality >= 7', 'Spellwarded': 'Personality >= 7',
  'Iron Will': 'Personality >= 8',
  ...Object.fromEntries(Object.entries(SCHOOL_ATTR).map(([school, attr]) => [`Focused Caster (${school.replace(/ Magic$/, '')})`, `${attr} >= 7`])),
};
for (const t of CORE_TRAITS) if (TRAIT_ATTRS[t.name]) t.requires = [TRAIT_ATTRS[t.name], t.requires].filter(Boolean).join('; ');
// Double-spells and Arcane Conduit are magic: they need Magic Capacity too
for (const t of CORE_TRAITS) if (['Double-spells', 'Arcane Conduit'].includes(t.name)) t.requires += `; trait: ${MAGIC_TRAIT}`;

/** Core reaction modifiers (added once): how others react to the character. A negative one gives back creation points. */
const reaction = (name, mod, effect) => ({ name, effect, groups: [{ who: 'everyone', mod }] });
export const CORE_REACTIONS = [
    reaction('Ugly', -2, 'Unpleasant to look at.'),
    reaction('Beautiful', 2, 'Striking looks.'),
    reaction('Life of the crowd', 2, 'Charming and fun company.'),
    reaction('Socially awkward', -2, 'Says the wrong thing at the wrong time.'),
];
