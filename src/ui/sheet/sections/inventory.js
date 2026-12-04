// Inventory: each item is a card. Name, qty, weight, value, category (a label only), the rules' carry state (only when
// the rules define an equipFlag), story notes, and any
// number of optional blocks (Attack, Defense, Modifier, Ability, Uses/charges, Consumes), each added and removed freely.
// Every field has a label above it and a hint below it. Lists come from the active rules and the sheet.
import { CATEGORIES } from '../../../core/constants.js';
import { cardSummary } from '../description.js';
import { esc } from '../../../utils/html.js';
import { rollDice } from '../../../integrations/rollDice/index.js';
import {
    skillAttrs, statLabel, itemBlocks, modTargets, modTargetLabel, MOD_WHEN, ammoCandidates, chargesOf,
    ammoOf, ammoTypes, ammoTypesUsed, ammoItemsOf, loadedAmmo, combatActions, resourceNames, consumablePools, rules, ABILITY_AIMS, USES_SHOWN, HITS, hitsOf, SAVE_RESULTS, resistAttrs, damageTypes, isWeapon, isHoldable, isSlotted, wornOf, armorSlots, equipFlag, equipFlagOn,
} from '../../../engine/index.js';
import { emptyRow } from '../widgets.js';
import { effectsDatalist } from '../effectsPicker.js';
import { isLibraryDraft } from '../../library.js';
import { library } from '../../../library/store.js';
import { inventoryLabel, encumbranceLine } from '../labels.js';
import { HITS_LABEL, dmgTypeField, dmgTypesDatalist } from './abilities.js';
import { abilityEditor } from '../abilityEditor.js';
import { effectBlocks, effectAddButton } from '../effectBlocks.js';
import { libSaveBtn } from '../cards.js';
import { pendingOpt } from '../pending.js';

/** Item cards the user has opened (UI state only, not saved). */
export const openItems = new WeakSet();

export const BLOCK_LABEL = { attack: 'Attack', defense: 'Defense', modifier: 'Modifier', ability: 'Ability', charges: 'Uses / charges', consumes: 'Consumes' };
const BLOCK_HINT = {
    attack: 'A way to attack with this item. Add more for e.g. swing and thrust.',
    melee: 'A melee attack with this item (can be parried).',
    ranged: 'A ranged attack with this item.',
    defense: 'Armor it gives (with the body slots it covers), or a block roll.',
    modifier: 'A bonus or penalty to anything your rules define.',
    ability: 'An ability stored on the item. The wielder does not need to know it.',
    charges: 'A count that item abilities can spend. Empty = unlimited.',
    consumes: 'Ammo used up on each attack: an ammo type (arrow, bolt…: any carried item of that type), one item, or a pool.',
};

/** Add-block buttons: an attack is made melee or ranged here (that decides how it reaches; no Delivery field). */
const ADD_BUTTONS = [['attack', 'melee', 'Melee attack'], ['attack', 'ranged', 'Ranged attack'], ...Object.keys(BLOCK_LABEL).filter(t => t !== 'attack').map(t => [t, '', BLOCK_LABEL[t]])];

/** Item presets: they only add empty blocks, no numbers and no rule-set choices. */
export const ITEM_PRESETS = {
    blank: { label: 'Blank', category: '', blocks: [] },
    melee: { label: 'Melee weapon', category: 'weapon', blocks: [{ type: 'attack', use: 'melee' }] },
    ranged: { label: 'Ranged weapon', category: 'weapon', blocks: [{ type: 'attack', use: 'ranged' }, { type: 'consumes' }] },
    armor: { label: 'Armor', category: 'armor', blocks: [{ type: 'defense', kind: 'armor' }] },
    shield: { label: 'Shield', category: 'shield', blocks: [{ type: 'defense', kind: 'block' }] },
    magic: { label: 'Magic item', category: '', blocks: [{ type: 'ability' }, { type: 'charges' }] },
    ammo: { label: 'Ammo', category: 'ammo', qty: 20, ammoType: '', blocks: [] },
};

const opts = (list, selected, label = (x) => x) => list.map(x => `<option value="${esc(x)}" ${String(x) === String(selected ?? '') ? 'selected' : ''}>${esc(label(x))}</option>`).join('');

/** A labelled field: label above, hint below. */
const field = (label, inner, hint = '', cls = '') => `<label class="gs-fld ${cls}"><span class="gs-fl">${label}</span>${inner}${hint ? `<span class="gs-fh">${hint}</span>` : ''}</label>`;

const bIn = (b, f, attrs = '', ph = '') => `<input class="text_pole gs-bf" data-field="${f}" value="${esc(b[f] ?? '')}" ${ph ? `placeholder="${esc(ph)}"` : ''} ${attrs}>`;
const bSel = (f, inner, attrs = '') => `<select class="text_pole gs-bf" data-field="${f}" ${attrs}>${inner}</select>`;
const dis = (on) => (on ? '' : 'disabled');

/** Skill / attribute choice: (auto) first, then the rules' attributes and secondary stats, then the sheet's skills. */
function skillOptions(data, selected, autoLabel = '(auto)') {
    const skills = [...new Set(data.skills.map(s => String(s.name || '').trim()).filter(Boolean))];
    const known = !selected || skillAttrs().includes(selected) || skills.includes(selected);
    return `<option value="">${autoLabel}</option>
        ${skillAttrs().length ? `<optgroup label="Attributes">${opts(skillAttrs(), selected, statLabel)}</optgroup>` : ''}
        ${skills.length ? `<optgroup label="Skills">${opts(skills, selected)}</optgroup>` : ''}
        ${known ? '' : `<option selected>${esc(selected)}</option>`}`;
}

/**
 * Optional fields ([+]): shown when they have a value or were just added (pendingOpt: UI state, not saved).
 * `o` is the item or the block they belong to.
 */
export { pendingOpt };
const shownOpt = (o, k, val = o?.[k]) => String(val ?? '').trim() !== '' || !!pendingOpt.get(o)?.has(k);
const optRm = (k) => ` <button type="button" class="menu_button gs-optdel" data-opt="${k}" title="Remove">✕</button>`;
const optAdds = (o, list, vals = {}, lead = '') => {
    const rest = list.filter(([k]) => !shownOpt(o, k, k in vals ? vals[k] : o?.[k]));
    return rest.length || lead ? `<div class="gs-optadds gs-ffull">${lead}${rest.map(([k, label, hint]) => `<button type="button" class="menu_button gs-optadd" data-opt="${k}" title="${esc(hint || '')}">+ ${label}</button>`).join('')}</div>` : '';
};

/** Skill names to search: the sheet's skills, then the skills library. */
function skillNames(data) {
    let lib = [];
    try { lib = library('skills').map(r => String(r.name || '').trim()); } catch { /* no library */ }
    return [...new Set([...data.skills.map(x => String(x.name || '').trim()), ...lib].filter(Boolean))];
}
const skillDatalist = (data) => `<datalist id="gs-skilllist">${skillNames(data).map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;

/** An attack's skill and attribute. */
const skillAttrOf = (b) => ({ skill: String(b.skill || ''), attr: String(b.attr || '') });

/** An attack's roll: rolled against a skill / attribute ([+] Skill, [+] Attribute), or a fixed number. */
function attackRoll(data, b) {
    const roll = field('Rolled against', bSel('roll', opts(['skill', 'fixed'], b.roll === 'fixed' ? 'fixed' : 'skill', x => (x === 'fixed' ? 'Fixed number / formula' : "Wielder's skill / attribute"))), 'What the roll uses.');
    if (b.roll === 'fixed') return `${roll}${field('Level / target', bIn(b, 'level', '', 'e.g. 15 or Dex+2'), 'A number or formula from your rules.')}`;
    const { skill, attr } = skillAttrOf(b);
    const known = skillNames(data).some(n => n.toLowerCase() === skill.trim().toLowerCase());
    return `${roll}
    ${shownOpt(b, 'skill', skill) ? field(`Skill used${optRm('skill')}`, `<input class="text_pole gs-bf" data-field="skill" list="gs-skilllist" value="${esc(skill)}" placeholder="search skills">`, skill.trim() && !known ? 'Not on this sheet or in the skills library: the attribute (or untrained) is used.' : 'A skill on the sheet. Without it: the attribute.') : ''}
    ${shownOpt(b, 'attr', attr) ? field(`Attribute${optRm('attr')}`, bSel('attr', `<option value="">—</option>${opts(skillAttrs(), attr, statLabel)}`), 'Used when the wielder lacks the skill.') : ''}`;
}

const rollFields = (data, b) => `
    ${field('Rolled against', bSel('roll', opts(['skill', 'fixed'], b.roll || 'skill', x => (x === 'fixed' ? 'Fixed number / formula' : "Wielder's skill / attribute"))), 'What the roll uses.')}
    ${b.roll === 'fixed'
        ? field('Level / target', bIn(b, 'level', '', 'e.g. 15 or Dex+2'), 'A number or formula from your rules.')
        : field('Skill used', bSel('skill', skillOptions(data, b.skill)), 'Auto: a skill named like the item or its category.')}`;

const subIn = (key, val, attrs = '', ph = '') => `<input class="text_pole gs-subf" data-field="${key}" value="${esc(val ?? '')}" ${ph ? `placeholder="${esc(ph)}"` : ''} ${attrs}>`;
const subSel = (key, inner) => `<select class="text_pole gs-subf" data-field="${key}">${inner}</select>`;
const RECHARGE_LABEL = { 'after-combat': 'After combat (its uses per fight)', story: 'Story (when the narrative allows it)' };

/** An attack's [+] Uses / charges: max, left, and [+] Rechargeable (after combat · story). Stored on the item. */
function attackChargesFields(b) {
    const c = b.charges || {};
    const rech = ['after-combat', 'story'].includes(c.recharge) ? c.recharge : '';
    const left = String(c.left ?? '') === '' ? c.max : c.left;
    return `
    ${field(`Uses / charges${optRm('charges')}`, subIn('charges.max', c.max, 'type="number" min="1"', '3'), 'Uses in all. Used up for good unless rechargeable.', 'gs-fnum')}
    ${field('Left', subIn('charges.left', rech === 'after-combat' ? c.max : left, `type="number" min="0" ${rech === 'after-combat' ? 'disabled' : ''}`), rech === 'after-combat' ? 'Full at the start of each fight.' : 'Stored on the item: carries past the fight.', 'gs-fnum')}
    ${rech ? field(`Rechargeable${optRm('recharge')}`, subSel('charges.recharge', opts(['after-combat', 'story'], rech, x => RECHARGE_LABEL[x])), rech === 'story' ? `<button type="button" class="menu_button gs-recharge" title="The story allowed it: back to full">Recharge</button>` : 'Combat uses them; the next fight starts full.') : ''}`;
}

const FROM_LABEL = { type: 'An ammo type', item: 'One item', pool: 'A resource pool' };
const fromOf = (x) => (['type', 'item', 'pool'].includes(x?.from) ? x.from : 'item');
const AMMO_TYPE_HINT = 'Any carried item of this type can be loaded (Arrows, Fire arrows…). Pick which one on the weapon.';

/** An attack's [+] Consumes: an ammo type, one item, or a pool, per use. */
function attackConsumesFields(data, e, b) {
    const x = b.consumes || {};
    const from = fromOf(x);
    const pick = from === 'type'
        ? field('Ammo type', subIn('consumes.ammo', x.ammo ?? '', 'list="gs-ammotypes"', 'arrow'), AMMO_TYPE_HINT, 'gs-fwide')
        : (() => {
            const pool = from === 'pool';
            const names = pool ? consumablePools() : ammoCandidates(data.equipment, e);
            const cur = pool ? x.pool : x.item;
            return field(pool ? 'Pool' : 'Item', subSel(pool ? 'consumes.pool' : 'consumes.item', `<option value="">—</option>${opts(names, cur)}${!cur || names.includes(cur) ? '' : `<option selected>${esc(cur)}</option>`}`), '', 'gs-fwide');
        })();
    return `
    ${field(`Consumes${optRm('consumes')}`, subSel('consumes.from', opts(['type', 'item', 'pool'], from, v => FROM_LABEL[v])), 'Used up by this attack only.')}
    ${pick}
    ${field('Per use', subIn('consumes.per', x.per ?? 1, 'type="number" min="0"'), '', 'gs-fnum')}`;
}

function attackBlock(data, b, e) {
    // melee or ranged: set when the attack was made (Melee weapon / Ranged weapon, + Melee attack / + Ranged attack)
    const melee = (b.use || 'melee') === 'melee';
    const abilityNames = [...new Set((data.abilities || []).map(a => String(a.name || '').trim()).filter(Boolean))];
    const has = (k) => (k === 'charges' || k === 'consumes' ? !!b[k] : shownOpt(b, k));
    const adds = [
        ...(b.roll === 'fixed' ? [] : [['skill', 'Skill', 'A skill on the sheet (search)'], ['attr', 'Attribute', 'Used when the wielder lacks the skill']]),
        ['notes', 'Notes', 'For the AI only'],
        ['mod', 'Modifier', 'A bonus or penalty to this attack\'s roll'],
        ['ability', 'Ability', 'An ability of this sheet: its effects go on this attack'],
        ['charges', 'Uses / charges', 'A number of uses, stored on the item'],
        ['consumes', 'Consumes', 'Ammo or a pool this attack uses up'],
    ].filter(([k]) => !has(k));
    const recharge = b.charges && !['after-combat', 'story'].includes(b.charges.recharge) && !pendingOpt.get(b)?.has('recharge')
        ? [['recharge', 'Rechargeable', 'After combat, or when the story allows it (off: used up for good)']] : [];
    return `
    ${field('Name (optional)', bIn(b, 'label', '', 'e.g. Swing, Thrust'), 'Only needed with more than one attack.')}
    ${field('Damage', bIn(b, 'damage', '', 'e.g. 1d8+[Str_mod]'), 'Dice, sw / thr, or a number; formulas in [brackets].')}
    ${field('Damage type', dmgTypeField(b.dmgType, 'gs-bf', 'data-field="dmgType"'), 'Optional. What resistances, weaknesses and immunities check.')}
    ${field(melee ? 'Reach' : 'Range', `<input class="text_pole gs-bf" type="number" min="0" data-field="range" value="${esc(b.range || '')}" placeholder="${melee ? '1' : 'any'}">`, melee ? 'Empty = 1.' : 'In your rules\' unit.', 'gs-fnum')}
    ${field('Hits', bSel('hits', opts(HITS, hitsOf(b), x => HITS_LABEL[x])), 'Roll: the target can defend. Direct: rolled, no defense. Always: no roll.')}
    <div class="gs-sep gs-ffull"></div>
    ${attackRoll(data, b)}
    <div class="gs-ffull">${effectBlocks(b, { data, withAdd: false })}</div>
    ${shownOpt(b, 'notes') ? field(`Notes${optRm('notes')}`, bIn(b, 'notes', '', 'How it looks… (sent to the AI)'), 'For the AI only.', 'gs-ffull') : ''}
    ${shownOpt(b, 'mod') ? field(`Modifier${optRm('mod')}`, bIn(b, 'mod', 'type="number"', '+10'), 'Added to this attack\'s roll.', 'gs-fnum') : ''}
    ${shownOpt(b, 'ability') ? field(`Ability${optRm('ability')}`, bSel('ability', `<option value="">—</option>${opts(abilityNames, b.ability)}${!b.ability || abilityNames.includes(b.ability) ? '' : `<option selected>${esc(b.ability)}</option>`}`), 'Its effects go on this attack.') : ''}
    ${b.charges ? attackChargesFields(b) : ''}
    ${b.consumes ? attackConsumesFields(data, e, b) : ''}
    ${optAdds({}, [...adds, ...recharge], {}, effectAddButton())}`;
}

function defenseBlock(data, b) {
    const armor = (b.kind || 'armor') === 'armor';
    return `
    ${field('Gives', bSel('kind', opts(['armor', 'block'], b.kind || 'armor', x => (x === 'armor' ? 'Armor' : 'A block roll'))), 'Armor: a value. Block: a defense roll.')}
    ${armor
        ? `${field('Armor value', bIn(b, 'value', 'type="number"', '0'), 'Counts toward armor (your rules\' "armor").', 'gs-fnum')}
           ${field('Slots covered', bIn(b, 'slots', 'list="gs-slots"', 'e.g. torso, arms'), 'Comma separated. Empty = everywhere (one armor value).', 'gs-fwide')}`
        : `${field('Skill', bSel('skill', skillOptions(data, b.skill)), 'Auto: a skill named like the item or its category.')}
           ${field('Bonus', bIn(b, 'value', 'type="number"', '0'), 'Added to the block roll.', 'gs-fnum')}`}`;
}

/** What a modifier's "Active when" choices are called (stored as equipped / carried / always). */
export const MOD_WHEN_LABEL = { equipped: 'In use', carried: 'Carried', always: 'Always' };

/** What "In use" means with these rules. */
export function inUseHint() {
    const f = equipFlag();
    const slots = armorSlots().length ? ' Armor that goes in a paperdoll slot: while worn.' : '';
    return `When the bonus counts. In use: while carried${f ? ` and ${esc(f.on.toLowerCase())}` : ''}.${slots}`;
}

/** The rules' carry state of a carried item ("Sheathed" / "In the pack"), or '' (no equipFlag, or armor worn on the paperdoll). */
export function equipStateLabel(data, e) {
    const f = equipFlag();
    if (!f || (isSlotted(e) && !isLibraryDraft(data))) return '';
    return equipFlagOn(e) ? f.on : f.off;
}

/** The carry-state toggle of an item card, only when the rules define an equipFlag. */
function equipField(data, e) {
    const f = equipFlag();
    if (!f || isSlotted(e)) return '';
    return field(esc(f.label), `<span class="gs-equipbox"><input type="checkbox" class="gs-equip" ${equipFlagOn(e) ? 'checked' : ''}> ${esc(equipFlagOn(e) ? f.on : f.off)}</span>`,
        `${esc(f.on)} or ${esc(f.off.toLowerCase())}. Off: its "in use" bonuses, armor and abilities don't count${isHoldable(e) ? ', and it leaves your hands' : ''}.`, 'gs-fnum');
}

function modifierBlock(data, b) {
    const targets = modTargets(data.skills);
    const known = targets.includes(b.target);
    return `
    ${field('Amount', bIn(b, 'amount', 'type="number"', '+1'), 'Negative for a penalty.', 'gs-fnum')}
    ${field('Applies to', bSel('target', `${opts(targets, b.target, t => modTargetLabel(t, statLabel))}${known || !b.target ? '' : `<option selected value="${esc(b.target)}">${esc(b.target)}</option>`}`), 'Anything your rules or this sheet define.', 'gs-fwide')}
    ${field('Active when', bSel('when', opts(MOD_WHEN, b.when || 'equipped', x => MOD_WHEN_LABEL[x])), inUseHint())}`;
}

function abilityBlock(data, b, e) {
    // the same editor as the Abilities section: Name | Kind | Cast time, then [+] blocks
    const pools = [...resourceNames().map(r => [r, r]), ...chargesOf(e).map(p => [`charges:${p.name}`, `${p.name} (this item)`])];
    return `<div class="gs-ability gs-ffull">${abilityEditor(b, (f) => `class="text_pole gs-bf" data-field="${f}"`, { mode: 'block', pools, poolAuto: pools.length ? '(first pool)' : '— nothing', data })}</div>`;
}

const chargesBlock = (b) => `
    ${field('Name', bIn(b, 'name', '', 'Charges'), 'Item abilities pick it under “Paid from”.')}
    ${field('Left', bIn(b, 'left', 'type="number" min="0"', 'unlimited'), 'Counts down per use. Empty = unlimited.', 'gs-fnum')}
    ${field('Max', bIn(b, 'max', 'type="number" min="0"', '—'), 'Optional.', 'gs-fnum')}`;

function consumesBlock(data, b, e) {
    const from = fromOf(b);
    const pool = from === 'pool';
    if (from === 'type') {
        return `
    ${field('Uses up', bSel('from', opts(['type', 'item', 'pool'], from, x => FROM_LABEL[x])), 'Ammo of a type, one item, or FP / mana / health…')}
    ${field('Ammo type', bIn(b, 'ammo', 'list="gs-ammotypes"', 'arrow'), AMMO_TYPE_HINT, 'gs-fwide')}
    ${field('Per attack', bIn(b, 'per', 'type="number" min="0"', '1'), 'Subtracted from the loaded item\'s qty.', 'gs-fnum')}`;
    }
    const names = pool ? consumablePools() : ammoCandidates(data.equipment, e);
    const cur = pool ? b.pool : b.item;
    const known = !cur || names.includes(cur);
    return `
    ${field('Uses up', bSel('from', opts(['type', 'item', 'pool'], from, x => FROM_LABEL[x])), 'Ammo of a type, one item, or FP / mana / health…')}
    ${field(pool ? 'Pool' : 'Item', bSel(pool ? 'pool' : 'item', `<option value="">—</option>${opts(names, cur)}${known ? '' : `<option selected>${esc(cur)}</option>`}`), pool ? 'Pools from your rules (resources, health, stamina).' : 'Another item in this inventory.', 'gs-fwide')}
    ${field('Per attack', bIn(b, 'per', 'type="number" min="0"', '1'), pool ? 'Spent from that pool on each attack.' : 'Subtracted from that item\'s qty.', 'gs-fnum')}`;
}

/**
 * "Loaded with": one list per ammo type a weapon shoots, of the carried items of that type (none: an empty list, and
 * Combat Mode starts it unloaded). The pick is kept on the weapon (loadedWith) and shown selected next time.
 */
export function loadedWithFields(data, e, i) {
    if (isLibraryDraft(data)) return '';
    return ammoTypesUsed(e).map(type => {
        const list = ammoItemsOf(data.equipment, type);
        const cur = loadedAmmo(data.equipment, e, type);
        const sel = list.length
            ? list.map(a => `<option value="${esc(a.name)}"${a === cur ? ' selected' : ''}>${esc(a.name)} (${esc(Math.max(0, Number(a.qty ?? 1) || 0))})</option>`).join('')
            : '';
        return `<label class="gs-loadwith-fld" title="${esc(list.length ? `What ${e.name || 'it'} shoots (${type})` : `No ${type} in the inventory: it starts a fight unloaded`)}"><span class="gs-dim">Loaded with</span>
            <select class="text_pole gs-loadwith" data-i="${i}" data-type="${esc(type)}"${list.length ? '' : ' disabled'}>${sel}</select>${list.length ? '' : ` <span class="gs-dim">no ${esc(type)}</span>`}</label>`;
    }).join('');
}

const BLOCK_BODY = { attack: (d, b, e) => attackBlock(d, b, e), defense: defenseBlock, modifier: modifierBlock, ability: abilityBlock, charges: (d, b) => chargesBlock(b), consumes: consumesBlock };

const blockHtml = (data, e) => (b, bi) => `
              <div class="gs-block gs-block-${b.type}" data-bi="${bi}">
                <div class="gs-bhead"><span>${BLOCK_LABEL[b.type]}${b.type === 'attack' ? ` (${b.use === 'ranged' ? 'ranged' : 'melee'})` : ''}</span><span class="gs-dim">${BLOCK_HINT[b.type]}</span><button class="menu_button gs-delblock" title="Remove this block">✕</button></div>
                <div class="gs-fields">${BLOCK_BODY[b.type](data, b, e)}</div>
              </div>`;

/** Roll buttons for an item: one per attack, one per item ability (when Roll Dice is installed). */
function itemButtons(data, e, i, acts) {
    if (isLibraryDraft(data)) return '';
    const save = libSaveBtn('items', e);
    if (!rollDice() || !String(e.name || '').trim()) return save;
    const name = String(e.name).trim();
    const out = [];
    for (const a of acts.filter(x => x.group === 'Attack' && x.item === name)) {
        out.push(`<button class="menu_button gs-attack" data-action="${esc(a.name)}" data-i="${i}" title="Combat roll: ${esc(a.name)}"><i class="fa-solid fa-hand-fist"></i> ${esc(a.name.replace(name, '').trim() || 'Attack')}</button>`);
    }
    for (const a of acts.filter(x => x.ability && x.item === name)) {
        out.push(`<button class="menu_button gs-ability-roll" data-name="${esc(a.name)}" data-i="${i}" title="Roll ${esc(a.name)}"><i class="fa-solid fa-wand-sparkles"></i> ${esc(a.name.replace(` (${name})`, ''))}${a.charges && a.charges.left !== null ? ` (${a.charges.left})` : ''}</button>`);
    }
    return out.join('') + save;
}

/** Armor slots item e is worn in now (labels; the Inventory tab's paperdoll). */
function wornSlots(data, e) {
    const w = wornOf(data);
    const name = String(e.name || '').trim().toLowerCase();
    return armorSlots().filter(s => name && String(w[s.key] || '').toLowerCase() === name).map(s => s.label);
}

/** One-line summary shown on a closed card. */
export function summary(data, e) {
    const parts = [];
    const qty = Number(e.qty ?? 1);
    if (qty !== 1) parts.push(`×${qty}`);
    if (String(e.category || '').trim()) parts.push(esc(e.category));
    const worn = isSlotted(e) && !isLibraryDraft(data) ? wornSlots(data, e) : null;
    if (worn) parts.push(worn.length ? `worn: ${esc(worn.join(', '))}` : 'not worn');
    else if (equipStateLabel(data, e)) parts.push(esc(equipStateLabel(data, e).toLowerCase()));
    for (const b of itemBlocks(e)) {
        if (b.type === 'attack') parts.push(`${esc(b.damage || 'attack')}${b.dmgType ? ` ${esc(b.dmgType)}` : ''} ${b.use === 'ranged' ? 'ranged' : 'melee'}${hitsOf(b) !== 'roll' ? ` (${HITS_LABEL[hitsOf(b)]})` : ''}`);
        if (b.type === 'defense') parts.push(b.kind === 'block' ? 'block' : `armor ${esc(b.value || 0)}${b.slots ? ` (${esc(b.slots)})` : ''}`);
        if (b.type === 'modifier' && Number(b.amount)) parts.push(`${Number(b.amount) > 0 ? '+' : ''}${esc(b.amount)} ${esc(modTargetLabel(b.target, statLabel))}`);
        if (b.type === 'ability' && b.name) parts.push(esc(b.name));
        if (b.type === 'charges') parts.push(`${esc(b.name || 'Charges')} ${String(b.left ?? '') === '' ? '∞' : esc(b.left)}`);
    }
    const ammo = ammoOf(data.equipment, e);
    for (const a of ammo) parts.push(a.type ? (a.item ? `${esc(a.item)} ${a.left}` : `no ${esc(a.type)} — unloaded`) : `${esc(a.item)} ${a.left}${a.left < a.per ? ' — out of ammo' : ''}`);
    if (String(e.ammoType || '').trim()) parts.push(`ammo: ${esc(String(e.ammoType).trim())}`);
    for (const b of itemBlocks(e).filter(x => x.type === 'consumes' && x.from === 'pool' && x.pool)) parts.push(`${esc(b.per ?? 1)} ${esc(b.pool)} per attack`);
    return parts.join(' · ');
}

/**
 * How many of an item this character carries: − n +. It belongs to the inventory, not to the item (the library has
 * none). 0 = not carried (it stays listed).
 */
export const qtyControl = (e, i) => `<span class="gs-qtyctl" data-i="${i}" title="How many you carry">
    <button type="button" class="menu_button gs-qty-step" data-dir="-1" aria-label="One less">−</button>
    <input class="text_pole gs-qty" type="number" min="0" step="1" value="${esc(Math.max(0, Number(e.qty ?? 1) || 0))}" aria-label="Quantity">
    <button type="button" class="menu_button gs-qty-step" data-dir="1" aria-label="One more">+</button></span>`;

export const itemCard = (data, acts, { qty = true } = {}) => (e, i) => {
    const open = openItems.has(e);
    return `
              <div class="gs-card${open ? ' gs-open' : ''}" data-i="${i}">
                <div class="gs-chead">
                  <button class="menu_button gs-toggle" title="${open ? 'Collapse' : 'Expand'}">${open ? '▾' : '▸'}</button>
                  <b class="gs-cname">${esc(e.name || '(unnamed item)')}</b>
                  <span class="gs-dim gs-csum">${cardSummary(e, summary(data, e))}</span>
                  <span class="gs-itembtns">${qty && !isLibraryDraft(data) ? qtyControl(e, i) : ''}${itemButtons(data, e, i, acts)}<button class="menu_button gs-del" data-list="equipment" title="Remove item">✕</button></span>
                </div>
                ${open ? `
                <div class="gs-fields">
                  ${field('Name', `<input class="text_pole gs-f" data-list="equipment" data-field="name" value="${esc(e.name)}" placeholder="e.g. Longbow">`, 'What it is called in the story.', 'gs-fwide')}
                  ${field('Category', `<input class="text_pole gs-f" data-list="equipment" data-field="category" value="${esc(e.category)}" list="gs-cats">`, 'A label for sorting and the AI. Blocks decide what it does.')}
                  ${field('Weight', `<input class="text_pole gs-f" type="number" min="0" step="0.1" data-list="equipment" data-field="weight" value="${esc(e.weight)}">`, 'Each. Counts toward encumbrance.', 'gs-fnum')}
                  ${field('Value', `<input class="text_pole gs-f" type="number" min="0" data-list="equipment" data-field="value" value="${esc(e.value)}">`, 'Each.', 'gs-fnum')}
                  ${isLibraryDraft(data) ? '' : equipField(data, e)}
                  ${shownOpt(e, 'ammoType') || /ammo/i.test(String(e.category || '')) ? field(`Ammo type${optRm('ammoType')}`, `<input class="text_pole gs-f" data-list="equipment" data-field="ammoType" value="${esc(e.ammoType ?? '')}" list="gs-ammotypes" placeholder="arrow">`, 'This item is ammo of this type: weapons that consume the type can load it. Its modifiers and effects go on the shot, not on you. Duplicate it for new kinds (Fire arrows).') : ''}
                  ${ammoTypesUsed(e).length && !isLibraryDraft(data) ? `<div class="gs-ffull">${loadedWithFields(data, e, i)}</div>` : ''}
                  ${isHoldable(e) ? field('Hands', `<select class="text_pole gs-f" data-list="equipment" data-field="hands">${[['', '1 (not set)'], ['1', '1'], ['2', '2']].map(([v, l]) => `<option value="${v}"${String(e.hands ?? '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`, 'How many hands it takes to hold (Inventory tab). Weapons and shields are held; a shield only blocks while held. Two-handed fills both hands.', 'gs-fnum') : ''}
                  <div class="gs-ffull" title="Effects of the item: on every attack of it, and on whoever carries it">${effectBlocks(e, { data, withAdd: false })}</div>
                  ${shownOpt(e, 'effect') ? field(`Story notes${optRm('effect')}`, `<input class="text_pole gs-f" data-list="equipment" data-field="effect" value="${esc(e.effect)}" placeholder="Looks, history… (sent to the AI)">`, 'For the AI only. Combat reads the blocks.', 'gs-ffull') : ''}
                  ${shownOpt(e, 'description') ? field(`Description${optRm('description')}`, `<textarea class="text_pole gs-f gs-descf" data-list="equipment" data-field="description" rows="2" placeholder="Flavor text: how it looks and feels (shown, never sent to the AI)">${esc(e.description ?? '')}</textarea>`, 'For people only: shown under its name, never sent to the AI.', 'gs-ffull') : ''}
                  ${optAdds(e, [['description', 'Description', 'Flavor text: shown under its name, never sent to the AI'], ['effect', 'Story notes', 'For the AI only'], ...(/ammo/i.test(String(e.category || '')) ? [] : [['ammoType', 'Ammo type', 'Make this item ammo of a type (arrow, bolt…)']])], {}, effectAddButton())}
                </div>
                ${(Array.isArray(e.blocks) ? e.blocks : []).map(blockHtml(data, e)).join('')}
                <div class="gs-addblocks"><span class="gs-dim">Add block:</span>${ADD_BUTTONS.map(([t, use, label]) => `<button class="menu_button gs-addblock" data-type="${t}"${use ? ` data-use="${use}"` : ''} title="${esc(BLOCK_HINT[use || t])}">+ ${label}</button>`).join('')}</div>` : ''}
              </div>`;
};

const libraryItems = () => { try { return library('items'); } catch { return []; } };

/** The lists the item fields offer (effects, damage types, skills, categories, slots). */
export const inventoryDatalists = (data) => `
            ${effectsDatalist()}
            ${dmgTypesDatalist()}
            ${skillDatalist(data)}
            <datalist id="gs-ammotypes">${ammoTypes(data.equipment, libraryItems()).map(x => `<option>${esc(x)}</option>`).join('')}</datalist>
            <datalist id="gs-cats">${CATEGORIES.map(x => `<option>${x}</option>`).join('')}</datalist>
            <datalist id="gs-slots">${armorSlots().map(x => x.label).map(x => `<option>${esc(x)}</option>`).join('')}</datalist>`;

export const inventory = (data, c) => {
    const acts = combatActions(data);
    return `
          <section>
            <h5>Inventory <span class="gs-dim" data-calc="inv">${inventoryLabel(c)}</span></h5>
            ${data.equipment.map(itemCard(data, acts)).join('') || emptyRow('Empty.')}
            ${inventoryDatalists(data)}
            <div class="gs-addblocks"><span class="gs-dim">Create item:</span>${rules().itemPresets.map((p, k) => `<button class="menu_button gs-additem" data-rulepreset="${k}" title="Preset from your rules (${esc(rules().name || 'Rules')})">+ ${esc(p.name)}</button>`).join('')}${Object.entries(ITEM_PRESETS).map(([k, p]) => `<button class="menu_button gs-additem" data-preset="${k}">+ ${p.label}</button>`).join('')}</div>
            ${isLibraryDraft(data) ? '' : '<div class="gs-addblocks"><button class="menu_button gs-libadd" data-kind="items" title="Pick from the items library">+ Item</button></div>'}
            <div class="gs-dim gs-encline" data-calc="encline">${encumbranceLine(c)}</div>
          </section>`;
};
