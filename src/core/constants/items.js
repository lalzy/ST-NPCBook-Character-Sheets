// The Core rules' core items (default-ruleset/CORE-ITEMS.md): melee and ranged weapons, ammunition, armor, shields
// and consumables, put in the items library once (seedCoreLibraries in store.js). Edit or delete them like your own.
//
// What they do is all in their blocks and effects (Combat Mode's core effects): a name never does anything.
//   Weapons: an Attack block rolled with a Core skill (untrained: the rules' unskilled level, Vigor x 5). Effects on the attack block: that attack only.
//   Bows reload with the minor action, crossbows with the primary (the reload effect); slings and thrown weapons don't.
//   Ammo types: a bow consumes the type "arrow", a crossbow "bolt", a sling "sling stone". Every ammo item of that
//   type (Arrows, Bodkin arrows, Fire arrows…) can be loaded; what a kind does (armor-pierce, burn…) is on the ammo
//   item itself, so a new kind is a copy of Arrows with other effects.
//   Armor: Defense per piece, by paperdoll slot; the worn pieces add up (a full set: light 10, medium 15, heavy 20).
//   Shields: held in a hand, they block (the block effect, uses a round and Fatigue each) only while held.
//   Consumables: an Ability block that spends the item's own Uses (charges); using one is a primary action.
// No item stops a severed limb's bleeding (the tourniquet effect): that is for magic only.
//   Shields bash too: an Attack block rolled with Shield (push 1; knockdown).
//   Wands: an Ability block that spends the wand's own Uses, no Fatigue; scrolls: a one-use consumable casting a spell.
//   Their abilities carry the wand / scroll tag: only one with You're a wizard Harry! (wands) or Booksmart (scrolls) uses them.

const attack = (o) => ({ type: 'attack', label: o.label || '', roll: 'skill', skill: o.skill, attr: '', level: '', damage: o.damage, dmgType: o.type || '',
    use: o.range ? 'ranged' : 'melee', range: o.range || o.reach || 0, hits: 'roll',
    ...(o.effects ? { effects: o.effects } : {}),
    ...(o.ammoType ? { consumes: { from: 'type', ammo: o.ammoType, item: '', pool: '', per: 1 } } : o.ammo ? { consumes: { from: 'item', item: o.ammo, pool: '', per: 1 } } : {}) });

/** A melee weapon; `thrown`: a second attack, thrown with Throwing (it uses the item itself up). */
const melee = (name, skill, hands, damage, type, o = {}) => ({
    name, category: 'melee weapon', qty: 1, hands, weight: o.wt, value: o.value, effect: o.notes || '',
    blocks: [
        attack({ label: o.thrown ? 'Strike' : '', skill, damage, type, reach: o.reach, effects: o.effects }),
        ...(o.thrown ? [attack({ label: 'Throw', skill: 'Throwing', damage, type, range: o.thrown, ammo: name })] : []),
    ],
});

/** A ranged weapon: `ammoType` (what it shoots: "arrow"; none: it throws itself), `reload` ('minor' / 'primary' / ''). */
const ranged = (name, skill, hands, damage, type, range, o = {}) => ({
    name, category: 'ranged weapon', qty: o.qty || 1, hands, weight: o.wt, value: o.value, effect: o.notes || '',
    blocks: [
        attack({ label: o.ammoType ? 'Shoot' : '', skill, damage, type, range, ...(o.ammoType ? { ammoType: o.ammoType } : { ammo: name }), effects: [o.reload ? `reload ${o.reload}` : '', o.effects || ''].filter(Boolean).join('; ') }),
    ],
});

/** Ammo of a type: `effects` are what a shot with it does (on the weapon's attack while it is loaded). */
const ammo = (name, type, qty, wt, value, notes, effects = '') => ({ name, category: 'ammunition', ammoType: type, qty, weight: wt, value, effect: notes, ...(effects ? { effects } : {}), blocks: [] });

const penalty = (skill, amount) => ({ type: 'modifier', amount, target: `skill:${skill}`, when: 'equipped' });
/**
 * An armor piece: Defense `value` in `slots` (paperdoll), with skill penalties { Athletics: -10 }. Its weight class
 * (`armor-weight light / medium / heavy`, how much it hinders spells and bites) and `metal` are tags (item effects),
 * set per group below (armorTags).
 */
const armor = (name, slots, value, wt, cost, pen = {}, notes = '') => ({
    name, category: 'armor', qty: 1, weight: wt, value: cost, effect: notes,
    blocks: [{ type: 'defense', kind: 'armor', value, slots, skill: '' }, ...Object.entries(pen).map(([k, v]) => penalty(k, v))],
});

/** A shield: held in a hand (one), it blocks `uses` times a round at `fatigue` each, only while held. */
const shield = (name, uses, fatigue, bash, wt, cost, pen = {}, notes = '') => ({
    name, category: 'shield', qty: 1, hands: 1, weight: wt, value: cost, effect: notes, effects: `block ${uses} ${fatigue}`,
    blocks: [{ type: 'defense', kind: 'block', value: 0, slots: '', skill: 'Shield' },
        attack({ label: 'Bash', skill: 'Shield', damage: bash, type: 'blunt', reach: 1, effects: 'push 1; knockdown' }),
        ...Object.entries(pen).map(([k, v]) => penalty(k, v))],
});

/**
 * The abilities the items use, each an abilities library entry (named by the item's Ability block). An item pays for
 * one with its own Uses (the block's "Paid from" and cost); the ability itself costs nothing.
 */
export const ITEM_ABILITIES = [];
// listed in the abilities library's Items section
const itemAbility = (a) => { ITEM_ABILITIES.push({ ...a, category: 'Items' }); return a.name; };

/**
 * A consumable: an Ability block (an abilities library entry, `use` its name) that spends one of the item's Uses.
 * o: roll (a skill; none = no roll, it just works), aim (ally / enemy / self / any), range, hits, effects.
 */
const consumable = (name, use, uses, wt, cost, o = {}) => ({
    name, category: o.category || 'consumable', qty: 1, weight: wt, value: cost, effect: o.notes || '',
    blocks: [
        { type: 'ability', name: itemAbility({ name: use, kind: '', roll: o.roll ? 'skill' : 'fixed', level: '', skill: o.roll || '', use: o.melee ? 'melee' : 'ranged',
            aim: o.aim || 'ally', damage: '', dmgType: '', stat: '', mod: 0, duration: 0, resist: '', dc: '', save: 'none', defendWith: '', castTime: 0,
            hits: o.hits || (o.roll ? 'direct' : 'auto'), range: o.range ?? 1, cost: 0, resource: '', effect: o.notes || '',
            // tags: used up (Quick Hands: a minor action), and magic (wands, scrolls, potions: Mage-phobic won't)
            effects: ['consumable', o.magic || ['magic item', 'scroll'].includes(o.category) ? 'magic' : '', o.effects || ''].filter(Boolean).join('; '),
            ...(o.anywhere ? { anywhere: true } : {}) }), resource: 'charges:Uses', cost: 1 },
        { type: 'charges', name: 'Uses', left: uses, max: uses },
        ...(o.mods || []),
    ],
});
/** A wand: an ability rolled with Lore (no defense) that spends the wand's Uses (no Fatigue). */
const wand = (name, use, school, damage, range, cost, o = {}) => consumable(name, `${use} (wand)`, 5, 0.5, cost, { category: 'magic item', roll: 'Lore', aim: 'enemy', range, hits: 'direct', effects: `wand; damage ${damage} damage-${school.toLowerCase()}`, notes: `${o.notes || ''} Uses Lore for attack-roll success. 5 uses, no Fatigue.`.trim() });
/** A spell scroll: one use, the spell at no Fatigue, rolled with Lore (no defense). */
const scroll = (spell, school, o = {}) => consumable(`Scroll of ${spell}`, `${spell} (scroll)`, 1, 0.1, o.value || 40, { category: 'scroll', roll: o.hits === 'auto' ? '' : 'Lore', ...o, hits: o.hits === 'auto' ? 'auto' : 'direct', effects: ['scroll', o.effects || ''].filter(Boolean).join('; '), notes: `${o.notes || ''} Uses Lore for attack-roll success. One use, no Fatigue.`.trim() });
/** An item that adds to a stat while equipped (a Modifier block). */
const bonus = (target, amount) => ({ type: 'modifier', amount, target, when: 'equipped' });

const story = (name, wt, cost, notes) => ({ name, category: 'gear', qty: 1, weight: wt, value: cost, effect: notes, blocks: [] });

const CORE_ITEM_LIST = [
    // ── melee weapons ──
    melee('Knife', 'Daggers', 1, '1d4', 'cut', { wt: 0.5, value: 2, notes: 'A tool and a backup blade.' }),
    melee('Dagger', 'Daggers', 1, '1d4+1', 'pierce', { wt: 1, value: 5, thrown: 10 }),
    melee('Shortsword', 'One-Handed Swords', 1, '1d6+1', 'pierce', { wt: 2, value: 15 }),
    melee('Arming sword', 'One-Handed Swords', 1, '1d6+2', 'cut', { wt: 3, value: 25 }),
    melee('Longsword', 'Two-Handed Swords', 2, '1d8+3', 'cut', { wt: 4, value: 40 }),
    melee('Greatsword', 'Two-Handed Swords', 2, '2d6+1', 'cut', { wt: 6, value: 60, effects: 'cleave' }),
    melee('Club', 'Maces', 1, '1d6', 'blunt', { wt: 2, value: 1 }),
    melee('Hand axe', 'Axes', 1, '1d6+1', 'cut', { wt: 2, value: 6, thrown: 10 }),
    melee('Battle axe', 'Axes', 1, '1d8+1', 'cut', { wt: 4, value: 20 }),
    melee('Mace', 'Maces', 1, '1d8+1', 'blunt', { wt: 4, value: 20 }),
    melee('Warhammer', 'Maces', 1, '1d6+2', 'blunt', { wt: 4, value: 25, effects: 'armor-pierce 5' }),
    melee('Greataxe', 'Axes', 2, '2d6+1', 'cut', { wt: 7, value: 50, effects: 'bleed 1' }),
    melee('Maul', 'Maces', 2, '2d6+1', 'blunt', { wt: 10, value: 40, effects: 'knockdown' }),
    melee('Quarterstaff', 'Polearms', 2, '1d6+1', 'blunt', { wt: 4, value: 1 }),
    melee('Spear', 'Polearms', 1, '1d6+1', 'pierce', { wt: 3, value: 8, reach: 2, thrown: 15 }),
    melee('Halberd', 'Polearms', 2, '2d6', 'cut', { wt: 8, value: 45, reach: 2, effects: 'armor-pierce 5' }),
    melee('Flail', 'Maces', 1, '1d6+2', 'blunt', { wt: 4, value: 25, effects: 'sunder', notes: 'Batters armor: -5 Defense on the one hit for the rest of the fight.' }),
    melee('Rapier', 'One-Handed Swords', 1, '1d6', 'pierce', { wt: 2, value: 30, effects: 'armor-pierce 5', notes: 'Finds the gaps in armor.' }),
    melee('Whip', 'One-Handed Swords', 1, '1d3', 'cut', { wt: 1, value: 10, reach: 2, effects: 'disarm', notes: 'Reaches 2 yards; the one hit drops the weapon in its hand.' }),
    { ...melee('Arcane staff', 'Polearms', 2, '1d6+1', 'blunt', { wt: 4, value: 80, notes: 'A quarterstaff bound with magic: +2 Max Fatigue while equipped.' }), blocks: [...melee('Arcane staff', 'Polearms', 2, '1d6+1', 'blunt').blocks, bonus('sec:Fatigue', 2)] },
    // knuckles count as unarmed (Iron Fist, Grappler and parrying bare-handed work with them on)
    { ...melee('Knuckles', 'Brawling', 1, '1d6+1', 'blunt', { wt: 0.5, value: 3, notes: 'Metal knuckles: they count as unarmed.' }), effects: 'unarmed; metal' },
    // the Hooked Axe: while it is equipped, Hook-shield (a weapon roll against Defense: the target's shield can't block, 2 turns)
    { ...melee('Hooked axe', 'Axes', 1, '1d6+1', 'cut', { wt: 3, value: 25, notes: "A bearded axe: Hook-shield pulls a shield aside (it can't block for 2 turns)." }), effects: 'metal',
        blocks: [...melee('Hooked axe', 'Axes', 1, '1d6+1', 'cut').blocks,
            { type: 'ability', name: itemAbility({ name: 'Hook-shield', kind: '', roll: 'skill', level: '', skill: 'Axes', use: 'melee', aim: 'enemy', damage: '', dmgType: '', stat: '', mod: 0, duration: 0, resist: '', dc: '', save: 'none', defendWith: '', castTime: 0,
                hits: 'roll', range: 0, cost: 0, resource: '', effect: "Hooks the target's shield aside: it can't block for 2 turns (resisted with Shield).", effects: 'hook-shield' }) }] },
    // ── musical instruments (held in hand; grant the Play action for music abilities from traits) ──
    { name: 'Lute', category: 'instrument', qty: 1, hands: 2, weight: 2, value: 30, effects: 'instrument', effect: 'A finely strung lute. While held, grants the Play action for music abilities.', blocks: [] },
    { name: 'Flute', category: 'instrument', qty: 1, hands: 1, weight: 0.5, value: 15, effects: 'instrument', effect: 'A carved wooden flute. While held, grants the Play action for music abilities.', blocks: [] },

    // ── ranged weapons ── (bows reload with the minor action, crossbows with the primary)
    ranged('Shortbow', 'Bows', 2, '1d6', 'pierce', 35, { wt: 2, value: 25, ammoType: 'arrow', reload: 'minor' }),
    ranged('Longbow', 'Bows', 2, '1d6+1', 'pierce', 50, { wt: 3, value: 50, ammoType: 'arrow', reload: 'minor' }),
    ranged('Light crossbow', 'Crossbows', 2, '1d6+2', 'pierce', 40, { wt: 5, value: 40, ammoType: 'bolt', reload: 'primary' }),
    ranged('Crossbow', 'Crossbows', 2, '1d8+2', 'pierce', 60, { wt: 7, value: 60, ammoType: 'bolt', reload: 'primary' }),
    ranged('Heavy crossbow', 'Crossbows', 2, '1d10+2', 'pierce', 60, { wt: 12, value: 100, ammoType: 'bolt', reload: 'primary', effects: 'armor-pierce 5' }),
    ranged('Sling', 'Throwing', 1, '1d4+1', 'blunt', 30, { wt: 0.5, value: 1, ammoType: 'sling stone' }),
    ranged('Throwing knives', 'Throwing', 1, '1d4', 'pierce', 10, { qty: 5, wt: 0.2, value: 2, notes: 'Sold in sets of 5; each throw uses one.' }),
    ranged('Javelin', 'Throwing', 1, '1d6+1', 'pierce', 20, { wt: 2, value: 3 }),
    ranged('Bola', 'Throwing', 1, '0', '', 10, { wt: 1, value: 4, effects: 'bind', notes: 'Wraps the legs: Rooted for 2 rounds.' }),
    ranged('Net', 'Throwing', 1, '0', '', 5, { wt: 3, value: 5, effects: 'grapple', notes: "Grappled: can't move, -20 to attacks, 2 turns (resisted with Vigor)." }),

    // ── ammunition ──
    ammo('Arrows', 'arrow', 20, 1, 1, 'For shortbows and longbows.'),
    ammo('Bodkin arrows', 'arrow', 10, 0.5, 3, 'Armor-piercing heads.', 'armor-pierce 5'),
    ammo('Broadhead arrows', 'arrow', 10, 0.5, 3, 'Wide cutting heads: the one hit bleeds.', 'bleed 1'),
    ammo('Fire arrows', 'arrow', 5, 0.5, 4, 'Oil-soaked: sets the one hit Burning.', 'burn'),
    ammo('Bolts', 'bolt', 20, 1.5, 2, 'For all crossbows.'),
    ammo('Bodkin bolts', 'bolt', 10, 1, 4, 'Armor-piercing heads.', 'armor-pierce 5'),
    ammo('Broadhead bolts', 'bolt', 10, 1, 4, 'Wide cutting heads: the one hit bleeds.', 'bleed 1'),
    ammo('Fire bolts', 'bolt', 5, 1, 5, 'Oil-soaked: sets the one hit Burning.', 'burn'),
    ammo('Silver arrows', 'arrow', 10, 0.5, 6, 'Silver heads: +1d4 silver (harms Vampires and the Immaterial).', 'damage 1d4 damage-silver'),
    ammo('Sling stones', 'sling stone', 20, 2, 0, 'For slings.'),

    // ── armor: light (leather, full set Defense 10) ──
    armor('Leather cap', 'head', 1, 1, 3),
    armor('Leather jerkin', 'torso', 5, 6, 15),
    armor('Leather bracers', 'arms', 1, 1, 4),
    armor('Leather gloves', 'hands', 1, 0.5, 2),
    armor('Leather leggings', 'legs', 1, 2, 5),
    armor('Leather boots', 'feet', 1, 2, 4),
    { ...armor('Mage robes', 'torso, legs', 2, 2, 40, {}, 'Warded cloth: +2 Max Fatigue while worn, no skill penalties.'), blocks: [...armor('Mage robes', 'torso, legs', 2, 2, 40).blocks, bonus('sec:Fatigue', 2)] },
    armor('Padded gambeson', 'torso, arms', 4, 6, 10, {}, 'Quilted cloth: cheap cover for torso and arms, but less Defense than jerkin and bracers (6).'),
    // ── armor: medium (mail, full set Defense 15) ──
    armor('Mail coif', 'head', 2, 3, 15),
    armor('Mail hauberk', 'torso, arms', 8, 20, 80, { Stealth: -5 }),
    armor('Brigandine', 'torso', 7, 15, 60, { Stealth: -5 }, 'The torso-only alternative to the hauberk.'),
    armor('Mail chausses', 'legs', 3, 8, 30),
    armor('Mail mittens', 'hands', 1, 1, 8),
    armor('Reinforced boots', 'feet', 1, 3, 8),
    // ── armor: heavy (plate, full set Defense 20) ──
    armor('Great helm', 'head', 3, 5, 40, { Perception: -10 }),
    armor('Kettle helm', 'head', 2, 3, 20),
    armor('Plate cuirass', 'torso', 8, 25, 200, { Athletics: -10, Stealth: -10 }),
    armor('Plate vambraces', 'arms', 3, 6, 60),
    armor('Plate gauntlets', 'hands', 2, 2, 40),
    armor('Plate greaves', 'legs', 3, 8, 70, { Athletics: -5 }),
    armor('Sabatons', 'feet', 1, 3, 30),

    // ── shields (held in a hand; block only while held) ──
    shield('Buckler', 2, 1, '1d3', 2, 10, {}, 'Small and quick: blocks twice a round at 1 Fatigue each (a Shield roll). Bash: 1d3, pushes 1 yard and knocks down.'),
    shield('Round shield', 3, 2, '1d4', 6, 20, {}, 'Blocks three times a round at 2 Fatigue each (a Shield roll). Bash: 1d4, pushes 1 yard and knocks down.'),
    shield('Heater shield', 3, 1, '1d4', 8, 35, { Athletics: -5 }, 'Blocks three times a round at 1 Fatigue each (a Shield roll). Bash: 1d4, pushes 1 yard and knocks down.'),
    shield('Tower shield', 4, 2, '1d6', 15, 50, { Athletics: -10, Stealth: -10 }, 'Blocks four times a round at 2 Fatigue each (a Shield roll). Bash: 1d6, pushes 1 yard and knocks down.'),

    // ── consumables: medical (First Aid roll) ──
    consumable('Bandages', 'Bandage', 5, 0.5, 2, { roll: 'First Aid', effects: 'bandage; first-aid', notes: 'Stops bleeding (not a severed limb).' }),
    consumable("Healer's kit", 'Treat wounds', 10, 2, 15, { roll: 'First Aid', effects: 'first-aid; heal 1d3', notes: 'Stops bleeding (not a severed limb) and heals 1d3.' }),
    // ── consumables: potions and draughts (no roll) ──
    consumable('Minor healing potion', 'Drink minor healing potion', 1, 0.5, 25, { magic: true, effects: 'potion; heal 1d6' }),
    consumable('Healing potion', 'Drink healing potion', 1, 0.5, 60, { magic: true, effects: 'potion; heal 2d6' }),
    consumable('Greater healing potion', 'Drink greater healing potion', 1, 0.5, 150, { magic: true, effects: 'potion; heal 3d6; first-aid', notes: 'Heals 3d6 and stops bleeding (not a severed limb).' }),
    consumable('Draught of vigor', 'Drink draught of vigor', 1, 0.5, 30, { magic: true, effects: 'potion; rest 5', notes: 'Takes 5 Fatigue off.' }),
    consumable('Antidote', 'Drink antidote', 1, 0.5, 20, { effects: 'potion; cure Poisoned' }),
    // ── consumables: weapon coatings (put on the weapon in hand) ──
    consumable('Blade venom', 'Coat with blade venom', 1, 0.2, 30, { aim: 'self', range: 0, effects: 'coating; venom-coat', notes: 'The next hit of the weapon in hand Poisons (lasts the fight).' }),
    consumable('Fire oil', 'Coat with fire oil', 1, 0.5, 25, { aim: 'self', range: 0, effects: 'coating; fire-oil', notes: 'The weapon in hand burns for 3 turns: +1d4 fire and Burning on its melee hits.' }),
    consumable('Silver oil', 'Coat with silver oil', 1, 0.5, 35, { aim: 'self', range: 0, effects: 'coating; silver-oil', notes: 'The weapon in hand does +1d4 silver for 3 turns (harms Vampires and the Immaterial).' }),
    consumable('Holy oil', 'Coat with holy oil', 1, 0.5, 30, { aim: 'self', range: 0, effects: 'coating; holy-oil', notes: 'The weapon in hand does +1d4 holy for 3 turns (Undead take double).' }),
    // ── consumables: thrown (Throwing roll; the target defends) ──
    consumable('Firepot', 'Throw firepot', 1, 1, 15, { roll: 'Throwing', aim: 'enemy', range: 15, hits: 'roll', anywhere: true, effects: 'damage 1d4 damage-fire; blast 1; burn' }),
    consumable('Holy water', 'Throw holy water', 1, 0.5, 25, { roll: 'Throwing', aim: 'enemy', range: 10, hits: 'roll', effects: 'damage 1d4 damage-holy; smite', notes: 'Undead take double holy damage.' }),
    consumable('Smoke bomb', 'Throw smoke bomb', 1, 0.5, 15, { roll: 'Throwing', aim: 'any', range: 10, hits: 'auto', anywhere: true, effects: 'darkness 3; zone 3 2', notes: 'Everyone within 3 yards is In darkness (-20); leaves a smoke cloud zone for 2 rounds.' }),
    consumable('Acid flask', 'Throw acid flask', 1, 1, 20, { roll: 'Throwing', aim: 'enemy', range: 10, hits: 'roll', effects: 'damage 1d4 damage-poison; sunder', notes: 'Eats armor: -5 Defense on the one hit for the rest of the fight.' }),
    consumable('Caltrops', 'Scatter caltrops', 1, 1, 5, { roll: 'Throwing', aim: 'enemy', range: 5, hits: 'auto', anywhere: true, effects: 'blast 2; slow; zone 2 5; ground', notes: 'Scatters caltrops over a 2-yard ground hazard zone for 5 rounds: everyone inside is Slowed.' }),
    consumable('Blinding powder', 'Throw blinding powder', 1, 0.2, 15, { roll: 'Throwing', aim: 'enemy', range: 5, hits: 'roll', effects: 'dazzle', notes: 'Dazzled: blinded (-40) for 2 turns.' }),
    // ── wands (5 uses, no Fatigue; rolled with their school) ──
    wand('Wand of Firebolts', 'Firebolt', 'Fire', '1d6', 20, 60),
    wand('Wand of Frost Shards', 'Frost Shard', 'Cold', '1d6', 20, 60),
    wand('Wand of Sparks', 'Spark', 'Shock', '1d6', 15, 60),
    wand('Wand of Arcane Missiles', 'Arcane Missile', 'Arcane', '1d6', 25, 70, { hits: 'direct', notes: "Can't be dodged or blocked." }),
    // ── spell scrolls (one use, no Fatigue) ──
    scroll('Fireball', 'Fire', { aim: 'enemy', range: 25, hits: 'roll', anywhere: true, effects: 'damage 2d6 damage-fire; blast 2; burn', value: 60 }),
    scroll('Mend', 'Holy', { aim: 'ally', range: 1, hits: 'auto', effects: 'heal 1d6', value: 30 }),
    scroll('Dispel Magic', 'Arcane', { aim: 'any', range: 20, hits: 'direct', effects: 'dispel', value: 60 }),
    scroll('Arcane Shield', 'Arcane', { aim: 'ally', range: 10, hits: 'auto', effects: 'shield', notes: 'Blocks the next 1 incoming hit, then dissipates (up to 3 turns).', value: 40 }),
    // ── travel (story only: no rule effect) ──
    story('Torch', 1, 0.1, 'Burns about an hour; light in the dark.'),
    story('Rations', 1, 0.5, 'One day of food.'),
    story('Waterskin', 4, 1, 'One day of water.'),
];

/** The armor's tags by piece (item effects): leather light, mail medium and metal, plate heavy and metal. */
const ARMOR_TAGS = {
    light: ['Leather cap', 'Leather jerkin', 'Leather bracers', 'Leather gloves', 'Leather leggings', 'Leather boots', 'Padded gambeson'],
    medium: ['Mail coif', 'Mail hauberk', 'Brigandine', 'Mail chausses', 'Mail mittens', 'Reinforced boots'],
    heavy: ['Great helm', 'Kettle helm', 'Plate cuirass', 'Plate vambraces', 'Plate gauntlets', 'Plate greaves', 'Sabatons'],
};
/** Metal weapons and shields (a metal allergy burns at their touch); wood, leather, cloth and stone are not. */
const METAL = ['Knife', 'Dagger', 'Shortsword', 'Arming sword', 'Longsword', 'Greatsword', 'Hand axe', 'Battle axe', 'Mace', 'Warhammer', 'Greataxe', 'Maul', 'Halberd', 'Flail', 'Rapier', 'Heater shield', 'Buckler'];
const withTags = (e, tags) => ({ ...e, effects: [...String(e.effects || '').split(';').map(x => x.trim()).filter(Boolean), ...tags].join('; ') });

export const CORE_ITEMS = CORE_ITEM_LIST.map(e => {
    const w = Object.keys(ARMOR_TAGS).find(k => ARMOR_TAGS[k].includes(e.name));
    if (w) return withTags(e, [`armor-weight ${w}`, ...(w === 'light' ? [] : ['metal'])]);
    if (METAL.includes(e.name)) return withTags(e, ['metal']);
    if (['Arcane staff', 'Mage robes'].includes(e.name)) return withTags(e, ['magic']);
    return e;
});
