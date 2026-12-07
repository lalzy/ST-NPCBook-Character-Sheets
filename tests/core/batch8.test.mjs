// Batch 8 (CORE-RULES-2.md): the character's level lives on the sheet; the new traits; "N of:" requirements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, normalizeSheet, compute, unmetRequires, canTake, applyPatch, setRace, defaultSheet } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_ABILITIES } from '../../src/library/core.js';
import { seedCoreLibraries } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const T = (name) => { const t = CORE_TRAITS.find(x => x.name === name); assert.ok(t, name); return t; };
const sheet = (o = {}) => normalizeSheet({ enabled: true, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, ...o });

test('level: on the sheet (Core starts at 1), in the computed sheet, set by applyChanges, read by requirements', () => {
    fresh();
    assert.equal(defaultSheet().level, 1);
    assert.deepEqual(CORE_RULES.levels, { start: 1 });
    const sh = sheet({ level: 4 });
    assert.equal(compute(sh).level, 4);
    assert.equal(normalizeSheet({ level: 'x' }).level, 1);
    const p = applyPatch(sh, { level: 5 });
    assert.equal(p.ok, true);
    assert.equal(p.sheet.level, 5);
    assert.equal(applyPatch(sh, { level: -1 }).ok, false);
    assert.equal(unmetRequires(sh, 'Level >= 4').length, 0);
    assert.equal(unmetRequires(sh, 'Level >= 5').length, 1);
    assert.equal(unmetRequires(sh, 'Level >= 5', { Level: 5 }).length, 0, 'a level-up checks the next level');
});

test('Healthy boy and Big brain: +1 Health / Max Fatigue a level; Vigor / Acuity 14', () => {
    fresh();
    const base = compute(sheet({ level: 10 })).values;
    const hb = compute(sheet({ level: 10, traits: [T('Healthy boy'), T('Big brain')] })).values;
    assert.equal(hb.Health - base.Health, 10);
    assert.equal(hb.Fatigue - base.Fatigue, 10);
    assert.equal(compute(sheet({ level: 3, traits: [T('Healthy boy')] })).values.Health - compute(sheet({ level: 3 })).values.Health, 3);
    assert.equal(canTake(sheet({ attrs: { Vigor: 13, Acuity: 5, Guile: 5 } }), 'traits', T('Healthy boy')).allowed, false);
    assert.equal(canTake(sheet({ attrs: { Vigor: 14, Acuity: 5, Guile: 5 } }), 'traits', T('Healthy boy')).allowed, true);
    assert.equal(canTake(sheet({ attrs: { Vigor: 5, Acuity: 14, Guile: 5 } }), 'traits', T('Big brain')).allowed, true);
});

test("Can't catch me!, I am the wind!, Shipped: the chain, and set values", () => {
    fresh();
    const start = sheet({ attrs: { Vigor: 6, Acuity: 6, Guile: 5 } });
    assert.equal(canTake(start, 'traits', T("Can't catch me!")).allowed, false);
    const fast = sheet({ race: 'Human', attrs: { Vigor: 6, Acuity: 6, Guile: 5 }, traits: [T('Pathfinder'), T('Fleet-footed')] });
    assert.equal(canTake(fast, 'traits', T("Can't catch me!")).allowed, true);
    const c0 = compute(fast).values;
    const c1 = compute({ ...fast, traits: [...fast.traits, T("Can't catch me!")] }).values;
    assert.equal(c1.Initiative - c0.Initiative, 5);
    assert.equal(c1.Move - c0.Move, 2);
    const wind = { ...fast, traits: [...fast.traits, T("Can't catch me!")] };
    assert.equal(canTake(wind, 'traits', T('I am the wind!')).allowed, true);
    const windy = { ...wind, traits: [...wind.traits, T('I am the wind!')] };
    assert.equal(canTake(windy, 'traits', T('Shipped')).allowed, false, 'needs Heavy-feet too');
    const heavy = { ...windy, traits: [...windy.traits, T('Heavy-feet')] };
    assert.equal(canTake(heavy, 'traits', T('Shipped')).allowed, true);
    assert.equal(canTake({ ...heavy, race: 'Elf' }, 'traits', T('Shipped')).allowed, false, 'Human only');
    const shipped = { ...heavy, traits: [...heavy.traits, T('Shipped')] };
    const v = compute(shipped).values;
    assert.equal(v.Move, 20);
    assert.notEqual(v.Initiative, 99, 'Initiative 99 is the doll\'s (Living Doll)');
    // Mail order bride! (level 10): an ascension perk, no effect of its own; the Living Doll has Initiative 99
    // it needs Sluggish too
    assert.equal(canTake({ ...shipped, level: 10, skills: [{ name: 'Athletics', attr: 'Vigor', level: 99 }] }, 'traits', T('Mail order bride!')).allowed, false, 'needs Sluggish');
    const bride = { ...shipped, level: 10, skills: [{ name: 'Athletics', attr: 'Vigor', level: 99 }], traits: [...shipped.traits, T('Sluggish')] };
    assert.equal(canTake(bride, 'traits', T('Mail order bride!')).allowed, true, canTake(bride, 'traits', T('Mail order bride!')).reason);
    assert.equal(canTake({ ...bride, level: 9 }, 'traits', T('Mail order bride!')).allowed, false, 'level 10');
    const w0 = compute({ ...bride, traits: [...bride.traits, T('Mail order bride!')] }).values;
    assert.equal(w0.Initiative, compute(bride).values.Initiative, 'Mail order bride! changes nothing');
    const w = compute({ ...bride, traits: [...bride.traits, T('Mail order bride!'), T('Living Doll')] }).values;
    assert.equal(w.Initiative, 99);
    assert.equal(w.Move, 20);
});

test('Archmage: Acuity 12, level 10 exactly, three schools at 99; a school focus is allowed', () => {
    fresh();
    const skills = (n) => ['Fire Magic', 'Cold Magic', 'Shock Magic'].slice(0, n).map(name => ({ name, attr: 'Acuity', level: 99 }));
    const mage = (o = {}) => sheet({ level: 10, attrs: { Vigor: 5, Acuity: 12, Guile: 5 }, skills: skills(3), traits: [T('Magic Capacity')], ...o });
    assert.equal(canTake(mage(), 'traits', T('Archmage')).allowed, true, canTake(mage(), 'traits', T('Archmage')).reason);
    assert.equal(canTake(mage({ skills: skills(2) }), 'traits', T('Archmage')).allowed, false, 'two schools');
    assert.match(canTake(mage({ skills: skills(2) }), 'traits', T('Archmage')).reason, /3 of/);
    assert.equal(canTake(mage({ level: 9 }), 'traits', T('Archmage')).allowed, false, 'level 9');
    assert.equal(canTake(mage({ level: 9 }), 'traits', T('Archmage'), { Level: 10 }).allowed, true, 'the level-up to 10');
    assert.equal(canTake(mage({ attrs: { Vigor: 5, Acuity: 11, Guile: 5 } }), 'traits', T('Archmage')).allowed, false, 'Acuity 11');
    assert.equal(canTake(mage({ traits: [T('Magic Capacity'), T('Focused Caster (Fire)')] }), 'traits', T('Archmage')).allowed, true, 'a school focus: allowed now');
    assert.equal(canTake(mage({ level: 11 }), 'traits', T('Archmage')).allowed, false, 'level 10 only: not past it');
});

test('Bunny lover: Acuity under 2, counting the race (an Elf with Acuity 1 is Acuity 2) and set values (Insanity)', () => {
    fresh();
    assert.equal(canTake(sheet({ attrs: { Vigor: 5, Acuity: 1, Guile: 5 } }), 'traits', T('Bunny lover')).allowed, true);
    const elf = sheet({ attrs: { Vigor: 5, Acuity: 1, Guile: 5 } });
    setRace(elf, 'Elf');
    assert.equal(compute(elf).attrs.Acuity, 2);
    assert.equal(canTake(elf, 'traits', T('Bunny lover')).allowed, false, 'the Elf\'s +1 Acuity counts');
    elf.traits.push(T('Insanity'));
    assert.equal(canTake(elf, 'traits', T('Bunny lover')).allowed, true, 'Insanity: Acuity = 1');
    assert.notEqual(T('Bunny lover').kind, 'negative', 'batch 9: a positive trait');
    assert.equal(T('Bunny lover').category, 'Combat');
    assert.equal(T('Heavy-feet').kind, 'negative');
    assert.equal(T('Heavy-feet').effects, 'heavy-feet');
    assert.equal(T('Bunny lover').effects, 'bunny-lover');
});

test('Shield Bash (Bulwark): 1 Fatigue, pushes 1 yard', () => {
    assert.deepEqual(T('Bulwark').grants, ['Shield Bash']);
    const bash = CORE_ABILITIES.find(a => a.name === 'Shield Bash');
    assert.equal(bash.cost, 1);
    assert.match(bash.effects, /push 1(;|$)/);
});
