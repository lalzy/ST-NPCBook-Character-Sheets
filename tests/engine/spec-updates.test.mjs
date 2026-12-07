import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules } from '../../src/rules/ruleset.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_SKILLS, CORE_TRAITS, CORE_ABILITIES, CORE_RACES } from '../../src/library/core.js';
import { CORE_ITEMS } from '../../src/library/items.js';
import { compute } from '../../src/engine/compute.js';
import { checkRequires, canTake, applyPatch } from '../../src/engine/advance.js';
import { creatureSheet } from '../../src/engine/creature.js';
import { statParts, rowBlocks } from '../../src/ui/sheet/rowBlocks.js';
import { seedCoreLibraries } from '../../src/library/store.js';

setRules(CORE_RULES);
seedCoreLibraries();

const findTrait = (name) => CORE_TRAITS.find(t => t.name.toLowerCase() === name.toLowerCase());
const findSkill = (name) => CORE_SKILLS.find(s => s.name.toLowerCase() === name.toLowerCase());
const findAbility = (name) => CORE_ABILITIES.find(a => a.name.toLowerCase() === name.toLowerCase());
const findRace = (name) => CORE_RACES.find(r => r.name.toLowerCase() === name.toLowerCase());
const findItem = (name) => CORE_ITEMS.find(i => i.name.toLowerCase() === name.toLowerCase());
const libs = { skills: CORE_SKILLS, traits: CORE_TRAITS, abilities: CORE_ABILITIES, items: CORE_ITEMS, races: CORE_RACES };

test('Initiative is governed by Guile only', () => {
    const initSec = CORE_RULES.secondary.find(s => s.key === 'Initiative');
    assert.ok(initSec, 'Initiative secondary stat exists');
    assert.equal(initSec.base, 'Guile');
    const sh = { attrs: { Vigor: 8, Acuity: 9, Guile: 4 }, skills: [], traits: [], abilities: [], equipment: [] };
    const c = compute(sh);
    assert.equal(c.values.Initiative, 4);
});

test('Weapon skills split: Axes, Maces, One-Handed Swords, Two-Handed Swords, Daggers + Instrument skill', () => {
    for (const s of ['Axes', 'Maces', 'One-Handed Swords', 'Two-Handed Swords', 'Daggers', 'Instrument']) {
        assert.ok(findSkill(s), `Skill "${s}" must exist in CORE_SKILLS`);
    }
    assert.ok(!findSkill('Blades'), 'Old Blades skill should be split');
    assert.ok(!findSkill('Axes and Maces'), 'Old Axes and Maces skill should be split');

    // Executioner for One-Handed Swords, Two-Handed Swords, Polearms, Axes — NOT Maces or Daggers
    for (const w of ['One-Handed Swords', 'Two-Handed Swords', 'Polearms', 'Axes']) {
        assert.ok(findTrait(`Executioner (${w})`), `Executioner (${w}) must exist`);
    }
    assert.ok(!findTrait('Executioner (Maces)'), 'Executioner must NOT exist for Maces');
    assert.ok(!findTrait('Executioner (Daggers)'), 'Executioner must NOT exist for Daggers');
    assert.ok(!findTrait('Executioner (Blades)'), 'Old Executioner (Blades) should be removed');
    assert.ok(!findTrait('Executioner (Axes and Maces)'), 'Old Executioner (Axes and Maces) should be removed');

    // New instrument items: Lute & Flute
    const lute = findItem('Lute');
    const flute = findItem('Flute');
    assert.ok(lute, 'Lute must exist in CORE_ITEMS');
    assert.ok(flute, 'Flute must exist in CORE_ITEMS');
    assert.match(String(lute.effects || ''), /instrument/i);
    assert.match(String(flute.effects || ''), /instrument/i);
});

test('All 6 new normal traits and 4 new Lv10 traits + Thorn-hide Lv10 + Zombie + Lycanthropy exist with right requirements', () => {
    const control = findTrait('I...Am...In..Control!');
    assert.ok(control, 'I...Am...In..Control! must exist');
    assert.match(control.requires, /Berserk/i);
    assert.match(control.requires, /Guile\s*>=\s*12/i);
    assert.ok(control.grants?.includes('Berserker Rage'), 'Must grant Berserker Rage innate ability');

    const mute = findTrait('Mute');
    assert.ok(mute, 'Mute must exist');
    assert.match(mute.requires, /Acuity\s*>=\s*8/i);
    assert.match(mute.requires, /Guile\s*>=\s*5/i);
    assert.match(mute.effects, /no-condition:\s*Silenced/i);

    const sit = findTrait('Sit a while and listen');
    assert.ok(sit, 'Sit a while and listen must exist');
    assert.match(sit.requires, /Guile\s*>=\s*6/i);
    assert.match(sit.requires, /skill:\s*Instrument/i);
    assert.match(sit.requires, /skill:\s*Persuasion/i);
    assert.ok(sit.grants?.includes('Sit a while and listen'));

    const tale = findTrait('Let me spin you a tale');
    assert.ok(tale, 'Let me spin you a tale must exist');
    assert.match(tale.requires, /Guile\s*>=\s*8/i);
    assert.match(tale.requires, /skill:\s*Persuasion\s*>=\s*60/i);
    assert.match(tale.requires, /skill:\s*Instrument\s*>=\s*60/i);
    assert.ok(tale.grants?.includes('Let me spin you a tale'));

    const charged = findTrait('Magically Charged');
    assert.ok(charged, 'Magically Charged must exist');
    assert.match(charged.requires, /Guile\s*>=\s*8/i);

    const quiet = findTrait('Quiet....');
    assert.ok(quiet, 'Quiet.... must exist');
    assert.match(quiet.requires, /trait:\s*Sit a while and listen/i);

    // 4 new Lv10 traits + Thorn-hide moved to Lv10
    const quil = findTrait('By the power of my Quil!');
    assert.ok(quil, 'By the power of my Quil! must exist');
    assert.match(quil.requires, /Level\s*==\s*10/i);
    assert.match(quil.requires, /trait:\s*Let me spin you a tale/i);
    assert.match(quil.requires, /Guile\s*>=\s*12/i);
    assert.match(quil.requires, /skill:\s*Persuasion\s*>=\s*99/i);
    assert.match(quil.requires, /skill:\s*Deception\s*>=\s*99/i);
    assert.match(quil.requires, /skill:\s*Instrument\s*>=\s*99/i);

    const glowing = findTrait('It is glowing!');
    assert.ok(glowing, 'It is glowing! must exist');
    assert.match(glowing.requires, /Level\s*==\s*10/i);
    assert.match(glowing.requires, /trait:\s*Spellsword/i);
    assert.match(glowing.requires, /trait:\s*Magic Capacity/i);
    assert.match(glowing.requires, /trait:\s*Armored Caster/i);
    assert.match(glowing.requires, /Guile\s*>=\s*10/i);

    const deathMages = findTrait('Death to all Mages!');
    assert.ok(deathMages, 'Death to all Mages! must exist');
    assert.match(deathMages.requires, /Level\s*==\s*10/i);
    assert.match(deathMages.requires, /trait:\s*Spellwarded/i);
    assert.match(deathMages.requires, /trait:\s*Relentless/i);
    assert.match(deathMages.requires, /Guile\s*>=\s*8/i);
    assert.ok(deathMages.grants?.includes('Counter-spell (Innate)'));

    const www = findTrait('Wild Wild West');
    assert.ok(www, 'Wild Wild West must exist');
    assert.match(www.requires, /Level\s*==\s*10/i);
    assert.match(www.requires, /Vigor\s*>=\s*8/i);
    assert.match(www.requires, /skill:\s*Crossbows\s*>=\s*99/i);

    const thorn = findTrait('Thorn-hide');
    assert.ok(thorn, 'Thorn-hide must exist');
    assert.match(thorn.requires, /Level\s*==\s*10/i, 'Thorn-hide must now be a Level 10 trait');

    const zombie = findTrait('Zombie');
    assert.ok(zombie && zombie.noEarn === true, 'Zombie non-earnable trait must exist');

    const lycan = findTrait('Lycanthropy');
    assert.ok(lycan, 'Lycanthropy trait must exist');
    assert.match(lycan.requires, /trait:\s*Feral/i);
});

test('Trait requirement & description updates (Necromancer, Disarm Specialist, Standing-wall, Booksmart, Harry, Peacekeeper, Alert, Iron Will, Magic Trick, Performer, Caretaker, Frail, Blessed Virgin, Blessed, One leg short, Missing 1 eye)', () => {
    assert.match(findTrait('Necromancer').requires, /Acuity\s*>=\s*9/i);
    assert.match(findTrait('Disarm Specialist').requires, /Guile\s*>=\s*7/i);
    assert.match(findTrait('Standing-wall').requires, /Guile\s*>=\s*4/i);
    assert.match(findTrait('Alert').requires, /Guile\s*>=\s*6/i);
    assert.match(findTrait('Iron Will').requires, /Guile\s*>=\s*10/i);
    assert.match(findTrait('Magic Trick').requires, /Guile\s*>=\s*10/i);
    assert.match(findTrait('Performer').requires, /Guile\s*>=\s*10/i);
    assert.match(findTrait('Performer').requires, /skill:\s*Persuasion\s*>=\s*50/i);
    assert.match(findTrait('Caretaker').requires, /trait:\s*Magic Capacity/i);
    assert.match(findTrait('Frail').requires, /LimbHealth\s*>=\s*2|LimbHealth\s*>\s*1/i);
    assert.match(findTrait('Booksmart').requires, /Acuity\s*>=\s*6/i);
    assert.match(findTrait('Booksmart').requires, /skill:\s*Lore\s*>=\s*50/i);
    assert.match(findTrait("You're a wizard Harry!").requires, /Acuity\s*>=\s*10/i);
    assert.match(findTrait("You're a wizard Harry!").requires, /skill:\s*Lore\s*>=\s*80/i);

    // Blessed Virgin: Human or Elf only (no Celestial)
    const bv = findTrait('Blessed Virgin');
    assert.match(bv.requires, /race:\s*Human/i);
    assert.match(bv.requires, /race:\s*Elf/i);
    assert.doesNotMatch(bv.requires, /Celestial/i);

    // Blessed: Human or Elf
    const bl = findTrait('Blessed');
    assert.match(bl.requires, /race:\s*Human/i);
    assert.match(bl.requires, /race:\s*Elf/i);

    // Peacekeeper simplified
    const pk = findTrait('Peacekeeper');
    assert.match(pk.requires, /Vigor\s*>=\s*14/i);
    assert.match(pk.requires, /trait:\s*Pacifist/i);
    assert.match(pk.requires, /trait:\s*Disarm Specialist/i);
    assert.match(pk.requires, /trait:\s*Grappler/i);
    assert.match(pk.requires, /not trait:\s*Magic Capacity/i);

    // One leg short: -5 Move
    assert.match(findTrait('One leg short').stats, /Move\s*-5/i);
    // Missing 1 eye: -10 attack and defense
    assert.match(findTrait('Missing an eye').effects, /missing-eye/i);
    // Gangster: 4 yards step-back
    assert.match(findTrait('Gangster').effects, /step-back 4/i);
});

test('Bug fix: skill requirement without level defaults to >= 5', () => {
    const shLow = { attrs: { Vigor: 5, Acuity: 5, Guile: 6 }, skills: [{ name: 'Instrument', level: 3 }, { name: 'Persuasion', level: 5 }], traits: [], abilities: [] };
    const shOk = { attrs: { Vigor: 5, Acuity: 5, Guile: 6 }, skills: [{ name: 'Instrument', level: 5 }, { name: 'Persuasion', level: 5 }], traits: [], abilities: [] };
    assert.equal(checkRequires(shLow, 'skill: Instrument').allowed, false, 'Skill level 3 should fail bare "skill: Instrument" (defaults to >= 5)');
    assert.equal(checkRequires(shOk, 'skill: Instrument').allowed, true, 'Skill level 5 should pass bare "skill: Instrument"');
});

test('Bug fix: Feral uses race: Beastkin (Wolf) | race: Beastkin (Cat) — no "(not found)"', () => {
    const feral = findTrait('Feral');
    assert.match(feral.requires, /race:\s*Beastkin \(Wolf\)/i);
    assert.match(feral.requires, /race:\s*Beastkin \(Cat\)/i);
    assert.doesNotMatch(feral.requires, /trait:\s*Beastkin/i);

    const wolfSheet = { race: 'Beastkin (Wolf)', attrs: { Vigor: 6, Acuity: 4, Guile: 5 }, skills: [], traits: [], abilities: [] };
    assert.equal(checkRequires(wolfSheet, feral.requires).allowed, true);
});

test('Bug fix: Insanity ("Acuity = 1") is labelled as Set stat, NOT Stat increase', () => {
    const parts = statParts('Acuity = 1');
    assert.equal(parts[0]?.op, '=', 'statParts must recognize "=" set operator');
    const html = rowBlocks({ attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [] }, 'traits', { name: 'Insanity', stats: 'Acuity = 1' });
    assert.doesNotMatch(html, /<span>Stat increase<\/span>/i, 'Insanity Acuity = 1 must NOT render as Stat increase');
    assert.match(html, /<span>Set stat<\/span>/i, 'Insanity Acuity = 1 should render as Set stat');
});

test('Sold Soul allows Mana-drained Beastkin to learn magic AND locks out Lv10 defining traits', () => {
    const sh = {
        race: 'Beastkin (Wolf)',
        level: 10,
        attrs: { Vigor: 6, Acuity: 5, Guile: 6 },
        skills: [{ name: 'One-Handed Swords', level: 99 }],
        traits: [findTrait('Mana-drained'), findTrait('Sold Soul')],
        abilities: [],
    };
    const fireSkill = findSkill('Fire Magic');
    assert.equal(canTake(sh, 'skills', fireSkill).allowed, true, 'Sold Soul must allow learning Fire Magic despite Mana-drained');
    const thorn = findTrait('Thorn-hide');
    assert.equal(canTake(sh, 'traits', thorn, { Level: 10 }).allowed, false, 'Sold Soul must lock out Lv10 defining traits');
    const fallback = findTrait('What a horrid mess');
    assert.equal(canTake(sh, 'traits', fallback, { Level: 10 }).allowed, false, 'Sold Soul must lock out What a horrid mess fallback too');
});

test('Spellsword dynamically grants Channel (Holy) when Holy Magic levels past 50', () => {
    const sh = {
        race: 'Human',
        level: 4,
        attrs: { Vigor: 7, Acuity: 6, Guile: 5 },
        skills: [{ name: 'One-Handed Swords', level: 55 }, { name: 'Holy Magic', level: 45 }],
        traits: [findTrait('Magic Capacity'), findTrait('Spellsword')],
        abilities: [],
    };
    const before = compute(sh);
    assert.ok(!before.abilities.some(a => a.name === 'Channel Holy to weapon'), 'Should not have Channel Holy at Holy Magic 45');

    const res = applyPatch(sh, { skills: [{ name: 'Holy Magic', levelDelta: 10 }] }, libs);
    assert.equal(res.ok, true);
    const after = compute(res.sheet);
    assert.ok(after.abilities.some(a => a.name === 'Channel Holy to weapon'), 'Must automatically gain Channel Holy to weapon once Holy Magic >= 50');
});

test('Ascension preserves ONLY earned level-up attributes on top of new race baseline (drops original 15)', () => {
    // Start Human with base 5/5/5, earn +3 Vigor and +2 Acuity from level-ups -> 8/7/5
    let sh = creatureSheet({ race: 'Human', level: 1, attrs: { Vigor: 5, Acuity: 5, Guile: 5 } });
    const lv = applyPatch(sh, { attrs: { Vigor: 3, Acuity: 2 }, trackEarnedAttrs: true, level: 10 }, libs);
    assert.equal(lv.ok, true);
    assert.deepEqual(lv.sheet.earnedAttrs, { Vigor: 3, Acuity: 2 });

    // Ascend to Fenrir (race baseline Vigor 20, Acuity 8, Guile 10):
    // Final attributes should be Fenrir baseline + earnedAttrs = Vigor 23, Acuity 10, Guile 10 (NOT 20+8=28!)
    const asc = applyPatch(lv.sheet, { race: 'Fenrir', ascension: true, traits: { add: ['Lycanthropy', 'Monster'] } }, libs);
    assert.equal(asc.ok, true, `Ascension failed: ${asc.error}`);
    const c = compute(asc.sheet);
    assert.equal(c.attrs.Vigor, 23, 'Fenrir base 20 + 3 earned Vigor = 23');
    assert.equal(c.attrs.Acuity, 10, 'Fenrir base 8 + 2 earned Acuity = 10');
    assert.equal(c.attrs.Guile, 10, 'Fenrir base 10 + 0 earned Guile = 10');
});

test('New races exist (Fenrir, Nekomata, Shapeshifter, Dryad, Neck, Dog, Cat) and Pixie renamed to Fairy', () => {
    for (const r of ['Fenrir', 'Nekomata', 'Shapeshifter', 'Dryad', 'Neck', 'Dog', 'Cat', 'Fairy']) {
        assert.ok(findRace(r), `Race "${r}" must exist in CORE_RACES`);
    }
    assert.ok(!findRace('Pixie'), 'Pixie should be renamed to Fairy');
    const fairy = findRace('Fairy');
    assert.match(fairy.effect, /wing|insect|small/i, 'Fairy description should describe small humanoid with insectoid wings');
    const harpy = findRace('Harpy');
    assert.ok(harpy.abilities?.includes('Lullaby'), 'Harpy must have Lullaby ability');
});

test('BOOOM! (Madness Incarnate): Magic Lv10 archetype, requirements, and out-of-combat spell switching', async () => {
    const { canSwitchSpells, canSwitchSpell, switchSpell } = await import('../../src/engine/index.js');
    const { archetypeTitleOf, isLevel10Trait } = await import('../../src/ui/archetypes.js');
    const { CORE_ABILITIES } = await import('../../src/core/constants/abilities.js');

    const booom = findTrait('BOOOM!');
    assert.ok(booom, 'BOOOM! trait must exist in CORE_TRAITS');
    assert.equal(booom.category, 'Magic', 'BOOOM! must be in Magic category');
    assert.equal(isLevel10Trait(booom), true, 'BOOOM! must be a Level 10 trait');
    assert.equal(booom.effects, 'booom', 'BOOOM! must carry the booom effect');
    assert.equal(archetypeTitleOf(booom), 'Madness Incarnate', 'Archetype title must be Madness Incarnate');

    // Requirements: Level 10, Insanity, Magic Capacity
    const missingInsanity = { level: 10, attrs: { Vigor: 5, Acuity: 6, Guile: 5 }, skills: [], traits: [findTrait('Magic Capacity')], abilities: [] };
    assert.equal(canTake(missingInsanity, 'traits', booom, { Level: 10 }).allowed, false, 'Cannot take BOOOM! without Insanity');

    const missingMagic = { level: 10, attrs: { Vigor: 5, Acuity: 6, Guile: 5 }, skills: [], traits: [findTrait('Insanity')], abilities: [] };
    assert.equal(canTake(missingMagic, 'traits', booom, { Level: 10 }).allowed, false, 'Cannot take BOOOM! without Magic Capacity');

    const lowLevel = { level: 9, attrs: { Vigor: 5, Acuity: 6, Guile: 5 }, skills: [], traits: [findTrait('Insanity'), findTrait('Magic Capacity')], abilities: [] };
    assert.equal(canTake(lowLevel, 'traits', booom, { Level: 9 }).allowed, false, 'Cannot take BOOOM! before Level 10');

    const eligible = { level: 10, attrs: { Vigor: 5, Acuity: 6, Guile: 5 }, skills: [], traits: [findTrait('Insanity'), findTrait('Magic Capacity')], abilities: [] };
    assert.equal(canTake(eligible, 'traits', booom, { Level: 10 }).allowed, true, 'Eligible at Lv10 with Insanity + Magic Capacity');
    assert.equal(canSwitchSpells(eligible), false, 'Cannot switch spells before taking BOOOM!');

    // Spell switching with BOOOM!
    const fireSpell1 = CORE_ABILITIES.find(a => a.kind === 'spell' && /Fire Magic >= 20/i.test(String(a.requires || '')));
    const fireSpell2 = CORE_ABILITIES.find(a => a.kind === 'spell' && a.name !== fireSpell1?.name && /Fire Magic >= 20/i.test(String(a.requires || '')));
    const coldSpell = CORE_ABILITIES.find(a => a.kind === 'spell' && /Cold Magic >= 20/i.test(String(a.requires || '')));
    assert.ok(fireSpell1 && fireSpell2 && coldSpell, 'Core spell fixtures must exist');

    const mage = {
        level: 10,
        attrs: { Vigor: 5, Acuity: 6, Guile: 5 },
        skills: [{ name: 'Fire Magic', level: 50 }],
        traits: [findTrait('Insanity'), findTrait('Magic Capacity'), booom],
        abilities: [{ ...fireSpell1 }],
    };
    assert.equal(canSwitchSpells(mage), true, 'canSwitchSpells is true with BOOOM!');

    // Blocked in combat
    assert.equal(canSwitchSpell(mage, 0, fireSpell2, { inCombat: true }).allowed, false, 'Cannot switch spells during combat');

    // Blocked when lacking school requirements
    assert.equal(canSwitchSpell(mage, 0, coldSpell, { inCombat: false }).allowed, false, 'Cannot switch to a spell without meeting its school requirements');

    // Allowed outside of combat when school requirements are met (keeps same total count)
    const res = switchSpell(mage, 0, fireSpell2, { inCombat: false });
    assert.equal(res.ok, true, `Expected spell switch to succeed: ${res.error}`);
    assert.equal(mage.abilities.length, 1, 'Spell count must remain unchanged after switching');
    assert.equal(mage.abilities[0].name, fireSpell2.name, 'Spell slot must be replaced with the new spell');
});

