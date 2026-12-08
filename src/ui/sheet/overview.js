// The Overview scene tab (NPC Book API 21: first, before State; the card opens on it). Owned by the sheet: what the
// character is at a glance. No sheet yet: New character sheet only. A sheet that is on: its level (rules with levels) and race, then the sections
// other extensions register through the Sheet API (registerOverview: Progression's level and advancement).
import { normalizeSheet, raceNamed, rules, compute, isSpell, canSwitchSpells } from '../../engine/index.js';
import { library } from '../../library/store.js';
import { esc } from '../../utils/html.js';
import { openCreation } from './creation.js';
import { openSpellbookModal } from './spellbookModal.js';
import { archetypeForSheet } from '../archetypes.js';

const sections = new Map();

/**
 * A section of the Overview (Sheet API v2.4): { id, label, order (lower first; 0), render(host, ctx) }. ctx: { kind
 * ('char' | 'user'), id (the NPC instance id or 'user'), key (the sheet key: 'user' or the NPC id), name }. The section
 * stores its own data (its extension's); it is drawn only while the character's sheet is on. Same id: replaced.
 */
export function registerOverview(s) {
    const id = String(s?.id ?? '').trim();
    if (!id || typeof s.render !== 'function') return false;
    sections.set(id, { id, label: String(s.label ?? ''), order: Number(s.order) || 0, render: s.render });
    return true;
}
export const unregisterOverview = (id) => sections.delete(String(id ?? '').trim());
export const overviewSections = () => [...sections.values()].sort((a, b) => a.order - b.order);

const newCharacter = () => `
    <div class="gs-ov gs-ov-empty">
      <button type="button" class="menu_button gs-ov-new" title="Build the character within the rules' starting budget, or let the LLM make it (the wand in the window)"><i class="fa-solid fa-user-plus"></i> New character sheet</button>
    </div>`;

const switchedOff = () => `
    <div class="gs-ov gs-ov-empty">
      <label class="checkbox_label"><input type="checkbox" class="gs-ov-enable"> <b>Enable sheet</b></label>
      <div class="gs-disabled">The sheet is off for this character. Its data is kept and comes back when you enable it.</div>
    </div>`;

function raceBlock(sh) {
    const name = String(sh.race || '').trim();
    if (!name) return '';
    const r = library('races').find(x => x?.name === raceNamed(name));
    const about = String(r?.effect || r?.notes || '').trim();
    return `<div class="gs-ov-race"><span class="gs-ov-lbl">Race</span> <b>${esc(name)}</b>${about ? `<div class="gs-dim">${esc(about)}</div>` : ''}</div>`;
}

/** Mortal Level 10 Archetype title shown underneath Race (vetoed when Ascended). */
function archetypeBlock(sh) {
    const arch = archetypeForSheet(sh);
    if (!arch) return '';
    return `<div class="gs-ov-archetype" title="Level 10 Archetype (${esc(arch.traitName)})"><span class="gs-ov-lbl">Archetype</span> <b class="gs-ov-arch-title"><i class="fa-solid fa-crown"></i> ${esc(arch.title)}</b></div>`;
}

/** Spellbook (book) & Abilities (sword) icon buttons placed next to Level on the Overview card. */
function bookIconsBlock(sh) {
    const comp = compute(sh);
    const all = comp.abilities || [];
    const spells = all.filter(a => isSpell(a)).length;
    const abils = all.filter(a => !isSpell(a)).length;
    const booom = canSwitchSpells(sh);
    return `
      <span class="gs-ov-icons">
        <button type="button" class="menu_button gs-ov-iconbtn gs-ov-spellbook${booom ? ' gs-ov-booom' : ''}" title="${booom ? 'Open Spellbook (BOOOM!: switch spells outside of combat)' : 'Open Spellbook'}">
          <i class="fa-solid fa-book"></i><span class="gs-ov-cnt">${spells}</span>
        </button>
        <button type="button" class="menu_button gs-ov-iconbtn gs-ov-abilities" title="Open Abilities">
          <i class="fa-solid fa-khanda"></i><span class="gs-ov-cnt">${abils}</span>
        </button>
      </span>`;
}

/** The character's level (the sheet owns it; Progression raises it on a level-up, and it can be set here by hand), with Spellbook & Abilities icons next to it. */
const levelBlock = (sh) => (rules().levels
    ? `<div class="gs-ov-level"><span class="gs-ov-lbl">Level</span> <input type="number" class="text_pole gs-ov-lvl" min="0" step="1" value="${esc(sh.level)}" title="The character's level: Progression raises it on a level-up; traits and requirements read it (Level)">${bookIconsBlock(sh)}</div>`
    : `<div class="gs-ov-level">${bookIconsBlock(sh)}</div>`);

/**
 * Draw the Overview. ctx: NPC Book's scene-tab ctx (data: the sheet draft this card shares with its Inventory tab).
 * opts: { store(data): keep the sheet now (a new character, the Enable switch), changed(): the race lock changed,
 * cardSheet(): an NPC's card sheet when its chat copy has none that is on }.
 */
export function renderOverview(host, ctx, opts = {}) {
    const key = ctx.kind === 'user' ? 'user' : ctx.id;
    const name = ctx.kind === 'user' ? (ctx.name || '') : (ctx.instance?.name || ctx.template?.name || '');
    const who = { prefix: name ? `${name}'s` : '', key, name };
    if (!normalizeSheet(ctx.data).enabled) {
        const card = opts.cardSheet?.();
        if (card && normalizeSheet(card).enabled) Object.assign(ctx.data, JSON.parse(JSON.stringify(card)));
    }
    const sh = normalizeSheet(ctx.data);
    const draw = () => renderOverview(host, ctx, opts);
    watchSheet(host, key, opts, draw, ctx);
    host.off('.gsov');
    if (!sh.enabled) {
        host.html(sh.created ? switchedOff() : newCharacter());
        host.on('click.gsov', '.gs-ov-new', async (e) => {
            e.preventDefault();
            if (!(await openCreation(ctx.data, who))) return;
            opts.store?.(ctx.data); opts.changed?.(); draw();
        });
        host.on('change.gsov', '.gs-ov-enable', () => { ctx.data.enabled = true; opts.store?.(ctx.data); opts.changed?.(); draw(); });
        return;
    }
    const list = overviewSections();
    host.on('change.gsov', '.gs-ov-lvl', function () {
        const n = Math.floor(Number(this.value));
        if (!Number.isFinite(n) || n < 0) { this.value = sh.level; return; }
        ctx.data.level = n; opts.store?.(ctx.data); opts.changed?.(); draw();
    });
    host.on('click.gsov', '.gs-ov-spellbook', (e) => {
        e.preventDefault();
        openSpellbookModal('spells', ctx.data, who, { store: opts.store, changed: opts.changed, redraw: draw });
    });
    host.on('click.gsov', '.gs-ov-abilities', (e) => {
        e.preventDefault();
        openSpellbookModal('abilities', ctx.data, who, { store: opts.store, changed: opts.changed, redraw: draw });
    });
    host.html(`<div class="gs-ov">${levelBlock(sh)}${raceBlock(sh)}${archetypeBlock(sh)}${list.map(s => `
      <div class="gs-ov-sec" data-ov="${esc(s.id)}">${s.label ? `<div class="gs-ov-head">${esc(s.label)}</div>` : ''}<div class="gs-ov-host"></div></div>`).join('')}</div>`);
    for (const s of list) {
        const box = host.find(`.gs-ov-sec[data-ov="${s.id}"] .gs-ov-host`);
        try { s.render(box, { kind: ctx.kind, id: ctx.id, key, name }); } catch (e) { console.error(`[Character Sheet] Overview section ${s.id} failed`, e); box.text(`Error: ${e.message}`); }
    }
}

/**
 * The sheet stored for this character changed through the Sheet API (a level-up): the card's draft takes the stored
 * sheet, so the card's Save doesn't put the old one back. One listener per host; gone with the host.
 */
function watchSheet(host, key, opts, draw, ctx) {
    const el = host[0];
    if (!el || el._gsOvWatch) return;
    const on = (e) => {
        if (!document.body.contains(el)) { document.removeEventListener('npcbooksheet:changed', on); return; }
        const d = e.detail || {};
        if (d.source !== 'api' || String(d.key) !== String(key)) return;
        const fresh = opts.storedSheet?.();
        if (!fresh) return;
        for (const k of Object.keys(ctx.data)) delete ctx.data[k];
        Object.assign(ctx.data, JSON.parse(JSON.stringify(fresh)));
    };
    el._gsOvWatch = true;
    document.addEventListener('npcbooksheet:changed', on);
}
