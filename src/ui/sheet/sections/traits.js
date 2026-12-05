// Traits: name and notes, then any number of blocks: Set as negative (else positive), Non-earnable, Effect, Stat increase /
// decrease, and requirement blocks (Required skill / attribute / ability / trait).
import { esc } from '../../../utils/html.js';
import { emptyRow } from '../widgets.js';
import { effectNamesDatalist } from '../effectBlocks.js';
import { isLibraryDraft } from '../../library.js';
import { rowBlocks } from '../rowBlocks.js';
import { reqBlocks } from '../requirements.js';
import { isOpen, cardToggle, cardLine, libSaveBtn, delBtn, outline } from '../cards.js';
import { traitCategories } from '../../../rules/ruleset.js';
import { cardSummary } from '../description.js';
import { isHiddenRow } from '../../../engine/traits.js';

/** The trait's section (the rules' traitCategories): only when the rules have sections, or the trait names one. */
const categoryField = (t) => (traitCategories().length || String(t.category || '').trim() ? `
                <input class="text_pole gs-f gs-tcat" data-list="traits" data-field="category" value="${esc(t.category || '')}" placeholder="Section" list="gs-traitcats" title="The section it is listed under (the rules' trait categories)">` : '');

/** A closed trait: its notes, effects and stat changes on one line. */
const traitSummary = (t) => esc((isHiddenRow(t) ? [t.effect] : [t.noEarn ? 'non-earnable' : '', t.effect, t.effects, t.stats]).map(x => String(x || '').trim()).filter(Boolean).join(' · '));

/** A hidden trait's effect and stat blocks on a character's sheet (not in the library): none, only that its workings are hidden. */
const HIDDEN_NOTE = '<div class="gs-dim gs-hiddenrow">Its workings are hidden.</div>';

const traitRow = (data, lib) => (t, i) => (!lib && !isOpen(t) ? `
            <div class="gs-trait gs-card gs-closed gs-trait-${t.kind === 'negative' ? 'negative' : 'positive'}${outline(t).cls}" data-i="${i}"${outline(t).style}>
              ${cardLine({ name: t.name, placeholder: 'New trait', summary: cardSummary(t, traitSummary(t)), buttons: `${libSaveBtn('traits', t)}${delBtn('traits', t)}` })}
            </div>` : `
            <div class="gs-trait gs-card gs-trait-${t.kind === 'negative' ? 'negative' : 'positive'}${outline(t).cls}" data-i="${i}"${outline(t).style}>
              <div class="gs-row">
                ${lib ? '' : cardToggle(true)}
                <input class="text_pole gs-f gs-tname" data-list="traits" data-field="name" value="${esc(t.name)}" placeholder="Name"${t.race ? ' disabled' : ''}>
                <input class="text_pole gs-f gs-effect" data-list="traits" data-field="effect" value="${esc(t.effect || '')}" placeholder="Notes (sent to the AI)">${categoryField(t)}
                ${lib ? '' : libSaveBtn('traits', t)}
                ${delBtn('traits', t)}
              </div>
              ${!lib && isHiddenRow(t) ? HIDDEN_NOTE : rowBlocks(data, 'traits', t, { negative: true })}
              ${reqBlocks(data, 'traits', t)}
            </div>`);

export const traits = (data) => `
          <section>
            <h5>Traits <span class="gs-dim">positive unless set as negative</span></h5>
            ${data.traits.map(traitRow(data, isLibraryDraft(data))).join('') || emptyRow('—')}
            ${effectNamesDatalist()}
            <datalist id="gs-traitcats">${traitCategories().map(x => `<option>${esc(x)}</option>`).join('')}</datalist>
            <button class="menu_button gs-add" data-list="traits" title="A new trait, made here">+ Create trait</button>
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="traits" title="Pick from the traits library">+ Trait</button>'}
          </section>`;
