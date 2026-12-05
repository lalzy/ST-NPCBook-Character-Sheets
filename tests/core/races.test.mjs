// Races: the races library, a race's rows on a sheet (free at creation, locked), the core races, Mana-drained.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, combatActions, formSheet, compute, creationNeeds, checkCreation, setRace, isRaceRow, raceRows, raceNamed, normalizeSheet, sheetMacros, unmetRequires, sheetFromLLM, toXml, applyPatch } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_RACES, CORE_TRAITS, MAGIC_TRAIT } from '../../src/library/core.js';
import { seedCoreLibraries, library, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const sheet = (o = {}) => normalizeSheet({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 }, ...o });
const names = (rows) => rows.map(r => r.name);

test('core races: Human, Elf, Dwarf, Orc and both Beastkin are playable; the creatures are not', () => {
    fresh();
    const playable = library('races').filter(r => r.playable).map(r => r.name);
    assert.deepEqual(playable, ['Human', 'Elf', 'Dwarf', 'Orc', 'Beastkin (Wolf)', 'Beastkin (Cat)']);
    for (const n of ['Goblin', 'Wolf', 'Bear', 'Cat', 'Demon', 'Ghost', 'Ogre', 'Troll', 'Spider', 'Bird', 'Dragon', 'Ice Elemental', 'Water Elemental', 'Earth Elemental', 'Lightning Elemental', 'Air Elemental', 'Lamia', 'Harpy', 'Arachne']) {
        assert.equal(libraryEntry('races', n)?.playable, false, n);
    }
    // every library name a race uses is in the core libraries
    for (const r of CORE_RACES) for (const k of ['traits', 'skills', 'abilities']) for (const x of r[k]) if (typeof x === 'string') assert.ok(libraryEntry(k, x), `${r.name}: ${k} ${x}`);
    resetLibraries();
});

test('Elf: +1 Mind, +20 Appearance, Bows and Frail, all free and locked', () => {
    fresh();
    const sh = sheet();
    assert.equal(setRace(sh, 'elf'), 'Elf');
    assert.deepEqual(names(sh.traits), ['Elf', 'Frail']);
    assert.deepEqual(names(sh.skills), ['Bows']);
    assert.ok([...sh.traits, ...sh.skills].every(isRaceRow));
    const c = compute(sh);
    assert.equal(c.attrs.Mind, 6);
    assert.equal(c.values.Appearance, 20);
    // nothing spent: no trait point back for Frail, no skill point for Bows
    assert.deepEqual(creationNeeds(sh), { attributes: 0, skills: 0, traits: 0, abilities: 0, reaction: 0 });
    assert.ok(checkCreation(sh).fits);
    // the race's skill starts at the baseline (Core: 5); raising it costs as usual
    assert.equal(sh.skills[0].level, 5);
    sh.skills[0].level = 8;
    assert.equal(creationNeeds(sh).skills, 3);
    resetLibraries();
});

test('Dwarf and Orc: their stats, effects, skill and flaw', () => {
    fresh();
    const d = sheet();
    setRace(d, 'Dwarf');
    const cd = compute(d);
    assert.equal(cd.attrs.Body, 6);
    assert.equal(cd.attrs.Personality, 4);
    assert.deepEqual(names(d.traits), ['Dwarf', 'Sluggish']);
    assert.deepEqual(names(d.skills), ['Axes and Maces']);
    assert.ok(sheetMacros(d).some(m => m.name === 'resist' && m.arg === 'poison' && m.from === 'Dwarf'));
    const o = sheet();
    setRace(o, 'Orc');
    const co = compute(o);
    assert.deepEqual([co.attrs.Body, co.attrs.Mind, co.attrs.Personality], [7, 4, 4]);
    // Health 5 + Body (7) + 6 from the race
    assert.equal(co.values.Health, 18);
    assert.deepEqual(names(o.traits), ['Orc', 'Berserker']);
    assert.deepEqual(names(o.reactions), ['Unsettling']);
    assert.ok(isRaceRow(o.reactions[0]));
    assert.deepEqual(names(o.skills), ['Intimidation']);
    resetLibraries();
});

test('Human has nothing; a race\'s flaw does not count toward the most flaws or give a point back', () => {
    fresh();
    const h = sheet();
    setRace(h, 'Human');
    assert.equal(h.race, 'Human');
    assert.deepEqual([h.traits, h.skills, h.abilities], [[], [], []]);
    const e = sheet({ traits: [{ name: 'Clumsy', kind: 'negative' }, { name: 'Socially Inept', kind: 'negative' }] });
    setRace(e, 'Elf');
    // two flaws taken (2 points back) plus Frail from the race: within the 2-flaw limit, 2 traits to spend
    assert.equal(creationNeeds(e).traits, -2);
    assert.ok(checkCreation(e).fits, checkCreation(e).reason);
    resetLibraries();
});

test('another race replaces the old race\'s rows; a bought row of the same name becomes the race\'s (keeping its level)', () => {
    fresh();
    const sh = sheet({ skills: [{ name: 'Intimidation', attr: 'Personality', level: 24 }, { name: 'Stealth', attr: 'Body', level: '' }] });
    setRace(sh, 'Elf');
    setRace(sh, 'Orc');
    assert.deepEqual(names(sh.traits), ['Orc', 'Berserker']);
    assert.deepEqual(names(sh.skills), ['Intimidation', 'Stealth']);
    assert.equal(sh.skills[0].race, 'Orc');
    assert.equal(sh.skills[0].level, 24);
    assert.ok(!isRaceRow(sh.skills[1]));
    setRace(sh, '');
    assert.equal(sh.race, '');
    assert.deepEqual(names(sh.skills), ['Stealth']);
    resetLibraries();
});

test('creatures bring natural attacks and abilities: a bear\'s claws, a spider\'s web', () => {
    fresh();
    const b = sheet();
    setRace(b, 'Bear');
    assert.ok(names(b.skills).includes('Survival'));
    const claws = b.abilities.find(a => a.name === 'Claws (Bear)');
    assert.equal(claws.kind, 'innate');
    assert.equal(claws.use, 'melee');
    assert.match(claws.effects, /damage 1d8 damage-cut/);
    assert.equal(creationNeeds(b).abilities, 0);
    const s = sheet();
    setRace(s, 'Spider');
    const web = s.abilities.find(a => a.name === 'Web');
    assert.equal(web.use, 'ranged');
    assert.match(web.effects, /bind/);
    resetLibraries();
});

test('raceRows: a race\'s rows by library name or written whole; the race\'s own trait only when it has stats, effects or notes', () => {
    fresh();
    const r = raceRows({ name: 'Wisp', stats: 'Move +2', traits: ['Alert', { name: 'Glow', effect: 'Sheds light' }], skills: [], abilities: [] });
    assert.deepEqual(names(r.traits), ['Wisp', 'Alert', 'Glow']);
    assert.ok(r.traits.every(t => t.race === 'Wisp'));
    assert.equal(r.traits[0].noEarn, true);
    assert.deepEqual(raceRows({ name: 'Plain', traits: [] }).traits, []);
    // the race mark never goes into another library
    assert.equal(libraryRow('traits', r.traits[1]).race, undefined);
    resetLibraries();
});

test('the AI\'s sheet: its race (best match) is applied; the XML names it', () => {
    fresh();
    const sh = sheetFromLLM({ Body: 6, race: 'dire wolf', skills: [['Brawling', 30]] });
    assert.equal(sh.race, 'Wolf');
    assert.ok(sh.abilities.some(a => a.name === 'Bite (Wolf)' && a.race === 'Wolf'));
    // the AI's Brawling is the race's now, at the AI's level
    assert.equal(sh.skills.filter(s => s.name === 'Brawling').length, 1);
    assert.equal(sh.skills.find(s => s.name === 'Brawling').race, 'Wolf');
    assert.equal(raceNamed('nothing like it'), '');
    assert.match(toXml(sh), /^<race>Wolf<\/race>/);
    resetLibraries();
});

test('Mana-drained: can never gain Magic Capacity (and the other way round)', () => {
    fresh();
    const md = CORE_TRAITS.find(t => t.name === 'Mana-drained');
    assert.equal(md.noEarn, true, 'non-earnable: no free flaw for a non-mage (the Beastkin races still have it)');
    assert.equal(md.kind, 'negative');
    assert.equal(md.stats, '');
    const mc = CORE_TRAITS.find(t => t.name === MAGIC_TRAIT);
    const drained = sheet({ attrs: { Body: 5, Mind: 8, Personality: 5 }, traits: [{ name: 'Mana-drained', kind: 'negative' }] });
    assert.ok(unmetRequires(drained, mc.requires).some(m => /Mana-drained/.test(m.need)));
    const mage = sheet({ traits: [{ name: MAGIC_TRAIT }] });
    assert.ok(unmetRequires(mage, md.requires).length);
    resetLibraries();
});

test('Sheet API: a race\'s row can\'t be removed by a batch of changes (nothing applied)', () => {
    fresh();
    const sh = sheet();
    setRace(sh, 'Elf');
    const r = applyPatch(sh, { traits: { remove: ['Frail'] } });
    assert.equal(r.ok, false);
    assert.match(r.error, /race Elf/);
    resetLibraries();
});

test('a race without arms has no unarmed attack; one with arms has', () => {
    fresh();
    const w = sheet();
    setRace(w, 'Wolf');
    assert.ok(!combatActions(w).some(a => a.unarmed));
    assert.ok(combatActions(w).some(a => a.name === 'Bite (Wolf)'));
    const h = sheet();
    setRace(h, 'Human');
    assert.ok(combatActions(h).some(a => a.unarmed));
    resetLibraries();
});

test('formSheet: the character as a bear: its attributes and skills, the bear\'s rows, none of its own traits, abilities or items', () => {
    fresh();
    const mage = sheet({ attrs: { Body: 4, Mind: 8, Personality: 5 }, skills: [{ name: 'Fire Magic', attr: 'Mind', level: 40 }],
        traits: [{ name: 'Magic Capacity' }], abilities: [{ name: 'Firebolt', kind: 'spell' }], equipment: [{ name: 'Staff', qty: 1 }], held: { primary: 'Staff', off: '' } });
    setRace(mage, 'Elf');
    const b = formSheet(mage, 'Bear');
    assert.equal(b.race, 'Bear');
    assert.deepEqual(names(b.traits), ['Bear', 'Thick-skinned']);
    assert.deepEqual(names(b.abilities), ['Claws (Bear)', 'Bite (Bear)']);
    assert.deepEqual(b.equipment, []);
    assert.equal(b.held.primary, '');
    // its own Fire Magic stays; the elf's Bows goes; the bear's skills come
    assert.deepEqual(names(b.skills), ['Brawling', 'Survival', 'Fire Magic']);
    const c = compute(b);
    assert.equal(c.attrs.Body, 7); // 4 + 3 (bear), not the elf's
    assert.equal(c.attrs.Mind, 6); // 8 - 2
    // the real sheet is untouched
    assert.equal(mage.race, 'Elf');
    assert.equal(formSheet(mage, 'No such race'), null);
    resetLibraries();
});

test('the transformation spells and new races', () => {
    fresh();
    const shade = libraryEntry('abilities', 'Transform to Shade');
    assert.equal(shade.effects, 'shade-form');
    assert.equal(shade.requires, 'skill: Necrotic Magic >= 80');
    for (const n of ['Lamia', 'Harpy', 'Arachne']) assert.ok(libraryEntry('races', n).traits.includes(MAGIC_TRAIT), n);
    const air = sheet();
    setRace(air, 'Air Elemental');
    assert.ok(sheetMacros(air).some(m => m.name === 'immune' && m.arg === 'physical'));
    assert.match(air.abilities.find(a => a.name === 'Gust').effects, /damage 1d4 damage-blunt; push 4/);
    resetLibraries();
});

test("a race's skill can be raised on the sheet, never lowered below its baseline", async () => {
    const { setListField } = await import('../../src/ui/sheet/mutations.js');
    fresh();
    const sh = sheet();
    setRace(sh, 'Elf');
    setListField(sh, 'skills', 0, 'level', '12');
    assert.equal(sh.skills[0].level, 12);
    setListField(sh, 'skills', 0, 'level', '2');
    assert.equal(sh.skills[0].level, 5, 'back to the baseline');
    setListField(sh, 'skills', 0, 'level', '');
    assert.equal(sh.skills[0].level, 5);
    resetLibraries();
});

test('Quick Study: a trait the level-ups read (Progression), needs Mind 6', () => {
    const q = CORE_TRAITS.find(t => t.name === 'Quick Study');
    assert.ok(q);
    assert.match(q.requires, /Mind >= 6/);
});
