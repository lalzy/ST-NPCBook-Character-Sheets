// The abilities library's sections (Items, Innate), and the trait fixes of the same pass (CORE-RULES-2.md): Archmage's
// text, Signature School at 99, Blessed Virgin only the calling, every Celestial's Divinity, Mail order bride! needs Sluggish.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, abilitySections, unmetRequires } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_ABILITIES, CORE_TRAITS, CORE_RACES } from '../../src/library/core.js';
import { CORE_ITEMS } from '../../src/library/items.js';

const T = (n) => CORE_TRAITS.find(t => t.name === n);

test('abilities: a spell under its school, an item\'s use under Items, every other ability under Innate (no Other)', () => {
    setRules(CORE_RULES);
    const secs = abilitySections(CORE_ABILITIES);
    assert.ok(!secs.some(s => s.name === 'Other'));
    const sec = (n) => secs.find(s => s.rows.some(r => r.name === n))?.name;
    assert.equal(sec('Fireball'), 'Fire Magic');
    assert.equal(sec('Drink healing potion'), 'Items');
    assert.equal(sec('Hook-shield'), 'Items');
    assert.equal(sec('Bite (Wolf)'), 'Innate');
    assert.equal(sec('Shield Bash'), 'Innate');
    const itemUses = new Set(CORE_ITEMS.flatMap(e => (e.blocks || []).filter(b => b.type === 'ability').map(b => b.name)));
    for (const a of CORE_ABILITIES) if (itemUses.has(a.name)) assert.equal(a.category, 'Items', a.name);
});

test('Archmage: "Gain six spells of your choosing"; Signature School asks its school at 99', () => {
    setRules(CORE_RULES);
    assert.equal(T('Archmage').description, 'Gain six spells of your choosing.');
    for (const s of ['Fire', 'Holy']) assert.match(T(`Signature School (${s})`).requires, new RegExp(`skill: ${s} Magic >= 99$`));
});

test('Blessed Virgin is only the calling (no power); every Celestial has Divinity (Maiden Song)', () => {
    setRules(CORE_RULES);
    const bv = T('Blessed Virgin');
    assert.equal(bv.effects, 'celestial-calling');
    assert.ok(!bv.grants && !bv.stats);
    assert.ok(CORE_RACES.find(r => r.name === 'Celestial').traits.includes('Divinity'));
    assert.deepEqual(T('Divinity').grants, ['Maiden Song']);
});

test('Mail order bride! needs Sluggish', () => {
    setRules(CORE_RULES);
    const req = T('Mail order bride!').requires;
    assert.match(req, /trait: Sluggish/);
    const sh = { enabled: true, level: 10, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [{ name: 'Athletics', attr: 'Vigor', level: 99 }], traits: [T('Shipped')], abilities: [] };
    assert.ok(unmetRequires(sh, req).some(m => /Sluggish/.test(m.reason)));
    assert.deepEqual(unmetRequires({ ...sh, traits: [...sh.traits, T('Sluggish')] }, req), []);
});
