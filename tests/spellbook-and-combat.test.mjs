import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_RULES } from '../src/core/core.js';
import { setRules, normalizeSheet, compute, canSwitchSpell, switchSpell } from '../src/engine/index.js';
import { sheetHtml } from '../src/ui/sheet/sections/index.js';
import { inCombat } from '../src/integrations/combat.js';
import { spellSchoolOf, cardColorOf, abilityTabOf } from '../src/ui/sheet/spellbookModal.js';

test('Core rules hide inline Abilities & Spells on Sheet tab by default, keep them in creation mode, and allow optional toggle', () => {
    const prevST = globalThis.SillyTavern;
    const prevWin = globalThis.window;
    const extSettings = {};
    globalThis.SillyTavern = { getContext: () => ({ extensionSettings: extSettings }) };
    globalThis.window = {};
    try {
        setRules(CORE_RULES);
        const sh = normalizeSheet({
            enabled: true,
            level: 5,
            attrs: { Vigor: 5, Acuity: 7, Guile: 5 },
            abilities: [{ name: 'Firebolt', kind: 'spell', category: 'Fire Magic', skill: 'Fire Magic' }],
        });
        const c = compute(sh);

        const normalHtml = sheetHtml(sh, c, {});
        assert.ok(!normalHtml.includes('gs-spells'), 'Inline spells should be hidden on Core rules Sheet tab by default');
        assert.ok(!normalHtml.includes('gs-abilityadds'), 'Inline ability add buttons should be hidden on Core rules Sheet tab by default');

        const creationHtml = sheetHtml(sh, c, { creation: true });
        assert.ok(creationHtml.includes('gs-spells'), 'Creation mode should still display spells');

        extSettings.NPC_Book_character_sheet = { showSheetAbilities: true };
        const optInHtml = sheetHtml(sh, c, {});
        assert.ok(optInHtml.includes('gs-spells'), 'Enabling showSheetAbilities should restore inline spells');
    } finally {
        globalThis.SillyTavern = prevST;
        globalThis.window = prevWin;
    }
});

test('inCombat() prefers window.CombatMode.isCombatActive() API', () => {
    const prev = globalThis.window;
    try {
        globalThis.window = { CombatMode: { isCombatActive: () => true } };
        assert.equal(inCombat(), true);
        globalThis.window = { CombatMode: { isCombatActive: () => false } };
        assert.equal(inCombat(), false);
        globalThis.window = { CombatMode: { api: { isCombatActive: () => true } } };
        assert.equal(inCombat(), true);
    } finally {
        globalThis.window = prev;
    }
});

test('Spellbook & Abilities helpers classify schools, colors, and innate vs spell-like tabs', () => {
    assert.equal(spellSchoolOf({ category: 'Fire Magic', skill: 'Fire Magic' }), 'Fire');
    assert.equal(cardColorOf({ category: 'Fire Magic' }, 'spells'), '#e53935');
    assert.equal(cardColorOf({ category: 'Arcane Magic' }, 'spells'), '#5c8df6');
    assert.equal(abilityTabOf({ kind: 'innate' }), 'innate');
    assert.equal(abilityTabOf({ kind: 'power' }), 'spell-like');
    assert.equal(abilityTabOf({ kind: 'prayer' }), 'spell-like');
});

test('BOOOM! allows 1-for-1 spell swap outside combat and blocks during combat without adding spells', () => {
    setRules(CORE_RULES);
    const sh = normalizeSheet({
        enabled: true,
        level: 10,
        attrs: { Vigor: 5, Acuity: 8, Guile: 5 },
        skills: [{ name: 'Fire Magic', level: 60 }, { name: 'Shock Magic', level: 60 }],
        traits: [{ name: 'Magic Capacity' }, { name: 'Insanity', kind: 'negative' }, { name: 'BOOOM!', effects: 'booom' }],
        abilities: [{ name: 'Firebolt', kind: 'spell', category: 'Fire Magic', skill: 'Fire Magic' }],
    });
    const replacement = { name: 'Lightning Bolt', kind: 'spell', category: 'Shock Magic', skill: 'Shock Magic', requires: 'skill: Shock Magic >= 20' };

    const blocked = canSwitchSpell(sh, 0, replacement, { inCombat: true });
    assert.equal(blocked.allowed, false);

    const res = switchSpell(sh, 0, replacement, { inCombat: false });
    assert.equal(res.ok, true);
    assert.equal(sh.abilities.length, 1, 'Spell count must remain 1 (1-for-1 swap only)');
    assert.equal(sh.abilities[0].name, 'Lightning Bolt');
});

test('Respec restores exact Level 1 creation state (never Level 0) via auto-captured level1Snapshot while keeping gear', async () => {
    const { applyPatch } = await import('../src/engine/index.js');
    setRules(CORE_RULES);
    const lv1 = normalizeSheet({
        enabled: true,
        created: true,
        level: 1,
        attrs: { Vigor: 7, Acuity: 4, Guile: 4 },
        skills: [{ name: 'Stealth', level: 20 }],
        traits: [{ name: 'Combat Reflexes' }],
        equipment: [{ name: 'Longsword', qty: 1 }],
        notes: 'Keep my story notes',
    });

    // Level 1 -> 2 automatically captures level1Snapshot
    const lv2 = applyPatch(lv1, {
        level: 2,
        attrs: { Vigor: 2 },
        mode: 'delta',
        skills: [{ name: 'Stealth', levelDelta: 15 }, { name: 'Bows', levelDelta: 20 }],
        traits: { add: ['Hardy'] },
    }, (_k, name) => ({ name }));
    assert.equal(lv2.ok, true, lv2.error);
    assert.equal(lv2.sheet.level, 2);
    assert.equal(lv2.sheet.attrs.Vigor, 9);
    assert.ok(lv2.sheet.level1Snapshot, 'level1Snapshot should be captured before applying Lv2');

    // Respec back to Level 1
    const respec = applyPatch(lv2.sheet, { reset: true });
    assert.equal(respec.ok, true);
    assert.equal(respec.sheet.level, 1, 'Must revert to Level 1, never Level 0');
    assert.equal(respec.sheet.attrs.Vigor, 7);
    assert.equal(respec.sheet.attrs.Acuity, 4);
    assert.equal(respec.sheet.attrs.Guile, 4);
    assert.deepEqual(respec.sheet.skills.map(s => [s.name, s.level]), [['Stealth', 20]]);
    assert.deepEqual(respec.sheet.traits.map(t => t.name), ['Combat Reflexes']);
    assert.equal(respec.sheet.equipment[0].name, 'Longsword');
    assert.equal(respec.sheet.notes, 'Keep my story notes');
});

test('Respec for legacy characters without level1Snapshot unwinds undoHistory back to Level 1', async () => {
    const { applyPatch } = await import('../src/engine/index.js');
    setRules(CORE_RULES);
    const legacyLv3 = normalizeSheet({
        enabled: true,
        created: true,
        level: 3,
        attrs: { Vigor: 8, Acuity: 4, Guile: 4 },
        skills: [{ name: 'Stealth', level: 35 }],
        traits: [{ name: 'Combat Reflexes' }, { name: 'Hardy' }],
    });
    const undoHistory = [
        { fromLevel: 1, toLevel: 2, patch: { skills: [{ name: 'Stealth', levelDelta: 15 }], level: 2 } },
        { fromLevel: 2, toLevel: 3, patch: { attrs: { Vigor: 1 }, mode: 'delta', traits: { add: ['Hardy'] }, level: 3 } },
    ];
    const respec = applyPatch(legacyLv3, { reset: true, undoHistory });
    assert.equal(respec.ok, true);
    assert.equal(respec.sheet.level, 1);
    assert.equal(respec.sheet.attrs.Vigor, 7);
    assert.deepEqual(respec.sheet.skills.map(s => [s.name, s.level]), [['Stealth', 20]]);
    assert.deepEqual(respec.sheet.traits.map(t => t.name), ['Combat Reflexes']);
});

test('archetypeForSheet returns mortal Archetype title and vetoes when Ascended', async () => {
    const { archetypeForSheet } = await import('../src/ui/archetypes.js');
    assert.deepEqual(
        archetypeForSheet({ level: 10, traits: [{ name: 'Bridge-cover' }] }),
        { title: 'Vanguard', traitName: 'Bridge-cover' },
    );
    assert.deepEqual(
        archetypeForSheet({ level: 10, traits: [{ name: 'BOOOM!' }] }),
        { title: 'Madness Incarnate', traitName: 'BOOOM!' },
    );
    // Ascended veto: Ascension key, Ascended outcome trait, or Level > 10 all return null
    assert.equal(archetypeForSheet({ level: 10, traits: [{ name: "War God's Trial" }] }), null);
    assert.equal(archetypeForSheet({ level: 10, traits: [{ name: 'Bridge-cover' }, { name: 'Incarnate' }] }), null);
    assert.equal(archetypeForSheet({ level: 11, traits: [{ name: 'Bridge-cover' }] }), null);
});


