// 1.17: new-game mode (the rules' starting budget and exchanges) and prerequisites checked when picking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, rules, normalizeRules, checkCreation, creationNeeds, creationAllows, unmetRequires, trade } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_SKILLS, CORE_ABILITIES } from '../../src/library/core.js';

const sk = (name, attr, level) => ({ name, attr, level });
const sheet = (o = {}) => ({ enabled: true, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [], traits: [], abilities: [], reactions: [], ...o });

const soldier = () => sheet({
    attrs: { Vigor: 7, Acuity: 4, Guile: 4 },
    skills: [sk('Blades', 'Vigor', 19), sk('First Aid', 'Acuity', 19)],
    traits: [{ name: 'Alert' }, { name: 'Combat Reflexes' }],
});
const fireMage = () => sheet({
    attrs: { Vigor: 4, Acuity: 6, Guile: 4 },
    skills: [sk('Fire Magic', 'Acuity', 20), sk('Lore', 'Acuity', 18)],
    traits: [{ name: 'Magic Capacity' }],
    abilities: [{ name: 'Firebolt', kind: 'spell' }],
});

test('Core rules: a level-1 character starts with Vigor/Acuity/Guile 5, 30 skill points, 2 traits, 0 abilities', () => {
    setRules(CORE_RULES);
    const c = rules().creation;
    assert.equal(rules().attrBase, 5);
    assert.deepEqual(c.pools.map(p => [p.key, p.start]), [['attributes', 0], ['skills', 30], ['traits', 2], ['abilities', 0]]);
    assert.equal(c.newSkillCost, 1);
    assert.equal(c.skillStep, 1);
    assert.equal(c.reactionStep, 10);
    assert.equal(rules().skillBase, '5');
    // the exchange table (N/A rows left out)
    const ex = Object.fromEntries(c.exchanges.map(x => [`${x.from}>${x.to}`, `${x.cost}:${x.gain}`]));
    assert.deepEqual(ex, {
        'attributes>skills': '1:5', 'attributes>traits': '2:1', 'attributes>abilities': '2:1',
        'skills>attributes': '5:1', 'skills>abilities': '10:1',
        'traits>attributes': '1:2', 'traits>abilities': '1:1',
        'abilities>skills': '1:10', 'abilities>attributes': '1:2', 'abilities>traits': '1:1',
    });
    assert.equal(c.exchanges.some(x => x.from === 'skills' && x.to === 'traits'), false, 'skill points → trait is N/A');
    // reaction modifiers: 5 skill points each way, not part of the exchanges (Svein, batch 11); at most 2 negative ones
    assert.deepEqual(c.reactionCost, { pool: 'skills', cost: 5, gain: 5 });
    assert.equal(c.maxNegativeReactions, 2);
    assert.equal(c.exchanges.some(x => x.from === 'reaction' || x.to === 'reaction'), false);
});

test('exchanges are arbitrage-free: every cycle of two exchanges and ability → attribute → skill agree', () => {
    setRules(CORE_RULES);
    const ex = Object.fromEntries(rules().creation.exchanges.map(x => [`${x.from}>${x.to}`, x.gain / x.cost]));
    for (const [id, rate] of Object.entries(ex)) {
        const [a, b] = id.split('>');
        if (ex[`${b}>${a}`]) assert.equal(rate * ex[`${b}>${a}`], 1, `${id} and back`);
    }
    assert.equal(ex['abilities>skills'], ex['abilities>attributes'] * ex['attributes>skills']);
    assert.equal(ex['traits>attributes'] * ex['attributes>skills'], ex['traits>abilities'] * ex['abilities>skills']);
});

test('what a sheet spends: new skill 1 point at 5, +1 per level; attributes above 5; positive traits less negatives; abilities; reaction in +10 steps', () => {
    setRules(CORE_RULES);
    assert.deepEqual(creationNeeds(soldier()), { attributes: 0, skills: 30, traits: 2, abilities: 0, reaction: 0 });
    assert.deepEqual(creationNeeds(fireMage()), { attributes: -1, skills: 30, traits: 1, abilities: 1, reaction: 0 });
    assert.equal(creationNeeds(sheet({ skills: [sk('Blades', 'Vigor', 50)] })).skills, 46);
    assert.equal(creationNeeds(sheet({ skills: [sk('Blades', 'Vigor', 6)] })).skills, 2);
    assert.equal(creationNeeds(sheet({ skills: [sk('Blades', 'Vigor', 19), sk('First Aid', 'Acuity', 19)] })).skills, 30, 'Blades 19 + First Aid 19 = 30 skill points');
    assert.equal(creationNeeds(sheet({ traits: [{ name: 'Frail', kind: 'negative' }, { name: 'Tough' }] })).traits, 0, 'a negative trait pays for a positive one (Core: negativeTraitGain 1)');
    // Core: a reaction modifier is paid in skill points, per modifier (however big): positive 5, negative 5 back
    assert.deepEqual(creationNeeds(sheet({ reactions: [{ name: 'Charming', groups: [{ who: 'everyone', mod: 10 }, { who: 'attracted', mod: 10 }] }] })), { attributes: 0, skills: 5, traits: 0, abilities: 0, reaction: 0 });
    assert.equal(creationNeeds(sheet({ reactions: [{ name: 'Scarred', groups: [{ who: 'everyone', mod: -10 }] }] })).skills, -5);
    // without reactionCost (other rule-sets): the reaction pool in steps of reactionStep, as before
    const cr = { ...rules().creation, reactionCost: null };
    assert.equal(creationNeeds(sheet({ reactions: [{ name: 'Charming', groups: [{ who: 'everyone', mod: 10 }, { who: 'attracted', mod: 10 }] }] }), cr).reaction, 2);
    assert.equal(creationNeeds(sheet({ reactions: [{ name: 'Scarred', groups: [{ who: 'everyone', mod: -10 }] }] }), cr).reaction, -1);
});

test('strict: every pool on its own; the soldier and the fire-mage fit once their exchanges are made', () => {
    setRules(CORE_RULES);
    const s = soldier();
    let r = checkCreation(s);
    assert.equal(r.fits, true, r.reason);
    assert.deepEqual([r.left.attributes, r.left.skills], [0, 0], 'Vigor 7 / Acuity 4 / Guile 4, Blades 19 + First Aid 19: nothing left');
    s.attrs.Vigor = 8;
    r = checkCreation(s);
    assert.equal(r.fits, false, 'Vigor 8 needs an attribute point: no exchange is made on its own');
    assert.match(r.reason, /Attribute points -1/);
    const m = fireMage();
    assert.equal(checkCreation(m).fits, false, 'Firebolt needs an ability pick');
    assert.equal(trade(m, 'traits>abilities', 1).ok, true);
    r = checkCreation(m);
    assert.equal(r.fits, true, r.reason);
    assert.deepEqual([r.left.attributes, r.left.traits, r.left.abilities], [1, 0, 0], 'lowering two and raising one: 1 attribute point available');
});

test('strict: 0 attribute points = no raise; lowering one gives a point to spend; 30 skill points = 30', () => {
    setRules(CORE_RULES);
    const fresh = sheet();
    assert.equal(creationAllows(fresh, sheet({ attrs: { Vigor: 6, Acuity: 5, Guile: 5 } })).allowed, false, 'no attribute points');
    const lowered = sheet({ attrs: { Vigor: 5, Acuity: 5, Guile: 4 } });
    assert.equal(checkCreation(lowered).left.attributes, 1, 'shows 1/0: one point gained');
    assert.equal(creationAllows(lowered, sheet({ attrs: { Vigor: 6, Acuity: 5, Guile: 4 } })).allowed, true);
    const twelve = sheet({ skills: [sk('Blades', 'Vigor', 30), sk('Lore', 'Acuity', 8)] }); // 26 + 4
    assert.equal(checkCreation(twelve).fits, true);
    assert.equal(checkCreation(twelve).left.skills, 0);
    const thirteen = sheet({ skills: [sk('Blades', 'Vigor', 30), sk('Lore', 'Acuity', 9)] });
    assert.equal(creationAllows(twelve, thirteen).allowed, false, 'unused traits are not turned into skill points by themselves');
    assert.match(creationAllows(twelve, thirteen).reason, /Skill points -1/);
    assert.equal(checkCreation(sheet({ traits: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] })).fits, false, 'a third trait needs an exchange');
    // Core: a positive reaction modifier costs 5 skill points, a negative one gives 5; at most 2 negative ones
    const R = (name, mod) => ({ name, groups: [{ who: 'everyone', mod }] });
    assert.equal(checkCreation(sheet({ reactions: [R('Scarred', -10)] })).left.skills, 35);
    assert.equal(checkCreation(sheet({ reactions: [R('Hated', -50)] })).left.skills, 35, 'per modifier, however low');
    assert.equal(checkCreation(sheet({ reactions: [R('Charming', 10)] })).left.skills, 25);
    const two = sheet({ reactions: [R('Scarred', -10), R('Ugly', -10)] });
    assert.equal(checkCreation(two).fits, true);
    const three = sheet({ reactions: [R('Scarred', -10), R('Ugly', -10), R('Smelly', -5)] });
    assert.equal(checkCreation(three).fits, false, 'no third negative reaction modifier');
    assert.match(checkCreation(three).reason, /At most 2 negative reaction modifiers/);
    assert.equal(creationAllows(two, three).allowed, false);
});

test('no attribute maximum: Vigor 13 / Acuity 1 / Guile 1 is a legal level-1 character', () => {
    setRules(CORE_RULES);
    assert.equal(checkCreation(sheet({ attrs: { Vigor: 13, Acuity: 1, Guile: 1 } })).fits, true);
});

test('exchanges: made from what is available, undone only while their points are unspent', () => {
    setRules(CORE_RULES);
    const s = sheet();
    assert.match(trade(s, 'attributes>skills', 1).reason, /Needs 1 Attribute points: 0 available/);
    s.attrs.Acuity = 4;
    assert.equal(trade(s, 'attributes>skills', 1).ok, true);
    assert.equal(checkCreation(s).left.skills, 35);
    s.skills = [sk('Blades', 'Vigor', 36)]; // 1 + 31 = 32 points
    assert.equal(checkCreation(s).fits, true);
    assert.match(trade(s, 'attributes>skills', -1).reason, /only 3 available/);
    s.skills = [];
    assert.equal(trade(s, 'attributes>skills', -1).ok, true);
    assert.equal(s.creationTrades['attributes>skills'], undefined);
    assert.equal(trade(s, 'skills>traits', 1).ok, false, 'skill points → trait is N/A');
    assert.equal(rules().creation.lockSecondary, true, 'Core: secondary stats come from the attributes');
});

test('a character over the budget (after level-ups) can still lower things, not raise', () => {
    setRules(CORE_RULES);
    const leveled = sheet({ skills: [sk('Blades', 'Vigor', 99), sk('Lore', 'Acuity', 99)] });
    assert.equal(creationAllows(leveled, { ...leveled, skills: [sk('Blades', 'Vigor', 99)] }).allowed, true);
    assert.equal(creationAllows(leveled, { ...leveled, skills: [...leveled.skills, sk('Bows', 'Vigor', 20)] }).allowed, false);
});

test('rules without a creation budget: nothing to check; a template can set its own', () => {
    setRules({ attributes: [{ key: 'ST' }], attrBase: 10 });
    assert.equal(rules().creation, null);
    assert.deepEqual(checkCreation({ attrs: { ST: 18 } }), { budget: false, fits: true, pools: [] });
    assert.equal(creationAllows({}, { attrs: { ST: 18 } }).allowed, true);
    const r = normalizeRules({ creation: { pools: [{ key: 'attributes', start: 10 }, { key: 'nope', start: 3 }, { key: 'attributes', start: 1 }], exchanges: [{ from: 'attributes', to: 'nope', cost: 1, gain: 1 }, { from: 'attributes', to: 'attributes', cost: 1, gain: 1 }] } });
    assert.deepEqual(r.creation.pools, [{ key: 'attributes', label: 'Attribute points', start: 10 }]);
    assert.deepEqual(r.creation.exchanges, []);
    setRules({ attributes: [{ key: 'ST' }], attrBase: 10, creation: r.creation });
    assert.equal(checkCreation({ attrs: { ST: 20 } }).fits, true);
    assert.equal(r.creation.lockSecondary, false);
    assert.equal(checkCreation({ attrs: { ST: 21 } }).fits, false);
    assert.equal(checkCreation({ attrs: { ST: 10 }, traits: [{ name: 'Tough' }] }).fits, false, 'a pool the rules leave out allows nothing');
    setRules(CORE_RULES);
});

test('prerequisites: Fire Magic without Magic Capacity says what is missing', () => {
    setRules(CORE_RULES);
    const fire = CORE_SKILLS.find(s => s.name === 'Fire Magic');
    const miss = unmetRequires(sheet(), fire.requires);
    assert.deepEqual(miss.map(m => m.need), ['the trait Magic Capacity']);
    assert.deepEqual(unmetRequires(sheet({ traits: [{ name: 'Magic Capacity' }] }), fire.requires), []);
    const ward = CORE_ABILITIES.find(a => a.name === 'Fire Ward');
    assert.deepEqual(unmetRequires(sheet({ skills: [sk('Fire Magic', 'Acuity', 25)] }), ward.requires).map(m => m.need), ['the skill Fire Magic at 50 or more (now 25)']);
    assert.deepEqual(unmetRequires(sheet(), 'Vigor >= 6; trait: Tough').map(m => m.need), ['Vigor at 6 or more (now 5)', 'the trait Tough']);
});

test('picking on a sheet: a skill whose prerequisite is missing is refused with a popup', async () => {
    setRules(CORE_RULES);
    const shown = [];
    globalThis.SillyTavern = { getContext: () => ({ extensionSettings: {}, saveSettingsDebounced() {}, Popup: { show: { text: (t, html) => shown.push(html) } } }) };
    const { prereqOk } = await import('../../src/ui/sheet/guard.js');
    const fire = CORE_SKILLS.find(s => s.name === 'Fire Magic');
    const data = sheet();
    assert.equal(prereqOk(data, 'skills', { ...fire }), false);
    assert.match(shown[0], /You need the trait Magic Capacity to have this skill \(Fire Magic\)\./);
    data.traits.push({ name: 'Magic Capacity' });
    assert.equal(prereqOk(data, 'skills', { ...fire }), true);
    assert.equal(prereqOk(data, 'skills', { name: 'Juggling' }), true, 'nothing to check');
    delete globalThis.SillyTavern;
});

test('a negative trait gives back a trait point (Core: negativeTraitGain 1)', () => {
    setRules(CORE_RULES);
    const left = (traits) => checkCreation({ enabled: true, traits }).left.traits;
    assert.equal(left([]), 2);
    assert.equal(left([{ name: 'Frail', kind: 'negative' }]), 3);
    assert.equal(left([{ name: 'Frail', kind: 'negative' }, { name: 'Tough' }, { name: 'Alert' }, { name: 'Nimble' }]), 0, 'three positives paid by two plus one flaw');
});

test('at most 2 negative traits at creation (Core maxNegativeTraits 2)', () => {
    setRules(CORE_RULES);
    const flaw = (name) => ({ name, kind: 'negative' });
    const two = { enabled: true, traits: [flaw('Frail'), flaw('Clumsy')] };
    const three = { enabled: true, traits: [flaw('Frail'), flaw('Clumsy'), flaw('Hemophiliac')] };
    assert.equal(checkCreation(two).fits, true);
    const r = checkCreation(three);
    assert.equal(r.fits, false);
    assert.match(r.reason, /At most 2 negative traits \(3 taken\)/);
    assert.equal(creationAllows(two, three).allowed, false);
});
