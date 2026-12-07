// Trait and skill rows: name and notes, then optional blocks added with [+] buttons, any number of each:
//   Set as negative (traits only; without it a trait is positive) · Non-earnable (traits only: a level-up can't give it) · Effect (one Combat Mode effect) ·
//   Stat increase / Stat decrease (traits: a stat by name and an amount) · Roll bonus / Roll penalty (skills: rollMods,
//   "Vigor +10": changes how likely that roll succeeds, not the stat) · Color (skills: an outline color, `color`).
// Stored as before, so every reader keeps working: kind ('negative' | ''), noEarn (true | left out), effects ("a; b 2"), stats ("Vigor +3; Health -1").
import { attrKeys, secondaryList, statLabel } from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { effectBlocks, effectAddButton } from './effectBlocks.js';
import { enforcing, tell } from './guard.js';
import { loreBlock, loreAddButton } from './lore.js';

/**
 * Character creation (the New character window's draft): what a row is by rule (negative or positive, its stat changes
 * and roll modifiers) is as its library entry has it. Changing it there would make points out of nothing (a positive
 * trait set as negative gives a trait back; a Stat increase adds an attribute point for free), so it is shown, not edited.
 */
const BUDGET_BLOCKS = ['negative', 'up', 'down', 'rollup', 'rolldown', 'stat', 'roll'];
const lockedMsg = 'Character creation: a trait\'s negative mark, stat changes and roll modifiers come from its library entry and can\'t be changed here. Change them on the sheet once the character is made.';


/** "Vigor +3; Health -1; Acuity = 1" → [{ label, amount, op }] (parts that don't read are kept as label with amount 0). */
export function statParts(text) {
    return String(text ?? '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean).map(part => {
        const eq = part.match(/^(.*?)\s*=\s*(-?\d+(?:\.\d+)?)$/);
        if (eq) return { label: eq[1].trim(), amount: Number(eq[2]), op: '=' };
        const m = part.match(/^(.*?)\s*([+-−]\s*\d+(?:\.\d+)?)$/);
        return m ? { label: m[1].trim(), amount: Number(m[2].replace(/\s+/g, '').replace('−', '-')), op: '' } : { label: part, amount: 0, op: '' };
    });
}
/** A decrease (a negative amount, -0 too: a decrease being typed). */
export const isDown = (n) => n < 0 || Object.is(n, -0);
export const statText = (parts) => parts.map(p => (p.op === '=' ? `${p.label} = ${p.amount}` : `${p.label} ${isDown(p.amount) ? '-' : '+'}${Math.abs(p.amount)}`)).join('; ');

/** The stats a block can change: attributes, secondary stats, defenses, then the sheet's skills. */
export function statChoices(data) {
    const skills = [...new Set((data?.skills || []).map(s => String(s.name || '').trim()).filter(Boolean))];
    return [...attrKeys().map(k => statLabel(k)), ...secondaryList().map(x => x.label || x.key), 'Dodge', 'Parry', 'Block', 'Defense', ...skills];
}

/** The rolls a skill's roll modifier can name: attributes, checks, Dodge, the sheet's skills and abilities. */
export function rollChoices(data) {
    const named = (l) => [...new Set((l || []).map(s => String(s?.name || '').trim()).filter(Boolean))];
    return [...attrKeys().map(k => statLabel(k)), ...secondaryList().filter(x => x.roll).map(x => x.roll), 'Dodge', ...named(data?.skills), ...named(data?.abilities)];
}

const opt = (v, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(v)}</option>`;

/** The blocks and [+] buttons of one row (`list`: 'traits' | 'skills'). */
export function rowBlocks(data, list, row, { negative = false } = {}) {
    // a trait's lore is its own field (Name | Lore), not a block
    const out = [list === 'traits' ? '' : loreBlock(list, row)];
    const locked = enforcing(data);
    const off = locked ? ' disabled' : '';
    const del = (type, title, k = null) => (locked ? '' : `<button class="menu_button gs-rbdel" data-type="${type}"${k === null ? '' : ` data-k="${k}"`} title="${title}">✕</button>`);
    if (negative && row.kind === 'negative') out.push(`<div class="gs-rblock gs-rb-neg"><span>Negative</span>${del('negative', `Remove: the ${list === 'traits' ? 'trait' : 'row'} is positive again`)}</div>`);
    if (negative && row.noEarn === true) out.push(`<div class="gs-rblock gs-rb-noearn"><span>Non-earnable</span><small class="gs-dim">Not offered on a level-up. Add it by hand (or the AI does, e.g. becoming a skeleton).</small><button class="menu_button gs-rbdel" data-type="noearn" title="Remove: the trait can be earned again">✕</button></div>`);
    out.push(effectBlocks(row, { data, withAdd: false }));
    // penalties from items it scales (an armored veteran: "Athletics x0.5; Stealth x0.5"), from the library
    // skills: an outline in this color around the card ([+] Color)
    if (list === 'skills' && String(row.color ?? '').trim()) out.push(`<div class="gs-rblock gs-rb-color"><span>Color</span><input type="color" class="gs-rbcolor gs-color" value="${esc(/^#[0-9a-f]{6}$/i.test(String(row.color)) ? row.color : '#888888')}" title="The outline color"><button class="menu_button gs-rbdel" data-type="color" title="Remove: no outline">✕</button></div>`);
    if (String(row.penalties ?? '').trim()) out.push(`<div class="gs-rblock gs-rb-up"><span>Item penalties</span><small class="gs-dim">${esc(String(row.penalties).split(/[;\n]+/).map(x => x.trim()).filter(Boolean).join(', '))}</small><button class="menu_button gs-rbdel" data-type="penalties" title="Remove: item penalties count in full again">✕</button></div>`);
    const choices = statChoices(data);
    // skills: roll modifiers (how likely a roll succeeds) instead of stat changes
    if (list === 'skills') {
        const rc = rollChoices(data);
        statParts(row.rollMods).forEach((p, k) => {
            const up = !isDown(p.amount);
            out.push(`<div class="gs-rblock gs-rb-${up ? 'up' : 'down'}"><span>Roll ${up ? 'bonus' : 'penalty'}</span>
            <select class="text_pole gs-rbroll" data-k="${k}" data-part="label" title="The roll it changes"${off}>${rc.includes(p.label) ? '' : opt(p.label, p.label)}${rc.map(c => opt(c, p.label)).join('')}</select>
            <b>${up ? '+' : '−'}</b><input class="text_pole gs-rbroll gs-num" type="number" min="0" data-k="${k}" data-part="amount" value="${esc(Math.abs(p.amount))}" title="Added to the roll's number (its chance to succeed), not to the stat"${off}>
            ${del('roll', 'Remove', k)}</div>`);
        });
    }
    if (list !== 'skills') statParts(row.stats).forEach((p, k) => {
        if (p.op === '=') {
            out.push(`<div class="gs-rblock gs-rb-down"><span>Set stat</span>
            <select class="text_pole gs-rbstat" data-k="${k}" data-part="label"${off}>${choices.includes(p.label) ? '' : opt(p.label, p.label)}${choices.map(c => opt(c, p.label)).join('')}</select>
            <b>=</b><input class="text_pole gs-rbstat gs-num" type="number" data-k="${k}" data-part="amount" value="${esc(p.amount)}"${off}>
            ${del('stat', 'Remove', k)}</div>`);
            return;
        }
        const up = !isDown(p.amount);
        out.push(`<div class="gs-rblock gs-rb-${up ? 'up' : 'down'}"><span>Stat ${up ? 'increase' : 'decrease'}</span>
            <select class="text_pole gs-rbstat" data-k="${k}" data-part="label"${off}>${choices.includes(p.label) ? '' : opt(p.label, p.label)}${choices.map(c => opt(c, p.label)).join('')}</select>
            <b>${up ? '+' : '−'}</b><input class="text_pole gs-rbstat gs-num" type="number" min="0" data-k="${k}" data-part="amount" value="${esc(Math.abs(p.amount))}"${off}>
            ${del('stat', 'Remove', k)}</div>`);
    });
    const add = (type, label, title) => (locked && BUDGET_BLOCKS.includes(type) ? '' : `<button class="menu_button gs-rbadd" data-type="${type}" title="${esc(title)}">+ ${label}</button>`);
    return `<div class="gs-rblocks" data-list="${list}">${out.join('')}
        <div class="gs-addblocks">${list === 'traits' ? '' : loreAddButton(list, row)}${negative && row.kind !== 'negative' ? add('negative', 'Set as negative', 'Without it the trait is positive') : ''}${negative && row.noEarn !== true ? add('noearn', 'Non-earnable', 'A level-up can never give it (e.g. Undead); it can still be added by hand') : ''}${effectAddButton()}${list === 'skills'
            ? `${row.color ? '' : add('color', 'Color', 'An outline in this color around its card, to tell it apart (Fire Magic red…)')}${add('rollup', 'Roll bonus', 'A roll it makes more likely to succeed (Vigor, Climbing, Dodge…): the stat itself stays as it is')}${add('rolldown', 'Roll penalty', 'A roll it makes less likely to succeed')}`
            : `${add('up', 'Stat increase', 'A stat it raises, always on')}${add('down', 'Stat decrease', 'A stat it lowers, always on')}`}</div></div>`;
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
        if (enforcing(data) && BUDGET_BLOCKS.includes(type)) { tell(lockedMsg); return; }
        if (type === 'negative') row.kind = 'negative';
        if (type === 'noearn') row.noEarn = true;
        if (type === 'color') row.color = '#888888';
        if (type === 'rollup' || type === 'rolldown') {
            const parts = statParts(row.rollMods);
            parts.push({ label: rollChoices(data)[0] || 'Roll', amount: type === 'rollup' ? 5 : -5 });
            row.rollMods = statText(parts);
        }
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
        if (enforcing(data) && BUDGET_BLOCKS.includes(type)) { tell(lockedMsg); return; }
        if (type === 'negative') row.kind = '';
        if (type === 'noearn') delete row.noEarn;
        if (type === 'penalties') delete row.penalties;
        if (type === 'color') delete row.color;
        if (type === 'stat') { const p = statParts(row.stats); p.splice(k, 1); row.stats = statText(p); }
        if (type === 'roll') { const p = statParts(row.rollMods); p.splice(k, 1); row.rollMods = statText(p); }
        draw();
    });
    host.on('change.gs', '.gs-rbcolor', (e) => {
        const row = rowOf(e.target);
        if (!row) return;
        row.color = String(e.target.value);
        draw();
    });
    host.on('change.gs', '.gs-rbroll', (e) => {
        const row = rowOf(e.target);
        if (!row) return;
        if (enforcing(data)) { tell(lockedMsg); draw(); return; }
        const k = Number($(e.target).data('k'));
        const p = statParts(row.rollMods);
        if (!p[k]) return;
        if ($(e.target).data('part') === 'label') p[k].label = String(e.target.value);
        else { const n = Math.abs(Number(e.target.value) || 0); p[k].amount = isDown(p[k].amount) ? -n : n; }
        row.rollMods = statText(p);
        draw();
    });
    host.on('change.gs', '.gs-rbstat', (e) => {
        const row = rowOf(e.target);
        if (!row) return;
        if (enforcing(data)) { tell(lockedMsg); draw(); return; }
        const k = Number($(e.target).data('k'));
        const p = statParts(row.stats);
        if (!p[k]) return;
        if ($(e.target).data('part') === 'label') p[k].label = String(e.target.value);
        else { const n = Math.abs(Number(e.target.value) || 0); p[k].amount = isDown(p[k].amount) ? -n : n; }
        row.stats = statText(p);
        draw();
    });
}
