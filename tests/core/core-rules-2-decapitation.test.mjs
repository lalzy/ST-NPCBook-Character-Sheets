// Decapitation and the ascension fixes (CORE-RULES-2.md): Skeleton and Lich fight on headless and Reattach lost bones,
// the War God Incarnate's head is its end, Blessed Virgin and Divinity swapped, Living Doll / Matryoshka, and a race
// change for good drops the old race's traits and abilities and keeps everything else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, applyPatch, setRace } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS } from '../../src/library/core.js';
import { seedCoreLibraries, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const look = (kind, name) => { const e = libraryEntry(kind, name); return e ? libraryRow(kind, e) : null; };
const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const sheet = (o = {}) => ({ enabled: true, created: true, level: 10, attrs: { Vigor: 5, Acuity: 5, Guile: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [], ...o });

test('Skeleton and Lich: fight on without a head (survive-sever: head) and Reattach (regrow); the War God Incarnate dies for good headless', () => {
    setup();
    for (const r of ['Skeleton', 'Lich']) {
        const race = libraryEntry('races', r);
        assert.match(race.effects, /survive-sever: head/, r);
        assert.ok(race.abilities.includes('Reattach'), r);
        const re = libraryEntry('abilities', 'Reattach');
        assert.equal(re.effects, 'regrow', r);
        assert.equal(re.aim, 'self', r);
    }
    assert.match(libraryEntry('races', 'War God Incarnate').effects, /final-sever: head/);
    assert.match(libraryEntry('races', 'Zombie').effects || '', /^(?!.*survive-sever)/, 'only Skeleton and Lich');
});

test('Blessed Virgin is the hidden calling now; Divinity (Maiden Song) is what an ascended one gets in its place', () => {
    setup();
    const bv = CORE_TRAITS.find(t => t.name === 'Blessed Virgin');
    assert.equal(bv.description, 'Are you truly devoted?');
    assert.equal(bv.hidden, true);
    const dv = CORE_TRAITS.find(t => t.name === 'Divinity');
    assert.match(dv.description, /^Gives you Maiden Song/);
    assert.equal(dv.noEarn, true);
    assert.equal(dv.requires, undefined);
});

test('Living Doll is the doll\'s nature; Matryoshka is the shell (Shed Shell)', () => {
    setup();
    assert.equal(CORE_TRAITS.find(t => t.name === 'Living Doll').lore, 'Delivered!');
    assert.equal(CORE_TRAITS.find(t => t.name === 'Matryoshka').effects, 'nesting-shell');
    assert.ok(!CORE_TRAITS.some(t => t.name === 'Nesting Shell'));
    assert.deepEqual(libraryEntry('races', 'Russian Doll').traits, ['Doll-body', 'Matryoshka']);
});

test('a race change for good (an ascension): the old race\'s traits and abilities go; its skills, own traits, attributes and abilities stay', () => {
    setup();
    const s = sheet({ traits: [look('traits', 'Iron Will')], abilities: [look('abilities', 'Firebolt')] });
    setRace(s, 'Beastkin (Wolf)');
    s.skills.find(x => x.name === 'Survival').level = 60;
    const r = applyPatch(s, { race: 'Lich', level: 10, traits: { add: ['Lichdom'] } }, look);
    assert.equal(r.ok, true, r.error);
    const names = (k) => r.sheet[k].map(x => x.name);
    assert.ok(!names('traits').some(n => ['Beastkin (Wolf)', 'Unsettling', 'Mana-drained'].includes(n)), names('traits').join());
    assert.ok(!names('reactions').includes('Unsettling'), 'its race\'s reaction modifier goes');
    assert.ok(!names('abilities').includes('Bite'), 'its race\'s natural attack goes');
    assert.ok(names('traits').includes('Iron Will') && names('traits').includes('Lichdom') && names('traits').includes('Undead'));
    assert.ok(names('abilities').includes('Firebolt') && names('abilities').includes('Reattach'));
    const surv = r.sheet.skills.find(x => x.name === 'Survival');
    assert.equal(surv.level, 60, 'a skill of the old race stays at its level');
    assert.equal(surv.race, undefined, 'the character\'s own now');
    assert.deepEqual(r.sheet.attrs, s.attrs);
});

test('the level 10 perks have a color of their own (purple), kept on a sheet; other traits none', async () => {
    setup();
    const { LEVEL10_COLOR } = await import('../../src/library/core.js');
    const { entryColor } = await import('../../src/ui/sheet/cards.js').catch(() => ({}));
    const ten = CORE_TRAITS.filter(t => /(^|;)\s*Level == 10\s*(;|$)/.test(t.requires || ''));
    assert.ok(ten.length >= 14);
    for (const t of ten) assert.equal(t.color, LEVEL10_COLOR, t.name);
    assert.ok(CORE_TRAITS.filter(t => !ten.includes(t) && t.name !== 'Are you... Serious?').every(t => !t.color), 'only the level 10 perks (and what the fallback becomes)');
    assert.equal(CORE_TRAITS.find(t => t.name === 'Are you... Serious?').color, LEVEL10_COLOR);
    const r = applyPatch(sheet(), { traits: { add: ['Archmage'] } }, look);
    assert.equal(r.sheet.traits.find(t => t.name === 'Archmage').color, LEVEL10_COLOR, 'kept on the sheet');
    if (entryColor) {
        assert.equal(entryColor('traits', { name: 'x', color: LEVEL10_COLOR }), LEVEL10_COLOR);
        assert.equal(entryColor('traits', { name: 'x' }), '#4caf50');
    }
});

test('the ascension perks hold no effects of their own (only their trial); their effects are the ascended nature\'s', () => {
    setup();
    const T = (n) => CORE_TRAITS.find(t => t.name === n);
    const trial = { 'The Ritual': 'the-ritual', 'Blessed Virgin': 'celestial-calling', "War God's Trial": 'war-gods-trial', 'Mail order bride!': 'express-shipping', 'The Last Supper': '', Peacekeeper: 'stone-vow' };
    for (const [n, fx] of Object.entries(trial)) {
        assert.equal(T(n).effects || '', fx, n);
        assert.equal(T(n).stats || '', '', n);
        assert.ok(!T(n).grants && !T(n).overMax, n);
    }
    assert.equal(T('Living Doll').stats, 'Initiative = 99');
    assert.equal(T('Devoured').effects, 'last-supper');
    assert.equal(T('Unbroken').effects, 'peacekeeper');
});
