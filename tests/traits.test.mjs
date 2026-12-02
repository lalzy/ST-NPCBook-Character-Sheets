// Traits: kind, always-on stats (they count on the sheet like item modifiers), effects, and the traits library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, parseTraitStats, sheetFromLLM } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { putLibraryEntry, resetLibraries, library } from '../src/library/store.js';

test('trait stats: attributes, secondary stats, defenses and skills by name', () => {
    setRules(CORE_RULES);
    assert.deepEqual(parseTraitStats('Body +3; Limb Health -1; Defense +2; Sword +10').map(m => [m.target, m.amount]),
        [['attr:Body', 3], ['sec:LimbHealth', -1], ['defense', 2], ['skill:Sword', 10]]);
    assert.deepEqual(parseTraitStats('strong'), []);
});

test('a trait\'s stats count on the sheet: Might +3 Body raises Health; Weakness -3 lowers it', () => {
    setRules(CORE_RULES);
    const base = { enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } };
    assert.equal(compute(base).values.Health, 10);
    const might = compute({ ...base, traits: [{ name: 'Might', kind: 'positive', stats: 'Body +3' }] });
    assert.equal(might.attrs.Body, 8);
    assert.equal(might.values.Health, 13);
    const weak = compute({ ...base, traits: [{ name: 'Weakness', kind: 'negative', stats: 'Body -3' }] });
    assert.equal(weak.values.Health, 7);
    const undead = compute({ ...base, traits: [{ name: 'Undead', stats: 'Limb Health -1' }] });
    assert.equal(undead.values.LimbHealth, 2);
});

test('the AI\'s traits use the traits library: kind, stats and effects come from there', () => {
    setRules(CORE_RULES);
    resetLibraries();
    putLibraryEntry('traits', { name: 'Undead', kind: 'negative', stats: 'Limb Health -1', effects: 'immune-bleeding', effect: 'does not bleed' });
    assert.equal(library('traits').length, 1);
    const sh = sheetFromLLM({ Body: 5, Mind: 5, Personality: 5, traits: [['Undead', 'a restless corpse'], { name: 'Brave', kind: 'positive', stats: 'Mind +1' }] });
    const u = sh.traits.find(t => t.name === 'Undead');
    assert.equal(u.stats, 'Limb Health -1');
    assert.equal(u.kind, 'negative');
    assert.equal(u.effect, 'does not bleed');
    const b = sh.traits.find(t => t.name === 'Brave');
    assert.equal(b.kind, 'positive');
    assert.equal(b.stats, 'Mind +1');
    resetLibraries();
});

test('a trait\'s penalties scale item penalties (Armored Veteran): negative only, toward 0', async () => {
    const { penaltyScales, scalePenalties } = await import('../src/engine/traits.js');
    const scales = penaltyScales([{ name: 'Armored Veteran', penalties: 'Athletics x0.5; Stealth x0.5' }]);
    const mods = [{ target: 'athletics', amount: -15 }, { target: 'stealth', amount: -10 }, { target: 'athletics', amount: 5 }, { target: 'lore', amount: -10 }];
    const keyed = mods.map(m => ({ ...m, target: Object.keys(scales).find(k => k.toLowerCase().includes(m.target)) || m.target }));
    assert.deepEqual(scalePenalties(keyed, scales).map(m => m.amount), [-7, -5, 5, -10]);
});
