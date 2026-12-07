// The core library entries: skills (combat, general, magic schools), spells and the summon traits, seeded once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, sheetMacros } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_SKILLS, CORE_ABILITIES, CORE_TRAITS, CORE_REACTIONS, CORE_RACES } from '../../src/library/core.js';
import { CORE_ITEMS } from '../../src/library/items.js';
import { library, seedCoreLibraries, removeLibraryEntry } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

test('every spell rolls a magic school skill, costs Fatigue and has a tier', () => {
    const schools = new Set(CORE_SKILLS.filter(s => / Magic$/.test(s.name)).map(s => s.name));
    assert.deepEqual([...schools].map(s => s.split(' ')[0].toLowerCase()).sort(), ['arcane', 'cold', 'fire', 'holy', 'necrotic', 'primal', 'shock']);
    // the spells (the library also has the abilities traits and races bring: those are not spells)
    const spells = CORE_ABILITIES.filter(a => a.kind === 'spell');
    assert.ok(spells.length >= 91);
    for (const a of spells) {
        assert.ok(schools.has(a.skill), `${a.name}: ${a.skill}`);
        // Maiden Song (every Celestial's, once a day) is paid with its once a day, not Fatigue
        if (!/\bonce-a-day\b/.test(a.effects)) { assert.equal(a.resource, 'Fatigue', a.name); assert.ok(a.cost >= 1 && a.cost <= 10, a.name); }
        assert.match(a.effect, /^Tier [123] /, a.name);
        if (a.damage) assert.equal(a.dmgType, a.skill.split(' ')[0].toLowerCase());
    }
    for (const tier of ['Tier 1', 'Tier 2', 'Tier 3']) assert.ok(spells.filter(a => a.effect.startsWith(tier)).length >= 10, tier);
    assert.ok(spells.filter(a => /^summon /.test(a.effects)).length >= 5);
});

test('seeded once: a deleted core entry does not come back', () => {
    setRules(CORE_RULES);
    resetLibraries();
    assert.equal(seedCoreLibraries(), CORE_ITEMS.length + CORE_SKILLS.length + CORE_ABILITIES.length + CORE_TRAITS.length + CORE_REACTIONS.length + CORE_RACES.length);
    assert.equal(library('abilities').length, CORE_ABILITIES.length);
    removeLibraryEntry('abilities', 'Fireball');
    assert.equal(seedCoreLibraries(), 0);
    assert.ok(!library('abilities').some(a => a.name === 'Fireball'));
    resetLibraries();
});

test('a spell on a sheet rolls its school; a summon spell sends its creature, count and rounds', () => {
    setRules(CORE_RULES);
    const raise = CORE_ABILITIES.find(a => a.name === 'Summon Golem');
    const fire = CORE_ABILITIES.find(a => a.name === 'Fireball');
    const sh = { enabled: true, attrs: { Vigor: 5, Acuity: 6, Guile: 7 }, skills: [{ name: 'Arcane Magic', attr: 'Guile', level: 50 }], abilities: [raise, fire] };
    const c = compute(sh);
    assert.equal(c.abilities[0].level, 60, 'the school 50, rolled with Guile 7: +10');
    const m = sheetMacros(sh).find(x => x.name === 'summon');
    assert.deepEqual(m.args, ['Golem', '1', '6']);
    const t = sheetMacros({ ...sh, traits: [CORE_TRAITS.find(t => t.name === 'Summoned')] }).find(x => x.name === 'temporary');
    assert.deepEqual(t.args, ['5', 'vanish']);
});

test('restore defaults: the library becomes the template\'s defaults; your own and changed entries are gone', async () => {
    const { restoreCoreLibrary, putLibraryEntry, hasCoreDefaults } = await import('../../src/library/store.js');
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
    const { putLibraryEntry } = await import('../../src/library/store.js');
    const { useLibraryScope } = await import('../setup-st.mjs');
    resetLibraries();
    // an older install: one library for everything
    const { library: lib } = await import('../../src/library/store.js');
    useLibraryScope('my-fantasy');
    setRules({ ...CORE_RULES, library: { skills: [{ name: 'Swordplay', attr: 'Vigor' }] } });
    seedCoreLibraries();
    putLibraryEntry('abilities', { name: 'My Fire Spell', kind: 'spell' });
    assert.deepEqual(lib('skills').map(s => s.name), ['Swordplay']);
    useLibraryScope('my-scifi');
    setRules({ ...CORE_RULES, library: { skills: [{ name: 'Blasters', attr: 'Vigor' }] } });
    seedCoreLibraries();
    assert.deepEqual(lib('skills').map(s => s.name), ['Blasters']);
    assert.equal(lib('abilities').length, 0, 'your fantasy spell stays with the fantasy template');
    useLibraryScope('my-fantasy');
    assert.ok(lib('abilities').some(a => a.name === 'My Fire Spell'));
    resetLibraries();
});

test('audit fixes: Duelist grants parry, Athletics grants dodge; Focused Caster is one per school; tourniquet only on Seal Wound and Cauterize', () => {
    const fx = (n) => CORE_SKILLS.find(s => s.name === n)?.effects || '';
    // Parry comes with the Duelist trait (CORE-RULES-2.md), not with the weapon skills
    for (const n of ['Blades', 'Axes and Maces', 'Polearms']) assert.doesNotMatch(fx(n), /\bparry\b/, n);
    assert.match(CORE_TRAITS.find(t => t.name === 'Duelist').effects, /\bparry\b/);
    assert.match(fx('Athletics'), /\bdodge\b/);
    const focus = CORE_TRAITS.filter(t => /^Focused Caster/.test(t.name));
    assert.equal(focus.length, 7);
    for (const t of focus) {
        const school = t.name.match(/\((\w+)\)/)[1];
        assert.equal(t.effects, `focus: ${school} Magic`);
        assert.match(t.requires, new RegExp(`skill: ${school} Magic`));
    }
    assert.deepEqual(CORE_ABILITIES.filter(a => /tourniquet/.test(a.effects)).map(a => a.name).sort(), ['Cauterize', 'Seal Wound']);
    for (const n of ['Breach', 'Reveal', 'Silence', 'Ice Slick', 'Ice Lance', 'Arc Jolt', 'Thunderclap', 'Venom Weapon', 'Mushroom Cloud', 'Raise Dead', 'All Life Must End'])
        assert.ok(CORE_ABILITIES.some(a => a.name === n), n);
    for (const n of ['Guardian', 'Duelist', 'Armored Veteran', 'Quick Draw', 'Deadeye', 'Hardy', 'Pathfinder', 'Silver-tongued'])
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
        assert.equal(CORE_ABILITIES.find(a => a.name === ab.name).skill, 'Lore');
        assert.equal(w.blocks.find(b => b.type === 'charges').max, 5);
    }
});

test('core reaction modifiers: a library like the others; a negative one gives 5 skill points back, a positive one costs 5', async () => {
    const { checkCreation } = await import('../../src/engine/index.js');
    setRules(CORE_RULES);
    resetLibraries();
    seedCoreLibraries();
    assert.deepEqual(library('reactions').map(r => [r.name, r.groups[0].mod]), [['Ugly', -10], ['Beautiful', 10], ['Life of the crowd', 10], ['Socially awkward', -10], ['Severely disfigured', -20], ['Poor hygiene', -5], ['Arrogant', -5], ['Unsettling', -10]]);
    const pool = (sh) => checkCreation({ enabled: true, ...sh }).pools.find(p => p.key === 'skills').left;
    const by = (n) => CORE_REACTIONS.find(r => r.name === n);
    assert.equal(pool({ reactions: [by('Beautiful')] }), 25);
    assert.equal(pool({ reactions: [by('Ugly')] }), 35);
    assert.equal(pool({ reactions: [by('Ugly'), by('Socially awkward')] }), 40);
    assert.equal(checkCreation({ enabled: true, reactions: [by('Ugly'), by('Socially awkward'), by('Arrogant')] }).fits, false, 'at most 2 negative ones');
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

test('Executioner: one per cutting weapon skill, needs Vigor over 10 and the skill over 60', () => {
    const ex = CORE_TRAITS.filter(t => /^Executioner/.test(t.name));
    assert.deepEqual(ex.map(t => t.name), ['Executioner (One-Handed Swords)', 'Executioner (Two-Handed Swords)', 'Executioner (Polearms)', 'Executioner (Axes)']);
    for (const t of ex) {
        const w = t.name.match(/\((.+)\)/)[1];
        assert.equal(t.effects, `dismember: ${w}`);
        assert.equal(t.requires, `Vigor >= 11; skill: ${w} >= 61`);
    }
});

test('every earnable positive trait needs an attribute (flaws and creature natures none)', () => {
    const attr = /\b(Vigor|Acuity|Guile) >= \d+/;
    for (const t of CORE_TRAITS) {
        if (t.noEarn || t.kind === 'negative') { assert.ok(!attr.test(t.requires || ''), t.name); continue; }
        // batch 8 (Svein's): the speed chain needs its traits (they carry the attributes); the late-game ones ask 12-14
        if (["Can't catch me!", 'I am the wind!', 'Shipped', 'Quiet....', 'Lycanthropy'].includes(t.name)) { assert.match(t.requires, /trait: /, t.name); continue; }
        // batch 9 (Svein's): these ask skills (and traits), not attributes; Madman asks Acuity below 4 or above 12
        if (['Field medic', 'Juggler', 'Ninja', 'Spellsword'].includes(t.name)) { assert.match(t.requires, /skill: |trait: /, t.name); assert.ok(!attr.test(t.requires), t.name); continue; }
        // batch 14 (Svein's): the paths past level 10 ask what he set (skills at 99, traits, the race, the card), no attribute
        if (['The Ritual', 'Divinity', "War God's Trial", 'Mail order bride!'].includes(t.name)) { assert.match(t.requires, /skill: .* >= 99/, t.name); assert.ok(!attr.test(t.requires), t.name); continue; }
        // the ghoul's level-10 trait (CORE-RULES-2.md): Gourmet, Endless Hunger, and nothing that heals or adds Health
        if (t.name === 'The Last Supper') { assert.match(t.requires, /Level == 10; trait: Gourmet; trait: Endless Hunger/); assert.ok(!attr.test(t.requires)); continue; }
        // the pacifist's level-10 trait (CORE-RULES-2.md): Vigor 14 as Svein set it, with the path's traits
        if (t.name === 'Peacekeeper') { assert.match(t.requires, /^Level == 10; Vigor >= 14; trait: Pacifist; trait: Disarm Specialist; trait: Grappler/); continue; }
        // a school's level-10 signature (CORE-RULES-2.md): level 10 exactly, magic and the school at 99, no attribute
        if (/^Signature School \(/.test(t.name)) { assert.match(t.requires, /^Level == 10; trait: Magic Capacity; skill: \w+ Magic >= 99$/, t.name); continue; }
        // the level 10 fallback (CORE-RULES-2.md): level 10, and only when no other level 10 perk is open
        if (t.name === 'What a horrid mess') { assert.equal(t.requires, 'Level == 10; no other: Level == 10'); continue; }
        if (t.name === 'Lenny, NO!') { assert.equal(t.requires, 'trait: Bunny lover; Level >= 4; Acuity < 1'); continue; }
        if (t.name === 'Bunny lover') { assert.equal(t.requires, 'Acuity < 2'); continue; } // batch 9: positive, for the very dim
        // the balance pass (Svein's, CORE-RULES-2.md): exactly the values he set
        const BALANCE = {
            'Regenerating': 'Vigor >= 14; Level == 10',
            'Thorn-hide': 'Vigor >= 8; Level == 10',
            'Controlled Chaos': 'Acuity >= 12; trait: Magic Capacity',
            'Assassin': 'Level == 10; Acuity >= 8; Vigor >= 10; skill: Stealth >= 99',
            'Gangster': 'Vigor >= 8; skill: Bows >= 99 | skill: Throwing >= 99',
            'Bridge-cover': 'Level == 10; Vigor >= 8; skill: Polearms >= 99',
            'Trigger-discipline': 'skill: Bows >= 99 | skill: Throwing >= 99',
            'Fast batter': 'Vigor >= 12; skill: One-Handed Swords >= 99 | skill: Two-Handed Swords >= 99 | skill: Daggers >= 99 | skill: Axes >= 99 | skill: Maces >= 99 | skill: Polearms >= 99',
            'Let me just put that back...': 'Level == 10; Acuity >= 12; skill: First Aid >= 99',
            'It was so fluffy...': 'Level == 10; trait: Bunny lover; trait: Lenny, NO!; Acuity < 2; not trait: Relentless',
            'Booksmart': 'Acuity >= 6; skill: Lore >= 50',
            "You're a wizard Harry!": 'Acuity >= 10; skill: Lore >= 80',
            'Makes your teeth go gray': 'Acuity >= 10; skill: Bows >= 99 | skill: Crossbows >= 99',
            'Not my table!': 'Level == 10; trait: Makes your teeth go gray',
            'Standing-wall': 'Guile >= 4; trait: Guardian',
            'Mute': 'Acuity >= 8; Guile >= 5',
            'I...Am...In..Control!': 'trait: Berserker; Guile >= 12',
            'By the power of my Quil!': 'Level == 10; trait: Let me spin you a tale; Guile >= 12; skill: Persuasion >= 99; skill: Deception >= 99; skill: Instrument >= 99',
            'It is glowing!': 'Level == 10; trait: Spellsword; trait: Magic Capacity; trait: Armored Caster; Guile >= 10',
            'Death to all Mages!': 'Level == 10; trait: Spellwarded; trait: Relentless; Guile >= 8; skill: One-Handed Swords >= 99 | skill: Two-Handed Swords >= 99 | skill: Daggers >= 99 | skill: Axes >= 99 | skill: Maces >= 99 | skill: Polearms >= 99 | skill: Bows >= 99 | skill: Crossbows >= 99 | skill: Throwing >= 99 | skill: Brawling >= 99',
            'Wild Wild West': 'Level == 10; Vigor >= 8; skill: Crossbows >= 99',
        };
        if (BALANCE[t.name]) { assert.equal(t.requires, BALANCE[t.name], t.name); continue; }
        if (t.name === 'Madman') { assert.equal(t.requires, 'skill: Lore >= 30; Acuity < 4 | Acuity > 12'); continue; }
        if (['Healthy boy', 'Big brain', 'Archmage'].includes(t.name)) { for (const m of t.requires.matchAll(/(?:Vigor|Acuity|Guile) >= (\d+)/g)) assert.ok(Number(m[1]) >= 12 && Number(m[1]) <= 14, t.name); continue; }
        assert.match(t.requires || '', attr, t.name);
        // pickable at level 1 (5/5/5, specialized 8/2/5): 6 to 8; Executioner asks Vigor over 10 by design, and the audit's
        // high-end traits (CORE-RULES-2.md) ask 10
        const HIGH = ['Relentless', "Smith's Prodigy", 'Strategist', 'Learned', 'Necromancer', 'Iron Will', 'Magic trick', 'Performer'];
        if (HIGH.includes(t.name)) { for (const m of (t.requires || '').matchAll(/(?:Vigor|Acuity|Guile) >= (\d+)/g)) assert.ok(Number(m[1]) >= 8 && Number(m[1]) <= 10, `${t.name}: ${t.requires}`); continue; }
        if (!/^Executioner/.test(t.name)) for (const m of (t.requires || '').matchAll(/(?:Vigor|Acuity|Guile) >= (\d+)/g)) assert.ok(Number(m[1]) >= 6 && Number(m[1]) <= 8, `${t.name}: ${t.requires}`);
    }
    assert.equal(CORE_TRAITS.find(t => t.name === 'Guardian').requires, 'Vigor >= 8');
    assert.equal(CORE_TRAITS.find(t => t.name === 'Focused Caster (Necrotic)').requires, 'Guile >= 7; trait: Magic Capacity; skill: Necrotic Magic');
});

test('colors: every magic school and its spells share one outline color; other skills have none', async () => {
    const { SCHOOL_COLOR } = await import('../../src/library/core.js');
    for (const [school, color] of Object.entries(SCHOOL_COLOR)) {
        assert.match(color, /^#[0-9a-f]{6}$/i);
        assert.equal(CORE_SKILLS.find(s => s.name === `${school} Magic`).color, color, school);
        assert.ok(CORE_ABILITIES.filter(a => a.skill === `${school} Magic`).every(a => a.color === color), school);
    }
    assert.equal(CORE_SKILLS.find(s => s.name === 'One-Handed Swords').color, undefined);
    assert.equal(new Set(Object.values(SCHOOL_COLOR)).size, 7, 'seven different colors');
});
