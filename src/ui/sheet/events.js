// Delegated DOM event handlers for a rendered sheet.
import { combatActions, attrBase, spendUse, rules, setEquipFlag, restoreCurrent, setLoadedWith } from '../../engine/index.js';
import { bindLore } from './lore.js';
import { num } from '../../utils/number.js';
import { rollFromSheet, rollablesFor } from '../../integrations/rollDice/index.js';
import { setSecFromValue, stepValue, setListField, addRow, removeRow, addGroup, rollHp, addItem, addBlock, removeBlock, setBlockField, startSkillAtBase, stepSkill, canStepSkill } from './mutations.js';
import { openItems, ITEM_PRESETS } from './sections/inventory.js';
import { bindRowBlocks } from './rowBlocks.js';
import { bindRequirements } from './requirements.js';
import { bindAbilityEditor } from './abilityEditor.js';
import { bindEffectBlocks } from './effectBlocks.js';
import { bindCards, openRows } from './cards.js';
import { pendingOpt } from './sections/inventory.js';
import { askRemoveItem } from './removeItem.js';
import { pickFromLibrary, swapSpellFromLibrary, saveToLibrary } from '../library.js';
import { prereqOk, budgetSnapshot, budgetOk, restoreSnapshot, guarded, canAddRow, enforcing, openExchange, dropUnmet, tellDropped } from './guard.js';
import { openCreation } from './creation.js';
import { creationLocked, viewOnly } from './viewOnly.js';
import { traitLocksChanged } from '../../integrations/npcBook/register.js';

/** Edits that change which rows/options exist need a full redraw. */
const REDRAW_ON_CHANGE = 'select.gs-f, .gs-f[data-list="equipment"][data-field="name"], .gs-f[data-list="equipment"][data-field="qty"], select.gs-bf, .gs-bf[data-field="name"], .gs-bf[data-field="dc"], .gs-bf[data-field="left"], .gs-f[data-list="equipment"][data-field="category"], .gs-f[data-list="skills"][data-field="name"], .gs-f[data-list="skills"][data-field="points"], .gs-f[data-list="abilities"][data-field="name"], .gs-f[data-list="equipment"][data-field="ammoType"], .gs-bf[data-field="ammo"], .gs-subf[data-field="consumes.ammo"], .gs-g[data-field="mod"]';

export function bindSheetEvents(host, data, who, { draw, refresh }) {
    const reactionOf = (el) => data.reactions[Number($(el).closest('.gs-reaction').data('i'))];

    host.off('.gs');
    // the data this host edits now (a redraw from NPC Book can bring a new copy; open windows read it from here)
    host.data('gsData', data);
    host.data('gsDraw', draw);

    // Rolls
    // An item's roll button also spends what the item uses: ammo for an attack, charges for an item ability.
    const itemBlockOf = (i, pick) => (Array.isArray(data.equipment[i]?.blocks) ? data.equipment[i].blocks.find(pick) : null);
    host.on('click.gs', '.gs-attack', (e) => {
        e.preventDefault();
        const el = $(e.currentTarget);
        const name = String(el.data('action') || `${el.data('name')} Attack`);
        const act = combatActions(data).find(a => a.name === name);
        if (!act) return;
        rollFromSheet(data, who.prefix, name, act.target, who.key, 'combat');
        const i = el.data('i');
        if (i !== undefined && (act.ammo || act.charges) && spendUse(data, Number(i), { type: 'attack', index: act.blockIndex })) draw();
    });
    host.on('click.gs', '.gs-ability-roll', (e) => {
        e.preventDefault();
        const el = $(e.currentTarget);
        const name = String(el.data('name'));
        const act = combatActions(data).find(a => a.ability && a.name === name);
        if (!act) return;
        rollFromSheet(data, who.prefix, name, act.target, who.key, act.attack ? 'combat' : 'skill');
        const i = el.data('i');
        if (i === undefined || !act.charges) return;
        const own = name.replace(/ \([^)]*\)$/, '');
        const b = itemBlockOf(Number(i), x => x.type === 'ability' && String(x.name || '').trim() === own);
        if (b && spendUse(data, Number(i), b)) draw();
    });
    host.on('click.gs', '.gs-roll', (e) => {
        e.preventDefault();
        // use live values (the sheet may have unsaved edits)
        const name = String($(e.currentTarget).data('name'));
        const live = rollablesFor(data).find(r => r.name === name);
        rollFromSheet(data, who.prefix, name, live ? live.target : $(e.currentTarget).data('target'), who.key);
    });

    // Top-level values
    // the race is locked on the NPC card while the sheet is on (NPC Book shows it at once)
    host.on('change.gs', '.gs-enable-cb', (e) => { data.enabled = e.target.checked; draw(); traitLocksChanged(); });
    // your own sheet, switched off: New character sheet (the creation window), or the kept sheet back on
    host.on('click.gs', '.gs-newchar', async (e) => { e.preventDefault(); if (await openCreation(data, who)) { draw(); traitLocksChanged(); } });
    host.on('input.gs', '.gs-attr', (e) => { data.attrs[$(e.target).data('key')] = Math.round(num(e.target.value, attrBase())); refresh(); });
    host.on('change.gs', '.gs-sec', (e) => {
        // creation: secondary stats may be locked by the rules (they come from the attributes)
        if (!guarded(data, () => setSecFromValue(data, $(e.target).data('key'), e.target.value))) { draw(); return; }
        refresh();
    });
    host.on('click.gs', '.gs-dec, .gs-inc', (e) => {
        const box = $(e.currentTarget).closest('.gs-stepper');
        const cls = box.data('cls');
        const dir = $(e.currentTarget).hasClass('gs-inc') ? 1 : -1;
        let v;
        // a skill's level / points: − stops at its baseline; creation: a step past the starting budget is undone
        if (cls === 'skill') {
            const i = Number(box.data('i')), field = String(box.data('field'));
            if (!canStepSkill(data, i, field, dir)) return;
            guarded(data, () => stepSkill(data, i, field, dir));
            draw();
            return;
        }
        // creation: a step past the starting budget is undone
        if (!guarded(data, () => { v = stepValue(data, cls, box.data('key'), dir); })) { draw(); return; }
        if (cls === 'attr') box.find('input').val(v);
        refresh();
    });

    // Character creation (the New character window's draft): edits checked against the starting budget.
    // A field's value when it got focus is the "before"; on change, an edit that goes over the budget is undone.
    host.on('click.gs', '.gs-exchange', (e) => { e.preventDefault(); openExchange(data, () => refresh()); });
    let snap = null;
    host.on('focusin.gs', '.gs-attr, .gs-f, .gs-g', () => { snap = budgetSnapshot(data); });
    host.on('change.gs', '.gs-attr, .gs-f, .gs-g', (e) => {
        const el = $(e.target);
        const list = String(el.data('list') || '');
        // a skill, trait or ability named by hand: its prerequisites (its own, or its library entry's) must be met
        if (el.is('.gs-f') && el.data('field') === 'name' && ['skills', 'traits', 'abilities'].includes(list)) {
            const i = Number(el.closest('[data-i]').data('i'));
            const row = data[list]?.[i];
            if (row && !prereqOk(data, list, row)) {
                row.name = snap?.[list]?.[i]?.name ?? '';
                draw();
                return;
            }
        }
        // creation: what this edit leaves unmet (a lowered attribute, a skill below what a trait needs) comes off
        const gone = dropUnmet(data);
        if (snap && !budgetOk(data, snap)) { restoreSnapshot(data, snap); draw(); return; }
        if (gone.length) { tellDropped(gone); draw(); }
        if (enforcing(data)) snap = budgetSnapshot(data);
    });

    // what is left after the last fight: back to full
    host.on('click.gs', '.gs-restore', (e) => { e.preventDefault(); restoreCurrent(data, String($(e.currentTarget).data('name') || '')); draw(); });
    host.on('click.gs', '.gs-hproll', (e) => { e.preventDefault(); rollHp(data, !!$(e.currentTarget).data('all')); draw(); });

    // List rows
    host.on('input.gs', '.gs-f', (e) => {
        const el = $(e.target);
        setListField(data, el.data('list'), Number(el.closest('[data-i]').data('i')), el.data('field'), e.target.value);
        refresh();
    });
    host.on('change.gs', REDRAW_ON_CHANGE, () => draw());
    host.on('click.gs', '.gs-add', (e) => {
        if (creationLocked(data) || viewOnly(data)) return; // Playmode: nothing made by hand
        const list = $(e.currentTarget).data('list');
        addRow(data, list, Number($(e.currentTarget).data('sign')));
        if (['traits', 'skills', 'abilities'].includes(list)) openRows.add(data[list].at(-1)); // a new row opens to be filled in
        draw();
        host.find(`[data-list="${list}"][data-field="name"]`).last().trigger('focus');
    });
    // Item cards and their blocks
    const itemIndex = (el) => Number($(el).closest('.gs-card').data('i'));
    host.on('click.gs', '.gs-additem', (e) => {
        if (creationLocked(data) || viewOnly(data)) return; // Playmode: nothing made by hand
        const el = $(e.currentTarget);
        const rp = el.data('rulepreset');
        const it = addItem(data, rp !== undefined ? rules().itemPresets[Number(rp)] : ITEM_PRESETS[el.data('preset')]);
        openItems.add(it);
        draw();
        host.find('.gs-card').last().find('[data-field="name"]').first().trigger('focus');
    });
    // quantity (the inventory's, not the item's): − n +
    const qtyItem = (el) => data.equipment[Number($(el).closest('[data-i]').data('i'))];
    host.on('click.gs', '.gs-qty-step', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const it = qtyItem(e.currentTarget);
        if (!it) return;
        it.qty = Math.max(0, Math.floor(Number(it.qty ?? 1) || 0) + Number($(e.currentTarget).data('dir')));
        draw();
    });
    host.on('change.gs', '.gs-qty', (e) => {
        const it = qtyItem(e.currentTarget);
        if (!it) return;
        it.qty = Math.max(0, Math.floor(Number(e.target.value) || 0));
        draw();
    });
    host.on('click.gs', '.gs-qtyctl', (e) => e.stopPropagation());
    // a weapon's "Loaded with": which carried item of its ammo type it shoots (kept, and shown selected next time)
    host.on('change.gs', '.gs-loadwith', (e) => {
        const it = data.equipment[Number($(e.currentTarget).data('i'))];
        if (!it) return;
        setLoadedWith(it, String($(e.currentTarget).data('type')), e.target.value);
        draw();
    });
    host.on('click.gs', '.gs-loadwith-fld', (e) => e.stopPropagation());
    host.on('click.gs', '.gs-toggle', (e) => {
        const it = data.equipment[itemIndex(e.currentTarget)];
        if (openItems.has(it)) openItems.delete(it); else openItems.add(it);
        draw();
    });
    // the rules' equipFlag (only shown when the rules define one): put away, it also leaves the hands
    host.on('change.gs', '.gs-equip', (e) => { setEquipFlag(data, data.equipment[itemIndex(e.currentTarget)], e.target.checked); draw(); });
    host.on('click.gs', '.gs-addblock', (e) => { addBlock(data, itemIndex(e.currentTarget), $(e.currentTarget).data('type'), $(e.currentTarget).data('use') || ''); draw(); });
    host.on('click.gs', '.gs-delblock', (e) => { removeBlock(data, itemIndex(e.currentTarget), Number($(e.currentTarget).closest('.gs-block').data('bi'))); draw(); });
    // optional fields ([+] Skill / Attribute / Effects on an attack, [+] Effects / Story notes on an item)
    const optOwner = (el) => {
        const e = data.equipment[itemIndex(el)];
        const blk = $(el).closest('.gs-block');
        return blk.length ? e?.blocks?.[Number(blk.data('bi'))] : e;
    };
    // [+] Uses / charges set to recharge with the story: back to full
    host.on('click.gs', '.gs-recharge', (e) => {
        e.preventDefault();
        const o = optOwner(e.currentTarget);
        if (o?.charges) { o.charges.left = o.charges.max; draw(); }
    });
    host.on('input.gs', '.gs-subf', (e) => {
        const el = $(e.target);
        const o = optOwner(el);
        const [obj, key] = String(el.data('field')).split('.');
        if (!o) return;
        if (!o[obj] || typeof o[obj] !== 'object') o[obj] = {};
        o[obj][key] = e.target.value;
        if (el.is('select')) draw(); else refresh();
    });
    host.on('click.gs', '.gs-optadd', (e) => {
        e.preventDefault();
        const o = optOwner(e.currentTarget);
        if (!o) return;
        const k = $(e.currentTarget).data('opt');
        // object fields start with their defaults
        if (k === 'charges') o.charges = { max: 3, left: 3, recharge: '' };
        else if (k === 'consumes') o.consumes = { from: 'type', ammo: '', item: '', pool: '', per: 1 };
        else if (k === 'recharge' && o.charges) o.charges.recharge = 'after-combat';
        if (!pendingOpt.has(o)) pendingOpt.set(o, new Set());
        pendingOpt.get(o).add(k);
        draw();
    });
    host.on('click.gs', '.gs-optdel', (e) => {
        e.preventDefault();
        const o = optOwner(e.currentTarget);
        if (!o) return;
        const k = $(e.currentTarget).data('opt');
        if (k === 'charges' || k === 'consumes') delete o[k];
        else if (k === 'recharge') { if (o.charges) o.charges.recharge = ''; }
        else o[k] = '';
        pendingOpt.get(o)?.delete(k);
        draw();
    });
    host.on('input.gs', '.gs-bf', (e) => {
        const el = $(e.target);
        const bi = Number(el.closest('.gs-block').data('bi'));
        setBlockField(data, itemIndex(el), bi, el.data('field'), e.target.value);
        refresh();
    });

    host.on('click.gs', '.gs-del', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const row = $(e.currentTarget).closest('[data-i]');
        // an item: asked first, and removed by the row itself (the list may change while the question is open)
        if ($(e.currentTarget).data('list') === 'equipment') {
            const item = data.equipment?.[Number(row.data('i'))];
            if (await askRemoveItem(data, item, e.currentTarget)) { openItems.delete(item); draw(); }
            return;
        }
        // a race's row stays (engine/race.js); removing a negative reaction modifier spends again (creation)
        const list = $(e.currentTarget).data('list');
        if (String(data[list]?.[Number(row.data('i'))]?.race ?? '').trim()) return;
        guarded(data, () => removeRow(data, list, Number(row.data('i'))));
        draw();
    });

    // Reaction groups
    host.on('input.gs', '.gs-g', (e) => {
        const el = $(e.target);
        const g = reactionOf(el).groups[Number(el.closest('.gs-group').data('gi'))];
        g[el.data('field')] = el.data('field') === 'mod' ? num(e.target.value) : e.target.value;
    });
    host.on('click.gs', '.gs-addgroup', (e) => { addGroup(reactionOf(e.currentTarget)); draw(); });
    host.on('click.gs', '.gs-delgroup', (e) => {
        guarded(data, () => reactionOf(e.currentTarget).groups.splice(Number($(e.currentTarget).closest('.gs-group').data('gi')), 1));
        draw();
    });

    host.on('input.gs', '.gs-notes', (e) => { data.notes = e.target.value; });

    // Archetypes: Diablo 2 / Path of Exile style Level 10 skill tree view
    host.on('click.gs', '.gs-archetypes', async (e) => {
        e.preventDefault();
        const oe = e.originalEvent || e;
        if (oe.gsArchOpen) return;
        oe.gsArchOpen = true;
        const { openArchetypesModal } = await import('../archetypes.js');
        await openArchetypesModal(() => host.data('gsData') || data);
    });

    // Libraries: add from the items / abilities library (search), save a row to its library
    host.on('click.gs', '.gs-libadd', async (e) => {
        e.preventDefault();
        // one window per click: a sheet inside another sheet host must not open a second one (on other data)
        const oe = e.originalEvent || e;
        if (oe.gsLibPick) return;
        oe.gsLibPick = true;
        const kind = String($(e.currentTarget).data('kind'));
        let changed = 0;
        const liveData = () => host.data('gsData') || data;
        await pickFromLibrary(kind, liveData, (row) => { changed++; if (kind === 'items') openItems.add(row); if (kind === 'skills') startSkillAtBase(liveData(), row); }, () => { changed++; },
            (row) => canAddRow(liveData(), kind, row));
        if (changed) (host.data('gsDraw') || draw)();
    });
    // BOOOM! (Madness Incarnate): switch an existing spell outside of combat
    host.on('click.gs', '.gs-swap-spell', async (e) => {
        e.preventDefault();
        const oe = e.originalEvent || e;
        if (oe.gsSwapSpell) return;
        oe.gsSwapSpell = true;
        const i = Number($(e.currentTarget).data('i'));
        const liveData = () => host.data('gsData') || data;
        const swapped = await swapSpellFromLibrary(liveData, i);
        if (swapped) (host.data('gsDraw') || draw)();
    });
    host.on('click.gs', '.gs-libsave', (e) => {
        e.preventDefault();
        const kind = String($(e.currentTarget).data('kind'));
        const i = Number($(e.currentTarget).closest('[data-i]').data('i'));
        const row = (kind === 'items' ? data.equipment : kind === 'traits' ? data.traits : kind === 'skills' ? data.skills : kind === 'reactions' ? data.reactions : data.abilities)[i];
        if (row) Promise.resolve(saveToLibrary(kind, row)).then(() => draw());
    });

    bindRowBlocks(host, data, draw);
    bindRequirements(host, data, draw);
    bindAbilityEditor(host, data, draw);
    bindEffectBlocks(host, data, draw);
    bindCards(host, data, draw);
    bindLore(host, data, draw);
}
