// The third batch of Core spells on the sheet (CORE-RULES-2.md, Batch 3): the spells, the races they bring, a race patch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, applyPatch, raceSheet } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_ABILITIES, CORE_RACES } from '../../src/library/core.js';
import { seedCoreLibraries, libraryEntry } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';
import { setRace } from '../../src/engine/race.js';

const sheet = (o = {}) => ({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [], ...o });

test('the seven spells: school, tier cost and effects', () => {
    const want = { Resurrect: ['Holy', 6, 'resurrect'], 'Living Lightning': ['Shock', 4, 'living-lightning'], 'Wall of Ice': ['Cold', 4, 'place Ice Wall'],
        'Rotting Flesh': ['Necrotic', 4, 'rotting-flesh'], Fatherland: ['Fire', 8, 'hellscape 10 6 1d6'], "Nature's Revenge": ['Primal', 6, 'place Living Tree'], 'Stop-time': ['Arcane', 4, 'stop-time'] };
    for (const [name, [school, cost, fx]] of Object.entries(want)) {
        const s = CORE_ABILITIES.find(a => a.name === name);
        assert.ok(s, name);
        assert.equal(s.skill, `${school} Magic`, name);
        assert.equal(s.cost, cost, name);
        assert.ok(s.effects.includes(fx), `${name}: ${s.effects}`);
    }
    assert.equal(CORE_ABILITIES.find(a => a.name === 'Resurrect').castTime, 2);
    assert.equal(CORE_ABILITIES.find(a => a.name === 'Wall of Ice').anywhere, true);
    assert.equal(CORE_ABILITIES.find(a => a.name === "Nature's Revenge").range, 10);
});

test('Ice Wall and Living Tree: set Health, no Move; the tree roots 8 yards away and attacks twice', () => {
    setRules(CORE_RULES);
    resetLibraries(); seedCoreLibraries();
    const wall = sheet(); setRace(wall, 'Ice Wall');
    const cw = compute(wall);
    const tree = sheet(); setRace(tree, 'Living Tree');
    const ct = compute(tree);
    const hp = (c) => Object.entries(c.values).find(([k]) => /^(hp|health)$/i.test(k))?.[1];
    const mv = (c) => Object.entries(c.values).find(([k]) => /^move$/i.test(k))?.[1];
    assert.equal(hp(cw), 15);
    assert.equal(hp(ct), 30);
    assert.equal(mv(cw), 0);
    assert.equal(mv(ct), 0);
    const T = CORE_RACES.find(r => r.name === 'Living Tree');
    assert.ok(T.effects.includes('extra-primary') && T.effects.includes('weak fire') && T.effects.includes('solid'));
    assert.ok(T.abilities.includes('Root-bind'));
    assert.ok(libraryEntry('abilities', 'Root-bind').effects.includes('reach 7'));
    assert.ok(CORE_RACES.find(r => r.name === 'Ice Wall').effects.includes('wall'));
    assert.ok(CORE_RACES.find(r => r.name === 'Greater Lightning Elemental'));
});

test('applyPatch race: a sheet becomes another race (Living Lightning after the fight); an unknown race is refused', () => {
    setRules(CORE_RULES);
    resetLibraries(); seedCoreLibraries();
    const sh = sheet(); setRace(sh, 'Human');
    const r = applyPatch(sh, { race: 'Greater Lightning Elemental' });
    assert.equal(r.ok, true, r.error);
    assert.equal(r.sheet.race, 'Greater Lightning Elemental');
    assert.ok(r.sheet.abilities.some(a => a.name === 'Storm Touch'));
    assert.equal(applyPatch(sh, { race: 'Nobody' }).ok, false);
});

test('raceSheet: a made, enabled sheet of a race (the Core Bestiary creatures: walls, trees, risen dead)', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    for (const r of ['Ice Wall', 'Living Tree', 'Skeleton', 'Zombie', 'Golem', 'Lightning Elemental', 'Wolf', 'Spider', 'Fire Elemental', 'Ice Elemental', 'Celestial']) {
        const s = raceSheet(r);
        assert.ok(s, r);
        assert.equal(s.race, r);
        assert.equal(s.enabled, true);
        assert.equal(s.created, true);
        assert.ok(s.traits.some(t => t.name === r), `${r} carries its race trait`);
    }
    assert.ok(raceSheet('Living Tree').abilities.some(a => a.name === 'Root-bind'));
    assert.equal(raceSheet('No such race'), null);
    resetLibraries();
});
