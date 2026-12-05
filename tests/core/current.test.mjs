// What is left after a fight (Combat Mode writes it back on End & send summary): stored below max only, restored on demand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, role, currentList, setCurrent, restoreCurrent, currentEntry, normalizeSheet } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';

test('current values: below max are kept, at max cleared, unknown names ignored; restore', () => {
    setRules(CORE_RULES);
    const sh = normalizeSheet({ enabled: true });
    const c = compute(sh);
    const hp = role('health');
    const max = c.values[hp];
    const res = c.resources[0];
    assert.ok(hp && max > 1 && res);
    setCurrent(sh, { [hp]: max - 3, [res.name]: 0, Nonsense: 1 });
    assert.deepEqual(currentList(sh).map(x => [x.name, x.now]), [[hp, max - 3], [res.name, 0]]);
    assert.deepEqual(currentEntry(sh), { hp: max - 3, resources: { [res.name]: 0 } });
    setCurrent(sh, { [hp]: max + 5 });
    assert.deepEqual(currentList(sh).map(x => x.name), [res.name], 'healed to full: cleared');
    restoreCurrent(sh);
    assert.equal(sh.current, undefined);
    assert.equal(currentEntry(sh), null);
    assert.deepEqual(normalizeSheet({ current: { [hp]: 2 } }).current, { [hp]: 2 }, 'kept by normalizeSheet');
});
