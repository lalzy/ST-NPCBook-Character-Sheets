// Batch 14: All Life Must End (renamed), The Ritual and Divinity (hidden traits), Lichdom / Ascended, and a character
// becoming a lich or a celestial with all of its own rows kept (the milestone's patch; formCharacter keepOwn).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, canTake, applyPatch, sheetMacros, setRace } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_ABILITIES, CORE_TRAITS } from '../../src/library/core.js';
import { seedCoreLibraries, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';
import { isHiddenRow } from '../../src/engine/traits.js';

const look = (kind, name) => { const e = libraryEntry(kind, name); return e ? libraryRow(kind, e) : null; };
const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const necro = (o = {}) => {
    const s = { enabled: true, created: true, level: 10, attrs: { Vigor: 5, Acuity: 12, Guile: 5 }, skills: [{ name: 'Necrotic Magic', attr: 'Acuity', level: 99 }],
        traits: [libraryRow('traits', libraryEntry('traits', 'Magic Capacity'))], abilities: [libraryRow('abilities', libraryEntry('abilities', 'All Life Must End')), libraryRow('abilities', libraryEntry('abilities', 'Hex'))],
        reactions: [], equipment: [], ...o };
    setRace(s, 'Human');
    return s;
};

test('the spell is All Life Must End now', () => {
    assert.ok(CORE_ABILITIES.find(a => a.name === 'All Life Must End'));
    assert.equal(CORE_ABILITIES.find(a => a.name === 'All Life Ends'), undefined);
});

test('The Ritual: level 10 exactly, All Life Must End and Necrotic Magic 99, no Sold Soul, any race; hidden', () => {
    setup();
    const R = libraryEntry('traits', 'The Ritual');
    assert.equal(isHiddenRow(R), true);
    assert.equal(R.effects, 'the-ritual');
    assert.equal(canTake(necro(), 'traits', R).allowed, true, canTake(necro(), 'traits', R).reason);
    assert.equal(canTake(necro({ level: 9 }), 'traits', R).allowed, false);
    assert.equal(canTake(necro({ level: 11 }), 'traits', R).allowed, false, 'level 10 only: not past it');
    for (const race of ['Elf', 'Orc']) { const s = necro(); setRace(s, race); assert.equal(canTake(s, 'traits', R).allowed, true, `${race}: not human only any more`); }
    const low = necro(); low.skills[0].level = 98;
    assert.equal(canTake(low, 'traits', R).allowed, false);
    const sold = necro(); sold.traits.push({ name: 'Sold Soul' });
    assert.match(canTake(sold, 'traits', R).reason, /Sold Soul|no other trait/i);
    const noSpell = necro(); noSpell.abilities = noSpell.abilities.filter(a => a.name !== 'All Life Must End');
    assert.equal(canTake(noSpell, 'traits', R).allowed, false);
    for (const n of ['Lichdom', 'Ascended']) assert.equal(libraryEntry('traits', n).noEarn, true, n);
});

test('a hidden trait\'s macros go to Combat Mode marked hidden', () => {
    setup();
    const s = necro(); s.traits.push(libraryRow('traits', libraryEntry('traits', 'The Ritual')));
    const m = sheetMacros(s).find(x => x.name === 'the-ritual');
    assert.equal(m.hidden, true);
    assert.equal(sheetMacros(s).find(x => x.from === 'Magic Capacity')?.hidden, undefined);
});

test('the ritual done (the milestone\'s patch): a lich at level 10 with everything it had, The Ritual gone, Lichdom on', () => {
    setup();
    const s = necro(); s.traits.push(libraryRow('traits', libraryEntry('traits', 'The Ritual')));
    const r = applyPatch(s, { race: 'Lich', level: 10, traits: { add: ['Lichdom'], remove: ['The Ritual'] } }, look);
    assert.equal(r.ok, true, r.error);
    const L = r.sheet;
    assert.equal(L.race, 'Lich');
    assert.equal(L.level, 10);
    // its own spells, and the Lich race's (cheaper Life Drain and Raise Dead)
    for (const a of ['All Life Must End', 'Hex', 'Life Drain (Lich)', 'Raise Dead (Lich)']) assert.ok(L.abilities.some(x => x.name === a), a);
    assert.ok(L.traits.some(t => t.name === 'Undead'));
    assert.ok(L.traits.some(t => t.name === 'Lichdom'));
    assert.ok(!L.traits.some(t => t.name === 'The Ritual'));
    assert.equal(L.skills.find(x => x.name === 'Necrotic Magic').level, 99, 'its own skill level kept');
});

test('Blessed Virgin carries the calling (hidden, celestial-calling): Blessed, a female virgin (card), level 10; raised up, the Celestial race brings Divinity', () => {
    setup();
    const D = libraryEntry('traits', 'Blessed Virgin');
    assert.equal(isHiddenRow(D), true);
    assert.equal(D.effects, 'celestial-calling');
    const s = necro({ attrs: { Vigor: 5, Acuity: 5, Guile: 8 }, traits: [{ name: 'Devout' }, { name: 'Blessed' }, { name: 'Patron Contract' }] });
    setRace(s, 'Human');
    const card = { gender: 'female', sexualexperience: 'virgin' };
    assert.equal(canTake(s, 'traits', D, { card }).allowed, true, canTake(s, 'traits', D, { card }).reason);
    assert.equal(canTake(s, 'traits', D, { card: { ...card, sexualexperience: 'experienced' } }).allowed, false);
    assert.equal(canTake(s, 'traits', D, { card: { ...card, gender: 'male' } }).allowed, false);
    const r = applyPatch({ ...s, traits: [...s.traits, D] }, { race: 'Celestial', level: 10, traits: { add: ['Ascended'], remove: ['Blessed Virgin'] } }, look);
    assert.equal(r.ok, true, r.error);
    assert.equal(r.sheet.race, 'Celestial');
    assert.ok(r.sheet.traits.some(t => t.name === 'Patron Contract') && r.sheet.traits.some(t => t.name === 'Ascended') && r.sheet.traits.some(t => t.name === 'Divinity'));
    assert.ok(!r.sheet.traits.some(t => t.name === 'Blessed Virgin'));
    assert.ok(CORE_TRAITS.find(t => t.name === 'Construct').effects.startsWith('construct;'));
});

test("War God's Trial and Mail order bride!: requirements, hidden; the War God Incarnate (Deathless) and the Russian Doll (non-living, free moves, Appearance +20, Matryoshka)", () => {
    setup();
    const W = libraryEntry('traits', "War God's Trial");
    assert.equal(isHiddenRow(W), true);
    assert.equal(W.description, 'The war god judges you. Prove yourself worthy');
    assert.equal(W.effects, 'war-gods-trial');
    const fighter = () => necro({ attrs: { Vigor: 12, Acuity: 5, Guile: 5 }, skills: [{ name: 'Polearms', attr: 'Vigor', level: 99 }], traits: [{ name: "War God's Favor" }, { name: "War God's Curse" }], abilities: [] });
    assert.equal(canTake(fighter(), 'traits', W).allowed, true, canTake(fighter(), 'traits', W).reason);
    const mage = fighter(); mage.traits.push({ name: 'Magic Capacity' });
    assert.equal(canTake(mage, 'traits', W).allowed, false, 'no magic capacity');
    const weak = fighter(); weak.skills[0].level = 98;
    assert.equal(canTake(weak, 'traits', W).allowed, false, 'a melee skill at 99');
    const E = libraryEntry('traits', 'Mail order bride!');
    assert.equal(E.description, 'Flee, Flee and seek freedom');
    assert.equal(E.effect, '', 'hidden: nothing told the AI');
    assert.equal(E.effects, 'express-shipping');
    assert.equal(isHiddenRow(E), true);
    const bride = necro({ skills: [{ name: 'Athletics', attr: 'Vigor', level: 99 }], traits: [{ name: 'Shipped' }, { name: 'Heavy-feet' }, { name: 'Sluggish' }], abilities: [] });
    assert.equal(canTake(bride, 'traits', E).allowed, true, canTake(bride, 'traits', E).reason);
    const god = libraryEntry('races', 'War God Incarnate');
    assert.ok(god.traits.includes('Deathless'));
    assert.equal(libraryEntry('traits', 'Deathless').effects, 'deathless; rise-again', 'Deathless revives once a fight');
    // the Ancient Dragon's breath burns whoever it kills to a crisp (a destroyed body: nothing brings it back)
    const breath = libraryEntry('abilities', 'Fire Breath (Ancient Dragon)');
    assert.match(breath.effects, /corpse destroyed/);
    assert.doesNotMatch(libraryEntry('abilities', 'Fire Breath (Young Dragon)')?.effects || '', /corpse/);
    const doll = libraryEntry('races', 'Russian Doll');
    assert.match(doll.stats, /Appearance \+20/);
    assert.deepEqual(doll.traits, ['Doll-body', 'Matryoshka']);
    assert.equal(libraryEntry('traits', 'Doll-body').effects, 'non-living; free-moves');
    bride.traits.push({ name: 'Mail order bride!' });
    const r = applyPatch(bride, { race: 'Russian Doll', level: 10, traits: { add: ['Living Doll'], remove: ['Heavy-feet'] } }, look);
    assert.equal(r.ok, true, r.error);
    assert.ok(!r.sheet.traits.some(t => t.name === 'Heavy-feet'), 'heavy feet gone');
    assert.ok(r.sheet.traits.some(t => t.name === 'Matryoshka') && r.sheet.traits.some(t => t.name === 'Mail order bride!') && r.sheet.traits.some(t => t.name === 'Living Doll'));
    assert.equal(libraryEntry('traits', 'Living Doll').noEarn, true);
});

test('review fixes: a Celestial carries death-ward; Blessed Virgin is open to Human or Elf only (not Celestial)', () => {
    setup();
    assert.match(libraryEntry('races', 'Celestial').effects, /death-ward/);
    const B = libraryEntry('traits', 'Blessed Virgin');
    const card = { gender: 'female', sexualexperience: 'virgin' };
    const s = necro({ level: 10, attrs: { Vigor: 5, Acuity: 5, Guile: 8 }, traits: [{ name: 'Blessed' }], abilities: [] });
    setRace(s, 'Elf');
    assert.equal(canTake(s, 'traits', B, { card }).allowed, true, canTake(s, 'traits', B, { card }).reason);
    assert.equal(canTake(s, 'traits', B, { card, Level: 11 }).allowed, false, 'a level 10 perk: not at 11');
    setRace(s, 'Celestial');
    assert.equal(canTake(s, 'traits', B, { card }).allowed, false);
});

test('Lenny, NO!: between Bunny lover and It was so fluffy...; needs Bunny lover, level 4 and Acuity below 1; its melee attacks wreck what blocks them', () => {
    setup();
    const L = libraryEntry('traits', 'Lenny, NO!');
    assert.equal(L.effects, 'lenny-no');
    assert.equal(L.description, 'Your melee attacks smash what blocks them: a shield (or another held item) that blocks one is destroyed.');
    const brute = (o = {}) => necro({ level: 4, attrs: { Vigor: 12, Acuity: 0, Guile: 5 }, skills: [], traits: [{ name: 'Bunny lover' }], abilities: [], ...o });
    assert.equal(canTake(brute(), 'traits', L).allowed, true, canTake(brute(), 'traits', L).reason);
    assert.equal(canTake(brute({ level: 3 }), 'traits', L).allowed, false, 'level 4');
    assert.equal(canTake(brute({ attrs: { Vigor: 12, Acuity: 1, Guile: 5 } }), 'traits', L).allowed, false, 'Acuity below 1');
    assert.equal(canTake(brute({ traits: [] }), 'traits', L).allowed, false, 'Bunny lover first');
    // It was so fluffy... now needs Lenny, NO! too
    const F = libraryEntry('traits', 'It was so fluffy...');
    assert.match(F.requires, /trait: Lenny, NO!/);
    assert.equal(canTake(brute({ level: 10 }), 'traits', F).allowed, false, 'not without Lenny, NO!');
    assert.equal(canTake(brute({ level: 10, traits: [{ name: 'Bunny lover' }, { name: 'Lenny, NO!' }] }), 'traits', F).allowed, true, canTake(brute({ level: 10, traits: [{ name: 'Bunny lover' }, { name: 'Lenny, NO!' }] }), 'traits', F).reason);
});
