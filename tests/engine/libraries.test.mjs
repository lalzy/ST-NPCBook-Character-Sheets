// Items and abilities libraries, best name matches, LLM items (bows, ammo), and effects picked from Combat Mode's library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, combatActions, sheetFromLLM, findItem, ammoOf } from '../../src/engine/index.js';
import { bestMatch } from '../../src/library/match.js';
import { library, putLibraryEntry, importLibrary, exportLibrary, setLibrary, setAutoAddItems } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';
import { libraryEffectsOnly, splitEffect } from '../../src/integrations/combat.js';

setRules({ attributes: [{ key: 'Dex', label: 'Dexterity' }], attrBase: 10, roles: { defaultAttr: 'Dex' }, defenses: [{ key: 'dodge', label: 'Dodge', formula: '8' }, { key: 'parry', label: 'Parry', from: 'weapon', formula: 'floor(skill / 2) + 3' }, { key: 'block', label: 'Block', from: 'shield', formula: 'floor(skill / 2) + 3' }], unskilled: 'Dex - 5' });
const names = (list) => list.map(x => x.name);

test('best match: the most specific library name inside the AI name wins', () => {
    const lib = [{ name: 'Sword' }, { name: 'Shortsword' }, { name: 'Bastard' }, { name: 'Bastard sword' }];
    assert.equal(bestMatch('shortsword +1 of the bastard', lib).entry.name, 'Shortsword');
    assert.equal(bestMatch('Bastard sword of kings', lib).entry.name, 'Bastard sword');
    assert.equal(bestMatch('Long bow', [{ name: 'Longbow' }]).entry.name, 'Longbow', 'joined words');
    assert.equal(bestMatch('Arrow', [{ name: 'Arrows' }]).entry.name, 'Arrows', 'plurals');
    assert.equal(bestMatch('Shortbow', [{ name: 'Bow' }]), null, 'whole words only');
    assert.equal(bestMatch('Sword', lib).exact, true);
});

test('library store: add, replace or keep by name, import and export', () => {
    resetLibraries();
    assert.equal(putLibraryEntry('items', { name: 'Shortsword', blocks: [{ type: 'attack', damage: '1d6', use: 'melee' }], equipped: false }), 'added');
    assert.equal(library('items')[0].equipped, undefined, 'no per-character state');
    assert.equal(putLibraryEntry('items', { name: 'shortsword', blocks: [] }, { replace: false }), 'kept');
    const r = importLibrary('items', { items: [{ name: 'Shortsword', category: 'weapon' }, { name: 'Arrows', qty: 20 }, { name: '' }] });
    assert.deepEqual(r, { added: 1, replaced: 1, kept: 0 });
    assert.deepEqual(names(exportLibrary('items').items), ['Shortsword', 'Arrows']);
    setLibrary('abilities', [{ name: 'Fireball' }, { name: 'fireball' }, { name: '' }]);
    assert.deepEqual(names(library('abilities')), ['Fireball']);
});

test('an AI bow: ranged with its range, ammo linked; a library match keeps the AI name and takes the library blocks', () => {
    resetLibraries();
    setAutoAddItems(false);
    let sh = sheetFromLLM({ Dex: 12, equipment: [
        { name: 'Shortbow', category: 'weapon', use: 'ranged', damage: '1d6', range: 80, ammo: 'Arrows', hands: 2, held: 'primary' },
        { name: 'Arrows', category: 'ammo', qty: 20 },
        { name: 'Sling', category: 'ranged weapon', damage: '1d4' },
    ] });
    let acts = combatActions(sh);
    const bow = acts.find(a => a.name === 'Shortbow Attack');
    assert.equal(bow.ranged, true);
    assert.equal(bow.range, 80);
    assert.deepEqual(bow.ammo, [{ item: 'Arrows', per: 1, left: 20 }]);
    assert.equal(acts.find(a => a.name === 'Sling Attack').ranged, true, 'a ranged category without "use"');
    assert.ok(!acts.some(a => a.name === 'Parry (Shortbow)'), 'a bow gives no parry');

    putLibraryEntry('items', { name: 'Shortsword', category: 'weapon', blocks: [{ type: 'attack', roll: 'skill', damage: '1d6+1', use: 'melee', range: 0, hits: 'roll' }] });
    sh = sheetFromLLM({ equipment: [{ name: 'Shortsword +1 of the bastard', damage: '9d9', held: 'primary' }] });
    assert.equal(sh.equipment[0].name, 'Shortsword +1 of the bastard');
    assert.equal(sh.equipment[0].blocks[0].damage, '1d6+1', 'the library item, not the AI numbers');
    assert.equal(sh.held.primary, 'Shortsword +1 of the bastard');
});

test('new AI items go into the items library when that is on; abilities match the abilities library', () => {
    resetLibraries();
    setAutoAddItems(true);
    putLibraryEntry('abilities', { name: 'Fireball', kind: 'spell', use: 'ranged', damage: '3d6', range: 30, cost: 3 });
    const sh = sheetFromLLM({ equipment: [{ name: 'Crossbow', category: 'weapon', use: 'ranged', damage: '1d8', range: 100 }, { name: 'Pebble' }], abilities: [{ name: 'Fireball', damage: '1d2' }] });
    assert.deepEqual(names(library('items')), ['Crossbow'], 'an item with blocks or a category');
    assert.equal(library('items')[0].auto, true);
    assert.equal(sh.abilities[0].damage, '3d6');
    assert.equal(sh.abilities[0].range, 30);
});

test('ammo is found by a loose name: plurals, or a name that holds its words', () => {
    const eq = [{ name: 'Bundle of arrows', qty: 12 }];
    assert.equal(findItem(eq, 'Arrows').name, 'Bundle of arrows');
    assert.equal(findItem([{ name: 'Arrow', qty: 3 }], 'arrows').name, 'Arrow');
    assert.equal(findItem(eq, 'Bolts'), null);
    const bow = { name: 'Bow', blocks: [{ type: 'consumes', item: 'Arrows', per: 1 }] };
    assert.deepEqual(ammoOf([...eq, bow], bow), [{ item: 'Arrows', per: 1, left: 12 }]);
});

test('effects: with Combat Mode only names in its effects library are kept; without it, free text', () => {
    assert.deepEqual(libraryEffectsOnly('haste; whatever 2'), { kept: 'haste; whatever 2', dropped: [] });
    globalThis.window = { CombatMode: { effects: { version: 2, list: () => [{ name: 'haste', text: '', params: [], aliases: [] }], has: (n) => n === 'haste' } } };
    try {
        assert.deepEqual(libraryEffectsOnly('haste; whatever 2'), { kept: 'haste', dropped: ['whatever 2'] });
        const sh = sheetFromLLM({ traits: [{ name: 'Quick', effects: ['haste', 'flying'] }] });
        assert.equal(sh.traits[0].effects, 'haste');
        assert.deepEqual(splitEffect('resist cold'), { name: 'resist', rest: 'cold' });
    } finally { delete globalThis.window; }
});
