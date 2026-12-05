// The Equipment tab's paperdoll: armor slots from the rules, worn armor, equipped follows worn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, normalizeRules, armorSlots, wearable, wornOf, setWorn, armorList, totalDR } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';

const armor = (name, value, slots, extra = {}) => ({ name, qty: 1, equipped: true, blocks: [{ type: 'defense', kind: 'armor', value, slots }], ...extra });

test('armor slots come from the rules (names or { key, label }); Core has a paperdoll', () => {
    assert.deepEqual(normalizeRules({ armorSlots: ['Arm1', 'arm2', { key: 'arm3', label: 'Arm 3' }, 'all', ''] }).armorSlots,
        [{ key: 'arm1', label: 'Arm1' }, { key: 'arm2', label: 'arm2' }, { key: 'arm3', label: 'Arm 3' }]);
    setRules(CORE_RULES);
    assert.deepEqual(armorSlots().map(s => s.key), ['head', 'torso', 'arms', 'hands', 'legs', 'feet']);
});

test('wear: offered per slot, fills all its slots, replaces, takes off; equipped follows', () => {
    setRules(CORE_RULES);
    const sh = { enabled: true, attrs: {}, equipment: [armor('Helm', 2, 'head', { equipped: false }), armor('Mail', 4, 'Torso, arms', { equipped: false }), armor('Vest', 1, 'torso', { equipped: false }), { name: 'Sword', blocks: [{ type: 'attack' }] }] };
    assert.deepEqual(wearable(sh, 'torso').map(x => x.name), ['Mail', 'Vest']);
    assert.deepEqual(wearable(sh, 'head').map(x => x.name), ['Helm']);
    setWorn(sh, 'torso', 'Mail');
    assert.equal(wornOf(sh).arms, 'Mail');
    assert.equal(sh.equipment[1].equipped, true);
    assert.equal(totalDR(sh), 4);
    setWorn(sh, 'torso', 'Vest'); // Mail comes off both slots
    assert.equal(wornOf(sh).arms, '');
    assert.equal(sh.equipment[1].equipped, false);
    assert.equal(armorList(sh).map(a => a.name).join(), 'Vest');
    setWorn(sh, 'Torso', '');
    assert.equal(totalDR(sh), 0);
    assert.equal(setWorn(sh, 'head', 'Mail').head, ''); // doesn't fit
});

test('a sheet that never used the paperdoll starts from its equipped armor', () => {
    setRules(CORE_RULES);
    const sh = { enabled: true, equipment: [armor('Mail', 4, 'torso, arms'), armor('Cloak', 1, '')] };
    const w = wornOf(sh);
    assert.equal(w.torso, 'Mail');
    assert.equal(w.head, 'Cloak'); // fits anywhere: the first free slot
});
