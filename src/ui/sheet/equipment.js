// The Equipment tab on a character's scene card (NPC Book sceneTabs): a paperdoll built from the rules. Its slots are the
// two hands (rules.hands: what it holds) and the rules' armor slots (rules.armorSlots: what armor it wears).
// Separate from NPC Book's Outfit (clothing) and from the sheet's Inventory (what it carries).
import { rules, itemBlocks, normalizeSheet, holdable, heldOf, handLabels, handednessOf, setHeld, twoOf, armorSlots, wearable, wornOf, setWorn } from '../../engine/index.js';
import { esc } from '../../utils/html.js';

const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;
const HAND = { primary: 'hand:primary', off: 'hand:off' };

/** Draw the tab into `host` (jQuery) for the sheet draft `data` (changed in place; NPC Book saves it with Save). */
export function renderEquipment(host, data) {
    let openSlot = null;
    const draw = () => {
        const sh = normalizeSheet(data);
        if (!sh.enabled) { host.html('<div class="gs-dim">This character has no character sheet switched on, so there is nothing to equip.</div>'); return; }
        const items = holdable(sh);
        const h = heldOf(sh);
        const L = handLabels(sh);
        const w = wornOf(sh);
        const hd = rules().hands.handedness;
        const both = h.twoHanded ? h.primary : '';
        // an item in one hand isn't offered for the other (unless it is carried twice); a two-handed item is in both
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
            const item = (name) => sh.equipment.find(e => String(e?.name || '').trim().toLowerCase() === name.toLowerCase());
            const armorVal = (name) => itemBlocks(item(name)).filter(b => b.type === 'defense' && (b.kind || 'armor') === 'armor').reduce((t, b) => t + (Number(b.value) || 0), 0);
            const dmg = (name) => itemBlocks(item(name)).filter(b => b.type === 'attack' && b.damage).map(b => b.damage).join(' / ');
            const unit = rules().armorClass ? 'AC' : 'DR';
            const list = open.hand
                ? handOpts[open.id === HAND.primary ? 'primary' : 'off'].map(x => ({ name: x.name, stat: dmg(x.name), note: x.hands === 2 ? 'both hands' : '' }))
                : wearable(sh, open.id).map(x => ({ name: x.name, stat: `${armorVal(x.name)} ${unit}`, note: x.slots.length > 1 ? x.slots.join(' + ') : '' }));
            // square cards, left to right: click one to put it on, click the one on to take it off
            const card = (x) => `<label class="gs-wear-card${x.name === open.cur ? ' on' : ''}" title="${esc(x.note || x.name)}">
                  <input type="checkbox" class="gs-wear" value="${esc(x.name)}"${x.name === open.cur ? ' checked' : ''}>
                  <span class="gs-wear-name">${esc(x.name)}</span>
                  ${x.stat ? `<span class="gs-wear-stat">${esc(x.stat)}</span>` : ''}
                  ${x.note ? `<small class="gs-dim">${esc(x.note)}</small>` : ''}</label>`;
            editor = `<div class="gs-slot-editor"><b>${esc(open.label)}</b>
                ${list.length ? `<div class="gs-wear-grid">${list.map(card).join('')}</div>` : `<div class="gs-dim gs-small">${open.hand ? 'No carried weapon to hold.' : 'No carried armor goes here. An armor item goes in the slots its Defense block names.'}</div>`}
            </div>`;
        }
        host.html(`
          <div class="gs-equipment">
            ${hd.length ? `<label class="gs-eq-row">Handedness<select class="text_pole gs-eq" data-k="handedness">${hd.map(x => opt(x.name, x.name, handednessOf(sh)?.name)).join('')}</select></label>` : ''}
            <div class="gs-doll">${slots.map(cell).join('')}</div>
            ${editor}
            ${both ? `<div class="gs-small">${esc(both)} is held in both hands.</div>` : ''}
            <div class="gs-dim gs-small">${items.length || armorSlots().length ? 'Click a slot to change it. A two-handed item takes both hands; armor covering several slots fills them all. Combat Mode starts a fight with this.' : 'Nothing carried: add items to the Inventory on the sheet.'}</div>
          </div>`);
    };
    host.off('.gseq');
    host.on('click.gseq', '.gs-slot', (e) => { const k = String($(e.currentTarget).data('slot')); openSlot = openSlot === k ? null : k; draw(); });
    host.on('change.gseq', '.gs-eq', (e) => { data.handedness = e.target.value; draw(); });
    host.on('change.gseq', '.gs-wear', (e) => {
        const v = e.target.checked ? e.target.value : ''; // unticking the one on empties the slot
        if (openSlot === HAND.primary || openSlot === HAND.off) {
            const k = openSlot === HAND.primary ? 'primary' : 'off';
            const sh = normalizeSheet(data);
            const cur = heldOf(sh);
            const two = holdable(sh).find(x => x.name === v)?.hands === 2;
            // a two-handed item picked in either hand takes both; a one-handed one in the off-hand frees the primary
            if (two) setHeld(data, { primary: v, off: '' });
            else if (k === 'off' && cur.twoHanded) setHeld(data, { primary: '', off: v });
            else if (k === 'primary' && cur.twoHanded) setHeld(data, { primary: v, off: '' });
            else setHeld(data, { ...cur, [k]: v });
        } else if (openSlot) setWorn(data, openSlot, v);
        draw();
    });
    draw();
}
