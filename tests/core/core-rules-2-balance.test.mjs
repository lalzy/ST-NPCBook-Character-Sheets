// The balance pass (CORE-RULES-2.md): level 10 perks only at level 10, Archmage with a school focus, the schools'
// signatures, Resurrect rolled (Beyond Return), Meteors 2d6 outside, Wrath of the Heavens, The Ritual for any race, the
// Russian Doll's Shed Shell, the Maw at 60 / 30, the war god's scars, and Max Fatigue from Acuity only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, canTake, setRace, compute } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_ABILITIES, CORE_RACES } from '../../src/library/core.js';
import { seedCoreLibraries, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const look = (kind, name) => { const e = libraryEntry(kind, name); return e ? libraryRow(kind, e) : null; };
const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const T = (name) => look('traits', name);
const SCHOOLS = ['Fire', 'Cold', 'Shock', 'Primal', 'Arcane', 'Necrotic', 'Holy'];
const sheet = (o = {}) => ({ enabled: true, created: true, level: 10, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [], ...o });

test('every level 10 perk asks level 10 exactly: none can be taken past it (an ascended 11 or 12)', () => {
    // a trait that asks a level of 10 or more is a level 10 perk; a lower level (Lenny, NO!: level 4) is an ordinary step
    const ten = CORE_TRAITS.filter(t => [...(t.requires || '').matchAll(/\bLevel\s*[<>=!]+\s*(\d+)/g)].some(m => Number(m[1]) >= 10));
    assert.ok(ten.length >= 14, ten.map(t => t.name).join());
    for (const t of ten) {
        assert.doesNotMatch(t.requires, /Level >= 10/, t.name);
        assert.match(t.requires, /Level == 10/, t.name);
    }
});

test('Signature School: one per school, level 10 exactly, magic and the school at 99; its Combat effect names the school', () => {
    setup();
    for (const s of SCHOOLS) {
        const t = T(`Signature School (${s})`);
        assert.ok(t, s);
        assert.equal(t.effects, `signature-school: ${s} Magic`);
        assert.equal(t.category, 'Magic');
        const mage = (o = {}) => sheet({ skills: [{ name: `${s} Magic`, attr: 'Acuity', level: 99 }], traits: [T('Magic Capacity')], ...o });
        assert.equal(canTake(mage(), 'traits', t).allowed, true, `${s}: ${canTake(mage(), 'traits', t).reason}`);
        assert.equal(canTake(mage({ level: 9 }), 'traits', t).allowed, false, `${s}: level 9`);
        assert.equal(canTake(mage({ level: 11 }), 'traits', t).allowed, false, `${s}: level 11`);
        assert.equal(canTake(mage({ traits: [] }), 'traits', t).allowed, false, `${s}: no magic`);
        assert.equal(canTake(mage({ skills: [] }), 'traits', t).allowed, false, `${s}: not the school`);
        assert.equal(canTake(mage({ skills: [{ name: `${s} Magic`, attr: 'Acuity', level: 98 }] }), 'traits', t).allowed, false, `${s}: below 99`);
    }
});

test('Resurrect is rolled (direct: no defense); Meteors 2d6 under the open sky; Wrath of the Heavens', () => {
    const R = CORE_ABILITIES.find(a => a.name === 'Resurrect');
    assert.equal(R.hits, 'direct');
    assert.match(R.effects, /resurrect 0\.25/);
    assert.match(R.effect, /Beyond Return/);
    const M = CORE_ABILITIES.find(a => a.name === 'Meteors');
    assert.match(M.effects, /meteors 2d6 20/);
    assert.match(M.effects, /\boutdoors\b/);
    const W = CORE_ABILITIES.find(a => a.name === 'Wrath of the Heavens');
    assert.equal(W.skill, 'Shock Magic');
    assert.equal(W.cost, 8);
    assert.equal(W.castTime, 3);
    assert.equal(W.aim, 'self');
    assert.match(W.effects, /damage 3d6 damage-shock/);
    assert.match(W.effects, /heaven-wrath 3d6/);
    assert.match(W.effects, /\boutdoors\b/);
    assert.match(W.requires, /Shock Magic >= 80/, 'tier 3');
});

test('Beyond Return: a flaw nobody takes; Awesome Beast is tagged for Wrath of the Heavens', () => {
    const B = CORE_TRAITS.find(t => t.name === 'Beyond Return');
    assert.equal(B.kind, 'negative');
    assert.equal(B.noEarn, true);
    assert.equal(B.effects, 'no-resurrect');
    assert.match(CORE_TRAITS.find(t => t.name === 'Awesome Beast').effects, /awesome-beast/);
});

test('The Ritual: any race; Archmage: a school focus is fine', () => {
    assert.doesNotMatch(CORE_TRAITS.find(t => t.name === 'The Ritual').requires, /race: Human/);
    assert.doesNotMatch(CORE_TRAITS.find(t => t.name === 'Archmage').requires, /Focused Caster/);
});

test('Matryoshka comes with Shed Shell; the Maw is an awesome beast at 60 down to 30; the war god never regrows', () => {
    const N = CORE_TRAITS.find(t => t.name === 'Matryoshka');
    assert.deepEqual(N.grants, ['Shed Shell']);
    assert.equal(CORE_ABILITIES.find(a => a.name === 'Shed Shell').effects, 'shed-shell');
    assert.match(CORE_RACES.find(r => r.name === 'Maw').effects, /ancient-maw 60 30/);
    assert.match(CORE_RACES.find(r => r.name === 'War God Incarnate').effects, /no-regrow/);
});

test('Max Fatigue is 10 + Acuity: Vigor gives none', () => {
    setup();
    const a = compute(sheet({ attrs: { Vigor: 9, Acuity: 3, Guile: 5 } }));
    const b = compute(sheet({ attrs: { Vigor: 3, Acuity: 9, Guile: 5 } }));
    assert.equal(a.values?.Fatigue ?? a.secondary?.Fatigue, 13);
    assert.equal(b.values?.Fatigue ?? b.secondary?.Fatigue, 19);
    const c = sheet({ attrs: { Vigor: 5, Acuity: 5, Guile: 5 } }); setRace(c, 'Human');
    assert.equal(compute(c).values?.Fatigue ?? compute(c).secondary?.Fatigue, 15, 'the average character as before');
});
