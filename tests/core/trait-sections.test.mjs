// Trait sections (rules traitCategories), the Core traits sorted into them, and the colors of reaction modifiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, traitSections, traitCategories } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_ABILITIES, CORE_RACES } from '../../src/library/core.js';
import { EMPTY_RULES } from '../../src/rules/ruleset.js';

test('every Core trait is in one of the Core sections', () => {
    setRules(CORE_RULES);
    const cats = traitCategories();
    assert.ok(cats.length >= 5);
    for (const t of CORE_TRAITS) assert.ok(cats.includes(t.category), `${t.name}: ${t.category}`);
    for (const t of CORE_TRAITS.filter(x => x.kind === 'negative' && !x.noEarn)) assert.match(t.category, /flaws$/, t.name);
});

test('sections: the rules\' order, then sections only traits name, then Other; none at all: one plain list', () => {
    setRules({ ...CORE_RULES, traitCategories: ['B', 'A'] });
    const rows = [{ name: 'x', category: 'A' }, { name: 'y' }, { name: 'z', category: 'b' }, { name: 'w', category: 'Homebrew' }];
    assert.deepEqual(traitSections(rows).map(s => [s.name, s.rows.map(r => r.name)]), [['B', ['z']], ['A', ['x']], ['Homebrew', ['w']], ['Other', ['y']]]);
    setRules({ ...CORE_RULES, traitCategories: [] });
    assert.deepEqual(traitSections([{ name: 'y' }]), [{ name: '', rows: [{ name: 'y' }] }]);
    setRules(EMPTY_RULES);
});

test('Blinding Spores is gone; the Fairy casts Mushroom Cloud', () => {
    assert.ok(!CORE_ABILITIES.some(a => a.name === 'Blinding Spores'));
    assert.ok(CORE_RACES.find(r => r.name === 'Fairy').abilities.includes('Mushroom Cloud'));
});
