// 1.17: new-game mode (the rules' starting budget and exchanges) and prerequisites checked when picking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, rules, normalizeRules, checkCreation, creationNeeds, creationAllows, unmetRequires, trade } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { CORE_SKILLS, CORE_ABILITIES } from '../src/library/core.js';

const sk = (name, attr, level) => ({ name, attr, level });
const sheet = (o = {}) => ({ enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 }, skills: [], traits: [], abilities: [], reactions: [], ...o });

const soldier = () => sheet({
    attrs: { Body: 7, Mind: 4, Personality: 4 },
    skills: [sk('Blades', 'Body', 25), sk('First Aid', 'Mind', 25)],
    traits: [{ name: 'Alert' }, { name: 'Combat Reflexes' }],
});
const fireMage = () => sheet({
    attrs: { Body: 4, Mind: 6, Personality: 4 },
    skills: [sk('Fire Magic', 'Mind', 25), sk('Lore', 'Mind', 25)],
    traits: [{ name: 'Magic Capacity' }],
    abilities: [{ name: 'Fireball', kind: 'spell' }],
});

test('Core rules: a level-1 character starts with Body/Mind/Personality 5, 12 skill points, 2 traits, 0 abilities', () => {
    setRules(CORE_RULES);
    const c = rules().creation;
    assert.equal(rules().attrBase, 5);
    assert.deepEqual(c.pools.map(p => [p.key, p.start]), [['attributes', 0], ['skills', 12], ['traits', 2], ['abilities', 0], ['reaction', 0]]);
    assert.equal(c.newSkillCost, 1);
    assert.equal(c.skillStep, 1);
    assert.equal(c.reactionStep, 2);
    assert.equal(rules().skillBase, '20');
    // the exchange table (N/A rows left out)
    const ex = Object.fromEntries(c.exchanges.map(x => [`${x.from}>${x.to}`, `${x.cost}:${x.gain}`]));
    assert.deepEqual(ex, {
        'attributes>skills': '1:5', 'attributes>traits': '2:1', 'attributes>abilities': '2:1',
        'skills>attributes': '5:1', 'skills>abilities': '10:1', 'skills>reaction': '5:1',
        'reaction>skills': '1:5',
        'traits>attributes': '1:2', 'traits>abilities': '1:1',
        'abilities>skills': '1:10', 'abilities>attributes': '1:2', 'abilities>traits': '1:1',
    });
    assert.equal(c.exchanges.some(x => x.from === 'skills' && x.to === 'traits'), false, 'skill points → trait is N/A');
    assert.equal(c.pools.find(p => p.key === 'reaction').refundMax, 2);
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

test('what a sheet spends: new skill 1 point at 20, +1 per level; attributes above 5; positive traits less negatives; abilities; reaction in +2 steps', () => {
    setRules(CORE_RULES);
    assert.deepEqual(creationNeeds(soldier()), { attributes: 0, skills: 12, traits: 2, abilities: 0, reaction: 0 });
    assert.deepEqual(creationNeeds(fireMage()), { attributes: -1, skills: 12, traits: 1, abilities: 1, reaction: 0 });
    assert.equal(creationNeeds(sheet({ skills: [sk('Blades', 'Body', 50)] })).skills, 31);
    assert.equal(creationNeeds(sheet({ skills: [sk('Blades', 'Body', 21)] })).skills, 2);
    assert.equal(creationNeeds(sheet({ skills: [sk('Blades', 'Body', 25), sk('First Aid', 'Mind', 25)] })).skills, 12, 'Blades 25 + First Aid 25 = 12 skill points');
    assert.equal(creationNeeds(sheet({ traits: [{ name: 'Frail', kind: 'negative' }, { name: 'Tough' }] })).traits, 0, 'a negative trait pays for a positive one (Core: negativeTraitGain 1)');
    assert.equal(creationNeeds(sheet({ reactions: [{ name: 'Charming', groups: [{ who: 'everyone', mod: 2 }, { who: 'attracted', mod: 2 }] }] })).reaction, 2);
    assert.equal(creationNeeds(sheet({ reactions: [{ name: 'Scarred', groups: [{ who: 'everyone', mod: -2 }] }] })).reaction, -1);
});

test('strict: every pool on its own; the soldier and the fire-mage fit once their exchanges are made', () => {
    setRules(CORE_RULES);
    const s = soldier();
    let r = checkCreation(s);
    assert.equal(r.fits, true, r.reason);
    assert.deepEqual([r.left.attributes, r.left.skills], [0, 0], 'Body 7 / Mind 4 / Personality 4, Blades 25 + First Aid 25: nothing left');
    s.attrs.Body = 8;
    r = checkCreation(s);
    assert.equal(r.fits, false, 'Body 8 needs an attribute point: no exchange is made on its own');
    assert.match(r.reason, /Attribute points -1/);
    const m = fireMage();
    assert.equal(checkCreation(m).fits, false, 'Fireball needs an ability pick');
    assert.equal(trade(m, 'traits>abilities', 1).ok, true);
    r = checkCreation(m);
    assert.equal(r.fits, true, r.reason);
    assert.deepEqual([r.left.attributes, r.left.traits, r.left.abilities], [1, 0, 0], 'lowering two and raising one: 1 attribute point available');
});

test('strict: 0 attribute points = no raise; lowering one gives a point to spend; 12 skill points = 12', () => {
    setRules(CORE_RULES);
    const fresh = sheet();
    assert.equal(creationAllows(fresh, sheet({ attrs: { Body: 6, Mind: 5, Personality: 5 } })).allowed, false, 'no attribute points');
    const lowered = sheet({ attrs: { Body: 5, Mind: 5, Personality: 4 } });
    assert.equal(checkCreation(lowered).left.attributes, 1, 'shows 1/0: one point gained');
    assert.equal(creationAllows(lowered, sheet({ attrs: { Body: 6, Mind: 5, Personality: 4 } })).allowed, true);
    const twelve = sheet({ skills: [sk('Blades', 'Body', 30), sk('Lore', 'Mind', 20)] }); // 11 + 1
    assert.equal(checkCreation(twelve).fits, true);
    assert.equal(checkCreation(twelve).left.skills, 0);
    const thirteen = sheet({ skills: [sk('Blades', 'Body', 30), sk('Lore', 'Mind', 21)] });
    assert.equal(creationAllows(twelve, thirteen).allowed, false, 'unused traits are not turned into skill points by themselves');
    assert.match(creationAllows(twelve, thirteen).reason, /Skill points -1/);
    assert.equal(checkCreation(sheet({ traits: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] })).fits, false, 'a third trait needs an exchange');
    // positive reaction costs 5 skill points only through the exchange; a negative one gives a step to trade
    const scarred = sheet({ reactions: [{ name: 'Scarred', groups: [{ who: 'everyone', mod: -2 }] }] });
    assert.equal(checkCreation(scarred).left.reaction, 1);
    assert.equal(trade(scarred, 'reaction>skills', 1).ok, true);
    assert.equal(checkCreation(scarred).left.skills, 17);
    // a negative reaction gives back at most 2 steps (10 skill points), however low it goes
    const hated = sheet({ reactions: [{ name: 'Hated', groups: [{ who: 'everyone', mod: -50 }] }] });
    assert.equal(creationNeeds(hated).reaction, -25);
    assert.equal(checkCreation(hated).left.reaction, 2);
    assert.equal(trade(hated, 'reaction>skills', 1).ok, true);
    assert.equal(trade(hated, 'reaction>skills', 1).ok, true);
    assert.equal(trade(hated, 'reaction>skills', 1).ok, false, 'no third step');
    assert.equal(checkCreation(hated).left.skills, 22);
});

test('no attribute maximum: Body 13 / Mind 1 / Personality 1 is a legal level-1 character', () => {
    setRules(CORE_RULES);
    assert.equal(checkCreation(sheet({ attrs: { Body: 13, Mind: 1, Personality: 1 } })).fits, true);
});

test('exchanges: made from what is available, undone only while their points are unspent', () => {
    setRules(CORE_RULES);
    const s = sheet();
    assert.match(trade(s, 'attributes>skills', 1).reason, /Needs 1 Attribute points: 0 available/);
    s.attrs.Mind = 4;
    assert.equal(trade(s, 'attributes>skills', 1).ok, true);
    assert.equal(checkCreation(s).left.skills, 17);
    s.skills = [sk('Blades', 'Body', 33)]; // 1 + 13 = 14 points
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
    const leveled = sheet({ skills: [sk('Blades', 'Body', 99), sk('Lore', 'Mind', 99)] });
    assert.equal(creationAllows(leveled, { ...leveled, skills: [sk('Blades', 'Body', 99)] }).allowed, true);
    assert.equal(creationAllows(leveled, { ...leveled, skills: [...leveled.skills, sk('Bows', 'Body', 20)] }).allowed, false);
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
    assert.deepEqual(unmetRequires(sheet({ skills: [sk('Fire Magic', 'Mind', 25)] }), ward.requires).map(m => m.need), ['the skill Fire Magic at 40 or more (now 25)']);
    assert.deepEqual(unmetRequires(sheet(), 'Body >= 6; trait: Tough').map(m => m.need), ['Body at 6 or more (now 5)', 'the trait Tough']);
});

test('picking on a sheet: a skill whose prerequisite is missing is refused with a popup', async () => {
    setRules(CORE_RULES);
    const shown = [];
    globalThis.SillyTavern = { getContext: () => ({ extensionSettings: {}, saveSettingsDebounced() {}, Popup: { show: { text: (t, html) => shown.push(html) } } }) };
    const { prereqOk } = await import('../src/ui/sheet/guard.js');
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
