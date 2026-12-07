// Batch 9 (CORE-RULES-2.md): Field medic, Magic trick, Juggler, Ninja, Spellsword, Standing-wall, Madman; item tags; wall spells.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, normalizeSheet, compute, canTake } from '../../src/engine/index.js';
import { sheetMacros } from '../../src/engine/macros.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_ABILITIES } from '../../src/library/core.js';
import { CORE_ITEMS } from '../../src/library/items.js';
import { seedCoreLibraries } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const T = (name) => { const t = CORE_TRAITS.find(x => x.name === name); assert.ok(t, name); return t; };
const sk = (name, level, attr = 'Vigor') => ({ name, attr, level });
const sheet = (o = {}) => normalizeSheet({ enabled: true, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, ...o });
const may = (sh, name) => canTake(sh, 'traits', T(name)).allowed;

test('Field medic, Magic trick, Juggler: a skill at 50', () => {
    fresh();
    assert.equal(may(sheet({ skills: [sk('First Aid', 49, 'Acuity')] }), 'Field medic'), false);
    assert.equal(may(sheet({ skills: [sk('First Aid', 50, 'Acuity')] }), 'Field medic'), true);
    assert.equal(may(sheet({ attrs: { Vigor: 5, Acuity: 5, Guile: 10 }, skills: [sk('Deception', 50, 'Guile')] }), 'Magic trick'), true);
    assert.equal(may(sheet({ skills: [sk('Throwing', 50)] }), 'Juggler'), true);
    assert.match(String(T('Field medic').effects), /field-medic/);
    assert.match(String(T('Juggler').effects), /juggler/);
});

test('Ninja needs Juggler and Throwing 90; Standing-wall needs Guile 4 and Guardian', () => {
    fresh();
    assert.equal(may(sheet({ skills: [sk('Throwing', 90)] }), 'Ninja'), false);
    assert.equal(may(sheet({ skills: [sk('Throwing', 89)], traits: [T('Juggler')] }), 'Ninja'), false);
    assert.equal(may(sheet({ skills: [sk('Throwing', 90)], traits: [T('Juggler')] }), 'Ninja'), true);
    assert.equal(may(sheet(), 'Standing-wall'), false);
    assert.equal(may(sheet({ attrs: { Vigor: 8, Acuity: 5, Guile: 4 }, traits: [T('Guardian')] }), 'Standing-wall'), true);
});

test('Madman: Lore 30 and Acuity below 4 or above 12', () => {
    fresh();
    const lore = [sk('Lore', 30, 'Acuity')];
    assert.equal(may(sheet({ skills: lore }), 'Madman'), false);
    assert.equal(may(sheet({ skills: lore, attrs: { Vigor: 5, Acuity: 3, Guile: 5 } }), 'Madman'), true);
    assert.equal(may(sheet({ skills: lore, attrs: { Vigor: 5, Acuity: 13, Guile: 5 } }), 'Madman'), true);
    assert.equal(may(sheet({ skills: lore, attrs: { Vigor: 5, Acuity: 12, Guile: 5 } }), 'Madman'), false);
    assert.equal(may(sheet({ skills: [sk('Lore', 29, 'Acuity')], attrs: { Vigor: 5, Acuity: 3, Guile: 5 } }), 'Madman'), false);
});

test('Magic trick grants Feint (Deception, 2 Fatigue, the minor action)', () => {
    fresh();
    const c = compute(sheet({ traits: [T('Magic trick')], skills: [sk('Deception', 50, 'Guile')] }));
    const f = c.abilities.find(a => a.name === 'Feint');
    assert.ok(f);
    assert.equal(f.skill, 'Deception');
    assert.equal(Number(f.cost), 2);
    assert.match(f.effects, /minor-action; feint/);
});

test('Spellsword: magic, a school (not Primal or Necrotic) at 50, split melee weapon skill', () => {
    fresh();
    const magic = T('Magic Capacity');
    const base = { attrs: { Vigor: 5, Acuity: 6, Guile: 5 }, traits: [magic] };
    assert.equal(may(sheet({ ...base, skills: [sk('Fire Magic', 50, 'Acuity'), sk('One-Handed Swords', 50)] }), 'Spellsword'), true);
    assert.equal(may(sheet({ ...base, skills: [sk('Holy Magic', 50, 'Guile'), sk('Axes', 50)] }), 'Spellsword'), true);
    assert.equal(may(sheet({ ...base, skills: [sk('Primal Magic', 99, 'Acuity'), sk('Necrotic Magic', 99, 'Guile'), sk('One-Handed Swords', 50)] }), 'Spellsword'), false);
    assert.equal(may(sheet({ ...base, skills: [sk('Fire Magic', 50, 'Acuity'), sk('One-Handed Swords', 4)] }), 'Spellsword'), false);
    assert.equal(may(sheet({ skills: [sk('Fire Magic', 50, 'Acuity'), sk('One-Handed Swords', 50)] }), 'Spellsword'), false, 'no Magic Capacity');
});

test('Spellsword grants a Channel spell only for each school it has at 50, and only those go to Combat', () => {
    fresh();
    const sh = sheet({ attrs: { Vigor: 5, Acuity: 6, Guile: 5 }, traits: [T('Magic Capacity'), T('Spellsword')],
        skills: [sk('Fire Magic', 50, 'Acuity'), sk('Cold Magic', 49, 'Acuity'), sk('Blades', 50)] });
    const ch = compute(sh).abilities.filter(a => /^Channel /.test(a.name)).map(a => a.name);
    assert.deepEqual(ch, ['Channel Fire to weapon']);
    const fire = compute(sh).abilities.find(a => a.name === 'Channel Fire to weapon');
    assert.equal(fire.kind, 'spell');
    assert.equal(Number(fire.cost), 2);
    assert.match(fire.effects, /minor-action; channel-fire/);
    const ms = sheetMacros(sh).filter(m => m.row === 'ability').map(m => m.from);
    assert.ok(ms.includes('Channel Fire to weapon'));
    assert.ok(!ms.includes('Channel Cold to weapon'));
});

test('items: bandages, potions and coatings carry their tags', () => {
    // an item's Ability block names an abilities library entry: the tags are the entry's
    const fx = (x) => (x.blocks || []).filter(b => b.type === 'ability').map(b => CORE_ABILITIES.find(a => a.name === b.name)?.effects).join(' ');
    assert.match(fx(CORE_ITEMS.find(x => x.name === 'Bandages')), /\bbandage; first-aid/);
    const drinks = CORE_ITEMS.filter(x => (x.blocks || []).some(b => b.type === 'ability' && /^Drink /.test(b.name)));
    const coats = CORE_ITEMS.filter(x => (x.blocks || []).some(b => b.type === 'ability' && /^Coat with /.test(b.name)));
    assert.ok(drinks.length > 0 && coats.length > 0);
    for (const x of drinks) assert.match(fx(x), /\bpotion;/, x.name);
    for (const x of coats) assert.match(fx(x), /\bcoating;/, x.name);
});

test('wall spells: Wall of Fire and Wall of Ice are walls (1 yard on the line, 1 thick and 10 long on a map)', () => {
    const a = (n) => CORE_ABILITIES.find(x => x.name === n);
    assert.match(a('Wall of Fire').effects, /\bwall-line; blast 1; zone 1 3/);
    assert.match(a('Wall of Ice').effects, /wall-line/);
    assert.match(a('Wall of Fire').effect, /10 yards long/);
    assert.match(a('Wall of Ice').effect, /10 yards long/);
});
