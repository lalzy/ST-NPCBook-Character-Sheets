// Abilities: spells, psionics, powers… Each row is Name | Kind | Cast time, then only the [+] blocks it needs
// (see ../abilityEditor.js), then its requirement blocks.
import { resourceNames, damageTypes } from '../../../engine/index.js';
import { esc } from '../../../utils/html.js';
import { rollDice } from '../../../integrations/rollDice/index.js';
import { emptyRow } from '../widgets.js';
import { effectsDatalist } from '../effectsPicker.js';
import { isLibraryDraft } from '../../library.js';
import { abilityLevelLabel } from '../labels.js';
import { isOpen, cardToggle, cardLine, libSaveBtn } from '../cards.js';
import { abilityEditor, USE_LABEL, HITS_LABEL, SAVE_LABEL, AIM_LABEL, STAT_LABEL, DOES_LABEL } from '../abilityEditor.js';

export { USE_LABEL, HITS_LABEL, SAVE_LABEL, AIM_LABEL, STAT_LABEL };
/** Older name of the effect labels (Combat Mode-style fx words). */
export const FX_LABEL = { ...DOES_LABEL, heal: 'Restore health', fp: 'Restore stamina', none: 'No automatic effect' };

/** A Damage type field: any word, with the rules' damage types offered. */
export const dmgTypeField = (value, cls, attrs) => `<input class="text_pole ${cls}" ${attrs} value="${esc(value ?? '')}" list="gs-dmgtypes" placeholder="${esc(damageTypes()[0] || 'e.g. fire')}">`;
export const dmgTypesDatalist = () => `<datalist id="gs-dmgtypes">${damageTypes().map(x => `<option>${esc(x)}</option>`).join('')}</datalist>`;

const rollAbilityBtn = (a, lib) => (!lib && rollDice() && String(a.name || '').trim()
    ? `<button class="menu_button gs-ability-roll" data-name="${esc(a.name)}" title="Roll ${esc(a.name)}"><i class="fa-solid fa-wand-sparkles"></i></button>` : '');

const bindRow = (f) => `class="text_pole gs-f" data-list="abilities" data-field="${f}"`;

const abilityRow = (data) => (a, i) => {
    const raw = data.abilities[i] || {};
    const lib = isLibraryDraft(data);
    const pools = resourceNames().map(r => [r, r]);
    const del = '<button class="menu_button gs-del" data-list="abilities" title="Remove">✕</button>';
    if (!lib && !isOpen(raw)) {
        const sum = [raw.kind, raw.effects || (raw.fx && raw.fx !== 'none' ? raw.fx : ''), Number(raw.cost) ? `${raw.cost} ${raw.resource || ''}`.trim() : '', Number(raw.castTime) > 1 ? `${raw.castTime} turns` : '']
            .map(x => String(x || '').trim()).filter(Boolean).join(' · ');
        return `
              <div class="gs-ability gs-card gs-closed" data-i="${i}">
                ${cardLine({ name: raw.name, placeholder: 'New ability', summary: esc(sum), right: `<span class="gs-level">${abilityLevelLabel(a)}</span>`, buttons: `${rollAbilityBtn(a, lib)}${libSaveBtn('abilities', raw)}${del}` })}
              </div>`;
    }
    const buttons = `${lib ? '' : cardToggle(true)}${rollAbilityBtn(a, lib)}${lib ? '' : libSaveBtn('abilities', raw)}${del}`;
    return `
              <div class="gs-ability gs-card" data-i="${i}">
                ${abilityEditor(raw, bindRow, { mode: 'row', i, level: abilityLevelLabel(a), buttons, pools, poolAuto: '', data, list: 'abilities' })}
              </div>`;
};

export const abilities = (data, c) => `
          <section>
            <h5>Abilities <span class="gs-dim">spells, psionics, powers…</span></h5>
            ${c.abilities.map(abilityRow(data)).join('') || emptyRow('None. Abilities are spells, psionics, powers or natural attacks that are not inventory items. Add only the blocks an ability needs: a cost, its success roll, what it does (damage, restore, buff…), a DC, a story note…')}
            ${effectsDatalist()}
            ${dmgTypesDatalist()}
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="abilities" title="Search the abilities library"><i class="fa-solid fa-magnifying-glass"></i> + From library</button>'}
            <button class="menu_button gs-add" data-list="abilities">+ New ability</button>
          </section>`;
