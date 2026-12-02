// The inventory's carry state: no "equipped" unless the rules define an equipFlag; removing items.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, normalizeRules, rules, equipFlagOn, isEquipped, setHeld, heldOf, setEquipFlag, letGo, holdable } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { addItem, removeItem, removeRow } from '../src/ui/sheet/mutations.js';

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

test('the Core rules have no equipFlag: every carried item counts, whatever is stored', () => {
    setRules(CORE_RULES);
    assert.equal(rules().equipFlag, null);
    assert.equal(isEquipped(ring({ equipped: false })), true);
    assert.equal(isEquipped(ring({ qty: 0 })), false, 'not carried');
    assert.equal(equipFlagOn(ring({ equipped: false })), true);
});

test('new items get no carry state, unless the rules define one (then their default)', () => {
    setRules(CORE_RULES);
    const d = { equipment: [] };
    assert.equal('equipped' in addItem(d), false);
    setRules({ equipFlag: { on: 'Sheathed', off: 'In the pack', default: 'off' } });
    assert.equal(addItem(d).equipped, false);
    setRules({ equipFlag: true });
    assert.equal(addItem(d).equipped, true);
});

test('equipFlag: taking an item in hand switches it on; putting it away lets go of it', () => {
    setRules({ equipFlag: { label: 'Ready', on: 'Sheathed', off: 'In the pack', default: 'off' } });
    const sh = { equipment: [sword(), ring()] };
    assert.equal(isEquipped(sh.equipment[0]), false, 'default off');
    assert.deepEqual(holdable(sh).map(x => x.name), ['Sword'], 'a weapon in the pack can still be taken in hand');
    setHeld(sh, { primary: 'Sword' });
    assert.equal(sh.equipment[0].equipped, true);
    assert.equal(heldOf(sh).primary, 'Sword');
    assert.ok(setEquipFlag(sh, sh.equipment[0], false));
    assert.equal(heldOf(sh).primary, '', 'put away: no longer in hand');
    assert.equal(sh.held.primary, '');
    setRules(CORE_RULES);
    assert.equal(setEquipFlag(sh, sh.equipment[1], false), false, 'no equipFlag: nothing to switch');
    assert.equal('equipped' in sh.equipment[1], false);
    assert.deepEqual(letGo({ equipment: [] }, 'x'), { primary: '', off: '', twoHanded: false });
});

test('removing an item: by the row itself; a name no longer carried leaves the hands and the armor slots', () => {
    setRules(CORE_RULES);
    const helm = { name: 'Helm', qty: 1, blocks: [{ type: 'defense', kind: 'armor', value: 2, slots: 'head' }] };
    const d = { equipment: [sword(), helm, sword({ qty: 1 })], held: { primary: 'Sword', off: '' }, worn: { head: 'Helm' } };
    assert.ok(removeItem(d, d.equipment[0]));
    assert.equal(d.equipment.length, 2);
    assert.equal(d.held.primary, 'Sword', 'another Sword is still carried: still in hand');
    removeRow(d, 'equipment', 1);
    assert.equal(d.held.primary, '');
    assert.equal(removeItem(d, helm), true);
    assert.equal(d.worn.head, '');
    assert.equal(d.equipment.length, 0);
    assert.equal(removeItem(d, helm), false, 'already gone');
    assert.equal(removeItem(d, undefined), false);
});

test('the Core items library and rules carry no "equipped" state', async () => {
    const { CORE_ITEMS } = await import('../src/library/items.js');
    assert.ok(CORE_ITEMS.length > 0);
    assert.deepEqual(CORE_ITEMS.filter(x => 'equipped' in x).map(x => x.name), []);
    assert.equal('equipFlag' in CORE_RULES && CORE_RULES.equipFlag !== null, false);
});

test('stowed (sent to Combat Mode): items the equipFlag put away, not in hand; [] without an equipFlag', async () => {
    const { stowedOf } = await import('../src/engine/index.js');
    const sh = { equipment: [sword({ equipped: false }), ring({ equipped: false }), { name: 'Dagger', qty: 1, equipped: true, blocks: [] }] };
    setRules(CORE_RULES);
    assert.deepEqual(stowedOf(sh), []);
    setRules({ equipFlag: { on: 'Sheathed', off: 'In the pack' } });
    assert.deepEqual(stowedOf(sh), ['Sword', 'Ring']);
    setHeld(sh, { primary: 'Sword' });
    assert.deepEqual(stowedOf(sh), ['Ring'], 'taken in hand: out of the pack');
});
