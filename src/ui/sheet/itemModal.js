// The item window: clicking an item on the Inventory tab opens it in a window of its own, over the page, while
// NPC Book's scene card stays open behind it. It holds the item's info, quantity, carry state, "Loaded with", Edit
// item (the full editor) and Remove item. [ ] makes it fill the screen (and back), X closes it, the lower-left corner
// resizes it, and its body scrolls, so an editor that grows (blocks, fields opened with +) always stays reachable.
//
// NPC Book closes the scene card on a click outside it (and on Escape). This window keeps its clicks, its Escape and
// a drag that starts in it (resizing, selecting text) to itself, so working in it never closes the card.
import { combatActions, equipFlag, equipFlagOn, setEquipFlag, isSlotted } from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { itemCard, inventoryDatalists, openItems, qtyControl, loadedWithFields } from './sections/inventory.js';
import { askRemoveItem } from './removeItem.js';
import { bindSheetEvents } from './events.js';
import { itemInfoHtml } from './inventoryTab.js';

let current = null; // the open window: { root, close }

const MIN_W = 320, MIN_H = 220;

/** The item window open now, or null. */
export const itemModalOpen = () => current;

/** Close the item window, if one is open. */
export function closeItemModal() { current?.close(); }

/**
 * Open item `item` of sheet draft `data` in the item window (one at a time: an open one is closed first).
 * `who`: { prefix, key } for rolls. `onChange()`: after every change (the tab redraws its tiles). `editing`: open the
 * editor at once (a new item). `owner`: an element; when it leaves the page (the card closed) the window closes too.
 */
export function openItemModal(data, item, { who = { prefix: '', key: 'user' }, onChange = () => {}, editing = false, owner = null } = {}) {
    closeItemModal();
    const doc = globalThis.document;
    let edit = !!editing;
    let max = false;
    const $root = $(`
      <div class="gs-itemwin" role="dialog" aria-modal="false" aria-label="Item">
        <div class="gs-itemwin-head">
          <b class="gs-itemwin-title"></b>
          <button type="button" class="menu_button gs-itemwin-max" title="Fill the screen" aria-label="Fill the screen"><i class="fa-regular fa-square"></i></button>
          <button type="button" class="menu_button gs-itemwin-close" title="Close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="gs-itemwin-body gs-sheet"></div>
        <div class="gs-itemwin-grip" title="Drag to resize" aria-hidden="true"></div>
      </div>`);
    const root = $root[0];
    const body = $root.find('.gs-itemwin-body');
    doc.body.appendChild(root);
    // start: centred, sized to the screen
    const vw = globalThis.innerWidth || 1024, vh = globalThis.innerHeight || 768;
    const w0 = Math.min(640, Math.max(MIN_W, vw - 24)), h0 = Math.min(Math.round(vh * 0.8), Math.max(MIN_H, vh - 24));
    Object.assign(root.style, { left: `${Math.max(8, Math.round((vw - w0) / 2))}px`, top: `${Math.max(8, Math.round((vh - h0) / 2))}px`, width: `${w0}px`, height: `${h0}px` });

    const draw = () => {
        if (!(data.equipment || []).includes(item)) { close(); return; }
        const i = data.equipment.indexOf(item);
        const f = equipFlag();
        const on = equipFlagOn(item);
        const flag = f && !isSlotted(item) ? `<button class="menu_button gs-itemview-flag" title="${esc(f.label)}: now ${esc(on ? f.on : f.off)}"><i class="fa-solid ${on ? 'fa-box-archive' : 'fa-hand'}"></i> ${esc(on ? f.off : f.on)}</button>` : '';
        const top = body.scrollTop();
        $root.find('.gs-itemwin-title').text(item.name || '(unnamed item)');
        body.html(`
          <div class="gs-itemview">
            ${itemInfoHtml(data, item)}
            <div class="gs-addblocks">${qtyControl(item, i)}${flag}${loadedWithFields(data, item, i)}
              <button class="menu_button gs-itemview-edit">${edit ? '<i class="fa-solid fa-eye"></i> Hide editor' : '<i class="fa-solid fa-pen"></i> Edit item'}</button>
              <button class="menu_button gs-itemview-del" title="Remove this item from the inventory"><i class="fa-solid fa-trash-can"></i> Remove item</button></div>
            ${edit ? `<div class="gs-itemmodal-editor">${itemCard(data, combatActions(data), { qty: false })(item, i)}${inventoryDatalists(data)}</div>` : ''}
          </div>`);
        body.scrollTop(top);
    };
    const redraw = () => { draw(); onChange(); };
    const refresh = () => { body.find('.gs-iteminfo').replaceWith(itemInfoHtml(data, item)); $root.find('.gs-itemwin-title').text(item.name || '(unnamed item)'); onChange(); };

    // ── keep everything that happens in here to itself (NPC Book's card closes on outside clicks and Escape) ──
    for (const ev of ['click', 'mousedown', 'pointerdown', 'touchstart']) root.addEventListener(ev, (e) => e.stopPropagation());
    // (and clicks jQuery passes along itself, e.g. .trigger('click'))
    $root.on('click mousedown pointerdown', (e) => e.stopPropagation());
    // a press that starts in here and is let go outside (resizing, selecting text) gives the page a click outside: not that one
    let pressedInside = false;
    const onDown = (e) => { pressedInside = root.contains(e.target); };
    const onClick = (e) => {
        if (pressedInside && !root.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
        pressedInside = false;
    };
    // Escape closes this window only
    const onKey = (e) => {
        if (e.key !== 'Escape' || !current || current.root !== root) return;
        if (doc.querySelector('dialog.popup[open], .popup.open')) return; // a pop-up of its own is on top: that one first
        e.stopPropagation(); e.stopImmediatePropagation?.(); e.preventDefault();
        close();
    };
    doc.addEventListener('mousedown', onDown, true);
    doc.addEventListener('click', onClick, true);
    doc.addEventListener('keydown', onKey, true);
    // the card it came from closed (or was drawn anew without it): close with it
    const watch = owner ? setInterval(() => { if (!doc.body.contains(owner)) close(); }, 750) : null;

    function close() {
        if (!root.isConnected && current?.root !== root) return;
        doc.removeEventListener('mousedown', onDown, true);
        doc.removeEventListener('click', onClick, true);
        doc.removeEventListener('keydown', onKey, true);
        if (watch) clearInterval(watch);
        $root.off().remove();
        if (current?.root === root) current = null;
    }

    // ── [ ] and X ──
    $root.on('click', '.gs-itemwin-close', (e) => { e.preventDefault(); close(); });
    let before = null;
    $root.on('click', '.gs-itemwin-max', (e) => {
        e.preventDefault();
        max = !max;
        if (max) { before = { left: root.style.left, top: root.style.top, width: root.style.width, height: root.style.height }; Object.assign(root.style, { left: '0px', top: '0px', width: '100vw', height: '100vh' }); }
        else if (before) Object.assign(root.style, before);
        root.classList.toggle('gs-itemwin-maxed', max);
        $root.find('.gs-itemwin-max').attr('title', max ? 'Back to its size' : 'Fill the screen').find('i').attr('class', max ? 'fa-regular fa-clone' : 'fa-regular fa-square');
    });

    // ── resize from the lower-left corner: the right edge stays, the left edge and the bottom follow the pointer ──
    $root.on('pointerdown', '.gs-itemwin-grip', (e) => {
        e.preventDefault();
        const ev = e.originalEvent || e;
        const r = root.getBoundingClientRect();
        const start = { x: ev.clientX, y: ev.clientY, right: r.right, top: r.top, w: r.width, h: r.height };
        if (max) { max = false; root.classList.remove('gs-itemwin-maxed'); $root.find('.gs-itemwin-max').attr('title', 'Fill the screen').find('i').attr('class', 'fa-regular fa-square'); }
        const move = (m) => {
            const w = Math.max(MIN_W, Math.min(start.right, start.w - (m.clientX - start.x)));
            const h = Math.max(MIN_H, start.h + (m.clientY - start.y));
            Object.assign(root.style, { left: `${start.right - w}px`, top: `${start.top}px`, width: `${w}px`, height: `${h}px` });
        };
        const up = () => { doc.removeEventListener('pointermove', move); doc.removeEventListener('pointerup', up); };
        doc.addEventListener('pointermove', move);
        doc.addEventListener('pointerup', up);
    });

    // ── what the window's own buttons do; the item editor uses the sheet's handlers ──
    $root.on('click', '.gs-itemview-edit', () => { edit = !edit; openItems.add(item); draw(); });
    $root.on('click', '.gs-itemview-flag', () => { setEquipFlag(data, item, !equipFlagOn(item)); redraw(); });
    $root.on('click', '.gs-itemview-del', async (e) => {
        e.preventDefault();
        if (await askRemoveItem(data, item, e.currentTarget)) { close(); onChange(); }
    });
    if (edit) openItems.add(item);
    bindSheetEvents(body, data, who, { draw: redraw, refresh });
    current = { root, close, item, redraw: draw };
    draw();
    return current;
}
