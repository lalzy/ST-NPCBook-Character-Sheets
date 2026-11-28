// Trait and skill rows: blocks (Set as negative · Effect · Stat increase / decrease), skill stats and effects, the skills library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, sheetFromLLM } from '../src/engine/index.js';
import { CORE_RULES } from '../src/core/core.js';
import { putLibraryEntry, resetLibraries, LIBRARY_KINDS } from '../src/library/store.js';
import { statParts, statText } from '../src/ui/sheet/rowBlocks.js';

test('stat blocks: text to parts and back', () => {
    const parts = statParts('Body +3; Health -1');
    assert.deepEqual(parts.map(p => [p.label, p.amount]), [['Body', 3], ['Health', -1]]);
    assert.equal(statText(parts), 'Body +3; Health -1');
    assert.equal(statText([{ label: 'Mind', amount: -0 }]), 'Mind -0');
});

test('a skill\'s stat blocks count on the sheet, like a trait\'s', () => {
    setRules(CORE_RULES);
    const base = { enabled: true, attrs: { Body: 5, Mind: 5, Personality: 5 } };
    const c = compute({ ...base, skills: [{ name: 'Athletics', attr: 'Body', level: 1, stats: 'Body +2' }] });
    assert.equal(c.attrs.Body, 7);
});

test('the skills library exists and the AI\'s skills use it', () => {
    setRules(CORE_RULES);
    resetLibraries();
    assert.ok(LIBRARY_KINDS.skills);
    putLibraryEntry('skills', { name: 'Lockpicking', attr: 'Mind', diff: '', effect: 'opens locks', stats: 'Mind +1', effects: '' });
    const sh = sheetFromLLM({ skills: [['Lockpicking', 3]] });
    const sk = sh.skills.find(s => s.name === 'Lockpicking');
    assert.equal(sk.effect, 'opens locks');
    assert.equal(sk.stats, 'Mind +1');
    assert.equal(sk.level, 3);
    resetLibraries();
});
