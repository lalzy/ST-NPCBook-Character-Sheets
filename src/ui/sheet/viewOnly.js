// View-only sheets: with NPC Book - Progression on, character sheets can't be edited by hand (level-ups change them)
// unless the setting "Allow changing character sheets" is on. Rolls, opening cards, the Enable switch and New character
// sheet still work. Library entries being edited and the New character window are never view-only.
import { settings } from '../../core/context.js';
import { progressionActive } from '../../integrations/progression.js';
import { isLibraryDraft } from '../library.js';
import { creationDrafts } from './guard.js';

/** Is `data` (a sheet being shown) view-only now? */
export const viewOnly = (data) => !!data && progressionActive() && !settings().allowSheetEdits && !isLibraryDraft(data) && !creationDrafts.has(data);

// what still works on a view-only sheet: rolls, opening and closing cards, switching the sheet on / off, a new character
const KEEP = '.gs-roll, .gs-attack, .gs-ability-roll, .gs-cardtoggle, .gs-toggle, .gs-enable-cb, .gs-newchar';

/** Lock a drawn sheet (after every draw and refresh): its fields read-only, its edit buttons off, a line saying why. */
export function applyViewOnly(host, data) {
    if (!viewOnly(data)) return;
    host.find('input, select, textarea, button').not(KEEP).each((_, el) => {
        if ((el.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(el.type)) || el.tagName === 'TEXTAREA') el.readOnly = true;
        else el.disabled = true;
    });
    host.find('.gs-sheet').first().addClass('gs-viewonly');
    if (!host.find('.gs-viewonly-note').length) {
        host.find('.gs-sheet').first().prepend('<div class="gs-viewonly-note gs-dim"><i class="fa-solid fa-lock"></i> View only: with Progression on, the sheet changes by level-ups. Extensions → NPC Book - Character Sheet → <b>Allow changing character sheets</b> lets you edit it by hand.</div>');
    }
}
