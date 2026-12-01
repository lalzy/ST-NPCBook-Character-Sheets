// Requirement blocks of a skill, trait or ability row: [+] Required skill / attribute / trait / ability, any number of
// each (e.g. Expert Climber: Body 3, Climbing 40, Juggling 30). Stored as the row's `requires` text (engine/requires.js),
// which Sheet API canAcquire checks (a progression extension asks it before a level-up offers the entry).
// Every choice is picked from a list (the rules' attributes, the sheet's and the libraries' skills, traits, abilities).
import { attrKeys, secondaryList, statLabel, parseRequires, requiresText } from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { library } from '../../library/store.js';

const LABEL = { attr: 'Required attribute', skill: 'Required skill', trait: 'Required trait', ability: 'Required ability', other: 'Requires' };
const HINT = {
    attr: 'An attribute (or secondary stat) the character needs at least this value of',
    skill: 'A skill the character needs (at least this level, when one is given)',
    trait: 'A trait the character needs',
    ability: 'An ability the character needs',
};
/** Which requirement types each list offers, in button order. */
export const REQ_OF = { traits: ['skill', 'attr', 'ability', 'trait'], abilities: ['skill', 'attr', 'ability', 'trait'], skills: ['attr', 'trait', 'skill'] };
const LIST = { skill: 'skills', trait: 'traits', ability: 'abilities' };

const names = (rows) => (rows || []).map(r => String(r?.name ?? '').trim()).filter(Boolean);
function libNames(kind) { try { return names(library(kind)); } catch { return []; } }

/** The choices of a requirement type: attribute keys, or the sheet's and the library's names (each once). */
export function reqChoices(data, type, self = '') {
    if (type === 'attr') return [...attrKeys(), ...secondaryList().map(x => x.key)];
    const all = [...names(data?.[LIST[type]]), ...libNames(LIST[type])];
    const out = [];
    for (const n of all) if (n.toLowerCase() !== String(self).trim().toLowerCase() && !out.some(o => o.toLowerCase() === n.toLowerCase())) out.push(n);
    return out.sort((a, b) => a.localeCompare(b));
}

const opt = (v, label, sel) => `<option value="${esc(v)}"${String(v).toLowerCase() === String(sel ?? '').toLowerCase() ? ' selected' : ''}>${esc(label)}</option>`;

/** The requirement blocks and their [+] buttons for one row (`list`: 'traits' | 'skills' | 'abilities'). */
export function reqBlocks(data, list, row) {
    const types = REQ_OF[list] || [];
    const self = row?.name;
    const out = parseRequires(row?.requires).map((r, k) => {
        const del = `<button class="menu_button gs-reqdel" data-k="${k}" title="Remove">✕</button>`;
        if (r.type === 'other') return `<div class="gs-rblock gs-rb-req"><span>${LABEL.other}</span><input class="text_pole gs-reqf" data-k="${k}" data-part="text" value="${esc(r.text)}" title="A condition kept as written (e.g. Level >= 3)">${del}</div>`;
        const choices = reqChoices(data, r.type, self);
        const cur = r.type === 'attr' ? r.key : r.name;
        const known = choices.some(c => c.toLowerCase() === String(cur).toLowerCase());
        const sel = `<select class="text_pole gs-reqf" data-k="${k}" data-part="${r.type === 'attr' ? 'key' : 'name'}">${known ? '' : opt(cur, `${cur} (not found)`, cur)}${choices.map(c => opt(c, r.type === 'attr' ? statLabel(c) : c, cur)).join('')}</select>`;
        const min = r.type === 'attr' || r.type === 'skill'
            ? `<b>≥</b><input class="text_pole gs-reqf gs-num" type="number" data-k="${k}" data-part="min" value="${esc(r.min ?? '')}" placeholder="${r.type === 'skill' ? 'any' : '0'}" title="${r.type === 'skill' ? 'Lowest skill level (empty: any level)' : 'Lowest value'}">` : '';
        return `<div class="gs-rblock gs-rb-req"><span>${LABEL[r.type]}</span>${sel}${min}${del}</div>`;
    });
    const adds = types.filter(t => reqChoices(data, t, self).length)
        .map(t => `<button class="menu_button gs-reqadd" data-type="${t}" title="${esc(HINT[t])}">+ ${LABEL[t]}</button>`);
    return `<div class="gs-rblocks gs-reqblocks" data-list="${list}">${out.join('')}${adds.length ? `<div class="gs-addblocks">${adds.join('')}</div>` : ''}</div>`;
}

/** Wire the requirement blocks (delegated; once per host). */
export function bindRequirements(host, data, draw) {
    const rowOf = (el) => {
        const box = $(el).closest('.gs-reqblocks');
        return data[box.data('list')]?.[Number(box.closest('[data-i]').data('i'))];
    };
    host.on('click.gs', '.gs-reqadd', (e) => {
        e.preventDefault();
        const row = rowOf(e.currentTarget);
        if (!row) return;
        const type = String($(e.currentTarget).data('type'));
        const first = reqChoices(data, type, row.name)[0];
        if (!first) return;
        const parts = parseRequires(row.requires);
        parts.push(type === 'attr' ? { type, key: first, min: 1 } : type === 'skill' ? { type, name: first, min: null } : { type, name: first });
        row.requires = requiresText(parts);
        draw();
    });
    host.on('click.gs', '.gs-reqdel', (e) => {
        e.preventDefault();
        const row = rowOf(e.currentTarget);
        if (!row) return;
        const parts = parseRequires(row.requires);
        parts.splice(Number($(e.currentTarget).data('k')), 1);
        row.requires = requiresText(parts);
        draw();
    });
    host.on('change.gs', '.gs-reqf', (e) => {
        const row = rowOf(e.target);
        if (!row) return;
        const parts = parseRequires(row.requires);
        const p = parts[Number($(e.target).data('k'))];
        if (!p) return;
        const part = String($(e.target).data('part'));
        const v = String(e.target.value ?? '').trim();
        if (part === 'min') p.min = v === '' ? (p.type === 'skill' ? null : 0) : Number(v);
        else p[part] = v;
        row.requires = requiresText(parts);
        draw();
    });
}
