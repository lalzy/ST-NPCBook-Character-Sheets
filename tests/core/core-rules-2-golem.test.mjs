// CORE-RULES-2.md (the pacifist's path): Peacekeeper (level 10: Pacifist, Disarm Specialist, Grappler, Vigor 14; no
// combat skill but Brawling, no magic, nothing that changes its actions), the Part-golem race and its flaws, and the
// golem's Unbroken and Monster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, canTake, setRace } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_RACES, COMBAT_SKILLS, ACTION_CHANGE_EFFECTS } from '../../src/library/core.js';
import { seedCoreLibraries, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const look = (kind, name) => { const e = libraryEntry(kind, name); return e ? libraryRow(kind, e) : null; };
const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const T = (name) => look('traits', name);
const pacifist = (o = {}, race = 'Human') => {
    const s = { enabled: true, created: true, level: 10, attrs: { Vigor: 14, Acuity: 4, Guile: 5 }, skills: [{ name: 'Brawling', attr: 'Vigor', level: 60 }],
        traits: [T('Pacifist'), T('Disarm Specialist'), T('Grappler')], abilities: [], reactions: [], equipment: [], ...o };
    setRace(s, race);
    return s;
};
const can = (s) => canTake(s, 'traits', libraryEntry('traits', 'Peacekeeper'));

test('Peacekeeper: level 10, Vigor 14, the pacifist path; only the hidden trial (the hold is Unbroken\'s)', () => {
    setup();
    const P = libraryEntry('traits', 'Peacekeeper');
    assert.equal(P.effects, 'stone-vow');
    assert.equal(libraryEntry('traits', 'Unbroken').effects, 'peacekeeper');
    assert.equal(can(pacifist()).allowed, true, can(pacifist()).reason);
    assert.equal(can(pacifist({ level: 9 })).allowed, false, 'level 10');
    assert.equal(can(pacifist({ attrs: { Vigor: 13, Acuity: 4, Guile: 5 } })).allowed, false, 'Vigor 14');
    for (const t of ['Pacifist', 'Disarm Specialist', 'Grappler'])
        assert.equal(can(pacifist({ traits: [T('Pacifist'), T('Disarm Specialist'), T('Grappler')].filter(x => x.name !== t) })).allowed, false, t);
});

test('Peacekeeper: any combat skill but Brawling, magic, or anything that changes its actions bars it (its race too)', () => {
    setup();
    for (const sk of COMBAT_SKILLS.filter(x => x !== 'Brawling'))
        assert.equal(can(pacifist({ skills: [{ name: 'Brawling', attr: 'Vigor', level: 60 }, { name: sk, attr: 'Vigor', level: 1 }] })).allowed, false, sk);
    assert.equal(can(pacifist({ traits: [T('Pacifist'), T('Disarm Specialist'), T('Grappler'), T('Magic Capacity')] })).allowed, false, 'magic');
    assert.equal(can(pacifist({ traits: [T('Pacifist'), T('Disarm Specialist'), T('Grappler'), T('Sold Soul')] })).allowed, false, 'counts as magic');
    for (const t of ['Combat Reflexes', 'Fast Reload', 'Relentless', 'Quick Draw', 'Ambidextrous', 'Quick Hands', 'Gangster', 'Weak Willed', 'Heavy-feet'])
        assert.equal(can(pacifist({ traits: [T('Pacifist'), T('Disarm Specialist'), T('Grappler'), T(t)] })).allowed, false, t);
    // every Core trait that changes actions is caught by one of the effects named
    for (const t of CORE_TRAITS) if (/extra-minor|minor-to-primary|fast-reload|quick-draw|step-back/.test(t.effects)) assert.ok(ACTION_CHANGE_EFFECTS.some(e => t.effects.split(/;\s*/).some(x => x.split(' ')[0] === e)), t.name);
    // a Dwarf's race skill (Axes and Maces) is a combat skill
    assert.equal(can(pacifist({}, 'Dwarf')).allowed, false, 'Dwarf');
    // part golem or golem already: never again
    assert.equal(can(pacifist({}, 'Part-golem')).allowed, false);
});

test('the Part-golem race: Acuity -2, Sluggish, Part stone disfigurement (-20 Appearance), Clubbish hands (no-hold)', () => {
    const R = CORE_RACES.find(r => r.name === 'Part-golem');
    assert.equal(R.playable, false);
    assert.equal(R.stats, 'Acuity -2');
    assert.deepEqual(R.traits, ['Sluggish', 'Part stone disfigurement', 'Clubbish hands']);
    const by = (n) => CORE_TRAITS.find(t => t.name === n);
    assert.equal(by('Part stone disfigurement').stats, 'Appearance -20');
    assert.equal(by('Part stone disfigurement').kind, 'negative');
    assert.equal(by('Clubbish hands').effects, 'no-hold');
    assert.equal(by('Clubbish hands').kind, 'negative');
    for (const n of ['Clubbish hands', 'Part stone disfigurement', 'Unbroken', 'Monster']) assert.equal(by(n).noEarn, true, n);
    assert.equal(by('Monster').kind, 'negative');
});
