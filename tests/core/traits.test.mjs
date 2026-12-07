// Traits: kind, always-on stats (they count on the sheet like item modifiers), effects, and the traits library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, parseTraitStats, sheetFromLLM } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { putLibraryEntry, library } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

test('trait stats: attributes, secondary stats, defenses and skills by name', () => {
    setRules(CORE_RULES);
    assert.deepEqual(parseTraitStats('Vigor +3; Limb Health -1; Defense +2; Sword +10').map(m => [m.target, m.amount]),
        [['attr:Vigor', 3], ['sec:LimbHealth', -1], ['defense', 2], ['skill:Sword', 10]]);
    assert.deepEqual(parseTraitStats('strong'), []);
});

test('a trait\'s stats count on the sheet: Might +3 Vigor raises Health; Weakness -3 lowers it', () => {
    setRules(CORE_RULES);
    const base = { enabled: true, attrs: { Vigor: 5, Acuity: 5, Guile: 5 } };
    assert.equal(compute(base).values.Health, 10);
    const might = compute({ ...base, traits: [{ name: 'Might', kind: 'positive', stats: 'Vigor +3' }] });
    assert.equal(might.attrs.Vigor, 8);
    assert.equal(might.values.Health, 13);
    const weak = compute({ ...base, traits: [{ name: 'Weakness', kind: 'negative', stats: 'Vigor -3' }] });
    assert.equal(weak.values.Health, 7);
    const undead = compute({ ...base, traits: [{ name: 'Undead', stats: 'Limb Health -1' }] });
    assert.equal(undead.values.LimbHealth, 2);
});

test('the AI\'s traits use the traits library: kind, stats and effects come from there', () => {
    setRules(CORE_RULES);
    resetLibraries();
    putLibraryEntry('traits', { name: 'Undead', kind: 'negative', stats: 'Limb Health -1', effects: 'immune-bleeding', effect: 'does not bleed' });
    assert.equal(library('traits').length, 1);
    const sh = sheetFromLLM({ Vigor: 5, Acuity: 5, Guile: 5, traits: [['Undead', 'a restless corpse'], { name: 'Brave', kind: 'positive', stats: 'Acuity +1' }] });
    const u = sh.traits.find(t => t.name === 'Undead');
    assert.equal(u.stats, 'Limb Health -1');
    assert.equal(u.kind, 'negative');
    assert.equal(u.effect, 'does not bleed');
    const b = sh.traits.find(t => t.name === 'Brave');
    assert.equal(b.kind, 'positive');
    assert.equal(b.stats, 'Acuity +1');
    resetLibraries();
});

