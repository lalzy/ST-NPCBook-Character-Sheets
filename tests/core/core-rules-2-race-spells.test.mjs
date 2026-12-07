// The race balance pass (CORE-RULES-2.md): the Russian Doll is silicone (it heals), Maiden Song is a Holy spell once a
// day, the Celestial's Divine Heal, the Lich's cheaper spells and its skills at 99.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, setRace, normalizeSheet } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { seedCoreLibraries, libraryEntry } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const A = (n) => libraryEntry('abilities', n);
const sheet = () => normalizeSheet({ enabled: true, created: true, level: 10, attrs: { Vigor: 5, Acuity: 10, Guile: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [] });

test('the Russian Doll is silicone, not porcelain: soft as skin, it heals', () => {
    setup();
    assert.match(libraryEntry('races', 'Russian Doll').effect, /silicone/);
    assert.match(libraryEntry('traits', 'Doll-body').lore, /^Silicone/);
    for (const n of ['Matryoshka', 'Doll-body']) assert.doesNotMatch(JSON.stringify(libraryEntry('traits', n)), /porcelain/i, n);
    assert.doesNotMatch(libraryEntry('traits', 'Doll-body').effects, /no-heal/);
});

test('Maiden Song: a Holy spell, once a day, never learned; the Celestial casts Divine Heal (2 Fatigue, 3d6, first aid) in place of Mend', () => {
    setup();
    const m = A('Maiden Song');
    assert.equal(m.kind, 'spell');
    assert.equal(m.category, 'Holy Magic');
    assert.match(m.effects, /once-a-day/);
    assert.equal(m.noEarn, true);
    const c = libraryEntry('races', 'Celestial');
    assert.ok(c.abilities.includes('Divine Heal') && !c.abilities.includes('Mend'));
    const d = A('Divine Heal');
    assert.equal(d.cost, 2);
    assert.equal(d.resource, 'Fatigue');
    assert.equal(d.effects, 'heal 3d6; first-aid');
    assert.equal(d.noEarn, true);
});

test('the Lich: Life Drain 2, Dread 1, Raise Dead 4 Fatigue and 1 turn; its race skills start at 99', () => {
    setup();
    assert.deepEqual([A('Life Drain (Lich)').cost, A('Dread (Lich)').cost, A('Raise Dead (Lich)').cost], [2, 1, 4]);
    assert.equal(A('Raise Dead (Lich)').castTime, 1);
    assert.equal(A('Life Drain (Lich)').effects, A('Life Drain').effects, 'the same spell, cheaper');
    assert.equal(A('Life Drain').cost, 5, 'the learned one is unchanged');
    const s = sheet();
    setRace(s, 'Lich');
    for (const n of ['Necrotic Magic', 'Cold Magic', 'Lore']) assert.equal(s.skills.find(x => x.name === n)?.level, 99, n);
    assert.equal(s.skills.find(x => x.name === 'Lore').attr, libraryEntry('skills', 'Lore').attr, 'the library\'s skill');
    for (const n of ['Life Drain (Lich)', 'Dread (Lich)', 'Raise Dead (Lich)']) assert.ok(s.abilities.some(a => a.name === n), n);
});
