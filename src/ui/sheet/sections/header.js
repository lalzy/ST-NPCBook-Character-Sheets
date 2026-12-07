import { rules, rulesConfigured } from '../../../engine/index.js';
import { esc } from '../../../utils/html.js';
import { budgetLine } from '../guard.js';

export const header = (data = {}) => `
          <div class="gs-head">
            <b>${esc(rules().name || 'Character sheet')}</b>
            <button type="button" class="menu_button gs-archetypes" title="View Level 10 Archetype skill trees & requirements"><i class="fa-solid fa-sitemap"></i> Archetypes</button>
          </div>
          ${budgetLine(data)}
          ${rulesConfigured() ? '' : '<div class="gs-dim gs-norules">No rules set up yet, so derived stats and defenses are blank. Fill them in from your own rulebook under Extensions → NPC Book - Character Sheet → Rules.</div>'}`;
