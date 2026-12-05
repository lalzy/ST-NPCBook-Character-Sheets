// Trait and skill rows: blocks (Set as negative · Effect · Stat increase / decrease), skill stats and effects, the skills library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRules, compute, sheetFromLLM } from '../../src/engine/index.js';
import { CORE_RULES } from '../../src/core/core.js';
import { putLibraryEntry, LIBRARY_KINDS } from '../../src/library/store.js';
import { resetLibraries } from '../setup-st.mjs';
import { statParts, statText } from '../../src/ui/sheet/rowBlocks.js';

test('stat blocks: text to parts and back', () => {
    const parts = statParts('Body +3; Health -1');
    assert.deepEqual(parts.map(p => [p.label, p.amount]), [['Body', 3], ['Health', -1]]);
    assert.equal(statText(parts), 'Body +3; Health -1');
    assert.equal(statText([{ label: 'Mind', amount: -0 }]), 'Mind -0');
});


