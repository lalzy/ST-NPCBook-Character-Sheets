// Batch 13: creatureSheet (a race plus a build: Combat Mode's Bestiary creatures) and the Web-walk trait.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, creatureSheet, raceSheet, heldOf, wornOf } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { seedCoreLibraries, libraryEntry } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };

test('creatureSheet: a bare race is the race only, like a fresh character (nothing allocated)', () => {
    setup();
    const s = creatureSheet({ race: 'Dragon' });
    assert.deepEqual(s, raceSheet('Dragon'));
    assert.deepEqual(s.attrs, { Vigor: 5, Acuity: 5, Guile: 5 });
    assert.equal(creatureSheet({ race: 'Nobody' }), null);
});

test('creatureSheet: level, attributes, skills, library traits / abilities / items, and what it holds and wears', () => {
    setup();
    const s = creatureSheet({ race: 'Human', level: 5, attrs: { Vigor: 7, Guile: 7 }, skills: { 'One-Handed Swords': 55, Shield: 40 }, traits: ['Tough', 'Battle Cry'],
        items: ['Arming sword', 'Round shield', 'Brigandine', { name: 'Arrows', qty: 12 }], held: { primary: 'Arming sword', off: 'Round shield' } });
    assert.equal(s.level, 5);
    assert.equal(s.attrs.Vigor, 7);
    assert.equal(s.skills.find(x => x.name === 'One-Handed Swords').level, 55);
    assert.equal(s.skills.find(x => x.name === 'One-Handed Swords').attr, 'Vigor', 'the library skill');
    assert.equal(s.traits.find(x => x.name === 'Tough').stats, libraryEntry('traits', 'Tough').stats);
    assert.equal(s.equipment.find(x => x.name === 'Arrows').qty, 12);
    assert.deepEqual([heldOf(s).primary, heldOf(s).off], ['Arming sword', 'Round shield']);
    assert.ok(Object.values(wornOf(s)).includes('Brigandine'), 'armor is worn');
    assert.ok(s.equipment.find(x => x.name === 'Arming sword').blocks.some(b => b.type === 'attack' && b.skill === 'One-Handed Swords'), 'the weapon rolls its skill');
});

test('creatureSheet: a row named like a race row takes its place and stays the race\'s; a race skill takes the level', () => {
    setup();
    const s = creatureSheet({ race: 'Hydra', skills: { Brawling: 60 }, traits: [{ name: 'Many Heads', effects: 'heads 5' }] });
    const h = s.traits.filter(t => t.name === 'Many Heads');
    assert.equal(h.length, 1);
    assert.equal(h[0].effects, 'heads 5');
    assert.equal(h[0].race, 'Hydra');
    assert.equal(h[0].noEarn, true, 'the rest of the library row stays');
    const b = s.skills.filter(x => x.name === 'Brawling');
    assert.equal(b.length, 1);
    assert.equal(b[0].level, 60);
    assert.equal(b[0].race, 'Hydra');
});

test('Web-walk: a non-earnable racial trait of Spider and Arachne (immune web); their Web is a web', () => {
    setup();
    const t = libraryEntry('traits', 'Web-walk');
    assert.equal(t.noEarn, true);
    assert.equal(t.effects, 'immune web');
    assert.equal(t.category, 'Creature nature');
    for (const r of ['Spider', 'Arachne']) {
        const s = raceSheet(r);
        assert.ok(s.traits.some(x => x.name === 'Web-walk' && x.race === r), r);
        assert.match(s.abilities.find(a => a.name === 'Web').effects, /\bweb\b/);
    }
    assert.ok(!raceSheet('Hydra').traits.some(x => x.name === 'Web-walk'));
});

test('creatureSheet: sec buys secondary steps (a boss\'s extra Health); Legendary is a non-earnable trait', () => {
    setup();
    const s = creatureSheet({ race: 'Dragon', level: 35, sec: { Health: 200 }, traits: [{ name: 'Legendary', effects: 'legendary 2' }] });
    assert.equal(s.sec.Health, 200);
    assert.equal(s.level, 35);
    assert.equal(s.traits.find(t => t.name === 'Legendary').effects, 'legendary 2');
    const t = libraryEntry('traits', 'Legendary');
    assert.equal(t.noEarn, true);
    assert.equal(t.category, 'Creature nature');
});
