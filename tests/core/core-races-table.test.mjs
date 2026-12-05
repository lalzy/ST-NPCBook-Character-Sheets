// CORE-RULES.md, Races: the six playable races on a 5/5/5 character, every number of the table as the sheet computes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, setRace, normalizeSheet, sheetMacros, unmetRequires, isRaceRow } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { seedCoreLibraries, libraryEntry } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const as = (race) => {
    const sh = normalizeSheet({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } });
    setRace(sh, race);
    return { sh, c: compute(sh) };
};
const names = (rows) => rows.map(r => r.name);
// a 5/5/5 Human: Health 5 + Body = 10, Limb Health Health / 3 = 3, Initiative Body + Mind = 10, Move 5, Appearance 0
const HUMAN = { Health: 10, LimbHealth: 3, Fatigue: 15, Initiative: 10, Move: 5, Appearance: 0 };

test('Human: no positives, no negatives', () => {
    fresh();
    const { sh, c } = as('Human');
    assert.deepEqual(c.attrs, { Body: 5, Mind: 5, Personality: 5 });
    assert.deepEqual(c.values, HUMAN);
    assert.deepEqual([sh.traits, sh.skills, sh.abilities], [[], [], []]);
    resetLibraries();
});

test('Elf: +1 Mind, +20 Appearance, Bows; Frail (-2 Health, -1 Limb Health)', () => {
    fresh();
    const { sh, c } = as('Elf');
    assert.deepEqual(c.attrs, { Body: 5, Mind: 6, Personality: 5 });
    assert.equal(c.values.Appearance, 20);
    assert.equal(c.values.Health, HUMAN.Health - 2);
    assert.equal(c.values.LimbHealth, Math.floor(8 / 3) - 1);
    assert.equal(c.values.Initiative, 11, 'Body + Mind with Mind 6');
    assert.deepEqual(names(sh.traits), ['Elf', 'Frail']);
    assert.deepEqual(names(sh.skills), ['Bows']);
    resetLibraries();
});

test('Dwarf: resist poison, +1 Body, -1 Personality, +1 Limb Health, Axes and Maces; Sluggish (-2 Initiative, -1 Move)', () => {
    fresh();
    const { sh, c } = as('Dwarf');
    assert.deepEqual(c.attrs, { Body: 6, Mind: 5, Personality: 4 });
    assert.equal(c.values.Health, 11);
    assert.equal(c.values.LimbHealth, Math.floor(11 / 3) + 1);
    assert.equal(c.values.Initiative, 6 + 5 - 2);
    assert.equal(c.values.Move, 4);
    assert.ok(sheetMacros(sh).some(m => m.name === 'resist' && m.arg === 'poison'));
    assert.deepEqual(names(sh.traits), ['Dwarf', 'Sluggish']);
    assert.deepEqual(names(sh.skills), ['Axes and Maces']);
    resetLibraries();
});

test('Orc: Body +2, Mind -1, Personality -1, Health +6, Intimidation; Berserker; Unsettling (reaction modifier -10)', () => {
    fresh();
    const { sh, c } = as('Orc');
    assert.deepEqual(c.attrs, { Body: 7, Mind: 4, Personality: 4 }, 'the race -1 only');
    assert.equal(c.values.Health, 5 + 7 + 6);
    assert.equal(c.values.Appearance, 0);
    assert.deepEqual(names(sh.traits), ['Orc', 'Berserker']);
    assert.deepEqual(names(sh.skills), ['Intimidation']);
    assert.deepEqual(sh.reactions.map(r => [r.name, r.groups[0].who, r.groups[0].mod]), [['Unsettling', 'everyone', -10]]);
    assert.ok(isRaceRow(sh.reactions[0]), 'the race brings it');
    assert.equal(libraryEntry('traits', 'Unsettling'), null, 'no longer a trait');
    resetLibraries();
});

test('Beastkin (Wolf): Body +1, Mind -1, Move +1, Survival, Perception, Bite (innate); Unsettling (reaction modifier)', () => {
    fresh();
    const { sh, c } = as('Beastkin (Wolf)');
    assert.deepEqual(c.attrs, { Body: 6, Mind: 4, Personality: 5 });
    assert.equal(c.values.Move, 6);
    assert.equal(c.values.Appearance, 0);
    for (const s of ['Survival', 'Perception']) assert.ok(names(sh.skills).includes(s), s);
    assert.deepEqual(names(sh.abilities), ['Bite (Wolfkin)']);
    assert.deepEqual(names(sh.reactions), ['Unsettling']);
    resetLibraries();
});

test('Beastkin (Cat): Move +1, Initiative +1, Stealth, Athletics, Claws (innate); Frail', () => {
    fresh();
    const { sh, c } = as('Beastkin (Cat)');
    assert.deepEqual(c.attrs, { Body: 5, Mind: 5, Personality: 5 });
    assert.equal(c.values.Move, 6);
    assert.equal(c.values.Initiative, 11);
    assert.equal(c.values.Health, 8, 'Frail');
    assert.equal(c.values.LimbHealth, 1, 'Frail');
    for (const s of ['Stealth', 'Athletics']) assert.ok(names(sh.skills).includes(s), s);
    assert.deepEqual(names(sh.abilities), ['Claws (Catkin)']);
    assert.ok(names(sh.traits).includes('Frail'));
    resetLibraries();
});

test('a race\'s positives and negatives are permanent: its rows are the race\'s, and its skill starts at the baseline 5', () => {
    fresh();
    for (const r of ['Elf', 'Dwarf', 'Orc', 'Beastkin (Wolf)', 'Beastkin (Cat)']) {
        const { sh } = as(r);
        assert.ok(sh.skills.every(s => s.level === 5), r);
        assert.ok([...sh.traits, ...sh.skills, ...sh.abilities].every(isRaceRow), `${r}: every row is the race's`);
        assert.deepEqual(unmetRequires(sh), [], `${r}: nothing missing`);
    }
    resetLibraries();
});
