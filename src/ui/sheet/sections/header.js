import { rules, rulesConfigured } from '../../../engine/index.js';
import { esc } from '../../../utils/html.js';
import { newGameOn, budgetLine } from '../guard.js';

/** New-game mode's Override switch (top right of the sheet): this sheet can be built freely. */
const overrideToggle = (data) => (newGameOn(data) ? `
            <label class="gs-override checkbox_label" title="New-game mode is on: this sheet must fit the rules' starting budget. Override mode lets you build it freely (prerequisites are still checked).">
              <input type="checkbox" class="gs-override-cb" ${data.ruleOverride ? 'checked' : ''}> Override mode
            </label>` : '');

export const header = (data = {}) => `
          <div class="gs-head">
            <b>${esc(rules().name || 'Character sheet')}</b>
            ${overrideToggle(data)}
          </div>
          ${budgetLine(data)}
          ${rulesConfigured() ? '' : '<div class="gs-dim gs-norules">No rules set up yet, so derived stats and defenses are blank. Fill them in from your own rulebook under Extensions → NPC Book - Character Sheet → Rules.</div>'}`;
