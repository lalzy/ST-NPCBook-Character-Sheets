// Abilities: spells, psionics, powers… (Spells and Abilities apart with the rules' spellKinds). Each row is Name | Kind | Cast time, then only the [+] blocks it needs
// (see ../abilityEditor.js), then its requirement blocks.
import { resourceNames, damageTypes, splitsSpells, isSpell, canSwitchSpells, isRaceRow } from '../../../engine/index.js';
import { esc } from '../../../utils/html.js';
import { rollDice } from '../../../integrations/rollDice/index.js';
import { emptyRow } from '../widgets.js';
import { effectNamesDatalist } from '../effectBlocks.js';
import { isLibraryDraft, opensAll } from '../../library.js';
import { abilityLevelLabel } from '../labels.js';
import { isOpen, cardToggle, cardLine, libSaveBtn, outline, delBtn, openGranted, grantedKey } from '../cards.js';
import { abilityEditor, USE_LABEL, HITS_LABEL, SAVE_LABEL, AIM_LABEL } from '../abilityEditor.js';
import { cardSummary } from '../lore.js';

export { USE_LABEL, HITS_LABEL, SAVE_LABEL, AIM_LABEL };

/** A Damage type field: any word, with the rules' damage types offered. */
export const dmgTypeField = (value, cls, attrs) => `<input class="text_pole ${cls}" ${attrs} value="${esc(value ?? '')}" list="gs-dmgtypes" placeholder="${esc(damageTypes()[0] || 'e.g. fire')}">`;
export const dmgTypesDatalist = () => `<datalist id="gs-dmgtypes">${damageTypes().map(x => `<option>${esc(x)}</option>`).join('')}</datalist>`;

const rollAbilityBtn = (a, lib) => (!lib && rollDice() && String(a.name || '').trim()
    ? `<button class="menu_button gs-ability-roll" data-name="${esc(a.name)}" title="Roll ${esc(a.name)}"><i class="fa-solid fa-wand-sparkles"></i></button>` : '');

/** What a granted ability does, to read (it is the abilities library's entry; edited there, not on the sheet). */
function grantedDetails(a) {
    const s = (v) => String(v ?? '').trim();
    const facts = [
        ['Kind', s(a.kind)],
        ['Rolled with', s(a.skill) || (s(a.hits) === 'auto' ? 'no roll' : '')],
        ['Use', [USE_LABEL[s(a.use)] || s(a.use), Number(a.range) ? `${a.range} yd` : ''].filter(Boolean).join(', ')],
        ['Aim', AIM_LABEL[s(a.aim)] || s(a.aim)],
        ['Hits', HITS_LABEL[s(a.hits)] || s(a.hits)],
        ['Cost', Number(a.cost) ? `${a.cost} ${s(a.resource)}`.trim() : ''],
        ['Cast time', Number(a.castTime) > 1 ? `${a.castTime} turns` : ''],
        ['Effects', s(a.effects)],
        ['Requires', s(a.requires)],
    ].filter(([, v]) => v);
    return `
                <div class="gs-granteddetails">
                  ${s(a.lore) ? `<div class="gs-dim"><i>${esc(s(a.lore))}</i></div>` : ''}
                  ${s(a.effect) ? `<div class="gs-tdesc">${esc(s(a.effect))}</div>` : ''}
                  ${facts.map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`).join('')}
                  <small class="gs-dim">Comes with ${esc(a.grantedBy)}. Edit it in the abilities library.</small>
                </div>`;
}

const bindRow = (f) => `class="text_pole gs-f" data-list="abilities" data-field="${f}"`;

const abilityRow = (data) => (a, i) => {
    // an ability a trait brings (its grants): shown, rollable, not edited here (it comes and goes with the trait)
    if (a.grantedBy) {
        const sum = [a.kind, a.effects, Number(a.cost) ? `${a.cost} ${a.resource || ''}`.trim() : ''].map(x => String(x || '').trim()).filter(Boolean).join(' · ');
        const key = grantedKey(a);
        const open = openGranted.has(key);
        const line = cardLine({ name: a.name, placeholder: '', summary: open ? '' : cardSummary(a, esc(sum)), right: `<span class="gs-level">${abilityLevelLabel(a)}</span>`, buttons: `${rollAbilityBtn(a, false)}<span class="gs-racelock" title="Comes with the trait ${esc(a.grantedBy)}"><i class="fa-solid fa-lock"></i> ${esc(a.grantedBy)}</span>` });
        return `
              <div class="gs-ability gs-card gs-granted${open ? '' : ' gs-closed'}${outline(a).cls}" data-granted="${esc(key)}"${outline(a).style}>
                ${open ? line.replace(cardToggle(false), cardToggle(true)).replace('title="Click to expand"', 'title="Click to collapse"') : line}
                ${open ? grantedDetails(a) : ''}
              </div>`;
    }
    const raw = data.abilities[i] || {};
    const lib = opensAll(data);
    const pools = resourceNames().map(r => [r, r]);
    const del = delBtn('abilities', raw);
    const swapBtn = (!isLibraryDraft(data) && canSwitchSpells(data) && isSpell(raw) && !isRaceRow(raw))
        ? `<button class="menu_button gs-swap-spell" data-i="${i}" title="BOOOM!: switch this spell outside of combat"><i class="fa-solid fa-shuffle"></i></button>` : '';
    if (!lib && !isOpen(raw)) {
        const sum = [raw.kind, raw.effects || (raw.fx && raw.fx !== 'none' ? raw.fx : ''), Number(raw.cost) ? `${raw.cost} ${raw.resource || ''}`.trim() : '', Number(raw.castTime) > 1 ? `${raw.castTime} turns` : '']
            .map(x => String(x || '').trim()).filter(Boolean).join(' · ');
        return `
              <div class="gs-ability gs-card gs-closed${outline(raw).cls}" data-i="${i}"${outline(raw).style}>
                ${cardLine({ name: raw.name, placeholder: 'New ability', summary: cardSummary(raw, esc(sum)), right: `<span class="gs-level">${abilityLevelLabel(a)}</span>`, buttons: `${rollAbilityBtn(a, isLibraryDraft(data))}${swapBtn}${isLibraryDraft(data) ? '' : libSaveBtn('abilities', raw)}${del}` })}
              </div>`;
    }
    const buttons = `${lib ? '' : cardToggle(true)}${rollAbilityBtn(a, isLibraryDraft(data))}${swapBtn}${lib ? '' : libSaveBtn('abilities', raw)}${del}`;
    return `
              <div class="gs-ability gs-card${outline(raw).cls}" data-i="${i}"${outline(raw).style}>
                ${abilityEditor(raw, bindRow, { mode: 'row', i, level: abilityLevelLabel(a), buttons, pools, poolAuto: '', data, list: 'abilities' })}
              </div>`;
};

const abilityAdds = (data, { spells = false } = {}) => `
            ${effectNamesDatalist()}
            ${dmgTypesDatalist()}
            <button class="menu_button gs-add" data-list="abilities" title="A new ability, made here">+ Create ability</button>
            ${isLibraryDraft(data) ? '' : `<button class="menu_button gs-libadd" data-kind="abilities" title="Pick from the ${spells ? 'spells in the abilities library' : 'abilities library'}">+ ${spells ? 'Spell' : 'Ability'}</button>`}`;

/**
 * Abilities. With the rules' spellKinds (Core: spell) the sheet lists them apart: Spells (picked: + Spell) and the other
 * Abilities (earned: a trait's, a race's), each only when the character has one; the buttons stay below. Without it: one
 * Abilities section, as always.
 */
export const abilities = (data, c) => {
    const row = abilityRow(data);
    if (!splitsSpells() || isLibraryDraft(data)) return `
          <section>
            <h5>Abilities <span class="gs-dim">spells, psionics, powers…</span></h5>
            ${c.abilities.map(row).join('') || emptyRow('None. Abilities are spells, psionics, powers or natural attacks that are not inventory items. Add only the blocks an ability needs: a cost, its success roll, what it does (its effects), a DC, a story note…')}
            ${abilityAdds(data)}
          </section>`;
    // each row keeps its index in c.abilities (the sheet's own rows first, then the granted ones)
    const all = c.abilities.map((a, i) => ({ a, i }));
    const spells = all.filter(x => isSpell(x.a));
    const others = all.filter(x => !isSpell(x.a));
    const part = (title, list, cls) => (list.length ? `
          <section class="${cls}">
            <h5>${title}</h5>
            ${list.map(x => row(x.a, x.i)).join('')}
          </section>` : '');
    return `${part('Spells', spells, 'gs-spells')}${part('Abilities', others, 'gs-abilities')}
          <section class="gs-abilityadds">
            ${abilityAdds(data, { spells: true })}
          </section>`;
};
