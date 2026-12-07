// The Core items library (default-ruleset/CORE-ITEMS.md), the Fast Reload trait and either / or requirements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, combatActions, normalizeSheet, sheetMacros, holdable, heldOf, unmetRequires, parseRequires, requiresText, totalDR, ammoItemsOf, ammoTypesUsed, setLoadedWith, spendUse } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_ITEMS } from '../../src/library/items.js';
import { CORE_TRAITS } from '../../src/library/core.js';
import { seedCoreLibraries } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const item = (n) => { const x = CORE_ITEMS.find(i => i.name === n); assert.ok(x, n); return structuredClone(x); };
const sheet = (equipment, skills = []) => normalizeSheet({ enabled: true, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills, equipment });
const armorOf = (names) => names.reduce((t, n) => t + item(n).blocks.filter(b => b.type === 'defense' && b.kind === 'armor').reduce((s, b) => s + b.value, 0), 0);

test('every core item has a unique name, and none uses the tourniquet (magic only)', () => {
    const names = CORE_ITEMS.map(i => i.name.toLowerCase());
    assert.equal(new Set(names).size, names.length);
    for (const i of CORE_ITEMS) assert.doesNotMatch(JSON.stringify(i), /tourniquet/i, i.name);
    assert.ok(!names.includes('smelling salts'), 'no item revives: that is magic');
    for (const n of ['Blade venom', 'Fire oil', 'Holy oil', 'Blinding powder']) item(n);
});

test('full armor sets reach the Core Defense: light 10, medium 15, heavy 20', () => {
    assert.equal(armorOf(['Leather cap', 'Leather jerkin', 'Leather bracers', 'Leather gloves', 'Leather leggings', 'Leather boots']), 10);
    assert.equal(armorOf(['Mail coif', 'Mail hauberk', 'Mail chausses', 'Mail mittens', 'Reinforced boots']), 15);
    assert.equal(armorOf(['Great helm', 'Plate cuirass', 'Plate vambraces', 'Plate gauntlets', 'Plate greaves', 'Sabatons']), 20);
    // the gambeson is cheaper and covers torso and arms, so it gives less than jerkin + bracers
    assert.ok(armorOf(['Padded gambeson']) < armorOf(['Leather jerkin', 'Leather bracers']));
    assert.ok(item('Padded gambeson').value < item('Leather jerkin').value + item('Leather bracers').value);
});

test('worn armor adds up to the Defense; penalties are skill modifiers while worn', () => {
    setRules(CORE_RULES);
    const sh = sheet([item('Leather jerkin'), item('Mail coif'), item('Plate cuirass')], [{ name: 'Athletics', attr: 'Vigor', level: 40 }]);
    assert.equal(compute(sh).ac, totalDR(sh));
    assert.equal(compute(sh).skills.find(s => s.name === 'Athletics').level, 30);
});

test('bows reload with the minor action, crossbows with the primary; slings and thrown weapons never', () => {
    setRules(CORE_RULES);
    const sh = sheet([item('Longbow'), item('Arrows'), item('Crossbow'), item('Bolts'), item('Sling'), item('Sling stones'), item('Javelin')]);
    const m = sheetMacros(sh).filter(x => x.name === 'reload');
    assert.ok(m.some(x => x.from === 'Longbow Shoot' && x.args[0] === 'minor'));
    assert.ok(m.some(x => x.from === 'Crossbow Shoot' && x.args[0] === 'primary'));
    assert.ok(!m.some(x => /Sling|Javelin/.test(x.from)));
    const acts = combatActions(sh);
    assert.deepEqual(acts.find(a => a.name === 'Longbow Shoot').ammo, [{ type: 'arrow', item: 'Arrows', per: 1, left: 20, choices: [{ item: 'Arrows', left: 20, mod: 0, dmg: 0 }] }]);
    assert.equal(acts.find(a => a.name === 'Crossbow Shoot').ammo[0].item, 'Bolts');
    // one attack per weapon: the kind of ammo is picked, not an attack per kind
    assert.ok(!acts.some(a => /bodkin/i.test(a.name)));
});

test('ammo types: a bow loads any carried arrow; the pick is kept; its effects and modifiers go on the shot only', () => {
    setRules(CORE_RULES);
    const fire = { ...item('Arrows'), name: 'Arrows of fire', qty: 3, effects: 'burn', blocks: [{ type: 'modifier', amount: 2, target: 'item:damage', when: 'equipped' }] };
    const sh = sheet([item('Longbow'), item('Arrows'), fire, item('Bolts')]);
    assert.deepEqual(ammoItemsOf(sh.equipment, 'arrow').map(x => x.name), ['Arrows', 'Arrows of fire']);
    assert.deepEqual(ammoTypesUsed(sh.equipment[0]), ['arrow']);
    // nothing picked yet: the first carried one
    let shot = combatActions(sh).find(a => a.name === 'Longbow Shoot');
    assert.equal(shot.ammo[0].item, 'Arrows');
    assert.deepEqual(shot.ammo[0].choices.map(c => c.item), ['Arrows', 'Arrows of fire']);
    const base = combatActions(sh).find(a => a.name === 'Longbow Shoot Damage').add;
    // pick the fire arrows: kept on the bow, their +2 damage on the shot, their effect sent with the choice
    setLoadedWith(sh.equipment[0], 'arrow', 'Arrows of fire');
    assert.deepEqual(sh.equipment[0].loadedWith, { arrow: 'Arrows of fire' });
    shot = combatActions(sh).find(a => a.name === 'Longbow Shoot');
    assert.equal(shot.ammo[0].item, 'Arrows of fire');
    assert.equal(shot.ammo[0].left, 3);
    assert.equal(combatActions(sh).find(a => a.name === 'Longbow Shoot Damage').add, base + 2);
    assert.deepEqual(shot.ammo[0].choices[1].macros.map(m => m.name), ['burn']);
    // never on the one carrying them: no character-wide macro, no modifier on other attacks
    assert.ok(!sheetMacros(sh).some(m => m.name === 'burn'));
    assert.equal(compute(sh).mods.length, 0);
    // a shot spends the loaded one
    spendUse(sh, 0, { type: 'attack', index: 0 });
    assert.equal(sh.equipment[2].qty, 2);
    // none carried: the attack is still sent, unloaded
    sh.equipment[1].qty = 0; sh.equipment[2].qty = 0;
    shot = combatActions(sh).find(a => a.name === 'Longbow Shoot');
    assert.deepEqual(shot.ammo, [{ type: 'arrow', item: '', per: 1, left: 0, choices: [] }]);
});

test('a shield is held in a hand, and its block has its uses and Fatigue', () => {
    setRules(CORE_RULES);
    const sh = sheet([item('Arming sword'), item('Buckler')]);
    assert.deepEqual(holdable(sh).map(x => x.name), ['Arming sword', 'Buckler']);
    assert.equal(heldOf({ ...sh, held: { primary: 'Arming sword', off: 'Buckler' } }).off, 'Buckler');
    assert.ok(sheetMacros(sh).some(x => x.name === 'block' && x.from === 'Buckler' && x.args.join(' ') === '2 1'));
});

test('consumables: an ability that spends the item\'s Uses', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    const sh = sheet([item('Healing potion'), item('Bandages'), item('Firepot')], [{ name: 'First Aid', attr: 'Acuity', level: 30 }]);
    const acts = combatActions(sh);
    const potion = acts.find(a => a.name === 'Drink healing potion (Healing potion)');
    assert.equal(potion.hits, 'auto');
    assert.deepEqual(potion.charges, { pool: 'Uses', left: 1, max: 1 });
    assert.equal(acts.find(a => a.name === 'Bandage (Bandages)').target, 30);
    assert.ok(sheetMacros(sh).some(x => x.name === 'heal' && x.args[0] === '2d6'));
});

test('either / or requirements: any one part is enough', () => {
    setRules(CORE_RULES);
    const req = 'skill: Bows >= 60 | skill: Crossbows >= 60';
    assert.deepEqual(parseRequires(req), [{ type: 'any', parts: [{ type: 'skill', name: 'Bows', min: 60 }, { type: 'skill', name: 'Crossbows', min: 60 }] }]);
    assert.equal(requiresText(parseRequires(`${req}; Vigor >= 3`)), `${req}; Vigor >= 3`);
    const bows = (n) => sheet([], [{ name: 'Bows', attr: 'Vigor', level: n }]);
    assert.equal(unmetRequires(bows(50), req).length, 1);
    assert.match(unmetRequires(bows(50), req)[0].reason, /one of/);
    assert.deepEqual(unmetRequires(bows(60), req), []);
    assert.deepEqual(unmetRequires(sheet([], [{ name: 'Crossbows', attr: 'Acuity', level: 65 }]), req), []);
    // with another requirement next to it, both must hold
    assert.equal(unmetRequires(bows(60), `${req}; Vigor >= 6`).length, 1);
});

test('Fast Reload: the fast-reload effect, needs Bows 60 or Crossbows 60', () => {
    const t = CORE_TRAITS.find(x => x.name === 'Fast Reload');
    assert.equal(t.effects, 'fast-reload');
    assert.equal(t.requires, 'Vigor >= 6; skill: Bows >= 60 | skill: Crossbows >= 60');
});
