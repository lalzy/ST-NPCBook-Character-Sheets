// Ability [+] Can target anywhere (rules' targetAnywhere), [+] Charges per cast, and material costs (rules'
// materialCosts): what the sheet sends Combat Mode.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, combatActions } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_ABILITIES } from '../../src/library/core.js';

const sheet = () => ({
    abilities: [{ name: 'Bolts', kind: 'spell', use: 'ranged', aim: 'enemy', hits: 'auto', damage: '1d4', range: 30, targets: '2+{LEVEL}',
        materials: [{ item: 'Pearl', qty: 2 }] },
    { name: 'Blast', kind: 'spell', use: 'ranged', aim: 'enemy', hits: 'auto', damage: '3d6', range: 20, anywhere: true }],
    equipment: [{ name: 'Pearl', qty: 3 }, { name: 'Pearl', qty: 2 }],
});

test('charges per cast go to Combat Mode', () => {
    setRules(CORE_RULES);
    assert.equal(combatActions(sheet()).find(a => a.name === 'Bolts').targets, '2+{LEVEL}');
});

test('can target anywhere: sent only when the rules allow it; the core rules do, and their blast spells have it', () => {
    setRules({ ...CORE_RULES, targetAnywhere: false });
    assert.equal(combatActions(sheet()).find(a => a.name === 'Blast').anywhere, undefined);
    setRules(CORE_RULES);
    assert.equal(combatActions(sheet()).find(a => a.name === 'Blast').anywhere, true);
    assert.equal(combatActions(sheet()).find(a => a.name === 'Bolts').anywhere, undefined);
    for (const n of ['Fireball', 'Blizzard']) assert.equal(CORE_ABILITIES.find(a => a.name === n).anywhere, true, n);
    assert.equal(CORE_ABILITIES.find(a => a.name === 'Firebolt').anywhere, undefined);
});

test('material costs are sent only when the rules allow them, with the carried quantity', () => {
    setRules(CORE_RULES);
    assert.equal(combatActions(sheet()).find(a => a.name === 'Bolts').materials, undefined);
    setRules({ ...CORE_RULES, materialCosts: true });
    assert.deepEqual(combatActions(sheet()).find(a => a.name === 'Bolts').materials, [{ item: 'Pearl', qty: 2, left: 5 }]);
    setRules(CORE_RULES);
});
