// The items, abilities, traits and skills libraries in the UI: "+ Item" / "+ Skill" / "+ Ability" / "+ Trait" on a sheet
// (search the library), the save-to-library button on a sheet row, and the library windows (the shared library window,
// ui/libraryWindow.js, the same as Combat Mode's effects library): search, New, Edit (the sheet's own editor for one
// entry), Delete, import / export and Restore defaults.
import { shieldPopup, confirmShielded } from './popupShield.js';
import { normalizeSheet, itemBlocks, defaultAttr, rules, unmetRequires } from '../engine/index.js';
import { esc } from '../utils/html.js';
import { TITLE } from '../core/constants.js';
import { linkAttackSkills } from '../engine/index.js';
import { LIBRARY_KINDS, LIBRARY_EVENT, hasCoreDefaults, restoreCoreLibrary, library, libraryRow, putLibraryEntry, removeLibraryEntry, exportLibrary, importLibrary, libraryEntry } from '../library/store.js';
import { openLibraryWindow, mountLibraryLauncher } from './libraryWindow.js';
import { settings } from '../core/context.js';
import { BUILT_INS } from '../core/builtins.js';
import { nameWords } from '../library/match.js';
import { enforcing } from './sheet/guard.js';
import { entryColor } from './sheet/cards.js';

const ctx = () => SillyTavern.getContext();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));

/** Sheet drafts that are a library being edited (their sections leave out the library buttons). */
const drafts = new WeakSet();
export const isLibraryDraft = (data) => drafts.has(data);

/** One line about an entry, for the search list. */
function entryLine(kind, r) {
    if (kind === 'traits') return [r.kind === 'negative' ? 'negative' : 'positive', r.stats, r.effects, r.effect].filter(Boolean).map(String).join(' · ');
    if (kind === 'skills') return [r.attr, r.diff, r.stats, r.effects, r.effect].filter(Boolean).map(String).join(' · ');
    if (kind === 'reactions') return [(r.groups || []).map(g => `${Number(g.mod) > 0 ? '+' : ''}${Number(g.mod) || 0} ${g.who || ''}`.trim()).join(', '), r.effect].filter(Boolean).map(String).join(' · ');
    if (kind === 'abilities') return [r.kind, r.damage, r.use, r.cost ? `${r.cost} ${r.resource || ''}`.trim() : '', r.effects].filter(Boolean).map(String).join(' · ');
    const parts = [r.category];
    for (const b of itemBlocks(r)) {
        if (b.type === 'attack') parts.push(`${b.damage || 'attack'} ${b.use || 'melee'}${Number(b.range) > 0 ? ` ${b.range}` : ''}`);
        if (b.type === 'defense') parts.push(b.kind === 'block' ? 'block' : `armor ${b.value || 0}`);
        if (b.type === 'ability' && b.name) parts.push(b.name);
        if (b.type === 'consumes' && (b.item || b.pool)) parts.push(`uses ${b.item || b.pool}`);
    }
    if (r.effects) parts.push(r.effects);
    return parts.filter(Boolean).map(String).join(' · ');
}

/**
 * Search a library and add entries to a sheet (`data`): copies, so the sheet's row is its own.
 * `onAdd(row)` is called for each added row. `canAdd(row)`: false keeps a row off the sheet (its prerequisites, the
 * new-game budget: it tells the user why). Resolves when the window closes.
 */
export async function pickFromLibrary(kind, sheet, onAdd, onRemove, canAdd) {
    const K = LIBRARY_KINDS[kind];
    // `sheet`: the sheet data, or a function giving the live one (the sheet can be redrawn with a new copy while this is open)
    const live = () => (typeof sheet === 'function' ? sheet() : sheet) || {};
    const c = ctx();
    const html = `
      <div class="gs-libpick">
        <h3>${K.label}</h3>
        <input class="text_pole gs-libq" placeholder="Search ${K.label.toLowerCase()}…">
        <small class="gs-dim gs-libcount"></small>
        <div class="gs-liblist"></div>
        <small class="gs-dim">${library(kind).length ? `Click to add a copy to this sheet. Edit the library in Extensions → TTRPG Rules → Character Sheet.` : `The ${K.label.toLowerCase()} is empty. Fill it in Extensions → TTRPG Rules → Character Sheet, or save a row from a sheet with its bookmark button.`}</small>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.TEXT, '', { okButton: 'Done', wide: true, allowVerticalScrolling: true });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    const dlg = popup.dlg;
    // traits, skills and abilities are on a sheet once (Add ↔ Remove, from what the sheet has); items can be added again
    const lcn = (s) => String(s ?? '').trim().toLowerCase();
    const onSheet = (r) => kind !== 'items' && (live()[K.list] || []).some(x => lcn(x?.name) === lcn(r?.name));
    // only what the character can take now (its requires met by its traits, skills and attributes), and what it has
    const gated = ['skills', 'traits', 'abilities'].includes(kind) && !isLibraryDraft(live());
    const canTakeNow = (r) => {
        if (!gated || onSheet(r)) return true;
        // a new character (the New character window) can't take a non-earnable trait
        if (kind === 'traits' && r?.noEarn === true && enforcing(live())) return false;
        return !String(r?.requires ?? '').trim() || !unmetRequires(live(), r.requires).length;
    };
    const render = () => {
        const words = nameWords(dlg.querySelector('.gs-libq').value);
        const all = library(kind).map((r, i) => ({ r, i, hay: `${nameWords(r.name).join(' ')} ${nameWords(entryLine(kind, r)).join(' ')}` }));
        const open = all.filter(x => canTakeNow(x.r));
        if (gated) dlg.querySelector('.gs-libcount').textContent = `${open.filter(x => !onSheet(x.r)).length} of ${all.filter(x => !onSheet(x.r)).length} available with your traits, skills and attributes`;
        const rows = open
            .filter(x => words.every(w => x.hay.includes(w)))
            .sort((a, b) => String(a.r.name).localeCompare(String(b.r.name)));
        dlg.querySelector('.gs-liblist').innerHTML = rows.map(({ r, i }) => `
            <div class="gs-librow${entryColor(kind, r) ? ' gs-outlined' : ''}" data-i="${i}"${entryColor(kind, r) ? ` style="--gs-outline:${entryColor(kind, r)}"` : ''}>
              <div class="gs-libmain"><b>${esc(r.name)}</b>${r.auto ? ' <span class="gs-dim" title="Made by the AI">(AI)</span>' : ''}<div class="gs-dim">${esc(entryLine(kind, r))}</div></div>
              ${onSheet(r) ? '<button class="menu_button gs-libpick-rm" title="On this sheet: remove it"><i class="fa-solid fa-minus"></i> Remove</button>' : '<button class="menu_button gs-libpick-add"><i class="fa-solid fa-plus"></i> Add</button>'}
            </div>`).join('') || (!library(kind).length ? '' : !open.length ? '<div class="gs-dim">None you can take yet: they need other traits, skills or attributes.</div>' : '<div class="gs-dim">Nothing matches.</div>');
    };
    dlg.querySelector('.gs-libq').addEventListener('input', render);
    dlg.addEventListener('click', (e) => {
        const rm = e.target.closest('.gs-libpick-rm');
        if (rm) {
            const r = library(kind)[Number(rm.closest('.gs-librow').dataset.i)];
            const list = live()[K.list] || [];
            const i = r ? list.findIndex(x => lcn(x?.name) === lcn(r.name)) : -1;
            if (i >= 0) { const [gone] = list.splice(i, 1); onRemove?.(gone); }
            render();
            return;
        }
        const b = e.target.closest('.gs-libpick-add');
        if (!b) return;
        const r = library(kind)[Number(b.closest('.gs-librow').dataset.i)];
        if (!r) return;
        const row = libraryRow(kind, r);
        delete row.auto;
        const data = live();
        if (canAdd && !canAdd(row)) return;
        if (!Array.isArray(data[K.list])) data[K.list] = [];
        if (kind === 'items') linkAttackSkills(data, [row]);
        data[K.list].push(row);
        onAdd?.(row);
        if (kind !== 'items') { render(); return; }
        b.innerHTML = '<i class="fa-solid fa-check"></i> Added';
        setTimeout(() => { b.innerHTML = '<i class="fa-solid fa-plus"></i> Add'; }, 1200);
    });
    render();
    setTimeout(() => dlg.querySelector('.gs-libq')?.focus(), 50);
    await showing;
}

/** Save a sheet row to its library (asks before replacing an entry of the same name). */
export async function saveToLibrary(kind, row) {
    const K = LIBRARY_KINDS[kind];
    const name = String(row?.name ?? '').trim();
    if (!name) { toastr.warning(`Give the ${K.one} a name first.`, TITLE); return false; }
    if (libraryEntry(kind, name)) {
        const ok = await confirmShielded(ctx().Popup, K.label, `The ${K.label.toLowerCase()} already has "${esc(name)}". Replace it with this one?`);
        if (!ok) return false;
    }
    const r = putLibraryEntry(kind, row);
    toastr.success(`"${name}" ${r === 'replaced' ? 'replaced in' : 'saved to'} the ${K.label.toLowerCase()}.`, TITLE);
    return true;
}

const BLANK = {
    traits: () => ({ name: '', effect: '', kind: '', stats: '', effects: '', requires: '' }),
    skills: () => ({ name: '', attr: defaultAttr(), level: '', points: '', diff: rules().skillDifficulties[0]?.name || '', effect: '', stats: '', effects: '', requires: '' }),
    abilities: () => ({ name: '', kind: '', use: '', aim: '', skill: '', damage: '', resist: '', dc: '', save: 'none', defendWith: '', castTime: 0, hits: 'roll', range: 0, cost: 0, resource: '', effect: '', requires: '' }),
    items: () => ({ name: '', qty: 1, weight: 0, value: 0, category: '', effect: '', blocks: [] }),
    reactions: () => ({ name: '', effect: '', groups: [{ who: '', mod: 0 }] }),
};

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Edit one library entry with the sheet's own editor (its section: Abilities, Inventory, Traits or Skills), or make a
 * new one (name null; also Sheet API openCreator). Resolves with the saved entry (a copy; the first named row when more
 * were added, the others are saved too), or null when cancelled / left unnamed.
 */
export async function editLibraryEntry(kind, name, renderSection) {
    const K = LIBRARY_KINDS[kind];
    if (!K) return null;
    const c = ctx();
    const was = name === null ? null : libraryEntry(kind, name);
    if (name !== null && !was) return null;
    const draft = normalizeSheet({ enabled: true, [K.list]: [was || BLANK[kind]()] });
    drafts.add(draft);
    const html = `
      <div class="gs-libedit">
        <h3>${was ? `${esc(cap(K.one))}: ${esc(was.name)}` : `New ${K.one}`}</h3>
        <small class="gs-dim">Saved to the ${K.label.toLowerCase()} of the rules template in use. Levels shown here are for an empty sheet.</small>
        <div class="gs-libhost gs-sheet"></div>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.CONFIRM, '', { okButton: 'Save', cancelButton: 'Cancel', wide: true, large: true, allowVerticalScrolling: true });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    renderSection($(popup.dlg.querySelector('.gs-libhost')), draft);
    if (await showing !== c.POPUP_RESULT.AFFIRMATIVE) return null;
    const rows = draft[K.list].filter(r => String(r?.name ?? '').trim());
    if (!rows.length) { toastr.warning(`The ${K.one} needs a name.`, TITLE); return null; }
    const lcn = (s) => String(s ?? '').trim().toLowerCase();
    let first = null;
    for (const [i, r] of rows.entries()) {
        const same = was && i === 0 && lcn(r.name) === lcn(was.name);
        if (!same && libraryEntry(kind, r.name)) {
            const ok = await confirmShielded(c.Popup, K.label, `The ${K.label.toLowerCase()} already has "${esc(r.name)}". Replace it with this one?`);
            if (!ok) continue;
        }
        // a renamed entry: the old name goes
        if (was && i === 0 && !same) removeLibraryEntry(kind, was.name);
        putLibraryEntry(kind, r);
        first ||= r.name;
    }
    const saved = first ? libraryEntry(kind, first) : null;
    if (saved) toastr.success(`"${saved.name}" saved to the ${K.label.toLowerCase()}.`, TITLE);
    return saved;
}

/** A new library entry with the sheet's own editor (Sheet API openCreator). */
export const createLibraryEntry = (kind, renderSection) => editLibraryEntry(kind, null, renderSection);

/** The name of the rules template in use (its libraries are the ones shown). */
function templateName() {
    const st = settings().rulesTemplates;
    return BUILT_INS.find(b => b.id === st?.active)?.name || st?.items?.[st?.active]?.name || BUILT_INS[0].name;
}

const ABOUT = {
    items: 'Items you add to any sheet with <b>+ Item</b>, each built from blocks like on a sheet. New items the AI makes are matched to it by name.',
    abilities: 'Abilities you add to any sheet with <b>+ Ability</b>.',
    traits: 'Traits you add to any sheet with <b>+ Trait</b>: their stats count on the sheet, their effects in a fight. Positive unless set as negative.',
    skills: 'Skills you add to any sheet with <b>+ Skill</b>, with their stat changes and effects.',
    reactions: 'Reaction modifiers you add to any sheet with <b>+ Reaction modifier</b>: how others react to the character (Ugly −2, Beautiful +2…).',
};
const ICON = { items: 'fa-sack-dollar', abilities: 'fa-hat-wizard', traits: 'fa-dna', skills: 'fa-person-running', reactions: 'fa-face-smile' };

/** What the shared library window needs for one library. */
function libraryOptions(kind, renderSection) {
    const K = LIBRARY_KINDS[kind];
    const lcn = (s) => String(s ?? '').trim().toLowerCase();
    return {
        title: K.label,
        one: K.one,
        many: kind,
        icon: ICON[kind],
        about: ABOUT[kind],
        intro: `${ABOUT[kind]} Each rules template has its own. Share it as a .json file.`,
        deleteNote: 'Sheets that already have it keep their own copy.',
        toast: TITLE,
        event: LIBRARY_EVENT,
        shield: shieldPopup,
        list: () => library(kind).map(r => ({ name: r.name, meta: [entryLine(kind, { ...r, effect: '' }), r.auto ? 'made by the AI' : ''].filter(Boolean).join(' · '), aliases: [], text: String(r.effect ?? ''), color: entryColor(kind, r) }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        edit: (name) => editLibraryEntry(kind, name, renderSection),
        remove: (name) => removeLibraryEntry(kind, name),
        exportOne: (name) => ({ obj: { ...exportLibrary(kind), [kind]: library(kind).filter(r => lcn(r.name) === lcn(name)).map(copy) }, file: `${String(name).replace(/[^\w-]+/g, '-')}.${kind}.json` }),
        exportAll: () => ({ obj: exportLibrary(kind), file: `${kind}-library.json` }),
        import: (json, mode) => importLibrary(kind, json, mode),
        hasDefaults: () => hasCoreDefaults(kind),
        restore: () => restoreCoreLibrary(kind),
        templateName,
    };
}

/** Open one library's window. */
export const openLibrary = (kind, renderSection) => openLibraryWindow(libraryOptions(kind, renderSection));

/** A library's row (heading, button, count) in `host`. */
export const mountLibrary = (host, kind, renderSection) => mountLibraryLauncher(host, libraryOptions(kind, renderSection));
