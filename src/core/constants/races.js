// Core playable races, creatures, monsters, and ascension race templates.
import { MAGIC_TRAIT } from './skills.js';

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
const race = (name, playable, effect, o = {}) => ({ name, playable, effect, size: o.size || 1, stats: o.stats || '', effects: o.effects || '', traits: o.traits || [], skills: o.skills || [], abilities: o.abilities || [], reactions: o.reactions || [], ...(o.noArms ? { noArms: true } : {}) });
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
  race('Dwarf', true, 'Dwarf: stout and hard to poison, gruff, at home with axe and hammer, but slow.', { stats: 'Vigor +1; Guile -1; LimbHealth +1', effects: 'resist poison', skills: ['Axes', 'Maces'], traits: ['Sluggish'] }),
  race('Orc', true, 'Orc: big and strong, quick to threaten, but dull, off-putting to others, and blood sends it berserk.', { stats: 'Vigor +2; Acuity -1; Guile -1; Health +6', skills: ['Intimidation'], traits: ['Berserker'], reactions: ['Unsettling'] }),
  // beastkin: a wolf or a cat made humanoid (hands, speech, weapons), with a little of the beast left
  race('Beastkin (Wolf)', true, 'Wolf beastkin: a wolf made humanoid; keen nose, sharp teeth, unsettling to others, and no magic.', { stats: 'Vigor +1; Acuity -1; Move +1', skills: ['Brawling', 'Survival', 'Perception'], traits: ['Mana-drained'], reactions: ['Unsettling'],
    abilities: ['Bite (Wolfkin)'] }),
  race('Beastkin (Cat)', true, 'Cat beastkin: a cat made humanoid; quick, quiet and clawed, but slight, and no magic.', { stats: 'Move +1; Initiative +1', skills: ['Brawling', 'Stealth', 'Athletics'], traits: ['Frail', 'Mana-drained'],
    abilities: ['Claws (Catkin)'] }),

  // ── creatures (not playable) ──
  race('Goblin', false, 'Goblin: small, quick and sneaky; weak in a fair fight.', { stats: 'Vigor -1; Move +1; Appearance -20', skills: ['Stealth'] }),
  beast('Wolf', 'Wolf: a fast pack hunter. No hands: no weapons or armor, does not speak.', { stats: 'Move +4; Initiative +2', skills: ['Brawling', 'Survival', 'Perception'],
    abilities: ['Bite (Wolf)'] }),
  beast('Dog', 'Dog: loyal, keen-scented hound. No hands: no weapons or armor, does not speak.', { stats: 'Move +3; Initiative +1', skills: ['Brawling', 'Survival', 'Perception'],
    abilities: ['Bite (Dog)'] }),
  beast('Bear', 'Bear: huge and strong, thick-hided. No hands: no weapons or armor, does not speak.', { size: 2, stats: 'Vigor +3; Acuity -2; Health +4', skills: ['Brawling', 'Survival'], traits: ['Thick-skinned'],
    abilities: ['Claws (Bear)', 'Bite (Bear)'] }),
  beast('Cat', 'Cat: small, silent and quick. No hands: no weapons or armor, does not speak.', { stats: 'Vigor -3; Move +3; Initiative +2', skills: ['Stealth', 'Athletics', 'Perception'], traits: ['Nimble'],
    abilities: ['Claws (Cat)'] }),
  beast('Bird', 'Bird (crow, raven, hawk): tiny and flying, hard to hit. No hands: no weapons or armor.', { stats: 'Vigor -4; Move +10; Defense +15', effects: 'passes-solid', skills: ['Perception'],
    abilities: ['Peck', 'Fly', 'Land'] }),
  beast('Rat', 'Rat (a giant one): small, sneaky, comes in swarms. No hands.', { stats: 'Vigor -3; Move +1', skills: ['Stealth', 'Brawling'],
    abilities: ['Bite (Rat)'] }),
  beast('Snake', 'Snake: silent and venomous. No hands.', { stats: 'Vigor -2', skills: ['Stealth', 'Brawling'],
    abilities: ['Venomous Bite (Snake)'] }),
  beast('Spider', 'Giant spider: venomous, spins webs, climbs anywhere; no web holds it. No hands.', { stats: 'Vigor +1; Move +2', skills: ['Stealth', 'Athletics', 'Brawling'], traits: ['Web-walk'],
    abilities: ['Venomous Bite (Spider)', 'Web'] }),
  beast('Boar', 'Boar: stubborn and charging. No hands.', { stats: 'Vigor +1; Health +2', skills: ['Brawling', 'Survival'],
    abilities: ['Tusks'] }),
  race('Ogre', false, 'Ogre: huge, brutish and dull; swings clubs and fists.', { size: 2, stats: 'Vigor +4; Acuity -2; Health +4; Appearance -20', skills: ['Maces', 'Brawling', 'Intimidation'], traits: ['Sluggish'],
    abilities: ['Slam (Ogre)'] }),
  race('Troll', false, 'Troll: tall, clawed and regenerating; fire stops its healing.', { size: 2, stats: 'Vigor +4; Acuity -2; Health +3', skills: ['Brawling', 'Intimidation'], traits: ['Regenerating'],
    abilities: ['Claws (Troll)'] }),
  race('Giant', false, 'Giant: as tall as a house; every blow throws people around.', { size: 3, stats: 'Vigor +6; Acuity -1; Health +6; LimbHealth +2', skills: ['Brawling', 'Intimidation', 'Throwing'], traits: ['Sluggish'],
    abilities: ['Stomp', 'Boulder Throw'] }),
  race('Demon', false, 'Demon: a fiend of fire and fear; holy power burns it.', { stats: 'Vigor +2; Guile +1; Health +2', effects: 'immune fire; no-condition Burning; weak holy', skills: ['Brawling', 'Intimidation', 'Deception'],
    abilities: ['Claws (Demon)'] }),
  race('Ghost', false, 'Ghost: an immaterial dead spirit; weapons pass through it.', { stats: 'Vigor -2; Move +2', skills: ['Stealth', 'Intimidation'], traits: ['Immaterial', 'Undead'],
    abilities: ['Chilling Touch (Ghost)', 'Wail (Ghost)'] }),
  race('Skeleton', false, 'Skeleton: animated bones; arrows and blades find little to hit. Losing its head does not stop it, and it can put lost bones back (Reattach).', { stats: 'Acuity -2', effects: 'resist pierce; survive-sever: head', traits: ['Undead'], abilities: ['Reattach'] }),
  race('Zombie', false, 'Zombie: a shambling animated corpse.', { stats: 'Acuity -3; Health +2', traits: ['Undead', 'Sluggish'], skills: ['Brawling'],
    abilities: ['Bite (Zombie)'] }),
  race('Fire Elemental', false, 'Fire elemental: living flame; water and cold hurt it.', { stats: 'Move +2', effects: 'immune fire; bloodless; immune poison', traits: ['Flame-born', 'Construct'],
    abilities: ['Burning Touch'] }),
  race('Ice Elemental', false, 'Ice elemental: living ice; fire melts it.', { stats: 'Move +1', effects: 'immune cold; bloodless; immune poison', traits: ['Frost-born', 'Construct'],
    abilities: ['Frost Touch', 'Ice Shard'] }),
  race('Water Elemental', false, 'Water elemental: a body of water; crushes, drowns and sweeps away. Lightning runs through it.', { stats: 'Move +1', effects: 'resist fire', traits: ['Construct'],
    abilities: ['Engulf', 'Water Jet', 'Crashing Wave'] }),
  race('Earth Elemental', false, 'Earth elemental: living stone and soil; slow, heavy, and the earth itself grabs and poisons.', { size: 2, stats: 'Vigor +3; Health +4', traits: ['Construct', 'Thick-skinned', 'Sluggish'],
    abilities: ['Slam (Earth Elemental)', 'Grasping Earth', 'Spore Burst'] }),
  race('Lightning Elemental', false, 'Lightning elemental: living lightning; fast, and every touch stuns.', { stats: 'Move +4; Initiative +3', effects: 'immune shock; bloodless; immune poison',
    abilities: ['Shock Touch', 'Lightning Arc'] }),
  race('Air Elemental', false, 'Air elemental: living wind, with no body to cut or pierce; it hits with force and throws people around.', { stats: 'Vigor -1; Move +6; Defense +10', effects: 'immune physical; bloodless; immune poison; passes-solid',
    abilities: ['Gust', 'Whirlwind', 'Fly', 'Land'] }),
  race('Lamia', false, 'Lamia: a woman above, a great snake below; a beguiling sorceress with a venomous bite.', { stats: 'Acuity +2; Guile +1; Appearance +20', skills: ['Persuasion', 'Deception', 'Stealth'], traits: [MAGIC_TRAIT],
    abilities: ['Venomous Bite (Lamia)', 'Constrict'] }),
  race('Harpy', false, 'Harpy: a winged woman with a bird\'s talons; quick-witted, cruel, and hard to catch. Sings a haunting lullaby.', { stats: 'Vigor -1; Acuity +2; Move +6; Defense +5', effects: 'passes-solid', skills: ['Perception', 'Intimidation', 'Persuasion'], traits: [MAGIC_TRAIT],
    abilities: ['Talons', 'Shriek', 'Lullaby', 'Fly', 'Land'] }),
  race('Arachne', false, 'Arachne: a spider below, a human above; a cunning weaver of webs and spells; no web holds her.', { stats: 'Vigor +1; Acuity +2; Move +1', skills: ['Stealth', 'Athletics'], traits: [MAGIC_TRAIT, 'Web-walk'],
    abilities: ['Venomous Bite (Arachne)', 'Web'] }),
  beast('Dragon', 'Dragon: an ancient winged terror; breathes fire. Its mind is hard to sway, and its breath spares its own side.', { notAnimal: true, size: 2, stats: 'Vigor +6; Acuity +2; Guile +2; Health +10; LimbHealth +2; Defense +10; Move +5', effects: 'immune fire; no-condition Burning; no-condition Frightened; strong-mind 30; spare-allies; passes-solid', skills: ['Brawling', 'Intimidation', 'Perception', 'Lore'], traits: ['Awesome Beast'],
    abilities: ['Bite (Dragon)', 'Claws (Dragon)', 'Fire Breath', 'Fly', 'Land'] }),
  // ── audit additions (CORE-RULES-2.md) ──
  race('Fairy', false, 'Fairy: small-bodied beautiful humanoid with insectoid wings; hard to hit, quick with primal magic, frail.', { stats: 'Vigor -4; Acuity +2; Guile +1; Move +6; Defense +15; Appearance +20', effects: 'passes-solid', skills: ['Primal Magic', 'Perception', 'Stealth'], traits: [MAGIC_TRAIT, 'Frail'],
    abilities: ['Mushroom Cloud', 'Sleep Mist', 'Purge', 'Fly', 'Land'] }),
  race('Celestial', false, 'Celestial: a being of the heavens; holy fire and healing, and necrotic power wounds it.', { stats: 'Vigor +2; Guile +3; Health +4; Appearance +20', effects: 'immune holy; weak necrotic; death-ward', skills: ['Holy Magic', 'One-Handed Swords', 'Persuasion'], traits: [MAGIC_TRAIT, 'Iron Will', 'Divinity'],
    abilities: ['Holy Spark', 'Divine Heal', 'Bless'] }),
  // ── new races (Fenrir, Nekomata, Shapeshifter, Dryad, Neck) ──
  // Fenrir (Wolf Beastkin Lycanthropy ascension): Vigor 20 (+15), Acuity 8 (+3), Guile 10 (+5), base Move 15 (+10)
  beast('Fenrir', 'Fenrir: monstrous mythic wolf of legend; razor fangs that poison and sunder armor, and blindingly fast jump-back reflexes.', {
    notAnimal: true, stats: 'Vigor +15; Acuity +3; Guile +5; Move +10', effects: 'jump-back 4 4',
    skills: ['Brawling', 'Survival', 'Perception'], traits: ['Awesome Beast', 'Monster'],
    abilities: ['Razor Fangs', 'Jump-back'] }),
  // Nekomata (Cat Beastkin Lycanthropy ascension): Vigor 15 (+10), Acuity 5 (+0), Guile 15 (+10), base Move 15 (+10); 2 tail limbs
  race('Nekomata', false, 'Nekomata: two-tailed feline terror; razor claws that bleed and halve dismembering, plus two independent tail limbs (Grab and Smash/Coating).', {
    stats: 'Vigor +10; Guile +10; Move +10', effects: 'body nekomata; tail-action',
    skills: ['Brawling', 'Stealth', 'Athletics'], traits: ['Awesome Beast', 'Monster'],
    abilities: ['Razor Sharp Claws', 'Tail Grab', 'Tail Smash', 'Coating'] }),
  race('Shapeshifter', false, 'Shapeshifter: eerie mimic that clones a target — adopting its weapons, traits, and stats while retaining its own racial traits.', {
    stats: 'Guile +3; Acuity +2', skills: ['Deception', 'Stealth', 'Perception'], traits: ['Charm-immune'],
    abilities: ['Clone Form'] }),
  race('Dryad', false, 'Dryad: spirit of the ancient wood; commands roots, venom, and primal nature magic. Weak to fire.', {
    stats: 'Acuity +2; Guile +3; Appearance +20', effects: 'weak fire; immune poison', skills: ['Primal Magic', 'Stealth', 'Persuasion'], traits: [MAGIC_TRAIT],
    abilities: ["Nature's Grasp", 'Sleep Mist', 'Toxic Dart'] }),
  race('Neck', false, 'Neck: Germanic water spirit and shapeshifting lure that appears as a young boy or beautiful girl matching its prey\'s attraction to drag them to watery death.', {
    stats: 'Guile +4; Acuity +2; Appearance +20; Move +2', effects: 'neck-lure', skills: ['Persuasion', 'Deception', 'Instrument', 'Stealth'], traits: [MAGIC_TRAIT],
    abilities: ['Water Lure', 'Lullaby'] }),
  // batch 14: the ascensions' race templates (a character keeps its own rows on top)
  race('War God Incarnate', false, 'War god incarnate: the war god made flesh; no instant death takes it. Its wounds never heal back: a lost limb stays lost, even when it rises from death. Losing its head is the end: nothing ever brings it back.', { stats: 'Vigor +4; Guile +2; Health +10; LimbHealth +2', effects: 'no-regrow; final-sever: head', skills: ['One-Handed Swords', 'Two-Handed Swords', 'Axes', 'Maces', 'Polearms', 'Intimidation'], traits: ['Deathless', 'Iron Will'] }),
  race('Russian Doll', false, 'Russian doll: a painted silicone doll come alive, soft as skin, hollow and lovely; its silicone mends, so it heals like flesh. It moves as if it weighs nothing.', { stats: 'Appearance +20', traits: ['Doll-body', 'Matryoshka'] }),
  race('Maw', false, 'Maw: no limbs, no eyes, only one gigantic mouth ringed with hundreds of razor teeth. Nothing but hunger.', { noArms: true, size: 3, effects: 'body maw; ancient-maw 60 30',
    abilities: ['Bite (Maw)', 'Tongue'] }),
  race('Spirit', false, 'Spirit: a primal celestial, a nature spirit of wood and beast; no body to cut, primal magic in its voice.', { stats: 'Acuity +2; Guile +2; Move +3', effects: 'immune poison; weak necrotic', skills: ['Primal Magic', 'Perception'], traits: ['Immaterial', MAGIC_TRAIT],
    abilities: ['Toxic Dart', 'Purge', 'Summon Wolf'] }),
  race('Hydra', false, 'Hydra: a many-headed serpent; one bite for every head, and it dies only when every head is severed. A severed head regrows in 2 turns unless its bloody stump is cauterized (fire) or frozen (cold, shatterable by blunt). No hands.', { noArms: true, size: 2, stats: 'Vigor +4; Acuity -2; Health +6; LimbHealth +1', effects: 'animal', skills: ['Brawling', 'Perception'], traits: ['Many Heads', 'Awesome Beast', 'Regenerating'],
    abilities: ['Bite (Hydra)', 'Bite Off Head'] }),
  race('Golem', false, 'Golem: a giant of animated stone; slow, heavy and very hard to hurt.', { size: 2, stats: 'Vigor +5; Acuity -3; Health +6; LimbHealth +2', effects: 'resist cut; resist pierce', traits: ['Construct', 'Sluggish'], skills: ['Brawling'],
    abilities: ['Slam (Golem)'] }),
  race('Part-golem', false, 'Part-golem: half flesh, half stone; slow, club-handed and disfigured, left halfway for good.', { stats: 'Acuity -2', traits: ['Sluggish', 'Part stone disfigurement', 'Clubbish hands'] }),
  race('Lich', false, 'Lich: an undead sorcerer who cheated death; necrotic and cold magic, and holy power burns it. Losing its head does not stop it, and it can put lost limbs back (Reattach).', { stats: 'Acuity +3; Guile +2; Health +2', effects: 'survive-sever: head', skills: [{ name: 'Necrotic Magic', level: 99 }, { name: 'Cold Magic', level: 99 }, { name: 'Lore', level: 99 }], traits: ['Undead', MAGIC_TRAIT],
    abilities: ['Life Drain (Lich)', 'Dread (Lich)', 'Frost Shard', 'Raise Dead (Lich)', 'Reattach'] }),
  race('Wraith', false, 'Wraith: a stronger ghost, a shade of hate; immaterial, a chilling touch, a wail, and Blight.', { stats: 'Acuity +1; Guile +2; Move +2; Health +2', skills: ['Stealth', 'Intimidation', 'Necrotic Magic'], traits: ['Immaterial', 'Undead'],
    abilities: ['Chilling Touch (Wraith)', 'Wail (Wraith)', 'Blight'] }),
  race('Greater Lightning Elemental', false, 'Greater lightning elemental: a storm given a body; faster and deadlier than a lightning elemental, and every touch stuns.', { stats: 'Vigor +2; Move +5; Initiative +4; Health +6', effects: 'immune shock; bloodless; immune poison',
    abilities: ['Storm Touch', 'Lightning Bolt (Greater Lightning Elemental)'] }),
  beast('Ice Wall', 'Ice wall: a block of ice one yard wide; nothing passes through it. It does not move or act.', { notAnimal: true, stats: 'Health = 15; Move = 0', effects: 'wall; immune cold; immune poison; bloodless' }),
  beast('Living Tree', 'Living tree: an angry tree, rooted for good and solid (only the immaterial pass through it); it binds with its roots and slams with its branches, two attacks a turn. Fire hurts it.', { notAnimal: true, size: 2, stats: 'Vigor +3; Health = 30; Move = 0', effects: 'solid; weak fire; extra-primary; bloodless', skills: ['Brawling'],
    abilities: ['Root-bind', 'Branch-slam'] }),
  beast('Bat', 'Bat (vampire bat): tiny, fast, and flying, ignoring battlefield ground hazards and obstacles. No hands.', { stats: 'Vigor -4; Move +10; Defense +15', effects: 'passes-solid', skills: ['Perception', 'Stealth'],
    abilities: ['Bite (Bat)', 'Fly', 'Land'] }),
  race('Vampire', false, 'Vampire (Form 1 — Human-like): an undead predator in human guise. Immune to all magic except Fire, Holy, and Silver; drains life with its bite (25% incurable Vampirism), can transform into a bat or its monstrous Form 2 (sacrificing spells for melee; can revert back). Dies in sunlight when NPC Book - Travel is installed.', {
    stats: 'Vigor +2; Acuity +2; Guile +3; Health +4; Move +1',
    effects: 'immune cold; immune shock; immune poison; immune arcane; immune necrotic; sunlight-weakness',
    skills: ['Brawling', 'Stealth', 'Persuasion', 'Perception'],
    traits: ['Undead'],
    abilities: ['Vampire Bite', 'Transform to Bat', 'Monstrous Form'] }),
  race('Vampire (Monstrous)', false, 'Vampire (Form 2 — Monstrous): true nightmarish predator (Lv12–14 monster stats) with razor claws and a deadlier life-draining bite, sacrificing Form 1 spells for raw melee power (can revert back to previous form). Immune to all magic except Fire, Holy, and Silver. Dies in sunlight when NPC Book - Travel is installed.', {
    stats: 'Vigor +6; Acuity +2; Guile +4; Health +20; LimbHealth +2; Defense +5; Move +3',
    effects: 'immune cold; immune shock; immune poison; immune arcane; immune necrotic; sunlight-weakness',
    skills: ['Brawling', 'Stealth', 'Intimidation', 'Perception'],
    traits: ['Undead', 'Tough', 'Thick-skinned'],
    abilities: ['Vampire Claws (Monstrous)', 'Vampire Bite (Monstrous)', 'Transform to Bat'] }),
  // ── Chimera, Succubus / Incubus, Slimes, Slime-girls, Centaur ──
  race('Chimera', false, 'Chimera: lion body with a living venomous snake as its tail. High mobility and lion jaws/claws, plus an independent 3-yard-reach snake tail action each turn (severing the snake tail kills it). No hands.', {
    noArms: true, size: 2, stats: 'Vigor +4; Acuity -1; Health +6; LimbHealth +1; Move +4; Initiative +2',
    effects: 'body chimera; tail-action; animal',
    skills: ['Brawling', 'Perception', 'Intimidation'],
    traits: ['Thick-skinned'],
    abilities: ['Bite (Lion)', 'Claws (Lion)', 'Venomous Bite (Chimera)'] }),
  race('Succubus / Incubus', false, 'Succubus / Incubus: winged fiend of seduction and ruin; charms prey, lulls them to sleep, drains life with a kiss, and takes to the air.', {
    stats: 'Acuity +2; Guile +4; Appearance +30; Move +2',
    effects: 'resist fire; weak holy; passes-solid',
    skills: ['Persuasion', 'Deception', 'Stealth', 'Brawling'],
    traits: [MAGIC_TRAIT, 'Silver-tongued'],
    abilities: ['Charm (Fiend)', 'Lullaby', 'Draining Kiss', 'Claws (Fiend)', 'Fly', 'Land'] }),
  race('Slime (Poison)', false, 'Poison slime: corrosive ooze; blades and arrows pass harmlessly through it (immune to cut and pierce, weak to blunt). Engulfs prey with Devour — after 3 turns unescaped, victims dissolve completely (unrecoverable). No hands.', {
    noArms: true, stats: 'Vigor +1; Acuity -3; Health +4',
    effects: 'immune cut; immune pierce; weak blunt; bloodless; immune poison; no-condition Poisoned',
    skills: ['Brawling'], traits: ['Sluggish'],
    abilities: ['Acid Pseudopod', 'Devour'] }),
  race('Slime (Cold)', false, 'Cold slime: freezing gel; blades and arrows pass harmlessly through it (immune to cut and pierce, weak to blunt and fire). Engulfs prey with Devour — after 3 turns unescaped, victims dissolve completely (unrecoverable). No hands.', {
    noArms: true, stats: 'Vigor +1; Acuity -3; Health +4',
    effects: 'immune cut; immune pierce; weak blunt; immune cold; no-condition Chilled; weak fire; bloodless; immune poison',
    skills: ['Brawling'], traits: ['Sluggish'],
    abilities: ['Frost Pseudopod', 'Devour'] }),
  race('Slime (Fire)', false, 'Fire slime: molten ooze; blades and arrows pass harmlessly through it (immune to cut and pierce, weak to blunt and cold). Engulfs prey with Devour — after 3 turns unescaped, victims dissolve completely (unrecoverable). No hands.', {
    noArms: true, stats: 'Vigor +1; Acuity -3; Health +4',
    effects: 'immune cut; immune pierce; weak blunt; immune fire; no-condition Burning; weak cold; bloodless; immune poison',
    skills: ['Brawling'], traits: ['Sluggish'],
    abilities: ['Flame Pseudopod', 'Devour'] }),
  race('Slime-girl (Poison)', false, 'Poison slime-girl: humanoid corrosive ooze retaining full slime immunities (immune to cut and pierce, weak to blunt), Devour, and innate toxic spell-like blasts.', {
    stats: 'Vigor +1; Guile +1; Health +4; Appearance +20',
    effects: 'immune cut; immune pierce; weak blunt; bloodless; immune poison; no-condition Poisoned',
    skills: ['Brawling', 'Persuasion', 'Stealth'],
    abilities: ['Acid Pseudopod', 'Devour', 'Acid Bolt', 'Caustic Burst'] }),
  race('Slime-girl (Cold)', false, 'Cold slime-girl: humanoid freezing ooze retaining full slime immunities (immune to cut and pierce, weak to blunt and fire), Devour, and innate frost spell-like blasts.', {
    stats: 'Vigor +1; Guile +1; Health +4; Appearance +20',
    effects: 'immune cut; immune pierce; weak blunt; immune cold; no-condition Chilled; weak fire; bloodless; immune poison',
    skills: ['Brawling', 'Persuasion', 'Stealth'],
    abilities: ['Frost Pseudopod', 'Devour', 'Frost Bolt', 'Rime Burst'] }),
  race('Slime-girl (Fire)', false, 'Fire slime-girl: humanoid molten ooze retaining full slime immunities (immune to cut and pierce, weak to blunt and cold), Devour, and innate fire spell-like blasts.', {
    stats: 'Vigor +1; Guile +1; Health +4; Appearance +20',
    effects: 'immune cut; immune pierce; weak blunt; immune fire; no-condition Burning; weak cold; bloodless; immune poison',
    skills: ['Brawling', 'Persuasion', 'Stealth'],
    abilities: ['Flame Pseudopod', 'Devour', 'Ember Bolt', 'Cinder Burst'] }),
  race('Centaur', false, 'Centaur: half-human, half-horse; built for speed, skirmishing, and mounted archery, with a punishing hoof kick for anyone who closes in.', {
    size: 2, stats: 'Vigor +2; Health +4; LimbHealth +1; Move +5; Initiative +1',
    skills: ['Bows', 'Athletics', 'Survival', 'Brawling'],
    abilities: ['Hoof Kick'] }),
];
