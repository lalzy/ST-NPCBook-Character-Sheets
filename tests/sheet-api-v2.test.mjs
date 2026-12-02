// Sheet API v2 (Progression): prerequisites, the batch patch, and the API over a fake NPC Book.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, checkRequires, canTake, applyPatch } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { putLibraryEntry, resetLibraries, useLibraryScope } from '../src/library/store.js';

const POINT_RULES = {
    attributes: [{ key: 'ST', label: 'Strength' }, { key: 'IQ', label: 'IQ' }], attrBase: 10,
    secondary: [{ key: 'HP', label: 'Hit Points', base: 'ST', step: 1 }],
    skillCosts: [{ pts: 1, level: 0 }, { pts: 2, level: 1 }, { pts: 4, level: 2 }], skillCostEach: { pts: 4, level: 1 },
    skillDifficulties: [{ name: 'E', base: 0 }, { name: 'H', base: -2 }],
};
const base = () => ({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } });

test('requires: formulas, extra vars, has / has not, skill level', () => {
    setRules(CORE_RULES);
    const sh = { ...base(), skills: [{ name: 'Lore', attr: 'Mind', level: 30 }], traits: [{ name: 'Mage' }] };
    assert.deepEqual(checkRequires(sh, ''), { allowed: true });
    assert.equal(checkRequires(sh, 'Mind >= 5; trait: Mage').allowed, true);
    assert.equal(checkRequires(sh, 'Mind >= 6').allowed, false);
    assert.equal(checkRequires(sh, 'Level >= 3', { Level: 2 }).reason, 'Requires Level >= 3');
    assert.equal(checkRequires(sh, 'Level >= 3', { Level: 3 }).allowed, true);
    assert.equal(checkRequires(sh, 'skill: Lore >= 30').allowed, true);
    assert.equal(checkRequires(sh, 'skill: Lore >= 31').allowed, false);
    assert.equal(checkRequires(sh, 'not trait: Mage').allowed, false);
    assert.equal(checkRequires(sh, 'ability: Firebolt').allowed, false);
    assert.equal(checkRequires(sh, 'Nope >= 1').allowed, false);
    assert.equal(canTake(sh, 'traits', { name: 'Mage' }).allowed, false);
    assert.equal(canTake(sh, 'skills', { name: 'Lore' }).allowed, true);
});

test('applyPatch: attrs delta / set, sec steps, hpRolls, all-or-nothing', () => {
    setRules(CORE_RULES);
    const r = applyPatch(base(), { attrs: { Body: 1 }, sec: { Health: 2 }, hpRolls: [4] });
    assert.equal(r.ok, true);
    assert.equal(r.sheet.attrs.Body, 6);
    assert.equal(r.sheet.sec.Health, 2);
    assert.deepEqual(r.sheet.hpRolls, [4]);
    assert.equal(applyPatch(base(), { attrs: { Body: 9 }, mode: 'set' }).sheet.attrs.Body, 9);
    const bad = applyPatch(base(), { attrs: { Body: 1, XX: 1 } });
    assert.equal(bad.ok, false);
    assert.match(bad.error, /XX/);
});

test('applyPatch: traits / abilities from the library by name, rows, remove; unknown names refused', () => {
    setRules(CORE_RULES);
    const lib = { traits: [{ name: 'Mage', stats: 'Mind +1' }], abilities: [{ name: 'Firebolt', cost: 1, auto: true }] };
    const lookup = (k, n) => JSON.parse(JSON.stringify(lib[k]?.find(x => x.name.toLowerCase() === n.toLowerCase()) ?? null));
    const r = applyPatch({ ...base(), traits: [{ name: 'Old' }] }, { traits: { add: ['mage', { name: 'Brave' }], remove: ['old'] }, abilities: { add: ['Firebolt'] } }, lookup);
    assert.equal(r.ok, true);
    assert.deepEqual(r.sheet.traits.map(t => t.name), ['Mage', 'Brave']);
    assert.equal(compute(r.sheet).attrs.Mind, 6);
    assert.equal(r.sheet.abilities[0].auto, undefined);
    assert.equal(applyPatch(base(), { traits: { add: ['Ghost'] } }, lookup).ok, false);
    // adding one it has: kept once
    assert.equal(applyPatch(r.sheet, { traits: { add: ['Mage'] } }, lookup).sheet.traits.length, 2);
});

test('applyPatch: skills by level (typed levels) and by points (cost table)', () => {
    setRules(CORE_RULES);
    let r = applyPatch(base(), { skills: [{ name: 'Lore', attr: 'Mind', setLevel: 25 }] });
    assert.equal(r.sheet.skills[0].level, 25);
    r = applyPatch(r.sheet, { skills: [{ name: 'Lore', levelDelta: 5 }] });
    assert.equal(r.sheet.skills[0].level, 30);
    assert.equal(applyPatch(r.sheet, { skills: [{ name: 'Lore', pointsDelta: 1 }] }).ok, false);

    setRules(POINT_RULES);
    const sh = { enabled: true, attrs: { ST: 10, IQ: 12 } };
    r = applyPatch(sh, { skills: [{ name: 'Physics', attr: 'IQ', diff: 'H', levelDelta: 1 }] });
    assert.equal(r.sheet.skills[0].points, 1);
    assert.equal(compute(r.sheet).skills[0].level, 10); // IQ 12 - 2 + 0
    r = applyPatch(r.sheet, { skills: [{ name: 'Physics', levelDelta: 2 }] });
    assert.equal(r.sheet.skills[0].points, 4);
    r = applyPatch(r.sheet, { skills: [{ name: 'Physics', pointsDelta: 4 }] });
    assert.equal(compute(r.sheet).skills[0].level, 13);
});

// ── the API over a fake NPC Book ──
function fakeNpcBook(EXT_ID) {
    const store = { persona: { enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } }, user: null, inst: {}, tpl: { orc: { enabled: true, attrs: { Body: 7, Mind: 3, Personality: 3 } } } };
    const c = (o) => JSON.parse(JSON.stringify(o ?? null));
    return {
        store,
        registerExtension() {}, unregisterExtension() {},
        getPersonaData: () => store.persona,
        getInstance: (id) => (id === 'orc1' ? { id: 'orc1', instanceOf: 'orc', ext: store.inst.orc1 ? { [EXT_ID]: store.inst.orc1 } : {} } : null),
        getExtData(ref, ext, { scope }) {
            if (scope === 'user') return c(store.user ?? store.persona);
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

test('API v2: reads, applyChanges to chat copies, changed event', async () => {
    const events = [];
    globalThis.document = { addEventListener() {}, dispatchEvent: (e) => events.push(e) };
    globalThis.CustomEvent = class { constructor(type, o) { this.type = type; this.detail = o?.detail; } };
    globalThis.window = globalThis;
    const { EXT_ID } = await import('../src/core/constants.js');
    const reg = await import('../src/integrations/npcBook/register.js');
    const api = await import('../src/integrations/sheetApi.js');
    setRules(CORE_RULES);
    resetLibraries();
    useLibraryScope('builtin:core');
    putLibraryEntry('traits', { name: 'Tough', stats: 'Body +1', requires: 'Body >= 6' });
    const nb = fakeNpcBook(EXT_ID);
    reg.register(nb);

    assert.equal(api.SHEET_API_VERSION, 2);
    assert.equal(api.getSheet('user').attrs.Body, 5);
    assert.equal(api.getComputed('user').values.Health, 10);
    assert.deepEqual(api.getRules().attributes.map(a => a.key), ['Body', 'Mind', 'Personality']);
    assert.equal(api.getLibrary('traits')[0].name, 'Tough');
    assert.deepEqual(api.getLibrary('nope'), []);
    assert.equal(api.canAcquire('user', 'traits', 'Tough').allowed, false);

    // you: a chat copy is made, the persona stays
    let r = api.applyChanges('user', { attrs: { Body: 1 } });
    assert.equal(r.ok, true);
    assert.equal(r.computed.attrs.Body, 6);
    assert.equal(nb.store.user.attrs.Body, 6);
    assert.equal(nb.store.persona.attrs.Body, 5);
    assert.equal(api.getSheet('user').attrs.Body, 6);
    assert.equal(api.canAcquire('user', 'traits', 'Tough').allowed, true);
    assert.equal(api.addTrait('user', 'Tough').ok, true);
    assert.equal(api.getComputed('user').attrs.Body, 7);
    assert.deepEqual(events.at(-1).detail, { key: 'user', scope: 'user', source: 'api' });

    // an NPC using its card's sheet: the instance gets the copy, the card stays
    r = api.applyChanges('orc1', { attrs: { Mind: 1 } });
    assert.equal(r.ok, true);
    assert.equal(nb.store.inst.orc1.attrs.Mind, 4);
    assert.equal(nb.store.tpl.orc.attrs.Mind, 3);
    assert.equal(api.getSheet('orc1').attrs.Mind, 4);
    assert.equal(events.at(-1).detail.key, 'orc1');

    // failures change nothing
    const before = JSON.stringify(nb.store);
    assert.equal(api.applyChanges('user', { traits: { add: ['Ghost'] } }).ok, false);
    assert.equal(api.applyChanges('nobody', { attrs: { Body: 1 } }).ok, false);
    assert.equal(JSON.stringify(nb.store), before);
});

test('API writes from a chat never touch the persona: held, worn and charges go to the chat copy (swipe-safe)', async () => {
    const { EXT_ID } = await import('../src/core/constants.js');
    const reg = await import('../src/integrations/npcBook/register.js');
    const api = await import('../src/integrations/sheetApi.js');
    setRules(CORE_RULES);
    const nb = fakeNpcBook(EXT_ID);
    nb.store.persona.equipment = [{ name: 'Wand', qty: 1, blocks: [{ type: 'attack', name: 'Zap', damage: '1d6', use: 'ranged', charges: { max: 3, left: 3 } }] }];
    reg.register(nb);
    const persona = JSON.stringify(nb.store.persona);
    api.setHeld('user', { primary: 'Wand' });
    assert.equal(JSON.stringify(nb.store.persona), persona, 'setHeld left the persona alone');
    assert.ok(nb.store.user, 'setHeld wrote the chat copy');
    nb.store.user = null;
    api.setWorn('user', 'head', '');
    assert.equal(JSON.stringify(nb.store.persona), persona, 'setWorn left the persona alone');
    nb.store.user = null;
    const zap = (await import('../src/engine/index.js')).combatActions(api.getSheet('user')).find(a => a.item === 'Wand' && a.group === 'Attack');
    assert.ok(zap, "the wand has an attack");
    {
        assert.equal(api.setAttackCharges('user', 'Wand', zap.name, 1), true);
        assert.equal(JSON.stringify(nb.store.persona), persona, 'setAttackCharges left the persona alone');
        assert.equal(nb.store.user.equipment[0].blocks[0].charges.left, 1);
    }
});

test('Roll Dice source: reaction modifiers, one per group they apply to', async () => {
    const { modifiersFor } = await import('../src/integrations/rollDice/source.js');
    assert.deepEqual(modifiersFor({ reactions: [{ name: 'Attractive', groups: [{ who: 'everyone', mod: 2 }, { who: 'nobles', mod: -1 }] }, { name: '', groups: [{ who: 'x', mod: 1 }] }] }), [
        { group: 'Reaction modifiers', name: 'Attractive (everyone)', mod: 2, note: 'with everyone' },
        { group: 'Reaction modifiers', name: 'Attractive (nobles)', mod: -1, note: 'with nobles' },
    ]);
});
