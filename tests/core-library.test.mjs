// The core library entries: skills (combat, general, magic schools), spells and the summon traits, seeded once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, sheetMacros } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { CORE_SKILLS, CORE_ABILITIES, CORE_TRAITS } from '../src/library/core.js';
import { CORE_ITEMS } from '../src/library/items.js';
import { resetLibraries, library, seedCoreLibraries, removeLibraryEntry } from '../src/library/store.js';

test('every spell rolls a magic school skill, costs Fatigue and has a tier', () => {
    const schools = new Set(CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => s.name));
    assert.deepEqual([...schools].map(s => s.split(' ')[0].toLowerCase()).sort(), ['arcane', 'cold', 'fire', 'holy', 'necrotic', 'poison', 'shock']);
    for (const a of CORE_ABILITIES) {
        assert.equal(a.kind, 'spell', a.name);
        assert.ok(schools.has(a.skill), `${a.name}: ${a.skill}`);
        assert.equal(a.resource, 'Fatigue');
        assert.ok(a.cost >= 1 && a.cost <= 9, a.name);
        assert.match(a.effect, /^(Low|Mid|High) /, a.name);
        if (a.damage) assert.equal(a.dmgType, a.skill.split(' ')[0].toLowerCase());
    }
    for (const tier of ['Low', 'Mid', 'High']) assert.ok(CORE_ABILITIES.filter(a => a.effect.startsWith(tier)).length >= 10, tier);
    assert.ok(CORE_ABILITIES.filter(a => /^summon /.test(a.effects)).length >= 5);
});

test('seeded once: a deleted core entry does not come back', () => {
    setRules(CORE_RULES);
    resetLibraries();
    assert.equal(seedCoreLibraries(), CORE_ITEMS.length + CORE_SKILLS.length + CORE_ABILITIES.length + CORE_TRAITS.length);
    assert.equal(library('abilities').length, CORE_ABILITIES.length);
    removeLibraryEntry('abilities', 'Fireball');
    assert.equal(seedCoreLibraries(), 0);
    assert.ok(!library('abilities').some(a => a.name === 'Fireball'));
    resetLibraries();
});

test('a spell on a sheet rolls its school; a summon spell sends its creature, count and rounds', () => {
    setRules(CORE_RULES);
    const raise = CORE_ABILITIES.find(a => a.name === 'Raise Dead');
    const fire = CORE_ABILITIES.find(a => a.name === 'Fireball');
    const sh = { enabled: true, attrs: { Body: 5, Mind: 6, Personality: 7 }, skills: [{ name: 'Necrotic Magic', attr: 'Personality', level: 50 }], abilities: [raise, fire] };
    const c = compute(sh);
    assert.equal(c.abilities[0].level, 60, 'the school 50, rolled with Personality 7: +10');
    const m = sheetMacros(sh).find(x => x.name === 'summon');
    assert.deepEqual(m.args, ['Skeleton', '2', '5']);
    const t = sheetMacros({ ...sh, traits: [CORE_TRAITS.find(t => t.name === 'Summoned')] }).find(x => x.name === 'temporary');
    assert.deepEqual(t.args, ['5', 'vanish']);
});

test('restore defaults: missing core entries come back, changed ones are reset, your own stay', async () => {
    const { restoreCoreLibrary, putLibraryEntry, hasCoreDefaults } = await import('../src/library/store.js');
    setRules(CORE_RULES);
    resetLibraries();
    putLibraryEntry('abilities', { name: 'My Spell', kind: 'spell' });
    putLibraryEntry('abilities', { name: 'Fireball', kind: 'spell', cost: 99 });
    const r = restoreCoreLibrary('abilities');
    assert.equal(r.added, CORE_ABILITIES.length - 1);
    assert.equal(r.replaced, 1);
    assert.equal(library('abilities').find(a => a.name === 'Fireball').cost, 4);
    assert.ok(library('abilities').some(a => a.name === 'My Spell'));
    assert.ok(hasCoreDefaults('skills') && hasCoreDefaults('traits') && hasCoreDefaults('items'));
    resetLibraries();
});

test('libraries belong to the rules template: each has its own entries and defaults; older single libraries move to the one in use', async () => {
    const { useLibraryScope, putLibraryEntry } = await import('../src/library/store.js');
    resetLibraries();
    // an older install: one library for everything
    const { library: lib } = await import('../src/library/store.js');
    useLibraryScope('my-fantasy');
    setRules({ ...CORE_RULES, library: { skills: [{ name: 'Swordplay', attr: 'Body' }] } });
    seedCoreLibraries();
    putLibraryEntry('abilities', { name: 'My Fire Spell', kind: 'spell' });
    assert.deepEqual(lib('skills').map(s => s.name), ['Swordplay']);
    useLibraryScope('my-scifi');
    setRules({ ...CORE_RULES, library: { skills: [{ name: 'Blasters', attr: 'Body' }] } });
    seedCoreLibraries();
    assert.deepEqual(lib('skills').map(s => s.name), ['Blasters']);
    assert.equal(lib('abilities').length, 0, 'your fantasy spell stays with the fantasy template');
    useLibraryScope('my-fantasy');
    assert.ok(lib('abilities').some(a => a.name === 'My Fire Spell'));
    resetLibraries();
});
