// Character sheet editor: renders into `host` and edits `data` (a mutable draft owned by NPC Book).
import { normalizeSheet, compute } from '../../engine/index.js';
import { sheetHtml, disabledSheet } from './sections/index.js';
import { refreshComputed } from './refresh.js';
import { bindSheetEvents } from './events.js';
import { applyBudgetState } from './guard.js';
import { applyViewOnly } from './viewOnly.js';
import { setOwner } from '../../integrations/npcBook/owner.js';

/**
 * opts.inventory: false leaves the Inventory section out (a scene character: it is on the Inventory tab).
 * opts.creation: the New character window's draft (no Enable switch).
 */
export function renderSheet(host, data, who = { prefix: '', key: 'user' }, opts = {}) {
    // whose sheet it is: "card:" requirements read that character's NPC Book card
    setOwner(data, who?.key);
    // Fill in missing structure in place.
    const norm = normalizeSheet(data);
    for (const k of Object.keys(norm)) data[k] = norm[k];

    const draw = () => { host.html(data.enabled ? sheetHtml(data, compute(data), opts) : disabledSheet(data)); applyBudgetState(host, data); applyViewOnly(host, data); };
    const refresh = () => refreshComputed(host, data);

    bindSheetEvents(host, data, who, { draw, refresh });
    draw();
}
