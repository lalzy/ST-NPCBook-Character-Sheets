// Batch 12 (CORE-RULES-2.md): race / card requirements, Blessed and Blessed Virgin, Orc-shut traits, Brawling unarmed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, normalizeSheet, canTake, unmetRequires, combatActions, setRace } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_ABILITIES } from '../../src/library/core.js';
import { seedCoreLibraries } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const T = (name) => { const t = CORE_TRAITS.find(x => x.name === name); assert.ok(t, name); return t; };
const A = (name) => { const a = CORE_ABILITIES.find(x => x.name === name); assert.ok(a, name); return a; };
const sheet = (o = {}) => normalizeSheet({ enabled: true, attrs: { Vigor: 8, Acuity: 10, Guile: 9 }, ...o });

test('requirement forms: race: / not race: and card: field = value (case-insensitive, squashed field names)', () => {
    fresh();
    const sh = sheet({ race: 'Human' });
    assert.equal(unmetRequires(sh, 'race: Human').length, 0);
    assert.equal(unmetRequires(sh, 'race: human').length, 0);
    assert.equal(unmetRequires(sh, 'race: Orc').length, 1);
    assert.equal(unmetRequires(sh, 'not race: Orc').length, 0);
    assert.equal(unmetRequires({ ...sh, race: 'Orc' }, 'not race: Orc').length, 1);
    const card = { gender: 'Female', sexualexperience: 'virgin' };
    assert.equal(unmetRequires(sh, 'card: gender = female', { card }).length, 0);
    assert.equal(unmetRequires(sh, 'card: Sexual Experience = Virgin', { card }).length, 0);
    assert.equal(unmetRequires(sh, 'card: gender != female', { card }).length, 1);
    assert.equal(unmetRequires(sh, 'not card: gender = male', { card }).length, 0);
    assert.equal(unmetRequires(sh, 'card: gender = female').length, 1, 'no card: it can not be checked, so it is not met');
});

test('Pacifist and Caretaker are shut to Orcs; Shipped is Human only', () => {
    fresh();
    assert.match(T('Pacifist').requires, /not race: Orc/);
    assert.match(T('Caretaker').requires, /not race: Orc/);
    assert.match(T('Shipped').requires, /race: Human/);
    assert.equal(canTake(sheet({ race: 'Orc' }), 'traits', T('Pacifist')).allowed, false);
    assert.equal(canTake(sheet({ race: 'Human' }), 'traits', T('Pacifist')).allowed, true);
    const necro = { traits: [T('Magic Capacity')], skills: [{ name: 'Necrotic Magic', attr: 'Acuity', level: 90 }] };
    assert.equal(canTake(sheet({ race: 'Orc', ...necro }), 'traits', T('Caretaker')).allowed, false);
    assert.equal(canTake(sheet({ race: 'Human', ...necro }), 'traits', T('Caretaker')).allowed, true);
});

test('Blessed: Human or Elf and Devout; grants Sermon (4 yd heal of its side, 3d6, once a fight)', () => {
    fresh();
    const b = T('Blessed');
    assert.equal(canTake(sheet({ race: 'Human' }), 'traits', b).allowed, false, 'needs Devout');
    assert.equal(canTake(sheet({ race: 'Human', traits: [T('Devout')] }), 'traits', b).allowed, true);
    assert.equal(canTake(sheet({ race: 'Elf', traits: [T('Devout')] }), 'traits', b).allowed, true);
    assert.equal(canTake(sheet({ race: 'Orc', traits: [T('Devout')] }), 'traits', b).allowed, false);
    assert.deepEqual(b.grants, ['Sermon']);
    const sermon = A('Sermon');
    assert.equal(sermon.effects, 'burst-allies 4; heal 3d6; once-a-fight');
});

test('Blessed Virgin: Human female virgin, Blessed, level 10; the hidden calling. Divinity (after it) grants Maiden Song (raise the fallen, regrow, once a week)', () => {
    fresh();
    const bv = T('Blessed Virgin');
    const card = { gender: 'female', sexualexperience: 'Virgin' };
    const ok = sheet({ race: 'Human', level: 10, traits: [T('Devout'), T('Blessed')] });
    assert.equal(unmetRequires(ok, bv.requires, { card }).length, 0);
    assert.equal(unmetRequires({ ...ok, level: 9 }, bv.requires, { card }).length, 1);
    assert.equal(unmetRequires(ok, bv.requires, { card: { ...card, gender: 'male' } }).length, 1);
    assert.equal(unmetRequires(ok, bv.requires, { card: { ...card, sexualexperience: 'experienced' } }).length, 1);
    assert.equal(unmetRequires({ ...ok, traits: [T('Devout')] }, bv.requires, { card }).length, 1);
    assert.equal(bv.hidden, true);
    assert.equal(bv.effects, 'celestial-calling');
    const dv = T('Divinity');
    assert.equal(dv.noEarn, true);
    assert.deepEqual(dv.grants, ['Maiden Song']);
    assert.equal(A('Maiden Song').effects, 'raise-fallen 4 0.25; regrow; once-a-day');
});

test('bare-handed: the unarmed skill (Brawling) counts when it is higher than Vigor * 5', () => {
    fresh();
    const h = sheet({ attrs: { Vigor: 6, Acuity: 5, Guile: 5 } });
    setRace(h, 'Human');
    const plain = combatActions(h).find(a => a.unarmed);
    assert.equal(plain.target, 30);
    const b = sheet({ attrs: { Vigor: 6, Acuity: 5, Guile: 5 }, skills: [{ name: 'Brawling', attr: 'Vigor', level: 70 }] });
    setRace(b, 'Human');
    const ua = combatActions(b).find(a => a.unarmed);
    assert.ok(ua.target >= 70, String(ua.target));
    assert.match(ua.note, /Brawling/);
    resetLibraries();
});
