// The audit's new Core rules on the sheet (CORE-RULES-2.md): trait cost, pool bonuses, set stats, granted abilities,
// a trait that locks out the rest, counts-as, creation-only traits, forbidden armor, school oppositions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, checkCreation, compute, canTake, applyPatch, unmetRequires, wearable, wornOf, setWorn } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_SKILLS, CORE_RACES, CORE_ABILITIES } from '../../src/library/core.js';
import { seedCoreLibraries } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';
import { CORE_ITEMS } from '../../src/library/items.js';

const T = (n) => structuredClone(CORE_TRAITS.find(t => t.name === n));
const S = (n) => structuredClone(CORE_SKILLS.find(t => t.name === n));
const sheet = (o = {}) => ({ enabled: true, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [], ...o });
const left = (sh, k) => checkCreation(sh).pools.find(p => p.key === k).left;

test('Fortunous costs 1 trait (like any other) and is creation-only: no level-up gives it', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    assert.equal(left(sheet({ traits: [T('Fortunous')] }), 'traits'), 1);
    assert.equal(left(sheet({ traits: [T('Tough')] }), 'traits'), 1);
    const r = canTake(sheet({ attrs: { Vigor: 5, Acuity: 5, Guile: 8 } }), 'traits', T('Fortunous'), { Level: 3 });
    assert.equal(r.allowed, false);
    assert.match(r.reason, /only be taken when the character is made/);
});

test('Learned: two more abilities at creation', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    assert.equal(left(sheet({ traits: [T('Learned')] }), 'abilities'), 2);
    assert.equal(left(sheet({ traits: [T('Learned')], abilities: [{ name: 'Firebolt' }] }), 'abilities'), 1);
});

test('Insanity: Acuity counts as 1 whatever the attribute', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    assert.equal(compute(sheet({ attrs: { Vigor: 5, Acuity: 9, Guile: 5 }, traits: [T('Insanity')] })).attrs.Acuity, 1);
    assert.equal(compute(sheet({ attrs: { Vigor: 5, Acuity: 9, Guile: 5 } })).attrs.Acuity, 9);
});

test('granted abilities: a trait brings its abilities, free, and they go with it', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    const sh = sheet({ attrs: { Vigor: 9, Acuity: 5, Guile: 5 }, skills: [{ ...S('Brawling'), level: 20 }], traits: [T('Grappler')] });
    const c = compute(sh);
    const pin = c.abilities.find(a => a.name === 'Pin');
    assert.ok(pin, 'Pin comes with Grappler');
    assert.equal(pin.grantedBy, 'Grappler');
    assert.match(pin.effects, /\bpin\b/);
    assert.equal(left(sh, 'abilities'), 0, 'not paid for');
    assert.equal(compute({ ...sh, traits: [] }).abilities.some(a => a.name === 'Pin'), false);
});

test('Sold Soul: counts as Magic Capacity, locks out other traits (not the race\'s), shuts Holy and Primal', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    const sh = sheet({ attrs: { Vigor: 5, Acuity: 7, Guile: 7 }, traits: [T('Sold Soul')] });
    assert.deepEqual(unmetRequires(sh, S('Fire Magic').requires), []);
    assert.ok(unmetRequires(sh, S('Holy Magic').requires).length);
    assert.ok(unmetRequires(sh, S('Primal Magic').requires).length);
    const r = canTake(sh, 'traits', T('Alert'));
    assert.equal(r.allowed, false);
    assert.match(r.reason, /Sold Soul/);
    assert.equal(applyPatch(sh, { traits: { add: [T('Alert')] } }).ok, false);
    // a race's trait still goes on
    assert.equal(canTake(sh, 'traits', { ...T('Frail'), race: 'Elf' }).allowed, true);
    assert.ok(compute(sh).abilities.some(a => a.name === 'Grant Success'));
});

test('school oppositions: Fire shuts Cold out, Magic Synergy opens it', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    const base = sheet({ attrs: { Vigor: 5, Acuity: 8, Guile: 5 }, traits: [T('Magic Capacity')], skills: [{ ...S('Fire Magic'), level: 20 }] });
    assert.ok(unmetRequires(base, S('Cold Magic').requires).length);
    assert.deepEqual(unmetRequires({ ...base, traits: [...base.traits, T('Magic Synergy')] }, S('Cold Magic').requires), []);
    assert.deepEqual(unmetRequires(base, S('Shock Magic').requires), [], 'Shock has no opposite');
});

test("forbidden armor: War God's Favor wears none, Claustrophobic no helmet", () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    const item = (n) => ({ ...structuredClone(CORE_ITEMS.find(e => e.name === n)), equipped: false });
    const sh = sheet({ equipment: [item('Leather cap'), item('Leather jerkin')] });
    assert.deepEqual(wearable({ ...sh, traits: [T('Claustrophobic')] }, 'head'), []);
    assert.equal(wearable({ ...sh, traits: [T('Claustrophobic')] }, 'torso').length, 1);
    const war = { ...sh, traits: [T("War God's Favor")] };
    assert.deepEqual(wearable(war, 'torso'), []);
    setWorn(war, 'torso', 'Leather jerkin');
    assert.equal(wornOf(war).torso, '');
    // worn before the trait: it comes off
    const worn = { ...sh, worn: { torso: 'Leather jerkin' } };
    assert.equal(wornOf(worn).torso, 'Leather jerkin');
    assert.equal(wornOf({ ...worn, traits: [T("War God's Favor")] }).torso, '');
});

test('Core data: Relentless Vigor 10, Combat Reflexes Vigor 8, Parry only with Duelist, Beastkin no magic and a minor-action bite', () => {
    assert.match(T('Relentless').requires, /^Vigor >= 10/);
    assert.match(T('Combat Reflexes').requires, /^Vigor >= 8/);
    assert.ok(!CORE_SKILLS.some(s => /\bparry\b/.test(s.effects)));
    const wolf = CORE_RACES.find(r => r.name === 'Beastkin (Wolf)');
    assert.ok(wolf.traits.includes('Mana-drained'));
    assert.ok(wolf.skills.includes('Brawling'));
    assert.deepEqual(wolf.abilities, ['Bite (Wolfkin)']);
    assert.equal(CORE_ABILITIES.find(a => a.name === 'Bite (Wolfkin)').effects, 'damage 1d6+1 damage-pierce; minor-action; beast-weapon');
    assert.match(CORE_RACES.find(r => r.name === 'Elf').effects, /aim-bonus skill-bows 10/);
    assert.match(CORE_RACES.find(r => r.name === 'Wolf').effects, /\banimal\b/);
    assert.doesNotMatch(CORE_RACES.find(r => r.name === 'Dragon').effects, /\banimal\b/);
    assert.match(CORE_ITEMS.find(e => e.name === 'Plate cuirass').effects, /armor-weight heavy; metal/);
    assert.match(CORE_ITEMS.find(e => e.name === 'Knuckles').effects, /unarmed/);
    assert.ok(CORE_ITEMS.find(e => e.name === 'Hooked axe').blocks.some(b => b.type === 'ability' && b.name === 'Hook-shield'));
    assert.equal(CORE_ABILITIES.find(a => a.name === 'Hook-shield').effects, 'hook-shield');
});

test('Arrogant: -5 reaction and -10 to its own social skills', () => {
    setRules(CORE_RULES); resetLibraries(); seedCoreLibraries();
    const arrogant = { name: 'Arrogant', groups: [{ who: 'everyone', mod: -5 }], stats: 'Persuasion -10; Deception -10; Intimidation -10' };
    const c = compute(sheet({ skills: [{ ...S('Persuasion'), level: 30 }], reactions: [arrogant] }));
    assert.equal(c.skills.find(s => s.name === 'Persuasion').level, 20);
});
