// Core traits, trait prerequisites, level-10 traits, and trait sections.
import { MAGIC_TRAIT, SPELLSWORD_SCHOOLS, SOLD_SOUL, SYNERGY_TRAIT, CORE_SKILLS } from './skills.js';
import { CORE_TRAIT_TEXT } from './traitText.js';

const trait = (name, effect, effects, kind = '', stats = '', noEarn = false, requires = '') => ({ name, effect, kind, stats, effects, ...(noEarn ? { noEarn: true } : {}), ...(requires ? { requires } : {}) });
/** A trait a level-up can never give (a creature's nature): non-earnable. */
const nature = (name, effect, effects, kind = '', stats = '') => trait(name, effect, effects, kind, stats, true);
const traitX = (name, effect, effects, o = {}) => ({ name, effect, kind: o.kind ?? 'positive', stats: o.stats || '', effects, ...o });

/** The schools a spellsword channels into its weapon (not Primal or Necrotic). */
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
  trait('Relentless', '1 minor action becomes another primary action.', 'minor-to-primary'),
  trait('Iron Grip', 'Vice-like hold: +1 Limb Health and cannot be disarmed.', 'no-condition Disarmed', '', 'LimbHealth +1'),
  trait('Fast Reload', 'Practiced hands: reloading costs one action less (a crossbow: the minor action instead of the primary; a bow: no action).', 'fast-reload', '', '', false, 'skill: Bows >= 60 | skill: Crossbows >= 60'),
  trait('Thick-skinned', 'Dense hide or muscle: +5 Defense and takes half damage from blunt hits.', 'resist blunt', '', 'Defense +5'),
  trait('Tireless', 'Deep stamina reserves: +4 Max Fatigue.', '', '', 'Fatigue +4'),
  trait('Guardian', "Enemies and attacks can't get past you! Will stop most attacks from reaching those behind (as long as they are line-of-fire attacks).", 'guardian'),
  trait('Duelist', 'As long as your other-hand is empty or missing, you can parry with a held melee weapon (+5 Defense while the other hand is empty or missing).', 'duelist 5; parry'),
  { ...trait('Armored Veteran', 'Used to the weight: armor and shields give only half their Athletics and Stealth penalties.', ''), penalties: 'Athletics x0.5; Stealth x0.5' },
  trait('Quick Draw', 'Swaps the weapon in hand (Swap held) as a minor action instead of a primary.', 'quick-draw'),
  trait('Deadeye', 'Aimed attacks lose 10 less: an arm or leg -10, the head -30.', 'marksman 10'),
  trait('Hardy', 'Catches a second wind: once a fight, gets 2 Fatigue back at the start of its turn (once it has gained at least 2).', 'second-wind 2'),
  trait('Pathfinder', 'At home in the wild: +15 Survival and +1 yard Move.', '', '', 'Survival +15; Move +1'),

  // ── mental, social & magic ──
  trait('Double-spells', 'Casting a spell costs a minor action instead of primary.', 'double-spells'),
  trait('Alert', 'Sharp senses: +1 Initiative and +15 Perception.', '', '', 'Initiative +1; Perception +15'),
  trait('Quick Study', '+10 skill points on every level-up after you take it. (not retroactively granted)', ''),
  trait('Iron Will', 'Unshakeable resolve: immune to Frightened and Charmed.', 'no-condition Frightened; no-condition Charmed'),
  trait('Battle Cry', 'Commanding presence: +10 Intimidation, and allies within 2 yards gain Inspired (+5 to all rolls).', 'aura Inspired 2', '', 'Intimidation +10'),
  trait('Silver-tongued', 'Natural talker: +15 to its Persuasion and Deception rolls (not to the skills themselves): a show or a lie that holds up when it is hardest.', 'silver-tongue'),
  // Executioner: One-Handed Swords, Two-Handed Swords, Polearms, Axes (NOT Maces or Daggers)
  ...['One-Handed Swords', 'Two-Handed Swords', 'Polearms', 'Axes'].map(w => trait(`Executioner (${w})`, `Strong enough to take a limb with one blow: a cutting strike with a ${w} weapon severs a limb at half the usual injury.`, `dismember: ${w}`, '', '', false, `Vigor >= 11; skill: ${w} >= 61`)),
  // Signature School (Level 10) & Focused Caster
  ...['Fire', 'Cold', 'Shock', 'Primal', 'Arcane', 'Necrotic', 'Holy'].map(s => trait(`Signature School (${s})`, `The signature of ${s} Magic: +1 die on its spells' main roll. A damage spell one more of its own element's die (Glacial Spike 2d6 pierce and 2d6 cold); a volley one more strike die (Meteors 3d6); a summon one more damage die on what it brings in.`, `signature-school: ${s} Magic`, '', '', false, `Level == 10; trait: ${MAGIC_TRAIT}; skill: ${s} Magic >= 99`)),
  ...['Fire', 'Cold', 'Shock', 'Primal', 'Arcane', 'Necrotic', 'Holy'].map(s => trait(`Focused Caster (${s})`, `Specialized in ${s} Magic: its spells cost 1 less Fatigue (never below 1).`, `focus: ${s} Magic`, '', '', false, `trait: ${MAGIC_TRAIT}; skill: ${s} Magic`)),
  trait('Spellwarded', 'Innate resistance to magic: takes half damage from arcane, fire, cold, and shock.', 'resist arcane; resist fire; resist cold; resist shock'),

  // ── negative / flaws ──
  trait('Frail', 'Fragile build: -2 Health and -1 Limb Health.', '', 'negative', 'Health -2; LimbHealth -1', false, 'LimbHealth > 1'),
  trait('Sluggish', 'Slow to react and move: -2 Initiative and -1 yard Move.', '', 'negative', 'Initiative -2; Move -1'),
  trait('Cowardly', '-15 intimidation, can not resist fear or charm effects.', 'cowardly', 'negative', 'Intimidation -15'),
  trait('Hemophiliac', 'Bleed damage is doubled on you.', 'hemophiliac', 'negative'),
  trait('Clumsy', 'Poor coordination: -15 Athletics (including Dodge) and -15 Stealth.', '', 'negative', 'Athletics -15; Stealth -15'),
  trait('Mana-drained', 'Can never take Magic Capacity.', '', 'negative', '', true, `not trait: ${MAGIC_TRAIT}`),
  trait('Berserker', "Whenever anyone else starts bleeding you go Berserk: +10 attack, +3 damage. Compulsion: you must fight the bleeding target until it's dead (an ally too, even once the bleeding stops).", 'berserk', 'negative'),

  // ── creature & ancestry ──
  nature('Immaterial', 'Has no solid body: physical damage (cut, pierce, blunt, plain weapons) passes through it, and it can do no physical damage itself. Magic and other kinds of damage still work both ways.', 'immaterial'),
  nature('Undead', 'Animated by dark magic: cannot bleed, immune to poison, necrotic, fear, and sleep, but takes double holy damage.', 'undead; bloodless; immune poison; immune necrotic; no-condition Frightened; no-condition Asleep; weak holy', '', 'LimbHealth +2'),
  nature('Zombie', 'Resurrected as an undead zombie under a necromancer\'s control, keeping its stats and abilities.', 'undead; bloodless; immune poison; immune necrotic; no-condition Frightened; no-condition Asleep; weak holy'),
  nature('Construct', 'Animated stone, metal, or force: +10 Defense, +4 Health, cannot bleed or sleep, weak to shock.', 'construct; bloodless; immune poison; immune necrotic; no-condition Poisoned; no-condition Asleep; no-condition Frightened; weak shock', '', 'Defense +10; Health +4'),
  trait('Regenerating', 'Knits wounds rapidly: heals 6 Health at the start of each turn, but takes double fire damage, and fire (or Burning) stops the healing until the end of its next turn.', 'regeneration 6; weak fire; seared-by fire', '', '', false, 'Level == 10'),
  trait('Thorn-hide', 'Barbed hide or reactive ward: +5 Defense and reflects half of melee/ranged injury back to the attacker.', 'reflect', '', 'Defense +5', false, 'Level == 10'),
  nature('Frost-born', 'Creature of winter: immune to cold and Chilled, takes double fire damage.', 'immune cold; no-condition Chilled; weak fire'),
  nature('Flame-born', 'Creature of flame: immune to fire and Burning, takes double cold damage.', 'immune fire; no-condition Burning; weak cold'),
  // ── audit additions (CORE-RULES-2.md) ──
  traitX("Smith's Prodigy", 'Forge-strong arms: a blunt hit that does at least 3/4 of the target\'s Limb Health stuns it. Comes with Smash (a strike with the weapon in hand that pushes 1 yard; primary action).', 'smith-stun', {
    requires: 'Vigor >= 10', grants: ['Smash'] }),
  traitX('Iron Fist', 'Hands like hammers: +4 damage unarmed, and it can parry with empty hands (Brawling).', 'iron-fist 4', { requires: 'Vigor >= 8; skill: Brawling' }),
  traitX('Grappler', 'A wrestler: comes with Pin (empty hands, one at a time: Pinned, rooted and -20 to attacks and skills until it breaks free with its primary action).', '', {
    requires: 'Vigor >= 8; skill: Brawling', grants: ['Pin'] }),
  traitX('Gangster', 'After a ranged attack you may choose to jump 4 yards back for free. The step draws no opportunity attack.', 'step-back 4', { requires: 'Vigor >= 8; skill: Bows >= 99 | skill: Throwing >= 99' }),
  traitX('Bridge-cover', 'You automatically hit any enemy that step within your range (melee weapon required).', 'bridge-cover', { requires: 'Level == 10; Vigor >= 8; skill: Polearms >= 99' }),
  traitX('Trigger-discipline', 'Finger on the trigger: once a fight, a reaction shot (bow or thrown) at an enemy that moves.', 'trigger-discipline', { requires: 'skill: Bows >= 99 | skill: Throwing >= 99' }),
  traitX('Fast batter', 'Swings at anything that turns its back: an opportunity attack on every enemy that steps away from it, every time, without being asked.', 'fast-batter', { requires: 'Vigor >= 12; skill: One-Handed Swords >= 99 | skill: Two-Handed Swords >= 99 | skill: Daggers >= 99 | skill: Axes >= 99 | skill: Maces >= 99 | skill: Polearms >= 99' }),
  traitX('Devout', 'Faithful: comes with Prayer (the primary and the minor action): its next holy spell has one more die.', '', {
    grants: ['Prayer'] }),
  traitX('Sneakily', 'Gives you hide (A stealth roll): on success you are hidden.', '', {
    requires: 'skill: Stealth >= 50', grants: ['Hide'] }),
  traitX('Assassin', 'Strikes from the shadows: its attack rolls hit for sure while it is not seen (Hidden or Invisible), aimed shots (a headshot) too.', 'assassin', { requires: 'Level == 10; Acuity >= 8; Vigor >= 10; skill: Stealth >= 99' }),
  traitX(SOLD_SOUL, 'A pact with a dark power: it counts as Magic Capacity (even if Mana-drained), but no other trait can be taken (including Level 10 defining traits and fallback), and Holy and Primal Magic are shut to it. Comes with Grant Success (no action, twice a fight): its next necrotic spell is cast at once.', '', {
    countsAs: MAGIC_TRAIT, locksTraits: true, requires: 'not skill: Holy Magic; not skill: Primal Magic',
    grants: ['Grant Success'] }),
  traitX('Bulwark', 'A wall with a shield: +10 to resist a hooked shield or a disarm. Comes with Shield Bash (the minor action, shield in hand, 1 Fatigue): 1d4, knocks down and pushes 1 yard.', 'shield-hold 10', {
    requires: 'Vigor >= 8; skill: Shield >= 50', grants: ['Shield Bash'] }),
  traitX("War God's Favor", "The war god's chosen: +2 Vigor, +5 Health, +1 Limb Health and one more damage die on melee attacks, but it can't block, parry or dodge and wears no armor.", 'no-defense-reactions; melee-die 1', {
    requires: 'Vigor >= 8', stats: 'Vigor +2; Health +5; LimbHealth +1', forbids: 'armor' }),
  traitX('Armored Caster', 'Used to casting in armor: armor hinders its spells 10 less (light none, medium -10, heavy -30).', 'armored-caster', { requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Strategist', 'Commands the field: comes with Command (the minor action, once a turn, 2 Fatigue): an ally gets an extra minor action on its next turn.', '', {
    requires: 'Acuity >= 10', grants: ['Command'] }),
  traitX('Feral', 'More beast than most: its natural bites and claws go through armor.', 'feral', { requires: 'race: Beastkin (Wolf) | race: Beastkin (Cat)' }),
  traitX('Controlled Chaos', 'Your spells (That you can directly control) never harm your own side or you.', 'spare-allies spell', { requires: `Acuity >= 12; trait: ${MAGIC_TRAIT}` }),
  traitX(SYNERGY_TRAIT, 'Balances opposed forces: it can learn opposed schools (Fire and Cold, Necrotic and Holy, Arcane and Primal).', '', { requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Disarm Specialist', 'Takes the weapon, not the life: comes with Disarm (a strike with the weapon in hand, no damage: the target drops its weapon unless it makes a roll with it).', '', {
    grants: ['Disarm'] }),
  traitX('Performer', 'A show that stops a fight: comes with Distraction (a Persuasion roll, primary action): the target loses its next turn (resisted with Acuity).', '', {
    requires: 'skill: Persuasion >= 50', grants: ['Distraction'] }),
  traitX('Learned', 'Well taught: starts with two more spells.', '', { requires: 'Acuity >= 10', pools: 'Abilities +2' }),
  traitX('Ambidextrous', 'Both hands alike: using the off-hand weapon (or its item ability) is a minor action.', 'ambidextrous', { requires: 'Vigor >= 8' }),
  traitX('Need Friends', 'Never fights alone: what it summons stays 5 rounds longer and has +10 Health.', 'summoner 5 10', { requires: `trait: ${MAGIC_TRAIT}; Guile >= 8` }),
  traitX('Quick Hands', 'Fast fingers: using a consumable (a potion, a bomb) is a minor action.', 'quick-hands'),
  traitX('Fortunous', '+20 to every roll.', 'luck 20', { creationOnly: true, requires: 'Level == 1' }),
  traitX('Caretaker', 'Tends its dead: the zombies and skeletons it raises have +5 Health and +4 damage.', 'caretaker', { requires: `trait: ${MAGIC_TRAIT}; Acuity >= 8; skill: Necrotic Magic >= 90; not race: Orc` }),
  traitX('Necromancer', 'Master of the dead: Raise Dead is cast at once (1 turn less) and takes the minor action.', 'necromancer', { requires: 'Acuity >= 9; trait: Caretaker' }),

  // ── new normal traits ──
  traitX('I...Am...In..Control!', 'You lose the compulsion of Berserker; it becomes an innate ability (2 Fatigue: Berserker Rage).', 'in-control', {
    requires: 'trait: Berserker; Guile >= 12', grants: ['Berserker Rage'] }),
  traitX('Mute', 'Immune to silence spells.', 'no-condition: Silenced', {
    requires: 'Acuity >= 8; Guile >= 5' }),
  traitX('Sit a while and listen', 'Reduce fatigue by 5 of everyone around you in 5yd radius (allies and enemies), once per battle. Needs an instrument to play.', '', {
    requires: 'Guile >= 6; skill: Instrument; skill: Persuasion', grants: ['Sit a while and listen'] }),
  traitX('Let me spin you a tale', 'Your performance causes -10 modifier to all enemy defenses and attacks within 20 yards for 1 turn (repeatable, does not stack). Needs an instrument to play.', '', {
    requires: 'Guile >= 8; skill: Persuasion >= 60; skill: Instrument >= 60', grants: ['Let me spin you a tale'] }),
  traitX('Magically Charged', 'When attacked by a magic spell (including counter-spell), you gain +10 movement for 2 turns.', 'magically-charged', {
    requires: 'Guile >= 8' }),
  traitX('Quiet....', "Sit a while and listen's effect only affects allies.", 'quiet-song', {
    requires: 'trait: Sit a while and listen' }),

  // ── new Level 10 traits ──
  traitX('By the power of my Quil!', 'Once per battle you take control of all enemies on the battlefield, acting out their turns (Awesome Beasts: once per battle reaction to stop 1 of their actions). Needs an instrument to play.', 'quil-master', {
    requires: 'Level == 10; trait: Let me spin you a tale; Guile >= 12; skill: Persuasion >= 99; skill: Deception >= 99; skill: Instrument >= 99', grants: ['By the power of my Quil!'] }),
  traitX('It is glowing!', 'You are no longer limited by armor (no negative modifier) and you can imbue your weapon with 2 elements at once.', 'it-is-glowing; dual-channel', {
    requires: `Level == 10; trait: Spellsword; trait: ${MAGIC_TRAIT}; trait: Armored Caster; Guile >= 10`, penalties: 'Athletics x0; Stealth x0; Perception x0' }),
  traitX('Death to all Mages!', 'Gain Counter-spell as a 5-times-per-battle innate ability (not a spell, no Fatigue).', 'death-to-mages', {
    requires: 'Level == 10; Vigor >= 10; Guile >= 8; trait: Spellwarded',
    grants: ['Counter-spell (Innate)'] }),
  traitX('Wild Wild West', 'Crossbows become 1-handed for you with no off-hand damage penalty. When dual-wielding crossbows, reloading reloads both.', 'wild-wild-west', {
    requires: 'Level == 10; Vigor >= 8; skill: Crossbows >= 99' }),

  // ── new Ascension trait: Lycanthropy ──
  traitX('Lycanthropy', 'Become the beast you were meant to be!', '', {
    noEarn: true, requires: 'trait: Feral' }),

  // ── audit additions: flaws (negative) ──
  traitX('Gourmet', 'Ability: Bite (Minor action, 1d3 + d100 < 25 - success: poison), Ability: Eat Corpse (primary action, 2d6 temporary health from a fresh corpse). COMPULSION: when anyone (including YOU) starts to bleed MUST bite (you may not do any other actions except go towards the target, and bite. No agency until you do). COMPULSION: Fresh corpse you MUST eat it (may not do any other actions except move to the corpse, and eat it, once done you regain composure).', 'gourmet', {
    kind: 'negative', grants: ['Eat Corpse', 'Bite'] }),
  traitX('Claustrophobic', 'Walls close in: -10 to every roll inside, and it wears no helmet.', 'claustrophobic', { kind: 'negative', forbids: 'armor: Head' }),
  traitX('Brittle Bones', 'Breaks easily: takes double blunt damage and -1 Limb Health.', 'weak blunt', { kind: 'negative', stats: 'LimbHealth -1', requires: 'LimbHealth > 1' }),
  traitX('Jinxed', 'Bad luck all round: its rolls fail critically on 96-100, and so do rolls made against it.', 'jinxed', { kind: 'negative' }),
  traitX('Honourbound', 'No critical hits, you can not poison, you can not ambush (in an ambush you are visible and do normal initiative, if party is with you they may be hidden and go their rounds unless you are noticed in which case party lose initiative).', 'honourbound', { kind: 'negative' }),
  traitX('Weak Constitution', 'Sickly: -4 Max Fatigue and takes double poison damage.', 'weak poison', { kind: 'negative', stats: 'Fatigue -4' }),
  traitX('Blood Magic', 'Pays in blood: its spells cost Health instead of Fatigue.', 'blood-magic', { kind: 'negative', requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Magic Anomaly', 'Wild magic: half its spells backfire (a harmful one hits the caster, a heal hurts).', 'magic-anomaly 50', { kind: 'negative', requires: `trait: ${MAGIC_TRAIT}` }),
  traitX('Allergic to Metal', 'Metal armor and metal weapons do 1d6 more to you (including if you have equipped or holding).', 'metal-allergy', { kind: 'negative' }),
  traitX('Pacifist', 'Will not harm: deals no damage, nor does anything it summons, raises or places (control and help are fine).', 'pacifist', { kind: 'negative', requires: 'not race: Orc' }),
  traitX('Weak Willed', 'Easily overwhelmed: one minor action less each turn.', 'fewer-minor', { kind: 'negative' }),
  traitX('Loner', 'Works alone: -20 to every roll while it has allies in the fight (summons not counted).', 'loner', { kind: 'negative' }),
  traitX('Corrupted', 'Tainted: no magic heals it.', 'corrupted', { kind: 'negative' }),
  traitX('Missing Arm', 'Only one arm: one hand to hold with.', 'missing arm', { kind: 'negative' }),
  traitX('Numbness (arm)', 'A transplanted arm that never woke up: -50 to actions made with that arm (primary hand or off-hand).', 'numb-arm', { kind: 'negative', noEarn: true }),
  traitX('Numbness (leg)', 'A transplanted leg that never woke up: -2 yards Move.', 'numb-leg', { kind: 'negative', noEarn: true, stats: 'Move -2' }),
  traitX('Missing Leg', 'Only one leg: -5 yards Move.', 'missing leg', { kind: 'negative', stats: 'Move -5' }),
  traitX('Missing Eye', '-10 to attack and defense rolls.', 'missing-eye', { kind: 'negative' }),
  traitX('Mage-phobic', 'Distrusts magic: will not use magic items or magic consumables.', 'mage-phobic', { kind: 'negative' }),
  traitX("War God's Curse", 'COMPULSION: must move towards nearest target. COMPULSION: may not move away from nearest target, COMPULSION: may not flee or surrender.', 'no-retreat; must-fight', { kind: 'negative' }),
  // ── batch 8 ──
  traitX('Healthy boy', '+1 health for every level (not static at time of taking; taken at Lv1 it will be +10 at Lv10).', '', { stats: 'Health +1 per Level' }),
  traitX('Big brain', '+1 Fatigue for every level (not static at time of taking; taken at Lv1 it will be +10 at Lv10).', '', { stats: 'Fatigue +1 per Level' }),
  traitX("Can't catch me!", 'Quick off the mark and quick on the move: +5 Initiative and +2 yards Move.', '', { stats: 'Initiative +5; Move +2', requires: 'trait: Pathfinder; trait: Fleet-footed' }),
  traitX('I am the wind!', 'Faster still: another +5 Initiative and +2 yards Move.', '', { stats: 'Initiative +5; Move +2', requires: "trait: Can't catch me!" }),
  traitX('Shipped', 'Your move is permanently 20 yards.', '', { stats: 'Move = 20', requires: 'race: Human; trait: I am the wind!; trait: Heavy-feet' }),
  // batch 12: holy gifts of the faithful (Sermon, Maiden Song)
  traitX('Blessed', 'Touched by the divine: comes with Sermon (once a fight): everyone on its side within 4 yards, itself too, heals 3d6 Health.', '', {
    requires: 'race: Human | race: Elf; trait: Devout', grants: ['Sermon'] }),
  traitX('Blessed Virgin', 'Are you truly devoted?', 'celestial-calling', {
    hidden: true, requires: 'race: Human | race: Elf; card: gender = female; card: sexual experience = virgin; trait: Blessed; Level == 10' }),
  traitX('Archmage', 'Master of three schools: gains six spells of its choosing.', '', { requires: `Acuity >= 12; Level == 10; 3 of: ${CORE_SKILLS.filter(x => / Magic$/.test(x.name)).map(x => `skill: ${x.name} >= 99`).join(' | ')}` }),
  traitX('What a horrid mess', 'What have you done...', '', { requires: 'Level == 10' }),
  traitX('Are you... Serious?', "You couldn't help it could you?", '', { noEarn: true }),
  traitX('Heavy-feet', 'Moving takes a primary action, never a minor one.', 'heavy-feet', { kind: 'negative' }),
  traitX('Bunny lover', 'Simple and strong: each melee attack costs 8 Fatigue, but all the damage it deals is doubled.', 'bunny-lover', { requires: 'Acuity < 2' }),
  traitX('Lenny, NO!', 'Its melee attacks smash what blocks them: a shield (or another held item) that blocks one is destroyed.', 'lenny-no', { requires: 'trait: Bunny lover; Level >= 4; Acuity < 1' }),
  traitX('It was so fluffy...', 'Its attacks cost no Fatigue (Bunny lover\'s neither), and its melee damage rolls one more die.', 'so-fluffy; melee-die 1', { requires: 'Level == 10; trait: Bunny lover; trait: Lenny, NO!; Acuity < 2; not trait: Relentless' }),
  // ── batch 9 ──
  traitX('Let me just put that back...', 'A surgeon of the battlefield: Field Surgery (1 Fatigue: an ally gains 2d6 temporary health, every bleeding stops) and Transplant (4 Fatigue: a fresh limb in place of one an ally lost this round or the last; it is left numb).', '',
    { requires: 'Level == 10; Acuity >= 12; skill: First Aid >= 99', grants: ['Field Surgery', 'Transplant'] }),
  traitX('Field medic', 'Quick with a bandage: one bandage a turn is a free action (on itself or anyone in reach).', 'field-medic', { requires: 'skill: First Aid >= 50' }),
  traitX('Magic trick', 'Sleight of hand in a fight: comes with Feint (the minor action, 2 Fatigue): a Deception roll against the target\'s Defense, and the target can\'t block, parry or dodge for a turn.', '', {
    requires: 'Guile >= 10; skill: Deception >= 50', grants: ['Feint'] }),
  traitX('Juggler', 'Throws straight from the belt: a thrown weapon or item needn\'t be in hand.', 'juggler', { requires: 'skill: Throwing >= 50' }),
  traitX('Ninja', 'Throwing is the minor action.', 'ninja', { requires: 'trait: Juggler; skill: Throwing >= 90' }),
  traitX('Spellsword', "Gives you Channel (school) to weapon. (Minor action, 2 Fatigue: 1d6 of that school's damage on melee hits for 3 turns). - School is all schools you have at least 50 skill in.", '', {
    requires: `trait: ${MAGIC_TRAIT}; ${SPELLSWORD_SCHOOLS.map(x => `skill: ${x} Magic >= 50`).join(' | ')}; skill: One-Handed Swords | skill: Two-Handed Swords | skill: Axes | skill: Maces`,
    grants: SPELLSWORD_SCHOOLS.map(x => `Channel ${x} to weapon`) }),
  traitX('Standing-wall', "Nobody gets past: enemies can't walk past it (on a map, an enemy next to it can't move away) while it stands.", 'standing-wall', { requires: 'Guile >= 4; trait: Guardian' }),
  traitX('Madman', 'Drinks and daubs without a second thought: drinking a potion or coating a weapon is a free action.', 'madman', { requires: 'skill: Lore >= 30; Acuity < 4 | Acuity > 12' }),
  traitX('Insanity', "A broken mind: its Acuity counts as 1, and 25% of its turns are lost to madness (a d6 table: hits itself, hits an ally, flees, drops its weapon, stands still, or gives up). Its non-holy spells roll twice (the best counts) and have one more damage die.", 'insanity', { kind: 'negative', stats: 'Acuity = 1' }),
  traitX('Near-sighted', 'Poor eyes: -20 to ranged attacks and -10 Perception.', 'near-sighted', { kind: 'negative', stats: 'Perception -10' }),
  // ── batch 15 (newchanges.md) ──
  traitX('Booksmart', 'You can use scrolls (required to use scrolls). Uses your lore skill for attack-roll success.', 'read-scrolls', { requires: 'Acuity >= 6; skill: Lore >= 50' }),
  traitX("You're a wizard Harry!", 'You can use wands (required to use wands). Uses your lore skill for attack-roll success.', 'wield-wands', { requires: 'Acuity >= 10; skill: Lore >= 80' }),
  // ── New Tier 10 Archetype Traits ──
  traitX('Commander', 'Can grant 2 allies an additional primary action. Twice per battle (no Fatigue).', '', {
    requires: 'Level == 10; Acuity >= 10; Guile >= 10; trait: Battle Cry; trait: Strategist', grants: ["Commander's Order"] }),
  traitX('Keikaku', 'At the start of a battle (non-Awesome Beast), may dictate where enemies start; against Awesome Beasts, guarantees the party gets Ambush.', 'keikaku', {
    requires: 'Level == 10; Acuity >= 10; skill: Lore >= 99; trait: Strategist; trait: Big brain' }),
  traitX('Killing Monsters...', '3 charges per battle: select a specific body part and guarantee severing on your next aimed strike. Against Awesome Beasts: 3× damage to a limb and half aim penalty.', '', {
    requires: 'Level == 10; trait: Executioner (One-Handed Swords) | trait: Executioner (Two-Handed Swords) | trait: Executioner (Polearms) | trait: Executioner (Axes); skill: Lore >= 99', grants: ['Killing Monsters'] }),
  traitX('Mad science!', 'Can combine distinct potions, poisons, or bombs into single-use combined items (cannot combine the same item twice). Instability: combining 3+ effects risks exploding at the user (~33% at 3, ~66% at 4, ~90% at 5, 100% at 6+).', 'mad-science', {
    requires: 'Level == 10; trait: Madman; skill: Lore >= 99', requiresExtension: 'NPCBookShopsAndQuests' }),
  traitX('The ancients!', 'Scrolls become 2-use and gain +1 extra die to their effect; Wands gain 2× usage.', 'the-ancients', {
    requires: "Level == 10; trait: Booksmart; trait: You're a wizard Harry!; skill: Lore >= 99" }),
  traitX('Constantine', 'Immune to Vampire Bite (cannot be damaged or infected by it at all). Grants Deny-transformation (reaction, no limits, no Fatigue): triggers on any enemy transformation (vampires, mages, shapeshifters, etc.), cancelling it and halting further transformations for the battle.', 'constantine', {
    requires: 'Level == 10; skill: Holy Magic >= 99; skill: One-Handed Swords >= 99 | skill: Two-Handed Swords >= 99', grants: ['Deny-transformation'] }),
  traitX('Makes your teeth go gray', "Aims for the organs: a ranged piercing hit on the torso that isn't a critical rolls 4d100 more, and any critical success among them makes it a critical hit.", 'torso-shot 4', {
    requires: 'Acuity >= 10; skill: Bows >= 99 | skill: Crossbows >= 99' }),
  traitX('Not my table!', 'Its critical successes come one sooner: 01-02 instead of 01 (the 4d100 of Makes your teeth go gray too).', 'crit-range 1', {
    requires: 'Level == 10; trait: Makes your teeth go gray' }),
  traitX('BOOOM!', "Replaces Insanity's madness table with 1d3 at 30% chance (1: cast a random spell on self, 2: cast a random spell on an ally, 3: does nothing). Allows switching spells (as long as you meet the school requirements) outside of combat.", 'booom', {
    requires: `Level == 10; trait: Insanity; trait: ${MAGIC_TRAIT}` }),

  // ── audit additions: special (non-earnable) ──
  traitX('Necrotic Blood', 'Dead blood: necrotic damage heals it, and healing hurts it.', 'necrotic-blood', { noEarn: true }),
  traitX('Charm-immune', "Its mind is its own: it can't be charmed or turned to the other side.", 'no-condition Charmed; no-condition Charmed animal', { noEarn: true }),
  traitX('Patron Contract', 'Bound to a patron (a twin trait: the patron has it too). Comes with Summon Patron (no school): the patron answers for 5 rounds (a Bestiary creature named in the notes; set it on the ability).', '', {
    noEarn: true, grants: ['Summon Patron'] }),
  traitX('Many Heads', 'A hydra: one bite per head each turn, and it dies only when every head is cut off. Severed heads regrow after 2 turns unless the bloody stump is cauterized (fire) or frozen (cold; blunt shatters ice).', 'heads 3', { noEarn: true }),
  traitX('Awesome Beast', 'Too mighty to fall in one stroke: it is never frozen solid, shattered or otherwise killed outright, and its limbs are never severed (crippled, they still become useless).', 'deathless; awesome-beast; no-sever', { noEarn: true }),
  traitX('Beyond Return', 'A resurrection failed: the soul is lost for good. Nothing can ever bring this one back to life.', 'no-resurrect', { kind: 'negative', noEarn: true }),
  traitX('Legendary', 'A legendary beast: it acts like several creatures (more primary actions each turn). A raid boss.', 'legendary 1', { noEarn: true }),
  traitX('Web-walk', 'At home on webs: a web never holds it (no web roots or binds it).', 'immune web', { noEarn: true }),
  traitX('The Ritual', 'All life end', 'the-ritual', {
    hidden: true, requires: `ability: All Life Must End; not trait: ${SOLD_SOUL}; skill: Necrotic Magic >= 99; Level == 10` }),
  traitX('Divinity', 'Chosen of the divine: comes with Maiden Song (once a week): every fallen ally within 4 yards whose body can still be raised lives again, and lost limbs grow back.', '', { noEarn: true,
    grants: ['Maiden Song'] }),
  traitX('Ascended', 'The calling is answered: raised up by its patron, a celestial now. It can grow past the usual last level (two more levels).', '', { noEarn: true }),
  traitX("War God's Trial", 'The war god judges you. Prove yourself worthy', 'war-gods-trial', {
    hidden: true, requires: `trait: War God's Favor; trait: War God's Curse; not trait: ${MAGIC_TRAIT}; not trait: ${SOLD_SOUL}; Level == 10; skill: One-Handed Swords >= 99 | skill: Two-Handed Swords >= 99 | skill: Daggers >= 99 | skill: Axes >= 99 | skill: Maces >= 99 | skill: Polearms >= 99 | skill: Brawling >= 99` }),
  traitX('Mail order bride!', 'Flee, Flee and seek freedom', 'express-shipping', { hidden: true, requires: 'trait: Shipped; trait: Sluggish; skill: Athletics >= 99; Level == 10' }),
  traitX('Incarnate', "The war god's trial is passed: a war god made flesh. It can grow past the usual last level (two more levels).", '', { noEarn: true }),
  traitX('Living Doll', 'Delivered: a Russian doll now. Initiative becomes 99 (set, whatever else changes it). It can grow past the usual last level (two more levels).', '', { noEarn: true, stats: 'Initiative = 99' }),
  traitX('Deathless', "Can't be killed outright: no instant-death ability (frozen solid, shattered, life ended, rotted away) kills it. Once a fight, when it dies the war god breathes new life into it: it rises again at full Health, every condition gone and its wounds closed (crippled limbs whole); a lost limb stays lost, and without its head it can't come back.", 'deathless; rise-again', { noEarn: true }),
  traitX('Doll-body', 'A doll, not a living thing: moving toward or away is a free action.', 'non-living; free-moves', { noEarn: true }),
  traitX('Matryoshka', 'Once a fight, the first time it drops to 0 HP, its silicone shell splits open and a smaller doll pops out at half Health, +10 Defense, every condition gone, and whole: a limb the outer shell lost or had crippled is back. Comes with Shed Shell: it can shed the shell by choice (the same, once its shell is still on). Growing the outer shell back will take 2 full rests (no rest rules yet).', 'nesting-shell', { noEarn: true,
    grants: ['Shed Shell'] }),
  traitX('Endless Hunger', 'The hunger never closes: healing has no effect on it, and temporary health has no effect on it.', 'no-heal; no-temp-health', { kind: 'negative', requires: 'trait: Gourmet' }),
  traitX('The Last Supper', 'To consume That which you should not', '', {
    requires: 'Level == 10; trait: Gourmet; trait: Endless Hunger; no effect: heal; no effect: regeneration; no effect: drain; no effect: consecrate; no gain: Health; no gain: LimbHealth' }),
  traitX('Devoured', "The last supper is eaten: a maw now. Consuming the dead gives it their max Health as health of its own, on top of what it has and with no limit; it never wears off (only damage takes it). Its max Health is 1 for good. It can grow past the usual last level (two more levels).", 'last-supper', { noEarn: true, stats: 'Health = 1', overMax: 'Health' }),
  traitX('Peacekeeper', 'Hold hands with your own visage', 'stone-vow', {
    requires: 'Level == 10; Vigor >= 14; trait: Pacifist; trait: Disarm Specialist; trait: Grappler; not race: Part-golem; not race: Golem' }),
  traitX('Clubbish hands', "Hands of stone like clubs: it can't hold anything (no weapon, shield or item in hand). Unarmed it fights on.", 'no-hold', { kind: 'negative', noEarn: true }),
  traitX('Part stone disfigurement', 'Half its face and body are grey stone: -20 Appearance.', '', { kind: 'negative', noEarn: true, stats: 'Appearance -20' }),
  traitX('Unbroken', 'The hold outlasted the stone: a golem now, but one that was a person. Its hold is unbreakable: what it pins breaks free only with a Vigor roll at minus half its Brawling. It can grow past the usual last level (two more levels).', 'peacekeeper', { noEarn: true }),
  traitX('Monster', 'Seen as a monster: adventurers seek it out to kill it, and town folk and villagers take it for a beast made to kill them (the AI plays it).', '', { kind: 'negative', noEarn: true }),
  traitX('Lichdom', 'The Ritual is done: flesh torn away, a lich risen from it. It can grow past the usual last level (two more levels).', '', { noEarn: true }),
];

// the level 10 perks (asking level 10 exactly: the most important pick of a character): a color of their own, purple
export const LEVEL10_COLOR = '#e3a94b';
export const ASCENSION_COLOR = '#b026ff';
const ASCENSION_KEY_SET = new Set(['lycanthropy', 'the ritual', 'blessed virgin', "war god's trial", 'mail order bride!', 'the last supper', 'peacekeeper']);
for (const t of CORE_TRAITS) {
  if (String(t.requires || '').split(';').some(x => /^level\s*==\s*10$/i.test(x.trim()))) {
    t.color = ASCENSION_KEY_SET.has(String(t.name || '').trim().toLowerCase()) ? ASCENSION_COLOR : LEVEL10_COLOR;
  }
}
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

const SCHOOL_ATTR = Object.fromEntries(CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => [s.name, s.attr]));
const TRAIT_ATTRS = {
  [MAGIC_TRAIT]: 'Acuity >= 6 | Guile >= 6',
  // Vigor
  'Fleet-footed': 'Vigor >= 6', 'Iron Grip': 'Vigor >= 6', 'Fast Reload': 'Vigor >= 6', 'Tireless': 'Vigor >= 6', 'Quick Draw': 'Vigor >= 6',
  'Hardy': 'Vigor >= 6',
  'Tough': 'Vigor >= 7', 'Nimble': 'Vigor >= 7', 'Combat Reflexes': 'Vigor >= 8', 'Duelist': 'Vigor >= 7', 'Armored Veteran': 'Vigor >= 7',
  'Relentless': 'Vigor >= 10', 'Thick-skinned': 'Vigor >= 8', 'Guardian': 'Vigor >= 8', 'Thorn-hide': 'Vigor >= 8', 'Regenerating': 'Vigor >= 14',
  // Acuity
  'Quick Study': 'Acuity >= 6', 'Pathfinder': 'Acuity >= 6',
  'Deadeye': 'Acuity >= 7', 'Double-spells': 'Acuity >= 8',
  // Guile
  'Alert': 'Guile >= 6',
  'Silver-tongued': 'Guile >= 6', 'Battle Cry': 'Guile >= 7', 'Spellwarded': 'Guile >= 7',
  'Iron Will': 'Guile >= 10',
  'Disarm Specialist': 'Guile >= 7',
  'Performer': 'Guile >= 10',
  // audit additions
  'Quick Hands': 'Vigor >= 6', 'Feral': 'Vigor >= 6', 'Sneakily': 'Vigor >= 6', 'Armored Caster': 'Vigor >= 7', 'Magic Synergy': 'Acuity >= 8',
  'Blessed': 'Guile >= 7', 'Blessed Virgin': 'Guile >= 8',
  'Devout': 'Guile >= 6', [SOLD_SOUL]: 'Guile >= 6', 'Fortunous': 'Guile >= 6',
  // batch 8
  'Healthy boy': 'Vigor >= 14', 'Big brain': 'Acuity >= 14',
  ...Object.fromEntries(Object.entries(SCHOOL_ATTR).map(([school, attr]) => [`Focused Caster (${school.replace(/ Magic$/, '')})`, `${attr} >= 7`])),
};
for (const t of CORE_TRAITS) if (TRAIT_ATTRS[t.name]) t.requires = [TRAIT_ATTRS[t.name], t.requires].filter(Boolean).join('; ');
// Double-spells is magic: it needs Magic Capacity too
for (const t of CORE_TRAITS) if (['Double-spells'].includes(t.name)) t.requires += `; trait: ${MAGIC_TRAIT}`;
// Mana-drained shuts magic out: Magic Capacity can't be gained with it
for (const t of CORE_TRAITS) if (t.name === MAGIC_TRAIT) t.requires += '; not trait: Mana-drained';
// Peacekeeper (simplified): Vigor 14, Pacifist, Disarm Specialist, Grappler, NOT Magic Capacity, NONE of the combat/weapon/shield/athletics skills
export const COMBAT_SKILLS = ['One-Handed Swords', 'Two-Handed Swords', 'Daggers', 'Axes', 'Maces', 'Polearms', 'Bows', 'Crossbows', 'Throwing', 'Brawling', 'Shield', 'Athletics'];
export const ACTION_CHANGE_EFFECTS = [];
export const PEACEKEEPER_BARS = [`not trait: ${MAGIC_TRAIT}`, ...COMBAT_SKILLS.filter(x => x !== 'Brawling').map(x => `not skill: ${x}`)].join('; ');
for (const t of CORE_TRAITS) if (t.name === 'Peacekeeper') t.requires += `; ${PEACEKEEPER_BARS}`;

const TRAIT_SECTIONS = {
  Combat: ['Makes your teeth go gray', 'Not my table!', 'Wild Wild West', 'Death to all Mages!', 'It is glowing!', 'I...Am...In..Control!', 'Juggler', 'Ninja', 'Standing-wall', 'Bunny lover', 'Lenny, NO!', 'Combat Reflexes', 'Relentless', 'Iron Grip', 'Fast Reload', 'Guardian', 'Duelist', 'Armored Veteran', 'Quick Draw', 'Deadeye',
    'Executioner (One-Handed Swords)', 'Executioner (Two-Handed Swords)', 'Executioner (Polearms)', 'Executioner (Axes)', "Smith's Prodigy", 'Iron Fist', 'Grappler', 'Gangster',
    'Bridge-cover', 'Trigger-discipline', 'Fast batter', 'It was so fluffy...', 'Assassin', 'Bulwark', "War God's Favor", "War God's Trial", 'Strategist', 'Disarm Specialist', 'Ambidextrous', 'Quick Hands', 'Battle Cry', 'Peacekeeper'],
  Physical: ['Tough', 'Fleet-footed', 'Nimble', 'Thick-skinned', 'Tireless', 'Hardy', 'Regenerating', 'Thorn-hide', 'Feral', 'Lycanthropy', 'Healthy boy', 'Big brain',
    "Can't catch me!", 'I am the wind!', 'Shipped', 'Mail order bride!', 'The Last Supper'],
  Magic: [MAGIC_TRAIT, 'Double-spells', 'Mute', 'Magically Charged', 'Focused Caster (Fire)', 'Focused Caster (Cold)', 'Focused Caster (Shock)',
    'Focused Caster (Primal)', 'Focused Caster (Arcane)', 'Focused Caster (Necrotic)', 'Focused Caster (Holy)',
    'Signature School (Fire)', 'Signature School (Cold)', 'Signature School (Shock)', 'Signature School (Primal)', 'Signature School (Arcane)',
    'Signature School (Necrotic)', 'Signature School (Holy)', 'Spellwarded', 'Armored Caster',
    'Controlled Chaos', 'Magic Synergy', 'Need Friends', 'Caretaker', 'Necromancer', 'Sold Soul', 'Patron Contract', 'Archmage', 'BOOOM!', 'Spellsword', 'The Ritual', 'Blessed Virgin'],
  'Skills and knowledge': ['Pathfinder', 'Alert', 'Quick Study', 'Sneakily', 'Learned', 'Booksmart', "You're a wizard Harry!", 'Field medic', 'Let me just put that back...', 'Madman', 'Killing Monsters...', 'Mad science!', 'The ancients!', 'Constantine', 'What a horrid mess', 'Are you... Serious?'],
  'Social and will': ['Iron Will', 'Silver-tongued', 'Devout', 'Blessed', 'Divinity', 'Performer', 'Sit a while and listen', 'Quiet....', 'Let me spin you a tale', 'By the power of my Quil!', 'Commander', 'Keikaku', 'Fortunous', 'Magic trick'],
  'Creature nature': ['Devoured', 'Unbroken', 'Summoned', 'Short-lived', 'Immaterial', 'Undead', 'Zombie', 'Construct', 'Frost-born', 'Flame-born', 'Necrotic Blood', 'Charm-immune', 'Many Heads', 'Awesome Beast', 'Beyond Return', 'Web-walk', 'Legendary', 'Lichdom', 'Ascended', 'Incarnate', 'Living Doll', 'Deathless', 'Doll-body', 'Matryoshka'],
  'Physical flaws': ['Clubbish hands', 'Part stone disfigurement', 'Frail', 'Sluggish', 'Heavy-feet', 'Hemophiliac', 'Clumsy', 'Brittle Bones', 'Weak Constitution', 'Allergic to Metal', 'Missing Arm', 'Missing Leg', 'Numbness (arm)', 'Numbness (leg)', 'Missing Eye', 'Near-sighted'],
  'Mental flaws': ['Monster', 'Cowardly', 'Berserker', 'Gourmet', 'Endless Hunger', 'Claustrophobic', 'Jinxed', 'Honourbound', 'Pacifist', 'Weak Willed', 'Loner', 'Corrupted', 'Mage-phobic', "War God's Curse", 'Insanity'],
  'Magic flaws': ['Mana-drained', 'Blood Magic', 'Magic Anomaly'],
};
for (const [category, names] of Object.entries(TRAIT_SECTIONS)) for (const n of names) { const t = CORE_TRAITS.find(x => x.name === n); if (t) t.category = category; }

