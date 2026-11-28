// Damage type is its own field on attacks and abilities; hits: roll / direct / always (direct replaces delivery 'utility').
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, combatActions, normalizeSheet, damageTypes, typedDamage, weaponDamage, sheetFromLLM } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';

const sword = (b = {}) => ({ name: 'Sword', qty: 1, blocks: [{ type: 'attack', roll: 'fixed', level: 50, damage: '1d6+1', use: 'melee', ...b }] });

test('the core rules name the ten damage types', () => {
    setRules(CORE_RULES);
    assert.deepEqual(damageTypes(), ['cut', 'pierce', 'blunt', 'fire', 'cold', 'shock', 'poison', 'arcane', 'necrotic', 'holy']);
});

test('an attack block\'s Damage type field sets the damage type (wins over a word in the damage text)', () => {
    setRules(CORE_RULES);
    let acts = combatActions({ enabled: true, equipment: [sword({ dmgType: 'Cut' })] });
    let d = acts.find(a => a.kind === 'damage');
    assert.equal(d.type, 'cut');
    assert.equal(d.note, '1d6+1');
    acts = combatActions({ enabled: true, equipment: [sword({ damage: '1d6 fire', dmgType: 'holy' })] });
    assert.equal(acts.find(a => a.kind === 'damage').type, 'holy');
    acts = combatActions({ enabled: true, equipment: [sword({ damage: '1d6 fire' })] });
    assert.equal(acts.find(a => a.kind === 'damage').type, 'fire', 'a type word still works');
    assert.equal(typedDamage(weaponDamage('2d+1 (2)', '1d', '1d'), 'pierce').text, '2d+1 pierce (2)');
});

test('hits: roll, direct (rolled, no defense), always; melee or ranged comes from the block', () => {
    setRules(CORE_RULES);
    const atk = (b) => combatActions({ enabled: true, equipment: [sword(b)] }).find(a => a.group === 'Attack');
    assert.equal(atk({}).hits, 'roll');
    assert.equal(atk({ hits: 'direct' }).hits, 'direct');
    assert.equal(atk({ hits: 'auto' }).hits, 'auto');
    assert.equal(atk({ use: 'ranged', range: 30 }).ranged, true);
    assert.equal(atk({}).ranged, false);
    // an older sheet's delivery "utility": ranged, hits direct
    const old = normalizeSheet({ enabled: true, equipment: [sword({ use: 'utility' })], abilities: [{ name: 'Zap', use: 'utility', fx: 'damage', damage: '1d6', dmgType: 'shock', skill: 'Mind' }] });
    assert.equal(old.equipment[0].blocks[0].use, 'ranged');
    assert.equal(old.equipment[0].blocks[0].hits, 'direct');
    const acts = combatActions(old);
    const zap = acts.find(a => a.name === 'Zap');
    assert.equal(zap.use, 'ranged');
    assert.equal(zap.hits, 'direct');
    assert.equal(acts.find(a => a.name === 'Zap Damage').type, 'shock');
});

test('the AI writes damage_type and hits direct', () => {
    setRules(CORE_RULES);
    const sh = sheetFromLLM({ abilities: [{ name: 'Frost', fx: 'damage', damage: '2d6', damage_type: 'cold', hits: 'direct' }, { name: 'Glow', fx: 'heal', damage: '1d6' }] });
    assert.equal(sh.abilities[0].dmgType, 'cold');
    assert.equal(sh.abilities[0].hits, 'direct');
    assert.equal(sh.abilities[0].use, 'ranged');
    assert.equal(sh.abilities[1].hits, 'direct', 'a helpful ability is not defended against');
});
