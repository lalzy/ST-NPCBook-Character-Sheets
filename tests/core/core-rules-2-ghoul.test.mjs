// CORE-RULES-2.md (the ghoul's path): Endless Hunger, The Last Supper and the Maw; the requirement forms "no gain:" and
// "no effect:", and health kept above its max (a trait's overMax).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, canTake, applyPatch, setRace, compute, setCurrent, currentEntry, currentList, unmetRequires } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_RACES } from '../../src/library/core.js';
import { seedCoreLibraries, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const look = (kind, name) => { const e = libraryEntry(kind, name); return e ? libraryRow(kind, e) : null; };
const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const T = (name) => look('traits', name);
const ghoul = (o = {}, race = 'Human') => {
    const s = { enabled: true, created: true, level: 10, attrs: { Body: 8, Mind: 3, Personality: 4 }, skills: [{ name: 'Brawling', attr: 'Body', level: 60 }],
        traits: [T('Gourmet'), T('Endless Hunger')], abilities: [], reactions: [], equipment: [], ...o };
    setRace(s, race);
    return s;
};

test('Endless Hunger: a flaw for a Gourmet only; no healing, no temporary health', () => {
    setup();
    const E = libraryEntry('traits', 'Endless Hunger');
    assert.equal(E.kind, 'negative');
    assert.equal(E.requires, 'trait: Gourmet');
    assert.equal(E.effects, 'no-heal; no-temp-health');
    const plain = ghoul({ traits: [] });
    assert.equal(canTake(plain, 'traits', E).allowed, false);
    assert.equal(canTake(ghoul({ traits: [T('Gourmet')] }), 'traits', E).allowed, true);
});

test('The Last Supper: level 10, Gourmet and Endless Hunger, and nothing that heals or adds Health or Limb Health (its race too)', () => {
    setup();
    const L = libraryEntry('traits', 'The Last Supper');
    assert.equal(L.effects || '', '', 'an ascension perk: no effect of its own');
    assert.equal(L.stats || '', '');
    const D = libraryEntry('traits', 'Devoured');
    assert.equal(D.effects, 'last-supper');
    assert.equal(D.stats, 'Health = 1');
    assert.equal(D.overMax, 'Health');
    assert.equal(canTake(ghoul(), 'traits', L).allowed, true, canTake(ghoul(), 'traits', L).reason);
    assert.equal(canTake(ghoul({ level: 9 }), 'traits', L).allowed, false, 'level 10');
    assert.equal(canTake(ghoul({ traits: [T('Gourmet')] }), 'traits', L).allowed, false, 'Endless Hunger');
    // racial Health (an Orc's +2) and Limb Health (a Dwarf's +1)
    assert.equal(canTake(ghoul({}, 'Orc'), 'traits', L).allowed, false, 'Orc: Health +2');
    assert.equal(canTake(ghoul({}, 'Dwarf'), 'traits', L).allowed, false, 'Dwarf: Limb Health +1');
    assert.equal(canTake(ghoul({}, 'Elf'), 'traits', L).allowed, true, 'an Elf is frail (Health -2): no gain');
    // traits that add Health, and anything that heals
    for (const t of ['Tough', 'Healthy boy', 'Regenerating']) {
        const g = ghoul(); g.traits.push(T(t));
        assert.equal(canTake(g, 'traits', L).allowed, false, t);
    }
    const healer = ghoul({ abilities: [look('abilities', 'Mend')] });
    assert.equal(canTake(healer, 'traits', L).allowed, false, 'a healing spell');
    assert.match(unmetRequires(healer, L.requires)[0].reason, /heal.*Mend/);
    // Devoured (after the ascension): max Health 1; The Last Supper alone changes nothing
    const fed = ghoul(); fed.traits.push(T('The Last Supper'));
    assert.notEqual(compute(fed).values.Health, 1);
    fed.traits.push(T('Devoured'));
    assert.equal(compute(fed).values.Health, 1);
});

test('"no gain:" and "no effect:" read stats and effects, not set values or other effects', () => {
    setup();
    const sh = ghoul({ traits: [{ name: 'A', stats: 'Health = 5' }, { name: 'B', effects: 'weak fire' }] });
    assert.deepEqual(unmetRequires(sh, 'no gain: Health; no effect: heal').map(x => x.cond), []);
    sh.traits.push({ name: 'C', stats: 'Health +1 per Level' }, { name: 'D', effects: 'regeneration 2' });
    assert.deepEqual(unmetRequires(sh, 'no gain: Health; no effect: regeneration').map(x => x.cond), ['no gain: Health', 'no effect: regeneration']);
});

test('health it ate is kept above its max (overMax): 13/1 after the fight, and the next fight starts from it', () => {
    setup();
    const g = ghoul(); g.traits.push(T('The Last Supper'), T('Devoured'));
    setCurrent(g, { Health: 13 });
    assert.deepEqual(g.current, { Health: 13 });
    assert.deepEqual(currentList(g).map(x => [x.now, x.max]), [[13, 1]]);
    assert.equal(currentEntry(g).hp, 13);
    setCurrent(g, { Health: 1 });
    assert.equal(g.current, undefined, 'at its max: nothing stored');
    // without the trait, above the max is never kept
    const plain = ghoul();
    setCurrent(plain, { Health: 99 });
    assert.equal(plain.current, undefined);
});

test('the Maw: no limbs and no eyes (the maw body), Bite 3d6 and bleeding, Tongue (minor, 6 yards, pulls and pins), deathless when old; Devoured', () => {
    setup();
    const M = CORE_RACES.find(r => r.name === 'Maw');
    assert.equal(M.playable, false);
    assert.equal(M.noArms, true);
    assert.match(M.effects, /body maw/);
    assert.match(M.effects, /ancient-maw 60 30/);
    assert.deepEqual(M.abilities, ['Bite (Maw)', 'Tongue']);
    const bite = libraryEntry('abilities', 'Bite (Maw)'), tongue = libraryEntry('abilities', 'Tongue');
    assert.match(bite.effects, /damage 3d6 damage-pierce; bleed/);
    assert.doesNotMatch(bite.effects, /minor-action/, 'the primary action');
    assert.match(tongue.effects, /minor-action; pull 6; pin/);
    assert.equal(tongue.range, 6);
    const D = CORE_TRAITS.find(t => t.name === 'Devoured');
    assert.equal(D.noEarn, true);
    // the milestone's patch (Progression): the race, Devoured, the missing limbs gone; it keeps The Last Supper
    const g = ghoul(); g.traits.push(T('The Last Supper'), T('Missing Arm'), T('Missing Leg'));
    const r = applyPatch(g, { race: 'Maw', level: 10, traits: { add: ['Devoured'], remove: ['Missing Arm', 'Missing Leg'] } }, look);
    assert.equal(r.ok, true, r.error);
    assert.equal(r.sheet.race, 'Maw');
    assert.ok(r.sheet.traits.some(t => t.name === 'Devoured') && r.sheet.traits.some(t => t.name === 'The Last Supper'));
    assert.ok(!r.sheet.traits.some(t => /^Missing/.test(t.name)));
    assert.ok(r.sheet.abilities.some(a => a.name === 'Tongue'));
    assert.equal(compute(r.sheet).values.Health, 1, 'still 1: The Last Supper stays');
});
