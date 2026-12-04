// Effect blocks: the effects of an ability, an attack, an item, a trait or a skill, one [+] Effect block each.
// Each block picks an effect from Combat Mode's effects library, then shows the fields that effect declares
// (Effects API 2: ui.fields per param — dice, a damage type, a number…). E.g. damage → Dice + Damage type, heal → Dice.
// Stored as before in the row's `effects` text ("damage 1d8 damage-cut; damage 3 damage-cold"), so every reader keeps
// working. Without Combat Mode: the name and its values are typed in.
import { esc } from '../../utils/html.js';
import { effectsIn } from '../../engine/macros.js';
import { attrKeys, statLabel, damageTypes } from '../../engine/index.js';
import { effectLibrary, combatEffects } from '../../integrations/combat.js';

/** Effect blocks added but not picked yet (UI state only): owner → how many. */
export const fxPending = new WeakMap();

const str = (v) => String(v ?? '').trim();

/** The library as a map by name and alias; null without Combat Mode. */
export function effectMap() {
    const lib = effectLibrary();
    if (!lib) return null;
    const m = new Map(lib.map(e => [e.name, e]));
    for (const e of lib) for (const a of e.aliases || []) if (!m.has(a)) m.set(a, e);
    return m;
}

/** The damage-type effects ([{ name, damageType }]); without any, the rules' damage type words. */
export function damageTypeChoices(map = effectMap()) {
    const kinds = map ? [...new Set([...map.values()])].filter(e => e.kind === 'damage-type') : [];
    if (kinds.length) return kinds.map(e => ({ value: e.name, label: e.damageType || e.name })).sort((a, b) => a.label.localeCompare(b.label));
    return damageTypes().map(t => ({ value: t, label: t }));
}

/** An effect entry's text from its name and values: positional, an empty value in the middle gets the default. */
export function entryText(name, args, def = null) {
    const vals = [...args].map(x => str(x));
    while (vals.length && !vals[vals.length - 1]) vals.pop();
    const filled = vals.map((v, i) => v || str(def?.defaults?.[def.params?.[i]]) || '0');
    if (!filled.length) return name;
    return filled.some(v => /\s/.test(v)) ? `${name} ${filled.join(', ')}` : `${name} ${filled.join(' ')}`;
}

/** The ability / attack fields the row's effects use (ui.uses), as a Set. */
export function usesOf(row, map = effectMap()) {
    const out = new Set();
    if (!map) return out;
    for (const e of effectsIn(row?.effects)) for (const u of map.get(e.name)?.ui?.uses || []) out.add(u);
    return out;
}

const opt = (v, label, cur) => `<option value="${esc(v)}"${String(v).toLowerCase() === String(cur ?? '').toLowerCase() ? ' selected' : ''}>${esc(label)}</option>`;

/** One param's field, by the widget the effect declares for it. */
function paramField(widget, p, k, i, val, data) {
    const a = `class="text_pole gs-fxarg${widget === 'number' ? ' gs-num' : ''}" data-k="${k}" data-p="${i}" title="${esc(p)}"`;
    switch (widget) {
        case 'dice': return `<input ${a} value="${esc(val)}" placeholder="${esc(p)}: 1d8+2 / 3">`;
        case 'number': return `<input ${a} type="number" value="${esc(val)}" placeholder="${esc(p)}">`;
        case 'damageType': {
            // a type is written by its effect's name (damage-poison) or its type word (poison: resist poison, the races'
            // and traits' own way): either one is that option
            const ch = damageTypeChoices();
            const v = String(val ?? '').toLowerCase();
            const hit = ch.find(c => c.value.toLowerCase() === v || c.label.toLowerCase() === v);
            return `<select ${a}><option value="">— ${esc(p)} —</option>${ch.map(c => opt(c.value, c.label, hit ? hit.value : val)).join('')}${!val || hit ? '' : opt(val, `${val} (not in the library)`, val)}</select>`;
        }
        case 'attribute': return `<select ${a}><option value="">— ${esc(p)} —</option>${attrKeys().map(x => opt(x, statLabel(x), val)).join('')}</select>`;
        case 'skill': {
            const skills = [...new Set((data?.skills || []).map(s => str(s.name)).filter(Boolean))];
            return `<select ${a}><option value="">— ${esc(p)} —</option>${skills.map(x => opt(x, x, val)).join('')}${!val || skills.includes(val) ? '' : opt(val, val, val)}</select>`;
        }
        default: return `<input ${a} value="${esc(val)}" placeholder="${esc(p)}">`;
    }
}

/** The search list of effect names (damage types left out: they are picked in a damage effect's type). */
export function effectNamesDatalist() {
    const lib = effectLibrary();
    if (!lib) return '';
    return `<datalist id="gs-fxnames">${lib.filter(e => e.kind !== 'damage-type').map(e => `<option value="${esc(e.name)}">${esc(e.text || e.name)}</option>`).join('')}</datalist>`;
}

/** The effect blocks of `owner` (its `effects` text), and pending new ones. `withAdd`: the + Effect button too. */
export function effectBlocks(owner, { data = null, withAdd = true } = {}) {
    const map = effectMap();
    const rows = effectsIn(owner?.effects).map((e, k) => {
        const d = map?.get(e.name) || null;
        const bad = map && !d;
        const name = `<input class="text_pole gs-fxname" data-k="${k}" ${map ? 'list="gs-fxnames"' : ''} value="${esc(e.name)}" title="${esc(d ? d.text || d.name : bad ? `"${e.name}" is not in Combat Mode's effects library` : 'An effect name')}">`;
        const params = d ? d.params : [];
        const fields = d
            ? params.map((p, i) => paramField(d.ui?.fields?.[p] || 'text', p, k, i, e.args[i] ?? '', data)).join('')
            : `<input class="text_pole gs-fxrest" data-k="${k}" value="${esc(e.args.join(' '))}" placeholder="values">`;
        return `<div class="gs-rblock gs-rb-fx gs-fxb${bad ? ' gs-fxbad' : ''}"><span>Effect</span>${name}${fields}<button class="menu_button gs-fxdel" data-k="${k}" title="Remove">✕</button></div>`;
    });
    for (let n = 0; n < (fxPending.get(owner) || 0); n++) {
        rows.push(`<div class="gs-rblock gs-rb-fx gs-fxb"><span>Effect</span><input class="text_pole gs-fxname" data-k="new" ${map ? 'list="gs-fxnames"' : ''} placeholder="pick an effect (search)"><button class="menu_button gs-fxdel" data-k="new" title="Remove">✕</button></div>`);
    }
    const add = withAdd ? `<div class="gs-addblocks"><button class="menu_button gs-fxnew" title="An effect from Combat Mode's effects library (damage, heal, stun…)">+ Effect</button></div>` : '';
    return `<div class="gs-fxblocks">${rows.join('')}${add}</div>`;
}

/** The [+] Effect button alone (for an add row that has other buttons). */
export const effectAddButton = () => '<button class="menu_button gs-fxnew" title="An effect from Combat Mode\'s effects library (damage, heal, stun…)">+ Effect</button>';

/** The row an effect control belongs to: an item block, an ability, an item, or a trait / skill row. */
export function effectOwner(el, data) {
    const blk = $(el).closest('.gs-block');
    if (blk.length) return data.equipment?.[Number(blk.closest('.gs-card').data('i'))]?.blocks?.[Number(blk.data('bi'))] || null;
    const ab = $(el).closest('.gs-ability');
    if (ab.length) return data.abilities?.[Number(ab.data('i'))] || null;
    const card = $(el).closest('.gs-card');
    if (card.length) return data.equipment?.[Number(card.data('i'))] || null;
    const rb = $(el).closest('.gs-rblocks[data-list]');
    if (rb.length) return data[rb.data('list')]?.[Number(rb.closest('[data-i]').data('i'))] || null;
    return null;
}

/** Wire the effect blocks (delegated; once per host). */
/** Effects that help whoever they land on: an ability that picks one first aims at an ally, others at an enemy. */
const isAbility = (o, data) => o?.type === 'ability' || (data?.abilities || []).includes(o);
/** An ability with no target yet takes one from the first effect that asks for a target (the effect's ui.aim, else enemy). */
export function aimFromEffect(o, name, map = effectMap()) {
    if (o.aim) return;
    const ui = map?.get(name)?.ui;
    if (!(ui?.uses || []).includes('target')) return;
    o.aim = ui.aim || 'enemy';
}

export function bindEffectBlocks(host, data, draw) {
    const entries = (o) => effectsIn(o.effects).map(e => ({ name: e.name, args: [...e.args] }));
    const write = (o, list) => {
        const map = effectMap();
        o.effects = list.map(e => entryText(e.name, e.args, map?.get(e.name))).join('; ');
    };
    host.on('click.gs', '.gs-fxnew', (e) => {
        e.preventDefault();
        const o = effectOwner(e.currentTarget, data);
        if (!o) return;
        fxPending.set(o, (fxPending.get(o) || 0) + 1);
        draw();
    });
    host.on('click.gs', '.gs-fxdel', (e) => {
        e.preventDefault();
        const o = effectOwner(e.currentTarget, data);
        if (!o) return;
        const k = $(e.currentTarget).data('k');
        if (k === 'new') fxPending.set(o, Math.max(0, (fxPending.get(o) || 0) - 1));
        else { const l = entries(o); l.splice(Number(k), 1); write(o, l); }
        draw();
    });
    host.on('change.gs', '.gs-fxname', (e) => {
        const o = effectOwner(e.target, data);
        if (!o) return;
        const name = str(e.target.value).toLowerCase().split(/\s+/)[0];
        const k = $(e.target).data('k');
        const fx = combatEffects();
        if (name && fx && !fx.has(name)) {
            toastr.warning(`"${name}" is not in Combat Mode's effects library. Pick one from the list, or add it there first.`, 'Character sheet');
            draw();
            return;
        }
        const l = entries(o);
        if (k === 'new') { if (!name) return; l.push({ name, args: [] }); fxPending.set(o, Math.max(0, (fxPending.get(o) || 0) - 1)); }
        else if (name) l[Number(k)] = { name, args: l[Number(k)]?.name === name ? l[Number(k)].args : [] };
        else l.splice(Number(k), 1);
        if (name && isAbility(o, data)) aimFromEffect(o, name);
        write(o, l);
        draw();
    });
    host.on('change.gs', '.gs-fxarg', (e) => {
        const o = effectOwner(e.target, data);
        if (!o) return;
        const l = entries(o);
        const x = l[Number($(e.target).data('k'))];
        if (!x) return;
        const i = Number($(e.target).data('p'));
        while (x.args.length <= i) x.args.push('');
        x.args[i] = str(e.target.value);
        write(o, l);
        draw();
    });
    host.on('change.gs', '.gs-fxrest', (e) => {
        const o = effectOwner(e.target, data);
        if (!o) return;
        const l = entries(o);
        const x = l[Number($(e.target).data('k'))];
        if (!x) return;
        x.args = str(e.target.value).split(/\s+/).filter(Boolean);
        write(o, l);
        draw();
    });
}
