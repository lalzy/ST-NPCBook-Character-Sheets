// Trait and skill rows: name and notes, then optional blocks added with [+] buttons, any number of each:
//   Set as negative (traits only; without it a trait is positive) · Effect (one Combat Mode effect) ·
//   Stat increase / Stat decrease (a stat by name and an amount).
// Stored as before, so every reader keeps working: kind ('negative' | ''), effects ("a; b 2"), stats ("Body +3; Health -1").
import { attrKeys, secondaryList, statLabel } from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { effectEntries, splitEffect, effectLibrary } from '../../integrations/combat.js';

/** Effect blocks added but not picked yet (UI state only): row → how many. */
export const pendingFx = new WeakMap();

/** "Body +3; Health -1" → [{ label, amount }] (parts that don't read are kept as label with amount 0). */
export function statParts(text) {
    return String(text ?? '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean).map(part => {
        const m = part.match(/^(.*?)\s*([+-−]\s*\d+(?:\.\d+)?)$/);
        return m ? { label: m[1].trim(), amount: Number(m[2].replace(/\s+/g, '').replace('−', '-')) } : { label: part, amount: 0 };
    });
}
/** A decrease (a negative amount, -0 too: a decrease being typed). */
export const isDown = (n) => n < 0 || Object.is(n, -0);
export const statText = (parts) => parts.map(p => `${p.label} ${isDown(p.amount) ? '-' : '+'}${Math.abs(p.amount)}`).join('; ');

/** The stats a block can change: attributes, secondary stats, defenses, then the sheet's skills. */
export function statChoices(data) {
    const skills = [...new Set((data?.skills || []).map(s => String(s.name || '').trim()).filter(Boolean))];
    return [...attrKeys().map(k => statLabel(k)), ...secondaryList().map(x => x.label || x.key), 'Dodge', 'Parry', 'Block', 'Defense', ...skills];
}

const opt = (v, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(v)}</option>`;

/** The blocks and [+] buttons of one row (`list`: 'traits' | 'skills'). */
export function rowBlocks(data, list, row, { negative = false } = {}) {
    const out = [];
    if (negative && row.kind === 'negative') out.push(`<div class="gs-rblock gs-rb-neg"><span>Negative</span><button class="menu_button gs-rbdel" data-type="negative" title="Remove: the ${list === 'traits' ? 'trait' : 'row'} is positive again">✕</button></div>`);
    const lib = effectLibrary();
    effectEntries(row.effects).forEach((entry, k) => {
        const { name, rest } = splitEffect(entry);
        const d = lib ? lib.find(e => e.name === name || (e.aliases || []).includes(name)) : null;
        const bad = lib && !d;
        out.push(`<div class="gs-rblock gs-rb-fx${bad ? ' gs-fxbad' : ''}"><span>Effect</span>
            <input class="text_pole gs-rbfx" data-k="${k}" list="gs-fxlist" value="${esc(rest ? `${name} ${rest}` : name)}" title="${esc(d ? d.text || d.name : bad ? `"${name}" is not in Combat Mode's effects library` : 'An effect, with its values after the name (resist cold)')}">
            <button class="menu_button gs-rbdel" data-type="effect" data-k="${k}" title="Remove">✕</button></div>`);
    });
    for (let n = 0; n < (pendingFx.get(row) || 0); n++) {
        out.push(`<div class="gs-rblock gs-rb-fx"><span>Effect</span><input class="text_pole gs-rbfx" data-k="new" list="gs-fxlist" placeholder="pick an effect (search)"><button class="menu_button gs-rbdel" data-type="pending" title="Remove">✕</button></div>`);
    }
    const choices = statChoices(data);
    statParts(row.stats).forEach((p, k) => {
        const up = !isDown(p.amount);
        out.push(`<div class="gs-rblock gs-rb-${up ? 'up' : 'down'}"><span>Stat ${up ? 'increase' : 'decrease'}</span>
            <select class="text_pole gs-rbstat" data-k="${k}" data-part="label">${choices.includes(p.label) ? '' : opt(p.label, p.label)}${choices.map(c => opt(c, p.label)).join('')}</select>
            <b>${up ? '+' : '−'}</b><input class="text_pole gs-rbstat gs-num" type="number" min="0" data-k="${k}" data-part="amount" value="${esc(Math.abs(p.amount))}">
            <button class="menu_button gs-rbdel" data-type="stat" data-k="${k}" title="Remove">✕</button></div>`);
    });
    const add = (type, label, title) => `<button class="menu_button gs-rbadd" data-type="${type}" title="${esc(title)}">+ ${label}</button>`;
    return `<div class="gs-rblocks" data-list="${list}">${out.join('')}
        <div class="gs-addblocks">${negative && row.kind !== 'negative' ? add('negative', 'Set as negative', 'Without it the trait is positive') : ''}${add('effect', 'Effect', 'A Combat Mode effect (what it does in a fight)')}${add('up', 'Stat increase', 'A stat it raises, always on')}${add('down', 'Stat decrease', 'A stat it lowers, always on')}</div></div>`;
}

/** Wire the blocks (delegated; call once per host). `rowOf(el)` → the row object; `draw()` redraws. */
export function bindRowBlocks(host, data, draw) {
    const rowOf = (el) => {
        const box = $(el).closest('.gs-rblocks');
        const list = box.data('list');
        return data[list]?.[Number(box.closest('[data-i]').data('i'))];
    };
    host.on('click.gs', '.gs-rbadd', (e) => {
        e.preventDefault();
        const row = rowOf(e.currentTarget);
        if (!row) return;
        const type = $(e.currentTarget).data('type');
        if (type === 'negative') row.kind = 'negative';
        if (type === 'effect') pendingFx.set(row, (pendingFx.get(row) || 0) + 1);
        if (type === 'up' || type === 'down') {
            const parts = statParts(row.stats);
            parts.push({ label: statChoices(data)[0] || 'Stat', amount: type === 'up' ? 1 : -1 });
            row.stats = statText(parts);
        }
        draw();
    });
    host.on('click.gs', '.gs-rbdel', (e) => {
        e.preventDefault();
        const row = rowOf(e.currentTarget);
        if (!row) return;
        const type = $(e.currentTarget).data('type');
        const k = Number($(e.currentTarget).data('k'));
        if (type === 'negative') row.kind = '';
        if (type === 'pending') pendingFx.set(row, Math.max(0, (pendingFx.get(row) || 0) - 1));
        if (type === 'effect') { const l = effectEntries(row.effects); l.splice(k, 1); row.effects = l.join('; '); }
        if (type === 'stat') { const p = statParts(row.stats); p.splice(k, 1); row.stats = statText(p); }
        draw();
    });
    host.on('change.gs', '.gs-rbfx', (e) => {
        const row = rowOf(e.target);
        if (!row) return;
        const raw = String(e.target.value || '').trim();
        const k = $(e.target).data('k');
        const l = effectEntries(row.effects);
        if (k === 'new') { if (!raw) return; l.push(raw); pendingFx.set(row, Math.max(0, (pendingFx.get(row) || 0) - 1)); }
        else if (raw) l[Number(k)] = raw; else l.splice(Number(k), 1);
        row.effects = l.join('; ');
        draw();
    });
    host.on('change.gs', '.gs-rbstat', (e) => {
        const row = rowOf(e.target);
        if (!row) return;
        const k = Number($(e.target).data('k'));
        const p = statParts(row.stats);
        if (!p[k]) return;
        if ($(e.target).data('part') === 'label') p[k].label = String(e.target.value);
        else { const n = Math.abs(Number(e.target.value) || 0); p[k].amount = isDown(p[k].amount) ? -n : n; }
        row.stats = statText(p);
        draw();
    });
}
