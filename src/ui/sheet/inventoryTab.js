// The Inventory tab on a character's scene card (NPC Book sceneTabs; replaces the old Equipment tab):
//
//   Worn & held                 | Inventory   [category filter] [sort] [+]
//   {hand}{hand}                | {item} {item}
//   {armor slot}{armor slot}    | {item} {item}
//   …                           | …
//
// Left: the paperdoll (the two hands and the rules' armor slots; click a slot to change what is in it).
// Right: every carried item as a tile (✕ removes it, after asking); click one to open it right here, in place of the
// tiles (its info, its quantity, the rules' carry-state toggle when they define an equipFlag, Remove, and its editor).
// Nothing opens in a separate pop-up: NPC Book's scene card closes on a click outside it, which would lose the edits.
// On a scene character this is where the inventory lives: the character sheet of an instance has no Inventory section.
import { rules, itemBlocks, normalizeSheet, holdable, heldOf, handLabels, handednessOf, setHeld, twoOf, armorSlots, wearable, wornOf, setWorn, combatActions, isSlotted, compute, equipFlag, equipFlagOn, setEquipFlag } from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { itemCard, summary, inventoryDatalists, openItems, ITEM_PRESETS, equipStateLabel, qtyControl, loadedWithFields } from './sections/inventory.js';
import { askRemoveItem } from './removeItem.js';
import { inventoryLabel } from './labels.js';
import { bindSheetEvents } from './events.js';
import { addItem } from './mutations.js';
import { pickFromLibrary } from '../library.js';

const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;
const HAND = { primary: 'hand:primary', off: 'hand:off' };
const lc = (s) => String(s ?? '').trim().toLowerCase();

/** Sort orders the sort button steps through. */
export const SORTS = [
    { id: 'name', label: 'Name', icon: 'fa-arrow-down-a-z', cmp: (a, b) => String(a.name || '').localeCompare(String(b.name || '')) },
    { id: 'category', label: 'Category', icon: 'fa-layer-group', cmp: (a, b) => String(a.category || '').localeCompare(String(b.category || '')) || String(a.name || '').localeCompare(String(b.name || '')) },
    { id: 'weight', label: 'Weight', icon: 'fa-weight-hanging', cmp: (a, b) => (Number(b.weight) || 0) * (Number(b.qty ?? 1) || 0) - (Number(a.weight) || 0) * (Number(a.qty ?? 1) || 0) },
    { id: 'value', label: 'Value', icon: 'fa-coins', cmp: (a, b) => (Number(b.value) || 0) - (Number(a.value) || 0) },
];

/** The categories the items use (for the filter), in order. */
export const itemCategories = (sh) => [...new Set(sh.equipment.map(e => String(e?.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

/** The items shown: [{ e, i }] after the category filter ('' = all) and sort. */
export function shownItems(sh, filter, sort) {
    const s = SORTS.find(x => x.id === sort) || SORTS[0];
    return sh.equipment.map((e, i) => ({ e, i }))
        .filter(({ e }) => !filter || lc(e?.category) === lc(filter))
        .sort((a, b) => s.cmp(a.e, b.e) || a.i - b.i);
}

/** Where an item is now: held / worn, else the rules' carry state (equipFlag: "sheathed", "in the pack"), for its tile. */
function itemPlace(sh, e) {
    const n = lc(e?.name);
    if (!n) return '';
    const h = heldOf(sh);
    if (lc(h.primary) === n || lc(h.off) === n) return h.twoHanded && lc(h.primary) === n ? 'held (both hands)' : 'held';
    const w = wornOf(sh);
    if (Object.values(w).some(v => lc(v) === n)) return 'worn';
    return equipStateLabel(sh, e).toLowerCase();
}

/**
 * Draw the tab into `host` (jQuery) for the sheet draft `data` (changed in place; NPC Book saves it with Save).
 * `who`: { prefix, key } for rolls made in the item pop-up.
 */
export function renderInventoryTab(host, data, who = { prefix: '', key: 'user' }) {
    let openSlot = null;
    let filter = '';
    let sort = 'name';
    let adding = false;   // the + menu: Create new item / + Add item (from library)
    let creating = false; // Create new item: the presets
    let openItem = null;  // the item shown in place of the tiles (the row object)
    let editing = false;  // its editor is open
    // the item view's buttons and the item editor use the sheet's own handlers (namespace .gs)
    const refresh = () => { if (openItem) host.find('.gs-itemview .gs-iteminfo').replaceWith(itemInfoHtml(data, openItem)); };
    const draw = () => {
        const sh = normalizeSheet(data);
        if (!sh.enabled) { host.html('<div class="gs-dim">This character has no character sheet switched on, so there is no inventory.</div>'); return; }
        const items = holdable(sh);
        const h = heldOf(sh);
        const L = handLabels(sh);
        const w = wornOf(sh);
        const hd = rules().hands.handedness;
        const both = h.twoHanded ? h.primary : '';
        const free = (other) => (x) => !other || x.name !== other || twoOf(sh, x.name);
        const handOpts = {
            primary: items.filter(free(h.twoHanded ? '' : h.off)),
            off: items.filter(x => x.hands === 2 ? true : free(h.twoHanded ? '' : h.primary)(x)),
        };
        const slots = [
            { id: HAND.primary, label: L.primary, cur: h.primary, hand: true },
            { id: HAND.off, label: L.off, cur: both || h.off, hand: true },
            ...armorSlots().map(s => ({ id: s.key, label: s.label, cur: w[s.key] || '' })),
        ];
        const cell = (s) => `<div class="gs-slot${s.cur ? ' filled' : ''}${openSlot === s.id ? ' open' : ''}${s.hand ? ' gs-slot-hand' : ''}" data-slot="${esc(s.id)}">
              <div class="gs-slot-label">${s.hand ? '<i class="fa-solid fa-hand"></i> ' : ''}${esc(s.label)}</div>
              <div class="gs-slot-items">${s.cur ? esc(s.cur) : '<span class="gs-dim">—</span>'}</div></div>`;
        let editor = '';
        const open = slots.find(s => s.id === openSlot);
        if (open) {
            const item = (name) => sh.equipment.find(e => lc(e?.name) === lc(name));
            const armorVal = (name) => itemBlocks(item(name)).filter(b => b.type === 'defense' && (b.kind || 'armor') === 'armor').reduce((t, b) => t + (Number(b.value) || 0), 0);
            const dmg = (name) => itemBlocks(item(name)).filter(b => b.type === 'attack' && b.damage).map(b => b.damage).join(' / ');
            const list = open.hand
                ? handOpts[open.id === HAND.primary ? 'primary' : 'off'].map(x => ({ name: x.name, stat: dmg(x.name), note: x.hands === 2 ? 'both hands' : '' }))
                : wearable(sh, open.id).map(x => ({ name: x.name, stat: `armor ${armorVal(x.name)}`, note: x.slots.length > 1 ? x.slots.join(' + ') : '' }));
            const card = (x) => `<label class="gs-wear-card${x.name === open.cur ? ' on' : ''}" title="${esc(x.note || x.name)}">
                  <input type="checkbox" class="gs-wear" value="${esc(x.name)}"${x.name === open.cur ? ' checked' : ''}>
                  <span class="gs-wear-name">${esc(x.name)}</span>
                  ${x.stat ? `<span class="gs-wear-stat">${esc(x.stat)}</span>` : ''}
                  ${x.note ? `<small class="gs-dim">${esc(x.note)}</small>` : ''}</label>`;
            editor = `<div class="gs-slot-editor"><b>${esc(open.label)}</b>
                ${list.length ? `<div class="gs-wear-grid">${list.map(card).join('')}</div>` : `<div class="gs-dim gs-small">${open.hand ? 'No carried weapon to hold.' : 'No carried armor goes here. An armor item goes in the slots its Defense block names.'}</div>`}
            </div>`;
        }
        const cats = itemCategories(sh);
        if (filter && !cats.some(c => lc(c) === lc(filter))) filter = '';
        const S = SORTS.find(x => x.id === sort) || SORTS[0];
        const tile = ({ e, i }) => {
            const place = itemPlace(sh, e);
            const qty = Number(e.qty ?? 1);
            // highlighted while in hand or worn, or (equipFlag) switched on
            const on = place && (place !== equipStateLabel(sh, e).toLowerCase() || equipFlagOn(e));
            return `<div class="gs-invtile${on ? ' gs-invtile-on' : ''}" data-i="${i}" title="${esc(summary(sh, e).replace(/<[^>]+>/g, ''))}">
                <button type="button" class="menu_button gs-invtile-del" title="Remove from the inventory"><i class="fa-solid fa-xmark"></i></button>
                <b class="gs-invtile-name">${esc(e.name || '(unnamed item)')}</b>
                ${qty !== 1 ? `<span class="gs-invtile-qty">×${esc(qty)}</span>` : ''}
                <span class="gs-dim gs-invtile-cat">${esc(e.category || '')}</span>
                ${place ? `<span class="gs-invtile-place">${esc(place)}</span>` : ''}
              </div>`;
        };
        const shown = shownItems(sh, filter, sort);
        if (openItem && !(data.equipment || []).includes(openItem)) { openItem = null; editing = false; }
        const presets = [...rules().itemPresets.map((p, k) => `<button class="menu_button gs-inv-new" data-rulepreset="${k}">+ ${esc(p.name)}</button>`),
            ...Object.entries(ITEM_PRESETS).map(([k, p]) => `<button class="menu_button gs-inv-new" data-preset="${k}">+ ${esc(p.label)}</button>`)];
        host.html(`
          <div class="gs-invtab">
            <div class="gs-invtab-col gs-invtab-doll">
              <div class="gs-invtab-head"><b>Worn &amp; held</b></div>
              ${hd.length ? `<label class="gs-eq-row">Handedness<select class="text_pole gs-eq" data-k="handedness">${hd.map(x => opt(x.name, x.name, handednessOf(sh)?.name)).join('')}</select></label>` : ''}
              <div class="gs-doll">${slots.map(cell).join('')}</div>
              ${editor}
              ${both ? `<div class="gs-small">${esc(both)} is held in both hands.</div>` : ''}
              <div class="gs-dim gs-small">Click a slot to change it. Combat Mode starts a fight with this.</div>
            </div>
            <div class="gs-invtab-col gs-invtab-items">${openItem ? itemView(openItem) : `
              <div class="gs-invtab-head"><b>Inventory</b>
                <select class="text_pole gs-inv-filter" title="Show one category">${opt('', 'All categories', filter)}${cats.map(c => opt(c, c, filter)).join('')}</select>
                <button class="menu_button gs-inv-sort" title="Sorted by ${esc(S.label)} (click for the next order)"><i class="fa-solid ${S.icon}"></i> ${esc(S.label)}</button>
                <button class="menu_button gs-inv-add${adding ? ' active' : ''}" title="Add an item"><i class="fa-solid fa-plus"></i></button>
              </div>
              ${adding ? `<div class="gs-inv-addmenu">
                  <button class="menu_button gs-inv-create${creating ? ' active' : ''}" aria-expanded="${creating}"><i class="fa-solid fa-hammer"></i> Create new item</button>
                  ${creating ? `<div class="gs-addblocks gs-inv-presets">${presets.join('')}</div>` : ''}
                  <button class="menu_button gs-inv-lib"><i class="fa-solid fa-plus"></i> Add item <span class="gs-dim">(from library)</span></button>
                </div>` : ''}
              <div class="gs-invgrid">${shown.map(tile).join('') || `<div class="gs-dim">${sh.equipment.length ? 'Nothing in this category.' : 'Empty. Add an item with +.'}</div>`}</div>
              <div class="gs-dim gs-small">${esc(inventoryLabel(compute(sh)))}</div>`}
            </div>
          </div>`);
    };
    /** One item, in place of the tiles: back, its info, quantity, carry state, edit, remove; the editor below. */
    const itemView = (item) => {
        const i = data.equipment.indexOf(item);
        const f = equipFlag();
        const on = equipFlagOn(item);
        const flag = f && !isSlotted(item) ? `<button class="menu_button gs-itemview-flag" title="${esc(f.label)}: now ${esc(on ? f.on : f.off)}"><i class="fa-solid ${on ? 'fa-box-archive' : 'fa-hand'}"></i> ${esc(on ? f.off : f.on)}</button>` : '';
        return `
              <div class="gs-invtab-head"><button class="menu_button gs-inv-back" title="Back to every item"><i class="fa-solid fa-arrow-left"></i> Inventory</button></div>
              <div class="gs-itemview gs-sheet">
                ${itemInfoHtml(data, item)}
                <div class="gs-addblocks">${qtyControl(item, i)}${flag}${loadedWithFields(data, item, i)}
                  <button class="menu_button gs-itemview-edit">${editing ? '<i class="fa-solid fa-eye"></i> Hide editor' : '<i class="fa-solid fa-pen"></i> Edit item'}</button>
                  <button class="menu_button gs-itemview-del" title="Remove this item from the inventory"><i class="fa-solid fa-trash-can"></i> Remove item</button></div>
                ${editing ? `<div class="gs-itemmodal-editor">${itemCard(data, combatActions(data), { qty: false })(item, i)}${inventoryDatalists(data)}</div>` : ''}
              </div>`;
    };
    host.off('.gseq');
    host.on('click.gseq', '.gs-slot', (e) => { const k = String($(e.currentTarget).data('slot')); openSlot = openSlot === k ? null : k; draw(); });
    host.on('change.gseq', '.gs-eq', (e) => { data.handedness = e.target.value; draw(); });
    host.on('change.gseq', '.gs-wear', (e) => {
        const v = e.target.checked ? e.target.value : '';
        if (openSlot === HAND.primary || openSlot === HAND.off) {
            const k = openSlot === HAND.primary ? 'primary' : 'off';
            const sh = normalizeSheet(data);
            const cur = heldOf(sh);
            const two = holdable(sh).find(x => x.name === v)?.hands === 2;
            if (two) setHeld(data, { primary: v, off: '' });
            else if (k === 'off' && cur.twoHanded) setHeld(data, { primary: '', off: v });
            else if (k === 'primary' && cur.twoHanded) setHeld(data, { primary: v, off: '' });
            else setHeld(data, { ...cur, [k]: v });
        } else if (openSlot) setWorn(data, openSlot, v);
        draw();
    });
    host.on('change.gseq', '.gs-inv-filter', (e) => { filter = String(e.target.value); draw(); });
    host.on('click.gseq', '.gs-inv-sort', () => { const n = SORTS.findIndex(x => x.id === sort); sort = SORTS[(n + 1) % SORTS.length].id; draw(); });
    host.on('click.gseq', '.gs-inv-add', () => { adding = !adding; creating = false; draw(); });
    host.on('click.gseq', '.gs-inv-create', () => { creating = !creating; draw(); });
    host.on('click.gseq', '.gs-inv-back', () => { openItem = null; editing = false; draw(); });
    host.on('click.gseq', '.gs-itemview-edit', () => { editing = !editing; if (openItem) openItems.add(openItem); draw(); });
    host.on('click.gseq', '.gs-itemview-flag', () => { if (openItem) { setEquipFlag(data, openItem, !equipFlagOn(openItem)); draw(); } });
    host.on('click.gseq', '.gs-itemview-del', async (e) => {
        e.preventDefault();
        if (openItem && await askRemoveItem(data, openItem, e.currentTarget)) { openItem = null; editing = false; draw(); }
    });
    host.on('click.gseq', '.gs-inv-lib', async () => {
        const sh = normalizeSheet(data);
        if (!Array.isArray(data.equipment)) data.equipment = sh.equipment;
        await pickFromLibrary('items', data, () => {});
        adding = false;
        draw();
    });
    host.on('click.gseq', '.gs-inv-new', async (e) => {
        if (!Array.isArray(data.equipment)) data.equipment = [];
        const el = $(e.currentTarget);
        const rp = el.data('rulepreset');
        const it = addItem(data, rp !== undefined ? rules().itemPresets[Number(rp)] : ITEM_PRESETS[el.data('preset')]);
        adding = false; creating = false;
        openItem = it; editing = true; openItems.add(it);
        draw();
        host.find('.gs-itemview [data-field="name"]').first().trigger('focus');
    });
    host.on('click.gseq', '.gs-invtile-del', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const it = data.equipment?.[Number($(e.currentTarget).closest('.gs-invtile').data('i'))];
        if (await askRemoveItem(data, it, e.currentTarget)) draw();
    });
    host.on('click.gseq', '.gs-invtile', async (e) => {
        const it = data.equipment?.[Number($(e.currentTarget).data('i'))];
        if (!it) return;
        openItem = it; editing = false;
        draw();
    });
    bindSheetEvents(host, data, who, { draw, refresh });
    draw();
}

/** Read-only info of an item: what its view on the Inventory tab shows first. */
export function itemInfoHtml(data, e) {
    const sh = normalizeSheet(data);
    const row = (k, v) => (String(v ?? '').trim() === '' ? '' : `<div class="gs-iteminfo-row"><span class="gs-dim">${esc(k)}</span><span>${v}</span></div>`);
    const unit = rules().liftUnit ? ` ${esc(rules().liftUnit)}` : '';
    const place = itemPlace(sh, e);
    return `
      <div class="gs-iteminfo">
        <h3>${esc(e.name || '(unnamed item)')}</h3>
        ${row('Category', esc(e.category || ''))}
        ${Number(e.weight) ? row('Weight', `${esc(e.weight)}${unit} each`) : ''}
        ${Number(e.value) ? row('Value', `${esc(e.value)} each`) : ''}
        ${place ? row('Now', esc(place)) : ''}
        ${row('Details', summary(sh, e))}
        ${row('Effects', esc(e.effects || ''))}
        ${row('Story notes', esc(e.effect || ''))}
      </div>`;
}
