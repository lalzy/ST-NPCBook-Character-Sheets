// The New character window: your own sheet is made here, within the rules' starting budget (rules.creation: pools,
// exchanges, locked secondary stats), with the sheet's own editor on a draft. Create character puts the draft on the
// sheet (switched on); after that the sheet is edited freely (level-ups take it past the budget).
import { normalizeSheet, checkCreation, creationRules } from '../../engine/index.js';
import { renderSheet } from './index.js';
import { creationDrafts, tell, nonEarnable } from './guard.js';
import { shieldPopup } from '../popupShield.js';
import { ctx } from '../../core/context.js';

/**
 * Open the window for `data` (the sheet being edited). Resolves true when a character was made (the sheet is now the
 * draft, switched on), false when cancelled. Rules without a starting budget: the sheet is just switched on.
 */
export async function openCreation(data, who = { prefix: '', key: 'user' }) {
    if (!creationRules()) { data.enabled = true; data.created = true; return true; }
    const c = ctx();
    const draft = normalizeSheet({ enabled: true });
    creationDrafts.add(draft);
    const html = `
      <div class="gs-create">
        <h3>New character</h3>
        <small class="gs-dim">Spend the starting points below; <b>Exchange…</b> trades points between pools as the rules allow. Prerequisites are checked. Everything must fit before the character is made.</small>
        <div class="gs-createhost"></div>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.CONFIRM, '', {
        okButton: 'Create character', cancelButton: 'Cancel', wide: true, large: true, allowVerticalScrolling: true,
        // Create character stays open until the draft fits the budget and has no non-earnable trait
        onClosing: (p) => {
            if (p.result !== c.POPUP_RESULT.AFFIRMATIVE) return true;
            const r = checkCreation(draft);
            if (!r.fits) { tell(`Character creation: ${r.reason}`); return false; }
            const unearned = draft.traits.filter(t => nonEarnable(t)).map(t => t.name);
            if (unearned.length) { tell(`Character creation: ${unearned.join(', ')} can't be taken by a new character (non-earnable). Add it on the sheet afterwards for a unique character.`); return false; }
            return true;
        },
    });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    renderSheet($(popup.dlg.querySelector('.gs-createhost')), draft, who, { creation: true });
    if (await showing !== c.POPUP_RESULT.AFFIRMATIVE) return false;
    const made = normalizeSheet(draft);
    delete made.creationTrades;
    for (const k of Object.keys(data)) delete data[k];
    Object.assign(data, made, { enabled: true, created: true });
    return true;
}
