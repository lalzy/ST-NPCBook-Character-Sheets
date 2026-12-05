// The level 10 fallback (CORE-RULES-2.md): What a horrid mess only when no other level 10 perk can be taken ("no other:"),
// Are you... Serious? (nothing) for a second time, and the respec itself: applyChanges reset, a fresh level 1 of its race.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, canTake, applyPatch, setRace } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { seedCoreLibraries, libraryEntry, libraryRow } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const look = (kind, name) => { const e = libraryEntry(kind, name); return e ? libraryRow(kind, e) : null; };
const setup = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const sheet = (o = {}) => ({ enabled: true, created: true, level: 9, attrs: { Body: 5, Mind: 5, Personality: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [], ...o });

test('What a horrid mess: level 10, only when no other level 10 perk can be taken; Are you... Serious? is never earned', () => {
    setup();
    const H = look('traits', 'What a horrid mess');
    assert.equal(H.description, 'What have you done...');
    assert.equal(H.effects || '', '');
    const nobody = sheet();
    setRace(nobody, 'Human');
    assert.equal(canTake(nobody, 'traits', H, { Level: 10 }).allowed, true, canTake(nobody, 'traits', H, { Level: 10 }).reason);
    assert.equal(canTake(nobody, 'traits', H, { Level: 9 }).allowed, false, 'level 10');
    // a fire mage: Signature School (Fire) is open, so not the fallback
    const mage = sheet({ traits: [look('traits', 'Magic Capacity')], skills: [{ name: 'Fire Magic', attr: 'Mind', level: 40 }] });
    setRace(mage, 'Human');
    const r = canTake(mage, 'traits', H, { Level: 10 });
    assert.equal(r.allowed, false);
    assert.match(r.reason, /Signature School \(Fire\)/);
    const S = look('traits', 'Are you... Serious?');
    assert.equal(S.description, "You couldn't help it could you?");
    assert.equal(S.noEarn, true);
    assert.equal(S.effects || '', '');
});

test('reset: every spec gone, a fresh level 1 of its race; what it carries stays', () => {
    setup();
    const s = sheet({ level: 9, attrs: { Body: 8, Mind: 3, Personality: 6 }, sec: { Health: 2 }, skills: [{ name: 'Blades', attr: 'Body', level: 70 }],
        traits: [look('traits', 'Iron Will')], abilities: [look('abilities', 'Firebolt')], reactions: [{ name: 'Hates orcs', groups: [] }],
        equipment: [{ name: 'Longsword', qty: 1 }], held: { primary: 'Longsword', off: '' }, notes: 'mine', current: { Health: 3 } });
    setRace(s, 'Dwarf');
    const r = applyPatch(s, { reset: true }, look);
    assert.equal(r.ok, true, r.error);
    const n = r.sheet;
    assert.equal(n.level, 1);
    assert.equal(n.race, 'Dwarf');
    assert.deepEqual(n.attrs, { Body: 5, Mind: 5, Personality: 5 });
    assert.deepEqual(n.sec, {});
    assert.deepEqual(n.traits.map(t => t.name).sort(), ['Dwarf', 'Sluggish']);
    assert.deepEqual(n.skills.map(x => [x.name, x.level]), [['Axes and Maces', 5]], 'only its race\'s skill, at the baseline');
    assert.deepEqual(n.abilities, []);
    assert.deepEqual(n.reactions, []);
    assert.equal(n.current, undefined, 'fresh: full health');
    assert.deepEqual(n.equipment.map(x => x.name), ['Longsword']);
    assert.equal(n.held.primary, 'Longsword');
    assert.equal(n.notes, 'mine');
    assert.equal(n.enabled && n.created, true);
});
