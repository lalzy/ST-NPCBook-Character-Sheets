// window.NPCBookSheet (integrations/sheetApi.js) over a fake NPC Book: the hand, inventory, worn, current and
// helper calls other extensions use, and that every write lands on this chat's copy (never the persona or the card).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, combatActions } from '../../src/engine/index.js';
import { putLibraryEntry } from '../../src/library/store.js';
import { resetLibraries, useLibraryScope } from '../setup-st.mjs';

const events = [];
globalThis.document = { addEventListener() {}, dispatchEvent: (e) => events.push(e) };
globalThis.CustomEvent = class { constructor(type, o) { this.type = type; this.detail = o?.detail; } };
globalThis.window = globalThis;
const { EXT_ID } = await import('../../src/core/constants.js');
const reg = await import('../../src/integrations/npcBook/register.js');
const api = await import('../../src/integrations/sheetApi.js');

// a small rules template of its own (no Core data): three attributes, Health (the health role), three armor slots, an unarmed attack
const RULES = {
    name: 'API test',
    attributes: [{ key: 'Body', label: 'Body' }, { key: 'Mind', label: 'Mind' }, { key: 'Personality', label: 'Personality' }],
    attrBase: 5,
    secondary: [{ key: 'Health', label: 'Health', base: '5 + Body', step: 1, roll: '' }],
    armorSlots: ['Head', 'Torso', 'Feet'],
    roles: { health: 'Health' },
    unarmedLevel: 'Body * 5',
    unarmedAttacks: [{ name: 'Unarmed', levelMod: 0, damage: '1d3 blunt' }],
};
const c = (o) => JSON.parse(JSON.stringify(o ?? null));
const kit = () => ([
    { name: 'Sword', qty: 1, blocks: [{ type: 'attack', use: 'melee', damage: '1d6' }] },
    { name: 'Greataxe', qty: 1, hands: 2, blocks: [{ type: 'attack', use: 'melee', damage: '2d6' }] },
    { name: 'Bow', qty: 1, hands: 2, blocks: [{ type: 'attack', use: 'ranged', damage: '1d8', ammo: 'arrow' }] },
    { name: 'Arrows', qty: 20 },
    { name: 'Wand', qty: 1, blocks: [{ type: 'charges', name: 'Charges', left: 5, max: 7 }, { type: 'charges', name: 'Bursts', left: 2, max: 2 }] },
    { name: 'Ring', qty: 1, blocks: [{ type: 'charges', name: 'Charges', left: '', max: '' }] },
    { name: 'Helm', qty: 1, equipped: false, blocks: [{ type: 'defense', kind: 'armor', value: 2, slots: 'head' }] },
]);
function fakeNpcBook() {
    const store = {
        persona: { enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 }, equipment: kit() },
        user: null, inst: {},
        tpl: { orc: { enabled: true, attrs: { Body: 7, Mind: 3, Personality: 3 }, equipment: kit() } },
    };
    return {
        store,
        registerExtension() {}, unregisterExtension() {},
        getPersonaData: () => store.persona,
        getInstance: (id) => (id === 'orc1' ? { id: 'orc1', instanceOf: 'orc', ext: store.inst.orc1 ? { [EXT_ID]: store.inst.orc1 } : {} } : null),
        getExtData(ref, ext, { scope }) {
            if (scope === 'user') return c(store.user);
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
function fresh() {
    setRules(RULES);
    resetLibraries();
    useLibraryScope('test:api');
    const nb = fakeNpcBook();
    reg.register(nb);
    events.length = 0;
    return nb;
}

test('unknown characters: reads give null, writes refuse', () => {
    fresh();
    assert.equal(api.getHeld('ghost'), null);
    assert.equal(api.getWorn('ghost'), null);
    assert.equal(api.getSheet('ghost'), null);
    assert.equal(api.setHeld('ghost', { primary: 'Sword' }), null);
    assert.equal(api.setCurrent('ghost', { Health: 1 }), null);
    assert.equal(api.setItemQty('ghost', 'Arrows', 1), false);
    assert.equal(api.setItemCharges('ghost', 'Wand', '', 1), false);
    assert.equal(api.setLoadedWith('ghost', 'Bow', 'arrow', 'Arrows'), false);
    assert.equal(api.setAttackCharges('ghost', 'Sword', 'Sword', 1), false);
    assert.deepEqual(api.applyChanges('ghost', {}), { ok: false, error: 'No sheet' });
    assert.equal(api.formCharacter('ghost', 'Human'), null);
    assert.equal(events.filter(e => e.type === 'npcbooksheet:changed').length, 0);
});

test('getHeld / setHeld: holdable items only, two-handed fills both hands, stored on the chat copy', () => {
    const nb = fresh();
    const h0 = api.getHeld('user');
    assert.deepEqual(h0.items.map(i => i.name), ['Sword', 'Greataxe', 'Bow']); // weapons and shields only
    assert.equal(h0.items.find(i => i.name === 'Greataxe').hands, 2);
    assert.equal(h0.primary, '');
    const h = api.setHeld('user', { primary: 'sword', off: 'Ring' }); // not holdable: dropped
    assert.equal(h.primary, 'Sword');
    assert.equal(h.off, '');
    assert.equal(nb.store.user.held.primary, 'Sword');
    assert.equal(nb.store.persona.held, undefined); // the persona stays
    assert.deepEqual(events.at(-1).detail, { key: 'user', scope: 'user', source: 'api' });
    const two = api.setHeld('user', { primary: 'Greataxe', off: 'Sword' });
    assert.deepEqual([two.primary, two.off, two.twoHanded], ['Greataxe', '', true]);
    // left out = unchanged
    assert.equal(api.setHeld('user', {}).primary, 'Greataxe');
});

test('setItemQty: by name (any case), floored at 0; unknown item refused', () => {
    const nb = fresh();
    assert.equal(api.setItemQty('orc1', 'arrows', 7.9), true);
    assert.equal(nb.store.inst.orc1.equipment.find(e => e.name === 'Arrows').qty, 7);
    assert.equal(nb.store.tpl.orc.equipment.find(e => e.name === 'Arrows').qty, 20); // the card stays
    assert.equal(api.setItemQty('orc1', 'Arrows', -3), true);
    assert.equal(nb.store.inst.orc1.equipment.find(e => e.name === 'Arrows').qty, 0); // kept at 0
    assert.equal(nb.store.inst.orc1.equipment.some(e => e.name === 'Arrows'), true);
    assert.equal(api.setItemQty('orc1', 'Bolts', 1), false);
    assert.deepEqual(events.at(-1).detail, { key: 'orc1', scope: 'instance', source: 'api' });
});

test('setItemCharges: first charges block by default, by block name, unlimited stays unlimited', () => {
    const nb = fresh();
    const wand = () => nb.store.user.equipment.find(e => e.name === 'Wand');
    assert.equal(api.setItemCharges('user', 'Wand', '', 3), true);
    assert.equal(wand().blocks[0].left, 3);
    assert.equal(api.setItemCharges('user', 'wand', 'bursts', 0), true);
    assert.equal(wand().blocks[1].left, 0);
    assert.equal(wand().blocks[0].left, 3);
    assert.equal(api.setItemCharges('user', 'Wand', 'Nope', 1), false); // a named block that isn't there
    assert.equal(api.setItemCharges('user', 'Wand', '', -2), true);
    assert.equal(wand().blocks[0].left, 0);
    assert.equal(api.setItemCharges('user', 'Ring', '', 1), false); // unlimited
    assert.equal(api.setItemCharges('user', 'Sword', '', 1), false); // no charges block
});

test('setLoadedWith: stores per ammo type; needs the item and a type; empty ammo clears it', () => {
    const nb = fresh();
    const bow = () => nb.store.user.equipment.find(e => e.name === 'Bow');
    assert.equal(api.setLoadedWith('user', 'bow', 'Arrow', 'Arrows'), true);
    assert.deepEqual(bow().loadedWith, { arrow: 'Arrows' });
    assert.equal(api.setLoadedWith('user', 'Bow', '', 'Arrows'), false);
    assert.equal(api.setLoadedWith('user', 'Crossbow', 'bolt', 'Bolts'), false);
    assert.equal(api.setLoadedWith('user', 'Bow', 'arrow', ''), true);
    assert.equal(bow().loadedWith, undefined);
});

test('getWorn / setWorn: the rules’ slots, a fitting item goes on, a wrong slot is ignored', () => {
    const nb = fresh();
    const w0 = api.getWorn('user');
    assert.deepEqual(w0.slots.map(s => s.key), ['head', 'torso', 'feet']);
    assert.equal(w0.worn.head, ''); // Helm is not equipped
    assert.equal(api.setWorn('user', 'head', 'Helm').head, 'Helm');
    assert.equal(nb.store.user.equipment.find(e => e.name === 'Helm').equipped, true);
    assert.equal(api.getWorn('user').worn.head, 'Helm');
    assert.equal(api.setWorn('user', 'feet', 'Helm').feet, ''); // doesn't fit
    assert.equal(api.setWorn('user', 'head', '').head, '');
});

test('setCurrent: values below max are kept (floored), unknown names and full values dropped', () => {
    const nb = fresh();
    const max = api.getComputed('user').values.Health;
    assert.deepEqual(api.setCurrent('user', { health: max - 2.5, Nope: 1 }), { Health: Math.floor(max - 2.5) });
    assert.deepEqual(nb.store.user.current, { Health: Math.floor(max - 2.5) });
    assert.deepEqual(api.setCurrent('user', { Health: max }), {}); // full again: nothing stored
    assert.equal(nb.store.user.current, undefined);
});

test('setAttackCharges: only an attack block with charges; floored at 0; the card stays', () => {
    const nb = fresh();
    assert.equal(api.setAttackCharges('user', 'Sword', 'Sword Attack', 1), false); // no charges on the attack
    nb.store.persona.equipment.push({ name: 'Staff', qty: 1, blocks: [{ type: 'attack', label: 'Blast', hits: 'auto', use: 'ranged', damage: '2d6', charges: { left: 3, max: 3 } }] });
    const name = combatActions(api.getSheet('user')).find(a => a.group === 'Attack' && a.item === 'Staff')?.name;
    assert.equal(name, 'Staff Blast');
    assert.equal(api.setAttackCharges('user', 'Staff', name, 1.7), true);
    assert.equal(nb.store.user.equipment.find(e => e.name === 'Staff').blocks[0].charges.left, 1);
    assert.equal(api.setAttackCharges('user', 'Staff', name, -1), true);
    assert.equal(nb.store.user.equipment.find(e => e.name === 'Staff').blocks[0].charges.left, 0);
    assert.equal(nb.store.persona.equipment.find(e => e.name === 'Staff').blocks[0].charges.left, 3);
    assert.equal(api.setAttackCharges('user', 'Sword', name, 1), false); // attack of another item
});

test('setAttr / setSkill / addAbility: thin wrappers over applyChanges', () => {
    const nb = fresh();
    putLibraryEntry('abilities', { name: 'Firebolt', cost: 1 });
    let r = api.setAttr('user', 'Mind', 8);
    assert.equal(r.ok, true);
    assert.equal(nb.store.user.attrs.Mind, 8);
    r = api.setSkill('user', { name: 'Lore', attr: 'Mind', setLevel: 20 });
    assert.equal(r.ok, true);
    assert.equal(r.sheet.skills.find(s => s.name === 'Lore').level, 20);
    assert.equal(api.addAbility('user', 'Firebolt').ok, true);
    assert.deepEqual(nb.store.user.abilities.map(a => a.name), ['Firebolt']);
    assert.equal(api.addAbility('user', 'Meteor').ok, false); // not in the library: all or nothing
    assert.deepEqual(nb.store.user.abilities.map(a => a.name), ['Firebolt']);
});

test('applyChanges refuses a sheet that is off', () => {
    const nb = fresh();
    nb.store.persona.enabled = false;
    assert.deepEqual(api.applyChanges('user', { attrs: { Body: 1 } }), { ok: false, error: 'The sheet is off' });
    assert.equal(api.getSheet('user'), null);
    assert.equal(api.getComputed('user'), null);
    assert.deepEqual(api.canAcquire('user', 'traits', 'Tough'), { allowed: false, reason: 'No sheet' });
});

test('getRequirements: blocks, earnable, unknown entry null', () => {
    fresh();
    putLibraryEntry('traits', { name: 'Tough', requires: 'Body >= 6; skill: Lore >= 10; trait: Brave' });
    putLibraryEntry('traits', { name: 'Born Noble', noEarn: true });
    const r = api.getRequirements('traits', 'tough');
    assert.equal(r.name, 'Tough');
    assert.equal(r.earnable, true);
    assert.deepEqual(r.requires.map(b => b.type), ['attr', 'skill', 'trait']);
    assert.equal(api.getRequirements('traits', 'Born Noble').earnable, false);
    // an ability set as not learnable (noEarn) is never given by a level-up: a trait or a race gives it
    assert.equal(api.getRequirements('abilities', { name: 'Raw', noEarn: true }).earnable, false);
    assert.equal(api.getRequirements('abilities', { name: 'Raw' }).earnable, true);
    assert.equal(api.getRequirements('traits', 'Nope'), null);
    assert.deepEqual(api.canAcquire('user', 'traits', 'Nope'), { allowed: false, reason: '"Nope" is not in the traits library' });
});

test('canAcquire with opts.patch: checked as if staged, nothing saved', () => {
    const nb = fresh();
    putLibraryEntry('traits', { name: 'Tough', requires: 'Body >= 6' });
    assert.equal(api.canAcquire('user', 'traits', 'Tough').allowed, false);
    assert.equal(api.canAcquire('user', 'traits', 'Tough', {}, { patch: { attrs: { Body: 1 } } }).allowed, true);
    assert.equal(nb.store.user, null); // nothing stored
    assert.equal(api.canAcquire('user', 'traits', 'Tough', {}, { patch: {} }).allowed, false);
});

test('skillLevelFor / skillPointsFor / skillBaseFor follow the active rules', () => {
    setRules({
        attributes: [{ key: 'IQ', label: 'IQ' }], attrBase: 10,
        skillCosts: [{ pts: 1, level: 0 }, { pts: 2, level: 1 }, { pts: 4, level: 2 }], skillCostEach: { pts: 4, level: 1 },
        skillDifficulties: [{ name: 'E', base: 0 }, { name: 'H', base: -2 }],
    });
    assert.equal(api.skillLevelFor('E', 4), 2);
    assert.equal(api.skillLevelFor('H', 4), 0);
    assert.equal(api.skillLevelFor('E', 0), null);
    assert.equal(api.skillLevelFor('E', 12), 4);
    assert.equal(api.skillPointsFor('E', 2), 4);
    assert.equal(api.skillPointsFor('H', 1), 8);
    assert.equal(api.skillPointsFor('E', 0), 1);
});

const TESTKIN = { name: 'Testkin', playable: true, effect: '', stats: 'Body +2', effects: '', traits: [], skills: [], abilities: [] };

test('raceSheet / creatureSheet: copies of a library race, null for an unknown race', () => {
    fresh();
    putLibraryEntry('races', TESTKIN);
    assert.equal(api.raceSheet('NoSuchRace'), null);
    assert.equal(api.creatureSheet({ race: 'NoSuchRace' }), null);
    const a = api.raceSheet('Testkin');
    assert.equal(a.enabled, true);
    assert.equal(a.race, 'Testkin');
    a.attrs.Body = 99; // a copy: the next one is untouched
    assert.notEqual(api.raceSheet('Testkin').attrs.Body, 99);
    const cr = api.creatureSheet({ race: 'Testkin' });
    assert.deepEqual(cr, api.raceSheet('Testkin'));
});

test('formCharacter: null without the race; keepOwn keeps its own rows and drops current; nothing written', () => {
    const nb = fresh();
    putLibraryEntry('races', TESTKIN);
    putLibraryEntry('traits', { name: 'Brave' });
    nb.store.persona.traits = [{ name: 'Brave' }];
    nb.store.persona.current = { Health: 1 };
    assert.equal(api.formCharacter('user', 'NoSuchRace'), null);
    assert.equal(api.formCharacter('user', 'NoSuchRace', { keepOwn: true }), null);
    const kept = api.formCharacter('user', 'Testkin', { keepOwn: true });
    const form = api.formCharacter('user', 'Testkin');
    assert.ok(kept && form);
    // both: the race's stats on the character's own attributes
    assert.equal(kept.race, 'Testkin');
    assert.equal(kept.attrs.Body, 7);
    assert.equal(form.attrs.Body, 7);
    // keepOwn keeps its items (Sword attack), current dropped; a plain form has none of its own rows (unarmed only)
    assert.ok(kept.combat.some(a => a.name === 'Sword Attack'));
    assert.equal(kept.current, null);
    assert.deepEqual(form.combat.filter(a => a.group === 'Attack').map(a => a.name), ['Unarmed']);
    assert.equal(nb.store.user, null);
    assert.equal(events.filter(e => e.type === 'npcbooksheet:changed').length, 0);
    assert.equal(nb.store.persona.race, undefined);
});
