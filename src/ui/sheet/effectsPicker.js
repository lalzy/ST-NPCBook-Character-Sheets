// The effects field of a trait, ability, item or attack. With Combat Mode: the effects picked from its effects library,
// shown as chips, plus a search box over the library. Without Combat Mode: free text ("a; b 2").
import { esc } from '../../utils/html.js';
import { effectLibrary, splitEffect, effectEntries, combatEffects } from '../../integrations/combat.js';
import { effectNamesDatalist } from './effectBlocks.js';

/**
 * `cls` / `attrs`: the classes and data attributes of the field as the sheet's handlers know it
 * (e.g. 'gs-f', 'data-list="abilities" data-field="effects"', or 'gs-bf', 'data-field="effects"').
 */
export function effectsField(value, cls, attrs, placeholder = 'e.g. haste; resist cold') {
    const lib = effectLibrary();
    if (!lib) return `<input class="text_pole ${cls}" ${attrs} value="${esc(value ?? '')}" placeholder="${esc(placeholder)}" title="Free text: Combat Mode is not installed, so there is no effects library to pick from. Separate with ;">`;
    const byName = new Map(lib.map(e => [e.name, e]));
    for (const e of lib) for (const a of e.aliases || []) if (!byName.has(a)) byName.set(a, e);
    const chips = effectEntries(value).map((entry, k) => {
        const { name, rest } = splitEffect(entry);
        const d = byName.get(name);
        return `<span class="gs-fxchip${d ? '' : ' gs-fxbad'}" title="${esc(d ? d.text || d.name : `"${name}" is not in Combat Mode's effects library: it does nothing until an effect of that name is added there`)}">${esc(name)}${rest ? ` <i>${esc(rest)}</i>` : ''}<button class="gs-fxrm" data-k="${k}" title="Remove">✕</button></span>`;
    }).join('');
    return `<span class="gs-fxpick">
        <input type="hidden" class="${cls} gs-fxval" ${attrs} value="${esc(value ?? '')}">
        ${chips}
        <input class="text_pole gs-fxadd" list="gs-fxlist" placeholder="+ effect (search)" title="Pick an effect from Combat Mode's effects library. If it takes values, type them after the name (e.g. resist cold).">
      </span>`;
}

/** The search list of the effects pickers (once per rendered section); '' without Combat Mode. */
export function effectsDatalist() {
    const lib = effectLibrary();
    if (!lib) return '';
    return `${effectNamesDatalist()}<datalist id="gs-fxlist">${lib.map(e => `<option value="${esc(e.name)}${e.params.length ? ' ' : ''}">${esc([e.params.length ? `${e.name} <${e.params.join('> <')}>` : '', e.text].filter(Boolean).join(' · '))}</option>`).join('')}</datalist>`;
}

/** Wire the pickers in `host` (delegated; call once per host). */
export function bindEffectsPickers(host) {
    const write = (pick, list) => {
        const val = pick.find('.gs-fxval');
        val.val(list.join('; '));
        val.trigger('input');
        val.trigger('change'); // redraws (the chips)
    };
    host.on('click.gs', '.gs-fxrm', (e) => {
        e.preventDefault();
        const pick = $(e.currentTarget).closest('.gs-fxpick');
        const list = effectEntries(pick.find('.gs-fxval').val());
        list.splice(Number($(e.currentTarget).data('k')), 1);
        write(pick, list);
    });
    const add = (el) => {
        const raw = String(el.value || '').trim();
        if (!raw) return;
        const pick = $(el).closest('.gs-fxpick');
        const { name, rest } = splitEffect(raw);
        const fx = combatEffects();
        if (!fx || !fx.has(name)) { toastr.warning(`"${raw}" is not in Combat Mode's effects library. Pick one from the list, or add it to the library first (Extensions → Combat Mode → Effects library).`, 'Character sheet'); return; }
        const list = effectEntries(pick.find('.gs-fxval').val());
        list.push(rest ? `${name} ${rest}` : name);
        el.value = '';
        write(pick, list);
    };
    host.on('change.gs', '.gs-fxadd', (e) => {
        // a pick from the list with params: let the user type the values first (Enter adds)
        const { name, rest } = splitEffect(e.target.value);
        const d = (effectLibrary() || []).find(x => x.name === name);
        if (d?.params?.length && !rest) return;
        add(e.target);
    });
    host.on('keydown.gs', '.gs-fxadd', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(e.target); } });
}
