// Batch 15 (newchanges.md): Booksmart, You're a wizard Harry!, Makes your teeth go gray, Not my table!, and Awesome
// Beast's limbs that are never severed. What they do in a fight is Combat Mode's (its core effects); here, the library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_ITEMS, ITEM_ABILITIES } from '../../src/library/items.js';
import { CORE_TRAITS, LEVEL10_COLOR } from '../../src/library/core.js';

const trait = (n) => { const t = CORE_TRAITS.find(x => x.name === n); assert.ok(t, n); return t; };
const words = (s) => String(s || '').split(';').map(x => x.trim().split(/\s+/)[0]);

test('the new traits: their effects, requirements and sections', () => {
    assert.deepEqual(words(trait('Booksmart').effects), ['read-scrolls']);
    assert.deepEqual(words(trait("You're a wizard Harry!").effects), ['wield-wands']);
    assert.equal(trait('Makes your teeth go gray').effects, 'torso-shot 4');
    assert.equal(trait('Not my table!').effects, 'crit-range 1');
    assert.equal(trait('Not my table!').color, LEVEL10_COLOR, 'a level 10 perk');
    assert.equal(trait('Booksmart').category, 'Magic');
    assert.equal(trait("You're a wizard Harry!").category, 'Magic');
    assert.equal(trait('Makes your teeth go gray').category, 'Combat');
    assert.equal(trait('Not my table!').category, 'Combat');
    for (const n of ['Booksmart', "You're a wizard Harry!", 'Makes your teeth go gray', 'Not my table!']) assert.ok(trait(n).description, n);
});

test('every wand ability carries the wand tag and every scroll ability the scroll tag (they need their traits)', () => {
    const abilityOf = (item) => ITEM_ABILITIES.find(a => a.name === item.blocks.find(b => b.type === 'ability')?.name);
    const wands = CORE_ITEMS.filter(i => /^Wand of /.test(i.name));
    const scrolls = CORE_ITEMS.filter(i => i.category === 'scroll');
    assert.ok(wands.length && scrolls.length);
    for (const w of wands) assert.ok(words(abilityOf(w).effects).includes('wand'), w.name);
    for (const s of scrolls) assert.ok(words(abilityOf(s).effects).includes('scroll'), s.name);
    // the rest of a scroll's effects stay (Fireball's blast)
    assert.match(abilityOf(CORE_ITEMS.find(i => i.name === 'Scroll of Fireball')).effects, /blast 2/);
});

test('Awesome Beast: its limbs are never severed (no-sever), on top of what it had', () => {
    assert.deepEqual(words(trait('Awesome Beast').effects), ['deathless', 'awesome-beast', 'no-sever']);
});
