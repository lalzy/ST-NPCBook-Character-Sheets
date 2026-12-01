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

test('magic: schools need Magic Capacity, spells need their school at the tier level; older stored copies are upgraded', async () => {
    setRules(CORE_RULES);
    resetLibraries();
    const { CORE_SKILLS, CORE_ABILITIES, MAGIC_TRAIT, SPELL_TIER_SKILL } = await import('../src/library/core.js');
    const fireMagic = CORE_SKILLS.find(s => s.name === 'Fire Magic');
    const fireball = CORE_ABILITIES.find(a => a.name === 'Fire Ward');
    const firebolt = CORE_ABILITIES.find(a => a.name === 'Firebolt');
    assert.equal(fireMagic.requires, `trait: ${MAGIC_TRAIT}`);
    assert.equal(fireball.requires, `skill: Fire Magic >= ${SPELL_TIER_SKILL.mid}`);
    const muggle = { enabled: true, attrs: { Body: 5, Mind: 6, Personality: 5 }, skills: [], traits: [], abilities: [] };
    assert.equal(canTake(muggle, 'skills', fireMagic).allowed, false);
    assert.equal(canTake(muggle, 'abilities', firebolt).allowed, false);
    const mage = { ...muggle, traits: [{ name: MAGIC_TRAIT }] };
    assert.equal(canTake(mage, 'skills', fireMagic).allowed, true);
    const low = { ...mage, skills: [{ name: 'Fire Magic', attr: 'Mind', level: 25 }] };
    assert.equal(canTake(low, 'abilities', firebolt).allowed, true);
    // 1.17: Fireball is a low spell (the Core fire-mage starts with Fire Magic 25 and Fireball)
    assert.equal(canTake(low, 'abilities', CORE_ABILITIES.find(a => a.name === 'Fireball')).allowed, true);
    assert.equal(canTake(low, 'abilities', fireball).allowed, false);
    assert.equal(canTake({ ...low, skills: [{ name: 'Fire Magic', attr: 'Mind', level: 45 }] }, 'abilities', fireball).allowed, true);
    // immaterial is a creature nature, never earned
    assert.equal(CORE_TRAITS.find(t => t.name === 'Immaterial').effects, 'immaterial');
    // an older stored Fireball (fx damage, no requires) is upgraded once, keeping the rest
    const store = await import('../src/library/store.js');
    store.useLibraryScope('builtin:core');
    store.putLibraryEntry('abilities', { name: 'Fireball', fx: 'damage', damage: '2d6', dmgType: 'fire', effects: 'blast 2; burn', range: 30 });
    store.seedCoreLibraries();
    const fb = store.library('abilities').find(a => a.name === 'Fireball');
    assert.deepEqual([fb.fx, fb.damage, fb.effects, fb.requires, fb.range], ['none', '', 'damage 2d6 damage-fire; blast 2; burn', 'skill: Fire Magic >= 20', 30]);
});

test('a new skill starts at 20 (Core), never with its attribute; the attribute only changes the roll', async () => {
    setRules(CORE_RULES);
    resetLibraries();
    const { skillBaseLevel, skillRollBonus, applyPatch } = await import('../src/engine/index.js');
    assert.equal(skillBaseLevel('Mind', { Body: 5, Mind: 8 }), 20);
    assert.deepEqual([skillRollBonus('Mind', { Mind: 8 }), skillRollBonus('Mind', { Mind: 3 }), skillRollBonus('Mind', { Mind: 5 })], [15, -10, 0]);
    const { addRow, startSkillAtBase } = await import('../src/ui/sheet/mutations.js');
    const data = { enabled: true, attrs: { Body: 5, Mind: 8, Personality: 5 }, skills: [], traits: [], abilities: [], equipment: [] };
    const perception = { name: 'Perception', attr: 'Mind', level: '', points: '' };
    data.skills.push(perception);
    startSkillAtBase(data, perception);
    assert.equal(perception.level, 20, 'Perception [Mind] 20, not 40');
    const sk = compute(data).skills[0];
    assert.deepEqual([sk.level, sk.bonus, sk.roll], [20, 15, 35]);
    const { rollablesFor } = await import('../src/integrations/rollDice/rollables.js');
    assert.equal(rollablesFor(data).find(r => r.name === 'Perception').target, 35);
    addRow(data, 'skills');
    assert.equal(data.skills[1].level, 20);
    const r = applyPatch({ ...data, skills: [] }, { skills: [{ name: 'Brawling', attr: 'Body', levelDelta: 5 }] });
    const sh = r.sheet || r;
    assert.equal((sh.skills || []).find(s => s.name === 'Brawling')?.level, 25);
    // requirements check the level, not the roll
    assert.equal(checkRequires(data, 'skill: Perception >= 30').allowed, false);
});

test('skill roll modifiers change the roll, not the stat; cards and the library button', async () => {
    setRules(CORE_RULES);
    resetLibraries();
    const { rollModsOf, combatActions } = await import('../src/engine/index.js');
    const { rollablesFor } = await import('../src/integrations/rollDice/rollables.js');
    const sh = { enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 }, traits: [], abilities: [], equipment: [],
        skills: [{ name: 'Brawling', attr: 'Body', level: 40, rollMods: 'Body +10; Athletics +5' }, { name: 'Athletics', attr: 'Body', level: 30 }] };
    assert.deepEqual(rollModsOf(sh), { body: 10, athletics: 5 });
    const r = rollablesFor(sh);
    assert.equal(r.find(x => x.name === 'Body').target, 5 + 10);
    assert.equal(r.find(x => x.name === 'Athletics').target, 35, 'Body 5: no attribute roll bonus');
    assert.equal(compute(sh).attrs.Body, 5, 'the attribute itself is unchanged');
    assert.equal(combatActions(sh).find(x => x.name === 'Athletics').target, 35);
    const { differsFromLibrary } = await import('../src/ui/sheet/cards.js');
    const store = await import('../src/library/store.js');
    const fb = { name: 'Fireball', kind: 'spell', effects: 'damage 2d6 damage-fire', fx: 'none' };
    assert.equal(differsFromLibrary('abilities', fb), true, 'not in the library');
    store.putLibraryEntry('abilities', fb);
    assert.equal(differsFromLibrary('abilities', { ...fb }), false, 'same as the library');
    assert.equal(differsFromLibrary('abilities', { ...fb, effects: 'damage 6d6 damage-fire' }), true, 'a signature Fireball');
    store.putLibraryEntry('skills', { name: 'Brawling', attr: 'Body', level: '' });
    assert.equal(differsFromLibrary('skills', { name: 'Brawling', attr: 'Body', level: 45 }), false, "a character's own level is not a difference");
});
