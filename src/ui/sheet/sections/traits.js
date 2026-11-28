import { TRAIT_KINDS, parseTraitStats } from '../../../engine/index.js';
import { esc } from '../../../utils/html.js';
import { emptyRow } from '../widgets.js';
import { effectsField, effectsDatalist } from '../effectsPicker.js';
import { isLibraryDraft } from '../../library.js';

const KIND_LABEL = { '': '—', positive: 'Positive', negative: 'Negative' };
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/** What the stats field reads as ("Body +3 · Dodge -1"), or what it couldn't read. */
function statsNote(t) {
    const raw = String(t.stats || '').trim();
    if (!raw) return '';
    const got = parseTraitStats(raw);
    if (!got.length) return '<span class="gs-warn" title="Write each as a name and a number: Body +3; Limb Health -1">?</span>';
    return `<span class="gs-dim" title="${esc(got.map(m => `${m.target} ${signed(m.amount)}`).join(', '))}">✓</span>`;
}

const traitRow = (lib) => (t, i) => `
            <div class="gs-row gs-trait gs-trait-${esc(t.kind || 'none')}" data-i="${i}">
                <input class="text_pole gs-f" data-list="traits" data-field="name" value="${esc(t.name)}" placeholder="Name">
                <select class="text_pole gs-f gs-traitkind" data-list="traits" data-field="kind" title="Positive or negative trait">${['', ...TRAIT_KINDS].map(k => `<option value="${k}" ${k === (t.kind || '') ? 'selected' : ''}>${KIND_LABEL[k]}</option>`).join('')}</select>
                <input class="text_pole gs-f gs-traitstats" data-list="traits" data-field="stats" value="${esc(t.stats || '')}" placeholder="Stats, e.g. Body +3; Dodge -1" title="Always-on stat changes: attributes, secondary stats, skills or defenses by name, each with + or - and a number">${statsNote(t)}
                <input class="text_pole gs-f gs-effect" data-list="traits" data-field="effect" value="${esc(t.effect || '')}" placeholder="Notes">
                ${effectsField(t.effects, 'gs-f gs-effect', 'data-list="traits" data-field="effects"', 'Effects, e.g. immune-bleeding; berserk')}
                ${lib ? '' : '<button class="menu_button gs-libsave" data-kind="traits" title="Save to the traits library"><i class="fa-solid fa-bookmark"></i></button>'}
                <button class="menu_button gs-del" data-list="traits" title="Remove">✕</button>
            </div>`;

export const traits = (data) => `
          <section>
            <h5>Traits <span class="gs-dim">positive and negative: stats and effects</span></h5>
            ${data.traits.map(traitRow(isLibraryDraft(data))).join('') || emptyRow('—')}
            ${effectsDatalist()}
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="traits" title="Search the traits library"><i class="fa-solid fa-magnifying-glass"></i> + From library</button>'}
            <button class="menu_button gs-add" data-list="traits">+ New trait</button>
          </section>`;
