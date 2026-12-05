// The ability editor, shared by the Abilities section (a sheet / library row) and an item's Ability block.
//   Name | Kind (picked from the rules' abilityKinds) | Cast time
//   then the effect blocks (what it does: Combat Mode's effects library) and optional blocks, each added with [+] and
//   removed with ✕ (only what the ability needs is shown):
//   Cost · Vs roll · Success roll · Target · Delivery (Range only when ranged) · Resisted by · Hit type (roll unless set) ·
//   DC · On save · Can target anywhere (rules' targetAnywhere) · Charges per cast · Story note
//   (Cost also lists material items when the rules' materialCosts is on)
//   and, on a row, the requirement blocks (requirements.js).
// The data is what Combat Mode reads (aim, use, skill, defendWith, resist, hits, dc, save, effects, effect…).
import { loreBlock, loreAddButton } from './lore.js';
import {
    skillAttrs, statLabel, abilityKinds, abilityCategories, materialCosts, targetAnywhere, defenseList, ABILITY_AIMS, USES_SHOWN, HITS, hitsOf, SAVE_RESULTS, resistAttrs,
} from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { effectBlocks, effectAddButton, usesOf } from './effectBlocks.js';
import { pendingOpt } from './pending.js';
import { reqBlocks } from './requirements.js';

export const USE_LABEL = { ranged: 'Ranged', melee: 'Melee' };
export const HITS_LABEL = { roll: 'roll (can be defended)', direct: 'direct (rolled, no defense)', auto: 'always (no roll)' };
export const SAVE_LABEL = { none: 'nothing happens', half: 'half damage' };
export const AIM_LABEL = { enemy: 'Enemy', ally: 'Ally (or self)', self: 'Self only', any: 'Anyone' };
const str = (v) => String(v ?? '').trim();
const opts = (list, selected, label = (x) => x) => list.map(x => `<option value="${esc(x)}"${String(x) === String(selected ?? '') ? ' selected' : ''}>${esc(label(x))}</option>`).join('');

const pending = (o, k) => !!pendingOpt.get(o)?.has(k);
const setPending = (o, k, on) => {
    if (on) { if (!pendingOpt.has(o)) pendingOpt.set(o, new Set()); pendingOpt.get(o).add(k); } else pendingOpt.get(o)?.delete(k);
};

/**
 * The optional blocks, in [+] order: key, button label, hint, shown(raw), add(raw), del(raw).
 * Blocks with no add() are shown from the moment they are added (UI state) until they get a value.
 */
const BLOCKS = [
    { k: 'cost', label: 'Cost', hint: 'What a use costs, and the pool it is paid from', shown: (r) => Number(r.cost) > 0 || !!str(r.resource) || !!r.materials?.length, del: (r) => { r.cost = 0; r.resource = ''; delete r.materials; } },
    { k: 'vs', label: 'Vs roll', hint: 'The defense rolls the target may make against it (the rules\' defenses, by key or name)', shown: (r) => !!str(r.defendWith), del: (r) => { r.defendWith = ''; } },
    { k: 'success', label: 'Success roll', hint: 'The skill or attribute the user rolls. Without it: a skill named like the ability, else untrained', shown: (r) => !!str(r.skill), del: (r) => { r.skill = ''; } },
    { k: 'target', label: 'Target', hint: 'Who it can be used on', shown: (r) => ABILITY_AIMS.includes(r.aim), add: (r) => { r.aim = 'enemy'; }, del: (r) => { r.aim = ''; } },
    { k: 'delivery', label: 'Delivery', hint: 'Melee or ranged (with a range)', shown: (r) => USES_SHOWN.includes(r.use), add: (r) => { r.use = 'ranged'; }, del: (r) => { r.use = ''; r.range = 0; } },
    { k: 'resist', label: 'Resisted by', hint: 'The target resists with this attribute (an opposed roll, or against the DC)', shown: (r) => !!str(r.resist), add: (r) => { r.resist = skillAttrs()[0] || ''; }, del: (r) => { r.resist = ''; } },
    { k: 'hits', label: 'Hit type', hint: 'Roll (default): can be defended. Direct: rolled, no defense. Always: no roll', shown: (r) => hitsOf(r) !== 'roll', del: (r) => { r.hits = 'roll'; } },
    { k: 'dc', label: 'DC', hint: 'A number or formula the roll must beat', shown: (r) => str(r.dc) !== '', del: (r) => { r.dc = ''; } },
    { k: 'save', label: 'On save', hint: 'What a made save leaves (with Resisted by and a DC)', shown: (r) => r.save === 'half', del: (r) => { r.save = 'none'; } },
    { k: 'anywhere', label: 'Can target anywhere', hint: 'It can be aimed at a spot on the field (a number of yards away) instead of at someone: to set up the battlefield in front of foes', offer: () => targetAnywhere(), shown: (r) => r.anywhere === true, add: (r) => { r.anywhere = true; }, del: (r) => { delete r.anywhere; } },
    { k: 'multi', label: 'Charges per cast', hint: 'How many charges one cast makes, each aimed at its own target (a number, or a formula with {LEVEL} and {N})', shown: (r) => !!str(r.targets), del: (r) => { delete r.targets; } },
    // a row's own outline (an ability on the sheet or in the library; an item's ability block has none)
    { k: 'color', label: 'Color', hint: 'An outline in this color around its card, to tell it apart (a fire spell red…)', offer: (r) => r.type !== 'ability', shown: (r) => !!str(r.color), add: (r) => { r.color = '#888888'; }, del: (r) => { delete r.color; } },
    // never learned (+ Spell, creation, level-ups): only a trait or a race gives it (Spellsword's Channel Fire to weapon)
    { k: 'nolearn', label: 'Not learnable', hint: 'It is never learned (+ Spell, character creation, a level-up): only a trait or a race gives it', offer: (r) => r.type !== 'ability', shown: (r) => r.noEarn === true, add: (r) => { r.noEarn = true; }, del: (r) => { delete r.noEarn; } },
    { k: 'notes', label: 'Story note', hint: 'What it does in the story, limits, special cases (sent to the AI)', shown: (r) => !!str(r.effect), del: (r) => { r.effect = ''; } },
];

/** The ability fields an effect uses (ui.uses) → the blocks they are. */
const USE_BLOCK = { successRoll: 'success', vsRoll: 'vs', resist: 'resist', dc: 'dc', save: 'save', hitType: 'hits', target: 'target', delivery: 'delivery', cost: 'cost' };
const isShown = (r, b, uses = new Set()) => b.shown(r) || pending(r, b.k) || [...uses].some(u => USE_BLOCK[u] === b.k);

/**
 * The editor markup. `raw`: the stored row / block. `bind(field)`: the attributes of a plain field (class + data-*).
 * opt: { mode: 'row' | 'block', i (row index), level (computed level html, row only), buttons (html), pools: [[value, label]],
 *        poolAuto (label of the empty pool choice), data (the sheet), list ('abilities' for rows: requirement blocks) }
 */
export function abilityEditor(raw, bind, o) {
    const data = o.data;
    const inp = (f, attrs = '', ph = '') => `<input ${bind(f)} value="${esc(raw[f] ?? '')}"${ph ? ` placeholder="${esc(ph)}"` : ''} ${attrs}>`;
    const num = (f, ph = '', attrs = '') => `<input ${bind(f)} type="number" value="${esc(Number(raw[f]) ? raw[f] : '')}"${ph ? ` placeholder="${esc(ph)}"` : ''} ${attrs}>`;
    const sel = (f, inner, attrs = '') => `<select ${bind(f)} ${attrs}>${inner}</select>`;
    const x = (what, inner, attrs = '') => `<select class="text_pole gs-abx" data-x="${what}" ${attrs}>${inner}</select>`;
    const kinds = abilityKinds();
    const kind = str(raw.kind);
    const kindKnown = !kind || kinds.some(k => k.toLowerCase() === kind.toLowerCase());
    const kindSel = sel('kind', `<option value="">${kinds.length ? '— kind —' : '— (no kinds in the rules)'}</option>${opts(kinds, kinds.find(k => k.toLowerCase() === kind.toLowerCase()) || '')}${kindKnown ? '' : `<option value="${esc(kind)}" selected>${esc(kind)} (not in the rules)</option>`}`,
        `title="${esc(kinds.length ? 'The kinds your rules template lists (abilityKinds)' : 'Add an abilityKinds list to your rules template to pick a kind')}"`);
    const cell = (label, inner, cls = '') => `<label class="gs-abcell ${cls}"><span>${label}</span>${inner}</label>`;
    // the section it is listed under (the rules' abilityCategories): only when the rules have sections, or it names one
    const cats = abilityCategories();
    const catCell = cats.length || str(raw.category) ? cell('Section', `${inp('category', `list="gs-abcats" title="The section it is listed under (the rules' ability categories)"`, 'Section')}<datalist id="gs-abcats">${opts(cats, '')}</datalist>`) : '';

    const skills = [...new Set((data?.skills || []).map(s => str(s.name)).filter(Boolean))];
    const skillKnown = !raw.skill || skillAttrs().includes(raw.skill) || skills.includes(raw.skill);
    const block = (b, inner) => `<div class="gs-rblock gs-abblk gs-ab-${b.k}"><span>${b.label}</span>${inner}<button class="menu_button gs-abdel" data-opt="${b.k}" title="Remove">✕</button></div>`;
    const body = {
        cost: () => `${num('cost', '0', 'min="0" title="Cost per use"')}${o.pools.length > 1
            ? sel('resource', `${o.poolAuto ? `<option value="">${esc(o.poolAuto)}</option>` : ''}${opts(o.pools.map(p => p[0]), raw.resource, v => o.pools.find(p => p[0] === v)?.[1] || v)}`, 'title="Paid from"')
            : `<small class="gs-dim">${esc(o.pools[0]?.[1] || 'no pool in the rules')}</small>`}${materialCosts() ? materialsHtml() : ''}`,
        vs: () => inp('defendWith', '', defenseList().filter(d => d.from !== 'passive').map(d => d.key).join(', ') || 'no defenses in the rules'),
        success: () => sel('skill', `<option value="">(auto)</option>
                  ${skillAttrs().length ? `<optgroup label="Attributes">${opts(skillAttrs(), raw.skill, statLabel)}</optgroup>` : ''}
                  ${skills.length ? `<optgroup label="Skills">${opts(skills, raw.skill)}</optgroup>` : ''}
                  ${skillKnown ? '' : `<option selected>${esc(raw.skill)}</option>`}`),
        target: () => sel('aim', `${raw.aim ? '' : '<option value="" selected>— pick —</option>'}${opts(ABILITY_AIMS, raw.aim, v => AIM_LABEL[v])}`),
        delivery: () => `${x('use', opts(USES_SHOWN, raw.use === 'melee' ? 'melee' : 'ranged', v => USE_LABEL[v]))}${raw.use === 'melee' ? '' : `<small>range</small>${num('range', hitsOf(raw) === 'direct' ? 'any' : 'yd', 'min="0" class="gs-num" title="Range in your rules\' unit"')}`}`,
        resist: () => sel('resist', opts(resistAttrs().filter(Boolean), raw.resist, statLabel)),
        hits: () => sel('hits', opts(HITS, hitsOf(raw), v => HITS_LABEL[v])),
        dc: () => inp('dc', 'class="gs-num"', 'e.g. 15'),
        save: () => sel('save', opts(SAVE_RESULTS, raw.save === 'half' ? 'half' : 'none', v => SAVE_LABEL[v])),
        anywhere: () => `<small class="gs-dim">${targetAnywhere() ? 'Aimed at a target, or at a spot a number of yards away (in range)' : 'Off: the rules don\'t allow targeting anywhere'}</small>`,
        multi: () => `<input class="text_pole gs-abx gs-num" data-x="targets" value="${esc(raw.targets ?? '')}" placeholder="e.g. 2+{LEVEL}" title="A number, or a formula with {LEVEL} and {N}">`,
        nolearn: () => '<small class="gs-dim">Never learned: only a trait or a race gives it</small>',
        notes: () => inp('effect', '', 'What it does in the story, limits, special cases… (sent to the AI)'),
        color: () => `<input type="color" class="gs-abx gs-color" data-x="color" value="${esc(/^#[0-9a-f]{6}$/i.test(str(raw.color)) ? raw.color : '#888888')}" title="The outline color">`,
    };
    // material items (rules' materialCosts): item name + quantity per use, picked from the sheet's inventory
    function materialsHtml() {
        const items = [...new Set((data?.equipment || []).map(e => str(e.name)).filter(Boolean))];
        const listId = `gs-matlist-${o.mode}-${o.i ?? 'b'}`;
        const rows = (raw.materials || []).map((m, mi) => `<span class="gs-abmat">
                <input class="text_pole gs-abx" data-x="mat.item" data-mi="${mi}" list="${listId}" value="${esc(m.item ?? '')}" placeholder="item" title="The inventory item a use consumes">
                <small>×</small><input class="text_pole gs-abx gs-num" data-x="mat.qty" data-mi="${mi}" type="number" min="1" value="${esc(m.qty ?? 1)}" title="How many a use consumes">
                <button class="menu_button gs-abmatdel" data-mi="${mi}" title="Remove the item">✕</button></span>`).join('');
        return `<datalist id="${listId}">${opts(items, '')}</datalist>${rows}<button class="menu_button gs-abmatadd" title="A material component: an item a use consumes">+ Item</button>`;
    }
    // the fields the picked effects use (heal: its success roll…) are shown with them
    const uses = usesOf(raw);
    const shown = BLOCKS.filter(b => isShown(raw, b, uses));
    const adds = [...(o.list ? [loreAddButton(o.list, raw)] : []), effectAddButton(), ...BLOCKS.filter(b => !isShown(raw, b, uses) && (!b.offer || b.offer(raw)))
        .map(b => `<button class="menu_button gs-abadd" data-opt="${b.k}" title="${esc(b.hint)}">+ ${b.label}</button>`)];
    return `
                <div class="gs-abline gs-abhead">
                  ${cell('Name', inp('name', '', 'e.g. Wish'), 'gs-abwide')}
                  ${cell('Kind', kindSel)}${catCell}
                  ${cell('Cast time', num('castTime', '1', 'min="0" title="Turns it takes. 1 or empty: works the turn it is used. 2+: goes off on the last turn."'), 'gs-abnum')}
                  ${o.mode === 'row' ? cell('Level', `<span class="gs-level"><span data-calc="ability-${o.i}">${o.level}</span></span>`) : ''}
                  ${o.buttons ? `<span class="gs-itembtns">${o.buttons}</span>` : ''}
                </div>
                <div class="gs-rblocks gs-abblocks">${o.list ? loreBlock(o.list, raw) : ''}${effectBlocks(raw, { data, withAdd: false })}${shown.map(b => block(b, body[b.k]())).join('')}
                  ${adds.length ? `<div class="gs-addblocks">${adds.join('')}</div>` : ''}
                </div>
                ${o.list ? reqBlocks(data, o.list, raw) : ''}`;
}

/** Wire the editor's [+] / ✕ and its own choices (Delivery). Delegated; once per host. */
export function bindAbilityEditor(host, data, draw) {
    const ownerOf = (el) => {
        const blk = $(el).closest('.gs-block');
        if (blk.length) return data.equipment?.[Number(blk.closest('.gs-card').data('i'))]?.blocks?.[Number(blk.data('bi'))];
        const row = $(el).closest('.gs-ability');
        return row.length ? data.abilities?.[Number(row.data('i'))] : null;
    };
    host.on('click.gs', '.gs-abadd', (e) => {
        e.preventDefault();
        const r = ownerOf(e.currentTarget);
        const b = BLOCKS.find(x => x.k === $(e.currentTarget).data('opt'));
        if (!r || !b) return;
        if (b.add) b.add(r); else setPending(r, b.k, true);
        draw();
    });
    host.on('click.gs', '.gs-abdel', (e) => {
        e.preventDefault();
        const r = ownerOf(e.currentTarget);
        const b = BLOCKS.find(x => x.k === $(e.currentTarget).data('opt'));
        if (!r || !b) return;
        b.del(r);
        setPending(r, b.k, false);
        draw();
    });
    host.on('change.gs', '.gs-abx', (e) => {
        const r = ownerOf(e.target);
        if (!r) return;
        const v = String(e.target.value ?? '');
        const what = $(e.target).data('x');
        if (what === 'use') { r.use = v; if (v === 'melee') r.range = 1; else if (Number(r.range) === 1) r.range = 0; }
        else if (what === 'color') r.color = v;
        else if (what === 'targets') { r.targets = v.trim(); setPending(r, 'multi', !r.targets); }
        else if (what.startsWith('mat.')) {
            const m = r.materials?.[Number($(e.target).data('mi'))];
            if (!m) return;
            if (what === 'mat.item') m.item = v.trim(); else m.qty = Math.max(1, Number(v) || 1);
        }
        draw();
    });
    host.on('click.gs', '.gs-abmatadd', (e) => {
        e.preventDefault();
        const r = ownerOf(e.currentTarget);
        if (!r) return;
        r.materials = [...(r.materials || []), { item: '', qty: 1 }];
        setPending(r, 'cost', true);
        draw();
    });
    host.on('click.gs', '.gs-abmatdel', (e) => {
        e.preventDefault();
        const r = ownerOf(e.currentTarget);
        if (!r?.materials) return;
        r.materials.splice(Number($(e.currentTarget).data('mi')), 1);
        if (!r.materials.length) delete r.materials;
        draw();
    });
}
