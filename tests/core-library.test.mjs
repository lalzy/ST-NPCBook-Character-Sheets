// The core library entries: skills (combat, general, magic schools), spells and the summon traits, seeded once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, sheetMacros } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { CORE_SKILLS, CORE_ABILITIES, CORE_TRAITS, CORE_REACTIONS } from '../src/library/core.js';
import { CORE_ITEMS } from '../src/library/items.js';
import { resetLibraries, library, seedCoreLibraries, removeLibraryEntry } from '../src/library/store.js';

test('every spell rolls a magic school skill, costs Fatigue and has a tier', () => {
    const schools = new Set(CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => s.name));
    assert.deepEqual([...schools].map(s => s.split(' ')[0].toLowerCase()).sort(), ['arcane', 'cold', 'fire', 'holy', 'necrotic', 'primal', 'shock']);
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
    assert.equal(seedCoreLibraries(), CORE_ITEMS.length + CORE_SKILLS.length + CORE_ABILITIES.length + CORE_TRAITS.length + CORE_REACTIONS.length);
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

test('restore defaults: the library becomes the template\'s defaults; your own and changed entries are gone', async () => {
    const { restoreCoreLibrary, putLibraryEntry, hasCoreDefaults } = await import('../src/library/store.js');
    setRules(CORE_RULES);
    resetLibraries();
    putLibraryEntry('abilities', { name: 'My Spell', kind: 'spell' });
    putLibraryEntry('abilities', { name: 'Fireball', kind: 'spell', cost: 99 });
    const n = restoreCoreLibrary('abilities');
    assert.equal(n, CORE_ABILITIES.length);
    assert.equal(library('abilities').find(a => a.name === 'Fireball').cost, 4);
    assert.ok(!library('abilities').some(a => a.name === 'My Spell'));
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

test('audit fixes: weapon skills grant parry, Athletics grants dodge; Focused Caster is one per school; tourniquet only on Seal Wound and Cauterize', () => {
    const fx = (n) => CORE_SKILLS.find(s => s.name === n)?.effects || '';
    for (const n of ['Blades', 'Axes and Maces', 'Polearms']) assert.match(fx(n), /\bparry\b/, n);
    assert.match(fx('Athletics'), /\bdodge\b/);
    const focus = CORE_TRAITS.filter(t => /^Focused Caster/.test(t.name));
    assert.equal(focus.length, 7);
    for (const t of focus) {
        const school = t.name.match(/\((\w+)\)/)[1];
        assert.equal(t.effects, `focus: ${school} Magic`);
        assert.match(t.requires, new RegExp(`skill: ${school} Magic`));
    }
    assert.deepEqual(CORE_ABILITIES.filter(a => /tourniquet/.test(a.effects)).map(a => a.name).sort(), ['Cauterize', 'Seal Wound']);
    for (const n of ['Breach', 'Reveal', 'Silence', 'Ice Slick', 'Ice Lance', 'Arc Jolt', 'Thunderclap', 'Venom Weapon', 'Blinding Spores', 'Shroud of Darkness', 'Animate Corpse'])
        assert.ok(CORE_ABILITIES.some(a => a.name === n), n);
    for (const n of ['Guardian', 'Duelist', 'Armored Veteran', 'Quick Draw', 'Deadeye', 'Hardy', 'Field Medic', 'Shadow', 'Scholar', 'Pathfinder'])
        assert.ok(CORE_TRAITS.some(t => t.name === n), n);
});

test('audit fixes: every shield bashes with the Shield skill; wands spend their own Uses', () => {
    for (const s of CORE_ITEMS.filter(i => i.category === 'shield')) {
        const bash = s.blocks.find(b => b.type === 'attack');
        assert.ok(bash, s.name);
        assert.equal(bash.skill, 'Shield');
        assert.match(bash.effects, /push 1; knockdown/);
    }
    for (const w of CORE_ITEMS.filter(i => /^Wand of/.test(i.name))) {
        const ab = w.blocks.find(b => b.type === 'ability');
        assert.equal(ab.resource, 'charges:Uses', w.name);
        assert.match(ab.skill, / Magic$/);
        assert.equal(w.blocks.find(b => b.type === 'charges').max, 5);
    }
});

test('core reaction modifiers: a library like the others, and a negative one gives back creation points (at most 2 steps)', async () => {
    const { checkCreation } = await import('../src/engine/index.js');
    setRules(CORE_RULES);
    resetLibraries();
    seedCoreLibraries();
    assert.deepEqual(library('reactions').map(r => [r.name, r.groups[0].mod]), [['Ugly', -2], ['Beautiful', 2], ['Life of the crowd', 2], ['Socially awkward', -2]]);
    const pool = (sh) => checkCreation({ enabled: true, ...sh }).pools.find(p => p.key === 'reaction').left;
    const by = (n) => CORE_REACTIONS.find(r => r.name === n);
    assert.equal(pool({ reactions: [by('Beautiful')] }), -1);
    assert.equal(pool({ reactions: [by('Ugly')] }), 1);
    assert.equal(pool({ reactions: [by('Ugly'), by('Socially awkward')] }), 2);
    resetLibraries();
});

test('Primal Magic (was Poison): poison damage, summons a wolf and a spider, crow and bear forms, a blinding mushroom cloud', () => {
    const primal = CORE_ABILITIES.filter(a => a.skill === 'Primal Magic');
    for (const n of ['Toxic Dart', 'Venom Cloud', 'Summon Wolf', 'Summon Spider', 'Crow Form', 'Bear Form', 'Mushroom Cloud']) assert.ok(primal.some(a => a.name === n), n);
    assert.ok(primal.filter(a => /^damage /.test(a.effects)).every(a => /damage-poison/.test(a.effects)));
    assert.ok(!CORE_SKILLS.some(s => s.name === 'Poison Magic'));
    assert.match(primal.find(a => a.name === 'Mushroom Cloud').effects, /blast 3; dazzle/);
    assert.ok(CORE_TRAITS.some(t => t.name === 'Focused Caster (Primal)'));
});

test('Executioner: one per cutting weapon skill, needs Body over 10 and the skill over 60', () => {
    const ex = CORE_TRAITS.filter(t => /^Executioner/.test(t.name));
    assert.deepEqual(ex.map(t => t.name), ['Executioner (Blades)', 'Executioner (Axes and Maces)', 'Executioner (Polearms)']);
    for (const t of ex) {
        const w = t.name.match(/\((.+)\)/)[1];
        assert.equal(t.effects, `dismember: ${w}`);
        assert.equal(t.requires, `Body >= 11; skill: ${w} >= 61`);
    }
});

test('every earnable positive trait needs an attribute (flaws and creature natures none)', () => {
    const attr = /\b(Body|Mind|Personality) >= \d+/;
    for (const t of CORE_TRAITS) {
        if (t.noEarn || t.kind === 'negative') { assert.ok(!attr.test(t.requires || ''), t.name); continue; }
        assert.match(t.requires || '', attr, t.name);
        // pickable at level 1 (5/5/5, specialized 8/2/5): 6 to 8; Executioner asks Body over 10 by design
        if (!/^Executioner/.test(t.name)) for (const m of (t.requires || '').matchAll(/(?:Body|Mind|Personality) >= (\d+)/g)) assert.ok(Number(m[1]) >= 6 && Number(m[1]) <= 8, `${t.name}: ${t.requires}`);
    }
    assert.equal(CORE_TRAITS.find(t => t.name === 'Guardian').requires, 'Body >= 8');
    assert.equal(CORE_TRAITS.find(t => t.name === 'Focused Caster (Necrotic)').requires, 'Personality >= 7; trait: Magic Capacity; skill: Necrotic Magic');
});

test('colors: every magic school and its spells share one outline color; other skills have none', async () => {
    const { SCHOOL_COLOR } = await import('../src/library/core.js');
    for (const [school, color] of Object.entries(SCHOOL_COLOR)) {
        assert.match(color, /^#[0-9a-f]{6}$/i);
        assert.equal(CORE_SKILLS.find(s => s.name === `${school} Magic`).color, color, school);
        assert.ok(CORE_ABILITIES.filter(a => a.skill === `${school} Magic`).every(a => a.color === color), school);
    }
    assert.equal(CORE_SKILLS.find(s => s.name === 'Blades').color, undefined);
    assert.equal(new Set(Object.values(SCHOOL_COLOR)).size, 7, 'seven different colors');
});
