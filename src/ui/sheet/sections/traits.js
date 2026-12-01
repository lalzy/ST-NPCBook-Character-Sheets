// Traits: name and notes, then any number of blocks: Set as negative (else positive), Non-earnable, Effect, Stat increase /
// decrease, and requirement blocks (Required skill / attribute / ability / trait).
import { esc } from '../../../utils/html.js';
import { emptyRow } from '../widgets.js';
import { effectsDatalist } from '../effectsPicker.js';
import { isLibraryDraft } from '../../library.js';
import { rowBlocks } from '../rowBlocks.js';
import { reqBlocks } from '../requirements.js';
import { isOpen, cardToggle, cardLine, libSaveBtn } from '../cards.js';

/** A closed trait: its notes, effects and stat changes on one line. */
const traitSummary = (t) => esc([t.noEarn ? 'non-earnable' : '', t.effect, t.effects, t.stats].map(x => String(x || '').trim()).filter(Boolean).join(' · '));

const traitRow = (data, lib) => (t, i) => (!lib && !isOpen(t) ? `
            <div class="gs-trait gs-card gs-closed gs-trait-${t.kind === 'negative' ? 'negative' : 'positive'}" data-i="${i}">
              ${cardLine({ name: t.name, placeholder: 'New trait', summary: traitSummary(t), buttons: `${libSaveBtn('traits', t)}<button class="menu_button gs-del" data-list="traits" title="Remove">✕</button>` })}
            </div>` : `
            <div class="gs-trait gs-card gs-trait-${t.kind === 'negative' ? 'negative' : 'positive'}" data-i="${i}">
              <div class="gs-row">
                ${lib ? '' : cardToggle(true)}
                <input class="text_pole gs-f gs-tname" data-list="traits" data-field="name" value="${esc(t.name)}" placeholder="Name">
                <input class="text_pole gs-f gs-effect" data-list="traits" data-field="effect" value="${esc(t.effect || '')}" placeholder="Notes (sent to the AI)">
                ${lib ? '' : libSaveBtn('traits', t)}
                <button class="menu_button gs-del" data-list="traits" title="Remove">✕</button>
              </div>
              ${rowBlocks(data, 'traits', t, { negative: true })}
              ${reqBlocks(data, 'traits', t)}
            </div>`);

export const traits = (data) => `
          <section>
            <h5>Traits <span class="gs-dim">positive unless set as negative</span></h5>
            ${data.traits.map(traitRow(data, isLibraryDraft(data))).join('') || emptyRow('—')}
            ${effectsDatalist()}
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="traits" title="Search the traits library"><i class="fa-solid fa-magnifying-glass"></i> + From library</button>'}
            <button class="menu_button gs-add" data-list="traits">+ New trait</button>
          </section>`;
