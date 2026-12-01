// 1.12: requirement blocks (skills, traits, abilities), non-earnable traits, rule-defined ability kinds and restore
// types, the [+] ability editor, and the Inventory tab's helpers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, rules, abilityKinds, parseRequires, requiresText, checkRequires, canTake, restoreTypes, restoreFx, restoreOf, computeAbilities, compute } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { CORE_TRAITS } from '../src/library/core.js';
import { resetLibraries, putLibraryEntry } from '../src/library/store.js';

const base = () => ({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } });

test('requirements: blocks to text and back, several of each', () => {
    setRules(CORE_RULES);
    const text = 'Body >= 3; skill: Climbing >= 40; skill: Juggling >= 30';
    const parts = parseRequires(text);
    assert.deepEqual(parts, [{ type: 'attr', key: 'Body', min: 3 }, { type: 'skill', name: 'Climbing', min: 40 }, { type: 'skill', name: 'Juggling', min: 30 }]);
    assert.equal(requiresText(parts), text);
    assert.deepEqual(parseRequires('trait: Mage; ability: Firebolt; skill: Lore'), [{ type: 'trait', name: 'Mage' }, { type: 'ability', name: 'Firebolt' }, { type: 'skill', name: 'Lore', min: null }]);
    // a label reads as its key; anything else is kept as written
    assert.deepEqual(parseRequires('Max Fatigue >= 12')[0], { type: 'attr', key: 'Fatigue', min: 12 });
    assert.deepEqual(parseRequires('Level >= 3; not trait: Undead'), [{ type: 'other', text: 'Level >= 3' }, { type: 'other', text: 'not trait: Undead' }]);
    assert.equal(requiresText(parseRequires('Level >= 3; Mind >= 4')), 'Level >= 3; Mind >= 4');
});

test('Expert Climber: every requirement must be met', () => {
    setRules(CORE_RULES);
    const entry = { name: 'Expert Climber', requires: 'Body >= 3; skill: Climbing >= 40; skill: Juggling >= 30' };
    const sh = { ...base(), skills: [{ name: 'Climbing', attr: 'Body', level: 45 }, { name: 'Juggling', attr: 'Body', level: 20 }] };
    assert.equal(canTake(sh, 'traits', entry).allowed, false);
    sh.skills[1].level = 30;
    assert.equal(canTake(sh, 'traits', entry).allowed, true);
    sh.attrs.Body = 2;
    assert.equal(checkRequires(sh, entry.requires).allowed, false);
});

test('a non-earnable trait is never offered by canAcquire', () => {
    setRules(CORE_RULES);
    assert.match(canTake(base(), 'traits', { name: 'Undead', noEarn: true }).reason, /non-earnable/);
    assert.equal(canTake(base(), 'traits', { name: 'Tough' }).allowed, true);
    for (const n of ['Undead', 'Construct', 'Summoned', 'Short-lived']) assert.equal(CORE_TRAITS.find(t => t.name === n).noEarn, true, n);
});

test('ability kinds and restore types come from the rules', () => {
    setRules(CORE_RULES);
    assert.deepEqual(abilityKinds(), ['spell', 'prayer', 'power', 'innate']);
    assert.deepEqual(restoreTypes(), ['Health', 'Fatigue']);
    assert.equal(restoreFx('Health'), 'heal');
    assert.equal(restoreFx('fatigue'), 'fp');
    setRules({ ...CORE_RULES, restoreTypes: [], resources: [{ name: 'Fatigue', max: 'Fatigue' }, { name: 'Mana', max: '10' }] });
    assert.deepEqual(restoreTypes(), ['Health', 'Fatigue', 'Mana']);
    assert.equal(restoreFx('Mana'), 'none');
    setRules({ abilityKinds: [' spell ', 'Spell', '', 'prayer'] });
    assert.deepEqual(rules().abilityKinds, ['spell', 'prayer']);
});

test('restore abilities: the type rides along; other types are narrated', () => {
    setRules({ ...CORE_RULES, resources: [{ name: 'Fatigue', max: 'Fatigue' }, { name: 'Mana', max: '10' }], restoreTypes: ['Health', 'Fatigue', 'Mana'] });
    const [heal, mana] = computeAbilities([
        { name: 'Mend', fx: 'heal', restore: 'Health', damage: '1d6' },
        { name: 'Focus', fx: 'none', restore: 'Mana', damage: '2' },
    ], [], { Body: 5, Mind: 5, Personality: 5 }, null, null);
    assert.equal(heal.fxText, 'heal 1d6 Health');
    assert.equal(mana.fxText, 'restore 2 Mana');
    assert.equal(restoreOf({ fx: 'fp' }), 'Fatigue');
});

test('the Wish example: name, kind, cast time, success roll, DC, story note', () => {
    setRules(CORE_RULES);
    const wish = { name: 'Wish', kind: 'spell', castTime: 1, skill: 'Mind', dc: '25', fx: 'none', use: '', effect: 'The caster summons a genie and asks it to do what they say.' };
    const [a] = compute({ ...base(), abilities: [wish] }).abilities;
    assert.equal(a.fx, 'none');
    assert.equal(a.dc, 25);
    assert.equal(a.level, 5); // rolled against Mind
});

test('the editor shows only the blocks an ability has', async () => {
    setRules(CORE_RULES);
    resetLibraries();
    globalThis.$ = undefined;
    const { abilityEditor, doesOf, setDoes } = await import('../src/ui/sheet/abilityEditor.js');
    const bind = (f) => `class="text_pole gs-f" data-list="abilities" data-field="${f}"`;
    const wish = { name: 'Wish', kind: 'spell', castTime: 1, skill: 'Mind', dc: '25', fx: 'none', use: '', effect: 'genie' };
    const html = abilityEditor(wish, bind, { mode: 'row', i: 0, level: '25', buttons: '', pools: [['Fatigue', 'Fatigue']], data: { skills: [], abilities: [wish] }, list: 'abilities' });
    for (const k of ['success', 'dc', 'notes']) assert.match(html, new RegExp(`gs-ab-${k}"`), k);
    for (const k of ['cost', 'does', 'damage', 'target', 'delivery', 'resist', 'hits', 'save', 'effects']) assert.doesNotMatch(html, new RegExp(`gs-ab-${k}"`), k);
    assert.match(html, /<option value="spell" selected>spell<\/option>/);
    assert.match(html, /\+ Required attribute/);
    // Effects bring their blocks: heal brings a success roll and a target
    globalThis.window = globalThis.window || {};
    const { CORE_EFFECTS } = await import('../../NPC-Book-Combat/src/core/core.js').catch(() => ({}));
    const prev = window.CombatMode;
    window.CombatMode = { effects: { list: () => (CORE_EFFECTS || []).map(e => ({ ...e })), has: (n) => (CORE_EFFECTS || []).some(e => e.name === n) } };
    const heal = { name: 'Heal', fx: 'none', effects: 'heal 2d6' };
    const hh = abilityEditor(heal, bind, { mode: 'row', i: 0, level: '', pools: [], data: { skills: [] } });
    assert.match(hh, /gs-fxname/);
    if (CORE_EFFECTS) { assert.match(hh, /gs-ab-success"/); assert.match(hh, /gs-ab-target"/); }
    // older abilities: Does (older) block with a convert button
    const old = { name: 'Bolt', use: 'ranged', damage: '1d6', fx: 'damage' };
    assert.equal(doesOf(old), 'damage');
    assert.match(abilityEditor(old, bind, { mode: 'row', i: 0, level: '', pools: [], data: { skills: [] } }), /gs-ab-does"/);
    window.CombatMode = prev;
});

test('requirement blocks list the rules\' attributes and the library', async () => {
    setRules(CORE_RULES);
    resetLibraries();
    putLibraryEntry('skills', { name: 'Climbing', attr: 'Body' });
    putLibraryEntry('skills', { name: 'Juggling', attr: 'Body' });
    const { reqBlocks, reqChoices } = await import('../src/ui/sheet/requirements.js');
    const t = { name: 'Expert Climber', requires: 'Body >= 3; skill: Climbing >= 40; skill: Juggling >= 30' };
    const html = reqBlocks({ skills: [], traits: [t] }, 'traits', t);
    assert.equal((html.match(/gs-rb-req/g) || []).length, 3);
    assert.ok(reqChoices({}, 'attr').includes('Mind'));
    assert.deepEqual(reqChoices({ skills: [{ name: 'Lore' }] }, 'skill', 'Lore'), ['Climbing', 'Juggling']);
});

test('inventory tab: category filter and sort orders', async () => {
    setRules(CORE_RULES);
    const { shownItems, itemCategories } = await import('../src/ui/sheet/inventoryTab.js');
    const sh = { equipment: [{ name: 'Rope', category: 'tool', weight: 2, value: 1 }, { name: 'Axe', category: 'weapon', weight: 4, value: 10 }, { name: 'Bread', category: 'supplies', weight: 1, value: 0 }] };
    assert.deepEqual(itemCategories(sh), ['supplies', 'tool', 'weapon']);
    assert.deepEqual(shownItems(sh, '', 'name').map(x => x.e.name), ['Axe', 'Bread', 'Rope']);
    assert.deepEqual(shownItems(sh, '', 'weight').map(x => x.e.name), ['Axe', 'Rope', 'Bread']);
    assert.deepEqual(shownItems(sh, 'tool', 'name').map(x => x.e.name), ['Rope']);
    assert.deepEqual(shownItems(sh, '', 'value').map(x => x.i), [1, 0, 2]);
});
