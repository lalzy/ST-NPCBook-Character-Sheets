import { esc } from '../../../utils/html.js';
import { reactionGroups } from '../../../rules/ruleset.js';
import { emptyRow } from '../widgets.js';
import { isLibraryDraft } from '../../library.js';
import { libSaveBtn } from '../cards.js';


const groupChip = (g, gi) => `
                  <span class="gs-group" data-gi="${gi}">
                    <input class="text_pole gs-g" data-field="who" value="${esc(g.who)}" placeholder="who it applies to" list="gs-who">
                    <input class="text_pole gs-g gs-num" type="number" data-field="mod" value="${esc(g.mod)}">
                    <button class="menu_button gs-delgroup" title="Remove group">✕</button>
                  </span>`;

const reactionRow = (lib) => (r, i) => `
              <div class="gs-reaction" data-i="${i}">
                <div class="gs-row">
                  <input class="text_pole gs-f" data-list="reactions" data-field="name" value="${esc(r.name)}" placeholder="Source, e.g. Friendly face">
                  <input class="text_pole gs-f gs-effect" data-list="reactions" data-field="effect" value="${esc(r.effect || '')}" placeholder="Notes (sent to the AI)">
                  <button class="menu_button gs-addgroup" title="Add group">+ group</button>
                  ${lib ? '' : libSaveBtn('reactions', r)}
                  <button class="menu_button gs-del" data-list="reactions" title="Remove">✕</button>
                </div>
                <div class="gs-groups">${(r.groups || []).map(groupChip).join('')}</div>
              </div>`;

export const reactions = (data) => `
          <section>
            <h5>Reaction modifiers</h5>
            ${data.reactions.map(reactionRow(isLibraryDraft(data))).join('') || emptyRow('None.')}
            <datalist id="gs-who">${reactionGroups().map(x => `<option>${x}</option>`).join('')}</datalist>
            <button class="menu_button gs-add" data-list="reactions" title="A new reaction modifier, made here">+ Create reaction modifier</button>
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="reactions" title="Pick from the reaction modifiers library">+ Reaction modifier</button>'}
          </section>`;
