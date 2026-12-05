// The Core rules built-in: Body / Mind / Personality (5 = average), Health, Limb Health, Fatigue, Defense from armor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_RULES } from '../../src/core/core.js';
import { normalizeRules } from '../../src/rules/ruleset.js';

test('Core rules normalize to themselves: attributes, secondaries, roles, Fatigue', () => {
    const r = normalizeRules(CORE_RULES);
    assert.deepEqual(r.attributes.map(a => a.key), ['Body', 'Mind', 'Personality']);
    assert.equal(r.attrBase, 5);
    assert.deepEqual(r.secondary.map(x => x.key), ['Health', 'LimbHealth', 'Fatigue', 'Initiative', 'Move', 'Appearance']);
    assert.equal(r.secondary.find(x => x.key === 'Appearance').step, 20);
    assert.equal(r.roles.health, 'Health');
    assert.equal(r.roles.stamina, 'Fatigue');
    assert.deepEqual(r.defenses, [{ key: 'defense', label: 'Defense', from: 'passive', formula: 'armor', encumbered: false }]);
    assert.equal(r.unskilled, 'Body * 5');
    assert.deepEqual(r.resources, [{ name: 'Fatigue', max: 'Fatigue' }]);
    assert.equal(r.skillExample, 45);
    assert.ok(r.skillHint.includes('never the attribute'));
    assert.deepEqual([r.skillBase, r.skillRollBonus, r.attrReaction], ['5', '(ATTR - 5) * 5 - 10 * max(0, 3 - ATTR)', '-10 * max(0, 3 - ATTR)']);
    assert.deepEqual(r.itemPresets, []);
});
