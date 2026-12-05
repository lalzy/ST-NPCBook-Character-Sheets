// Traits: kind, always-on stats (they count on the sheet like item modifiers), effects, and the traits library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, parseTraitStats, sheetFromLLM } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { putLibraryEntry, library } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';




test('a trait\'s penalties scale item penalties (Armored Veteran): negative only, toward 0', async () => {
    const { penaltyScales, scalePenalties } = await import('../../src/engine/traits.js');
    const scales = penaltyScales([{ name: 'Armored Veteran', penalties: 'Athletics x0.5; Stealth x0.5' }]);
    const mods = [{ target: 'athletics', amount: -15 }, { target: 'stealth', amount: -10 }, { target: 'athletics', amount: 5 }, { target: 'lore', amount: -10 }];
    const keyed = mods.map(m => ({ ...m, target: Object.keys(scales).find(k => k.toLowerCase().includes(m.target)) || m.target }));
    assert.deepEqual(scalePenalties(keyed, scales).map(m => m.amount), [-7, -5, 5, -10]);
});
