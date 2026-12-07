// Traits: Name | Lore, then the Description (what it does, for the player), then the Story note (for the AI, only where
// it matters outside a fight), then any number of blocks: Set as negative (else positive), Non-earnable, Effect, Stat
// increase / decrease, and requirement blocks (Required skill / attribute / ability / trait). A closed card and the
// listings show Name | Lore and the Description, never the Story note.
import { esc } from '../../../utils/html.js';
import { emptyRow } from '../widgets.js';
import { effectNamesDatalist } from '../effectBlocks.js';
import { isLibraryDraft, opensAll } from '../../library.js';
import { rowBlocks } from '../rowBlocks.js';
import { reqBlocks } from '../requirements.js';
import { isOpen, cardToggle, cardLine, libSaveBtn, delBtn, outline } from '../cards.js';
import { traitCategories } from '../../../rules/ruleset.js';
import { loreAfterName, descriptionLine } from '../lore.js';
import { isHiddenRow } from '../../../engine/traits.js';

/** The trait's section (the rules' traitCategories): only when the rules have sections, or the trait names one. */
const categoryField = (t) => (traitCategories().length || String(t.category || '').trim() ? `
                <input class="text_pole gs-f gs-tcat" data-list="traits" data-field="category" value="${esc(t.category || '')}" placeholder="Section" list="gs-traitcats" title="The section it is listed under (the rules' trait categories)">` : '');

/** A hidden trait's effect and stat blocks on a character's sheet (not in the library): none, only that its workings are hidden. */
const HIDDEN_NOTE = '<div class="gs-dim gs-hiddenrow">Its workings are hidden.</div>';

const traitRow = (data, lib) => (t, i) => (!lib && !isOpen(t) ? `
            <div class="gs-trait gs-card gs-closed gs-trait-${t.kind === 'negative' ? 'negative' : 'positive'}${outline(t).cls}" data-i="${i}"${outline(t).style}>
              ${cardLine({ name: t.name, afterName: loreAfterName(t), placeholder: 'New trait', buttons: `${isLibraryDraft(data) ? '' : libSaveBtn('traits', t)}${delBtn('traits', t)}` })}
              ${descriptionLine(t)}
            </div>` : `
            <div class="gs-trait gs-card gs-trait-${t.kind === 'negative' ? 'negative' : 'positive'}${outline(t).cls}" data-i="${i}"${outline(t).style}>
              <div class="gs-row">
                ${lib ? '' : cardToggle(true)}
                <input class="text_pole gs-f gs-tname" data-list="traits" data-field="name" value="${esc(t.name)}" placeholder="Name"${t.race ? ' disabled' : ''}>
                <input class="text_pole gs-f gs-tlore gs-loref" data-list="traits" data-field="lore" value="${esc(t.lore || '')}" placeholder="Lore (flavor, never sent to the AI)">${categoryField(t)}
                ${lib ? '' : libSaveBtn('traits', t)}
                ${delBtn('traits', t)}
              </div>
              <div class="gs-row"><textarea class="text_pole gs-f gs-tdescf" data-list="traits" data-field="description" rows="2" placeholder="Description: what it does, in plain words (shown to the player, never sent to the AI)">${esc(t.description || '')}</textarea></div>
              ${!isLibraryDraft(data) && isHiddenRow(t) ? HIDDEN_NOTE : `<div class="gs-row"><input class="text_pole gs-f gs-effect" data-list="traits" data-field="effect" value="${esc(t.effect || '')}" placeholder="Story note (sent to the AI): only what matters outside a fight and isn't on the sheet" title="Sent to the AI with the trait. Only for what it can use outside a fight (or on a dice roll), that the sheet doesn't already show, and that changes how the AI plays the character or the world."></div>
              ${rowBlocks(data, 'traits', t, { negative: true })}`}
              ${reqBlocks(data, 'traits', t)}
            </div>`);

export const traits = (data) => `
          <section>
            <h5>Traits <span class="gs-dim">positive unless set as negative</span></h5>
            ${data.traits.map(traitRow(data, opensAll(data))).join('') || emptyRow('—')}
            ${effectNamesDatalist()}
            <datalist id="gs-traitcats">${traitCategories().map(x => `<option>${esc(x)}</option>`).join('')}</datalist>
            <button class="menu_button gs-add" data-list="traits" title="A new trait, made here">+ Create trait</button>
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="traits" title="Pick from the traits library">+ Trait</button>'}
          </section>`;
