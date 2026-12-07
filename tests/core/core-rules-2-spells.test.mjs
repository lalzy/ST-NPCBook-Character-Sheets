// Spells apart from the other abilities (CORE-RULES-2.md): Core's spellKinds is ["spell"]. Only spells can be picked
// (library, creation, level-up: canAcquire); every other ability is earned (a trait's, a race's). The sheet lists Spells
// and Abilities apart, each only when the character has one, and Combat Mode gets them as two groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, normalizeSheet, canTake, combatActions, isSpell, pickableAbility, splitsSpells, setRace } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { seedCoreLibraries, libraryEntry } from '../../src/library/store.js';
import { abilities } from '../../src/ui/sheet/sections/abilities.js';
import { resetLibraries } from '../setup-st.mjs';

// the sheet's rows ask for Roll Dice on window (none here: no roll buttons)
globalThis.window ??= {};
const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const sheet = (o = {}) => normalizeSheet({ enabled: true, attrs: { Vigor: 5, Acuity: 7, Guile: 5 }, ...o });
const html = (sh) => abilities(sh, compute(sh));

test('Core splits spells: a spell is pickable, a natural attack or a prayer is not', () => {
    fresh();
    assert.equal(splitsSpells(), true);
    assert.equal(isSpell(libraryEntry('abilities', 'Firebolt')), true);
    assert.equal(pickableAbility(libraryEntry('abilities', 'Firebolt')), true);
    for (const kind of ['innate', 'prayer', 'power', '']) assert.equal(pickableAbility({ name: 'X', kind }), false, kind);
    resetLibraries();
});

test('a level-up (canTake) can give a spell, never another ability', () => {
    fresh();
    const sh = sheet({ traits: [{ name: 'Magic Capacity' }], skills: [{ name: 'Fire Magic', attr: 'Acuity', level: 30 }] });
    assert.equal(canTake(sh, 'abilities', libraryEntry('abilities', 'Firebolt')).allowed, true);
    // an innate ability (a natural attack, as a race's Bite) put in the library by hand
    const r = canTake(sh, 'abilities', { name: 'Gnaw', kind: 'innate', skill: 'Brawling' });
    assert.equal(r.allowed, false);
    assert.match(r.reason, /only spells can/);
    resetLibraries();
});

test('the sheet lists Spells and Abilities apart, each only when there is one', () => {
    fresh();
    const none = html(sheet());
    assert.ok(!/<h5>Spells<\/h5>/.test(none) && !/<h5>Abilities<\/h5>/.test(none), 'neither heading without any');
    assert.match(none, /\+ Spell</, 'the + Spell button stays');
    const fire = html(sheet({ abilities: [{ ...libraryEntry('abilities', 'Firebolt') }] }));
    assert.match(fire, /<h5>Spells<\/h5>[\s\S]*Firebolt/);
    assert.ok(!/<h5>Abilities<\/h5>/.test(fire));
    const wolf = sheet(); setRace(wolf, 'Beastkin (Wolf)');
    const w = html(wolf);
    assert.match(w, /<h5>Abilities<\/h5>[\s\S]*Bite/);
    assert.ok(!/<h5>Spells<\/h5>/.test(w));
    resetLibraries();
});

test('Combat Mode gets spells in a Spells group, the rest in Abilities (both usable in a fight)', () => {
    fresh();
    const sh = sheet({ abilities: [{ ...libraryEntry('abilities', 'Firebolt') }] });
    setRace(sh, 'Beastkin (Wolf)');
    const rows = combatActions(sh).filter(r => ['Firebolt', 'Bite (Wolfkin)'].includes(r.name));
    assert.deepEqual(rows.map(r => [r.name, r.group, r.attack]).sort(), [['Bite (Wolfkin)', 'Abilities', true], ['Firebolt', 'Spells', true]]);
    resetLibraries();
});

test('without spellKinds (another rules template) nothing is split: one Abilities section, every ability pickable', () => {
    setRules({ ...CORE_RULES, spellKinds: [] }); resetLibraries(); seedCoreLibraries();
    assert.equal(splitsSpells(), false);
    assert.equal(pickableAbility({ name: 'X', kind: 'innate' }), true);
    assert.match(html(sheet()), /<h5>Abilities <span/);
    resetLibraries();
});

test('every ability is in the library: traits grant and races bring abilities by name, never their own rows', async () => {
    fresh();
    const { CORE_TRAITS, CORE_RACES, CORE_ABILITIES } = await import('../../src/library/core.js');
    const names = new Set(CORE_ABILITIES.map(a => a.name));
    assert.equal(names.size, CORE_ABILITIES.length, 'one entry per name');
    for (const t of CORE_TRAITS) for (const g of t.grants || []) assert.ok(typeof g === 'string' && names.has(g), `${t.name}: ${JSON.stringify(g)}`);
    for (const r of CORE_RACES) for (const a of r.abilities || []) assert.ok(typeof a === 'string' && names.has(a), `${r.name}: ${JSON.stringify(a)}`);
    // an item's Ability block names a library entry and adds only what the item pays (Paid from, cost)
    const { CORE_ITEMS } = await import('../../src/library/items.js');
    for (const e of CORE_ITEMS) for (const b of (e.blocks || []).filter(x => x.type === 'ability')) {
        assert.ok(names.has(b.name), `${e.name}: ${b.name}`);
        assert.deepEqual(Object.keys(b).filter(k => !['type', 'name', 'resource', 'cost'].includes(k)), [], e.name);
    }
    resetLibraries();
});

test('an item uses its library ability and pays with its own Uses', () => {
    fresh();
    const sh = normalizeSheet({ enabled: true, level: 1, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [], traits: [], abilities: [],
        equipment: [{ ...libraryEntry('items', 'Healing potion'), qty: 1 }] });
    const potion = combatActions(sh).find(a => a.name === 'Drink healing potion (Healing potion)');
    assert.ok(potion);
    assert.equal(potion.hits, 'auto');
    assert.deepEqual(potion.charges, { pool: 'Uses', left: 1, max: 1 });
    assert.equal(compute(sh).itemAbilities[0].cost, 1, 'the item\'s cost');
});

test('learned = a spell that is learnable; Spellsword\'s Channel spells and every other ability only come from a trait or a race', () => {
    fresh();
    assert.equal(pickableAbility(libraryEntry('abilities', 'Fireball')), true);
    const ch = libraryEntry('abilities', 'Channel Fire to weapon');
    assert.ok(isSpell(ch) && ch.noEarn === true);
    assert.equal(pickableAbility(ch), false, 'a spell, but not learnable');
    for (const n of ['Sermon', 'Shield Bash', 'Bite', 'Bite (Wolf)', 'Reattach']) assert.equal(pickableAbility(libraryEntry('abilities', n)), false, n);
    // a trait still brings its abilities from the library (Spellsword: the Channel of each school at 50)
    const sh = sheet({ traits: [libraryEntry('traits', 'Spellsword')], skills: [{ name: 'Fire Magic', attr: 'Acuity', level: 50 }, { name: 'Cold Magic', attr: 'Acuity', level: 20 }] });
    const got = compute(sh).abilities.filter(a => a.grantedBy === 'Spellsword').map(a => a.name);
    assert.deepEqual(got, ['Channel Fire to weapon']);
    resetLibraries();
});
