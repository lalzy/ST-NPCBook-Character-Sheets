// What a character holds (the Equipment tab): primary hand / off-hand (weapons and shields), hands per item. Names are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, rules, normalizeSheet, heldOf, holdable, handLabels, setHeld, sheetFromLLM, itemHands } from '../../src/engine/index.js';

const atk = (use = 'melee') => [{ type: 'attack', damage: '1d6', use }];
const sheet = (held, extra = []) => normalizeSheet({ enabled: true, held, equipment: [
    { name: 'Shortsword', qty: 1, hands: 1, blocks: atk() }, { name: 'Shield', qty: 1, blocks: [{ type: 'defense', kind: 'block' }] }, { name: 'Dagger', qty: 1, blocks: atk() },
    { name: 'Greatbow', qty: 1, hands: 2, blocks: atk('ranged') }, { name: 'Rope', qty: 0, blocks: atk() }, { name: 'Lantern', qty: 1 }, ...extra] });

test('held: items in hand are checked against what is carried; two-handed fills both hands', () => {
    setRules({});
    assert.deepEqual(heldOf(sheet({ primary: 'shortsword', off: 'Dagger' })), { primary: 'Shortsword', off: 'Dagger', twoHanded: false });
    assert.equal(heldOf(sheet({ primary: 'Shortsword', off: 'Shield' })).off, 'Shield', 'a shield is held (it only blocks while held)');
    assert.equal(heldOf(sheet({ primary: 'Lantern' })).primary, '', 'nor any other item');
    assert.deepEqual(heldOf(sheet({ primary: 'Greatbow', off: 'Shield' })), { primary: 'Greatbow', off: '', twoHanded: true });
    assert.equal(heldOf(sheet({ off: 'Greatbow' })).off, '', 'a two-handed item does not fit the off-hand');
    assert.equal(heldOf(sheet({ primary: 'Rope' })).primary, '', 'not carried (qty 0)');
    assert.equal(heldOf(sheet({ primary: 'Dagger', off: 'Dagger' })).off, '', 'one dagger cannot be in both hands');
    assert.equal(heldOf(sheet({ primary: 'Knife', off: 'Knife' }, [{ name: 'Knife', qty: 2, blocks: atk() }])).off, 'Knife', 'a pair can');
    assert.deepEqual(holdable(sheet({})).map(x => x.name), ['Shortsword', 'Shield', 'Dagger', 'Greatbow']);
    assert.equal(itemHands({}), 1);
    const s = sheet({});
    setHeld(s, { primary: 'Greatbow', off: 'Dagger' });
    assert.deepEqual(s.held, { primary: 'Greatbow', off: '' });
});

test('hands: names from the rules, per handedness when there is one', () => {
    setRules({});
    assert.deepEqual(handLabels(sheet({})), { primary: 'Primary hand', off: 'Off-hand' });
    setRules({ hands: { primary: 'Main', off: 'Other', handedness: [{ name: 'Right-handed', primary: 'Right hand', off: 'Left hand' }, { name: 'Left-handed', primary: 'Left hand', off: 'Right hand' }] } });
    assert.deepEqual(handLabels(sheet({})), { primary: 'Right hand', off: 'Left hand' }, 'none set: the first');
    assert.deepEqual(handLabels({ ...sheet({}), handedness: 'left-handed' }), { primary: 'Left hand', off: 'Right hand' });
    assert.equal(rules().hands.handedness.length, 2);
    setRules({});
});

test('an LLM-made sheet says what is in hand and how many hands items take', () => {
    setRules({});
    const sh = sheetFromLLM({ equipment: [
        { name: 'Spear', category: 'weapon', damage: '1d6', hands: 2, held: 'primary' },
        { name: 'Buckler', category: 'shield', held: 'off' },
        { name: 'Knife', category: 'weapon', damage: '1d4' },
    ] });
    assert.equal(sh.equipment[0].hands, 2);
    assert.deepEqual(sh.held, { primary: 'Spear', off: '' }, 'the buckler is not held (only weapons are), and nothing fits next to a two-handed spear');
    const sh2 = sheetFromLLM({ equipment: [{ name: 'Rope', category: 'tool', hands: 2, held: 'primary' }, { name: 'Club', category: 'weapon', damage: '1d6', damage_type: 'blunt' }] });
    assert.equal(sh2.equipment[0].hands, undefined, 'hands only on weapons');
    assert.deepEqual(sh2.held, { primary: '', off: '' });
    assert.equal(sh2.equipment[1].blocks[0].dmgType, 'blunt');
});
