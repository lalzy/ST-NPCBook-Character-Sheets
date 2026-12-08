// Assembles the full sheet markup from its sections.
import { enableToggle, disabledSheet } from './toggle.js';
import { header } from './header.js';
import { attributes } from './attributes.js';
import { secondary } from './secondary.js';
import { traits } from './traits.js';
import { skills } from './skills.js';
import { abilities } from './abilities.js';
import { reactions } from './reactions.js';
import { inventory } from './inventory.js';
import { notes } from './footer.js';
import { loreToggle } from '../lore.js';
import { rules } from '../../../engine/index.js';
import { settings } from '../../../core/context.js';

export { disabledSheet };

function showInlineAbilities(opts) {
    if (opts.creation) return true;
    if (!rules().hideAbilitiesOnSheet) return true;
    try { return !!settings().showSheetAbilities; } catch { return false; }
}

export const sheetHtml = (data, c, opts = {}) => `
        <div class="gs-sheet">
          ${opts.creation ? '' : enableToggle(data)}
          <div class="gs-loretoggle-row">${loreToggle()}</div>
          ${header(data, c)}

          <div class="gs-grid2">
            <section>${attributes(data, c)}
            </section>
            <section>${secondary(data, c)}
            </section>
          </div>
          ${traits(data, c)}
          ${skills(data, c)}
          ${showInlineAbilities(opts) ? abilities(data, c) : ''}
          ${reactions(data, c)}
          ${opts.inventory === false ? '' : inventory(data, c)}
          ${notes(data)}
        </div>`;
