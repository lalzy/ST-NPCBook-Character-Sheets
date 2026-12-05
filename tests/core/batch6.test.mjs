// Batch 6 (CORE-RULES-2.md): trait-granted abilities send their effects to Combat; the four retired traits are gone;
// the Dragon and the Hydra are Awesome Beasts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules } from '../../src/engine/index.js';
import { sheetMacros } from '../../src/engine/macros.js';
import { CORE_RULES } from '../../src/core/core.js';
import { CORE_TRAITS, CORE_RACES, CORE_SKILLS, CORE_ABILITIES } from '../../src/library/core.js';
import { seedCoreLibraries } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';

const A = (name) => CORE_ABILITIES.find(a => a.name === name);
const fresh = () => { setRules(CORE_RULES); resetLibraries(); seedCoreLibraries(); };
const sheet = (o = {}) => ({ enabled: true, attrs: { Body: 12, Mind: 5, Personality: 5 }, skills: [], traits: [], abilities: [], reactions: [], equipment: [], ...o });

test('an ability a trait grants sends its effects to Combat, under its own name', () => {
    fresh();
    // every grant names an ability of the library
    for (const t of CORE_TRAITS) for (const g of t.grants || []) assert.ok(A(g), `${t.name} → ${g}`);
    const withGrants = CORE_TRAITS.filter(t => Array.isArray(t.grants) && t.grants.some(g => String(A(g)?.effects || '').trim()));
    assert.ok(withGrants.length > 0);
    // batch 9: a granted row with its own requires (Spellsword's channels) needs it met, so every skill is at 99 here
    const skills = CORE_SKILLS.map(x => ({ name: x.name, attr: x.attr, level: 99 }));
    for (const t of withGrants) {
        const ms = sheetMacros(sheet({ traits: [t], skills }));
        for (const g of t.grants.filter(x => String(A(x)?.effects || '').trim())) {
            const mine = ms.filter(m => m.from === g && m.row === 'ability');
            assert.ok(mine.length > 0, `${t.name} → ${g}: ${JSON.stringify(ms)}`);
        }
    }
});

test('an ability the sheet has itself is not sent twice', () => {
    fresh();
    const t = CORE_TRAITS.find(x => x.grants?.includes('Smash'));
    const own = { ...A('Smash') };
    const ms = sheetMacros(sheet({ traits: [t], abilities: [own] }));
    const once = ms.filter(m => m.from === 'Smash' && m.name === 'push');
    assert.equal(once.length, 1, JSON.stringify(ms));
});

// batch 9 brings a new 'Field medic' (lower case m: a free bandage once a turn); the retired 'Field Medic' stays gone
test('Scholar, Shadow, Field Medic and Striking are no Core traits any more', () => {
    for (const n of ['Scholar', 'Shadow', 'Field Medic', 'Striking']) assert.ok(!CORE_TRAITS.some(t => t.name === n), n);
    const st = CORE_TRAITS.find(t => t.name === 'Silver-tongued');
    assert.match(String(st.effects), /silver-tongue/);
});

test('the Dragon and the Hydra are Awesome Beasts', () => {
    for (const n of ['Dragon', 'Hydra']) {
        const r = CORE_RACES.find(x => x.name === n);
        const names = (r.traits || []).map(t => (typeof t === 'string' ? t : t?.name));
        assert.ok(names.includes('Awesome Beast'), `${n}: ${names}`);
    }
});
