// The inventory's carry state: no "equipped" unless the rules define an equipFlag; removing items.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, normalizeRules, rules, equipFlagOn, isEquipped, setHeld, heldOf, setEquipFlag, letGo, holdable } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { addItem, removeItem, removeRow } from '../../src/ui/sheet/mutations.js';

const sword = (extra = {}) => ({ name: 'Sword', qty: 1, blocks: [{ type: 'attack', use: 'melee', damage: '1d6' }], ...extra });
const ring = (extra = {}) => ({ name: 'Ring', qty: 1, blocks: [{ type: 'modifier', amount: 1, target: 'dodge', when: 'equipped' }], ...extra });

test('equipFlag: off unless the rules define it; true = plain Equipped; an object names the states', () => {
    assert.equal(normalizeRules({}).equipFlag, null);
    assert.equal(normalizeRules({ equipFlag: 'yes' }).equipFlag, null);
    assert.deepEqual(normalizeRules({ equipFlag: true }).equipFlag, { label: 'Equipped', on: 'Equipped', off: 'Not equipped', default: 'on' });
    assert.deepEqual(normalizeRules({ equipFlag: { label: 'Ready', on: 'Sheathed', off: 'In the pack', default: 'off' } }).equipFlag,
        { label: 'Ready', on: 'Sheathed', off: 'In the pack', default: 'off' });
    assert.deepEqual(normalizeRules({ equipFlag: { on: 'Sheathed' } }).equipFlag, { label: 'Sheathed', on: 'Sheathed', off: 'Not sheathed', default: 'on' });
});






