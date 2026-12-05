// Audited bugs (changelog-2.md): creatures without arms get Combat Mode's beast hit locations; a troll's fire.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_RACES, CORE_TRAITS } from '../../src/library/core.js';

test('every race without arms (noArms) has the beast body; races with arms do not', () => {
    for (const r of CORE_RACES) {
        const body = /(^|;\s*)body beast(\s*;|$)/.test(r.effects);
        // the Hydra has its own body (its Many Heads trait: heads 3, the hydra body)
        if (r.name === 'Hydra') { assert.equal(body, false); assert.ok(r.noArms); continue; }
        // the Maw: no limbs and no eyes at all (the maw body)
        if (r.name === 'Maw') { assert.equal(body, false); assert.ok(r.noArms); assert.match(r.effects, /(^|;\s*)body maw(\s*;|$)/); continue; }
        assert.equal(body, r.noArms === true, `${r.name}: ${r.effects}`);
    }
    assert.match(CORE_RACES.find(r => r.name === 'Dragon').effects, /^immune fire; .*; body beast$/);
});

test('Regenerating: fire (and Burning) stops the healing (seared-by fire)', () => {
    assert.match(CORE_TRAITS.find(t => t.name === 'Regenerating').effects, /regeneration 6; weak fire; seared-by fire/);
});
