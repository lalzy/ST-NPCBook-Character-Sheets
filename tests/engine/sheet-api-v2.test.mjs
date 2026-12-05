// Sheet API v2 (Progression): prerequisites, the batch patch, and the API over a fake NPC Book.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, checkRequires, canTake, applyPatch } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { putLibraryEntry } from '../../src/library/store.js';
import { resetLibraries, useLibraryScope } from '../setup-st.mjs';

const POINT_RULES = {
    attributes: [{ key: 'ST', label: 'Strength' }, { key: 'IQ', label: 'IQ' }], attrBase: 10,
    secondary: [{ key: 'HP', label: 'Hit Points', base: 'ST', step: 1 }],
    skillCosts: [{ pts: 1, level: 0 }, { pts: 2, level: 1 }, { pts: 4, level: 2 }], skillCostEach: { pts: 4, level: 1 },
    skillDifficulties: [{ name: 'E', base: 0 }, { name: 'H', base: -2 }],
};
const base = () => ({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } });





// ── the API over a fake NPC Book ──
function fakeNpcBook(EXT_ID) {
    const store = { persona: { enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } }, user: null, inst: {}, tpl: { orc: { enabled: true, attrs: { Body: 7, Mind: 3, Personality: 3 } } } };
    const c = (o) => JSON.parse(JSON.stringify(o ?? null));
    return {
        store,
        registerExtension() {}, unregisterExtension() {},
        getPersonaData: () => store.persona,
        getInstance: (id) => (id === 'orc1' ? { id: 'orc1', instanceOf: 'orc', ext: store.inst.orc1 ? { [EXT_ID]: store.inst.orc1 } : {} } : null),
        getExtData(ref, ext, { scope }) {
            if (scope === 'user') return c(store.user ?? store.persona);
            if (scope === 'template') return c(store.tpl[ref]);
            return c(store.inst[ref]);
        },
        setExtData(ref, ext, data, { scope }) {
            if (scope === 'user') store.user = c(data);
            else if (scope === 'persona') store.persona = c(data);
            else if (scope === 'instance') store.inst[ref] = c(data);
            return true;
        },
    };
}



test('Roll Dice source: reaction modifiers, one per group they apply to', async () => {
    const { modifiersFor } = await import('../../src/integrations/rollDice/source.js');
    assert.deepEqual(modifiersFor({ reactions: [{ name: 'Attractive', groups: [{ who: 'everyone', mod: 2 }, { who: 'nobles', mod: -1 }] }, { name: '', groups: [{ who: 'x', mod: 1 }] }] }), [
        { group: 'Reaction modifiers', name: 'Attractive (everyone)', mod: 2, note: 'with everyone' },
        { group: 'Reaction modifiers', name: 'Attractive (nobles)', mod: -1, note: 'with nobles' },
    ]);
});
