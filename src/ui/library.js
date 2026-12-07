// The items, abilities, traits and skills libraries in the UI: "+ Item" / "+ Skill" / "+ Ability" / "+ Trait" on a sheet
// (search the library), the save-to-library button on a sheet row, and the library windows (the shared library window,
// ui/libraryWindow.js, the same as Combat Mode's effects library): search, New, Edit (the sheet's own editor for one
// entry), Delete, import / export and Restore defaults.
import { shieldPopup, confirmShielded } from './popupShield.js';
import { normalizeSheet, itemBlocks, defaultAttr, rules, unmetRequires, pickableAbility, isSpell, traitLock, traitSections, abilitySections, switchSpell } from '../engine/index.js';
import { inCombat } from '../integrations/combat.js';
import { esc } from '../utils/html.js';
import { TITLE } from '../core/constants.js';
import { linkAttackSkills } from '../engine/index.js';
import { LIBRARY_KINDS, LIBRARY_EVENT, hasCoreDefaults, restoreCoreLibrary, library, libraryRow, putLibraryEntry, removeLibraryEntry, exportLibrary, importLibrary, libraryEntry } from '../library/store.js';
import { mountLibraryLauncher } from './libraryWindow.js';
import { settings } from '../core/context.js';
import { BUILT_INS } from '../core/builtins.js';
import { nameWords } from '../library/match.js';
import { entryColor } from './sheet/cards.js';
import { playmode, playmodeBlock } from './sheet/viewOnly.js';
import { cardVars } from '../integrations/npcBook/owner.js';
import { loreLine, loreAfterName, descriptionLine } from './sheet/lore.js';
import { hasExtension } from './archetypes.js';
import { isHiddenRow } from '../engine/traits.js';

const ctx = () => SillyTavern.getContext();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));

/** Sheet drafts that are a library being edited (their sections leave out the library buttons). */
const drafts = new WeakSet();
export const isLibraryDraft = (data) => drafts.has(data);
/** Mark a sheet draft as a library being edited (a race's traits, skills and abilities: ui/sheet/raceEditor.js). */
export const markLibraryDraft = (data) => { drafts.add(data); return data; };
/** A library draft whose rows are cards like a sheet's (a race's traits, skills and abilities): closed, opened by a click. */
const cardDrafts = new WeakSet();
export const markCardDraft = (data) => { drafts.add(data); cardDrafts.add(data); return data; };
/** Every row shown open, as its editor (a single library entry being edited), not as a closed card. */
export const opensAll = (data) => drafts.has(data) && !cardDrafts.has(data);

/**
 * One line about an entry, for the search list. A trait's Story note (`effect`: for the AI) is never shown: its
 * Description is, on a line of its own. `reveal` false: a hidden trait (The Ritual) shows only positive / negative.
 */
function entryLine(kind, r, reveal = true) {
    if (kind === 'traits' && !reveal && isHiddenRow(r)) return r.kind === 'negative' ? 'negative' : 'positive';
    if (kind === 'traits') return [r.kind === 'negative' ? 'negative' : 'positive', r.stats, r.effects].filter(Boolean).map(String).join(' · ');
    if (kind === 'skills') return [r.attr, r.diff, r.stats, r.effects, r.effect].filter(Boolean).map(String).join(' · ');
    if (kind === 'reactions') return [(r.groups || []).map(g => `${Number(g.mod) > 0 ? '+' : ''}${Number(g.mod) || 0} ${g.who || ''}`.trim()).join(', '), r.effect].filter(Boolean).map(String).join(' · ');
    if (kind === 'races') return [r.playable ? 'playable' : 'creature', r.stats, r.effects, ...['traits', 'skills', 'abilities'].flatMap(k => (r[k] || []).map(x => (typeof x === 'string' ? x : x?.name)))].filter(Boolean).map(String).join(' · ');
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

/** A library's sections ([{ name, rows }]): traits and abilities by the rules' categories; other kinds none. */
const sectionsFor = (kind, rows) => (kind === 'traits' ? traitSections(rows) : kind === 'abilities' ? abilitySections(rows) : [{ name: '', rows }]);

/**
 * Rows sorted into collapsible sections (traits: the rules' traitCategories; abilities: abilityCategories), closed
 * unless `open` has the section or a search is on. `row(x)` draws one. No sections (the rules have none): one list.
 */
export function sectionedRows(kind, list, row, { open = new Set(), searching = false } = {}) {
    const secs = sectionsFor(kind, list.map(x => x.r ?? x)).map(s => ({ ...s, items: list.filter(x => s.rows.includes(x.r ?? x)) }));
    if (secs.length === 1 && !secs[0].name) return list.map(row).join('');
    return secs.map(s => `
            <details class="gs-libsec" data-sec="${esc(s.name)}"${searching || open.has(s.name) ? ' open' : ''}>
              <summary><b>${esc(s.name)}</b> <span class="gs-dim">${s.items.length}</span></summary>
              <div class="gs-libsec-rows">${s.items.map(row).join('')}</div>
            </details>`).join('');
}

/** Keep track of which sections are open (a redraw keeps them so). */
export function watchSections(dlg, open) {
    dlg.addEventListener('toggle', (e) => {
        const d = e.target;
        if (!d?.classList?.contains('gs-libsec')) return;
        if (d.open) open.add(d.dataset.sec); else open.delete(d.dataset.sec);
    }, true);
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
        <small class="gs-dim">${library(kind).length ? `Click to add a copy to this sheet. Edit the library in Extensions → TTRPG Rules → Libraries.` : `The ${K.label.toLowerCase()} is empty. Fill it in Extensions → TTRPG Rules → Libraries, or save a row from a sheet with its bookmark button.`}</small>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.TEXT, '', { okButton: 'Done', wide: true, allowVerticalScrolling: true });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    const dlg = popup.dlg;
    // traits, skills and abilities are on a sheet once (Add ↔ Remove, from what the sheet has); items can be added again
    const lcn = (s) => String(s ?? '').trim().toLowerCase();
    const onSheet = (r) => kind !== 'items' && (live()[K.list] || []).some(x => lcn(x?.name) === lcn(r?.name));
    // a row the character's race put on the sheet (engine/race.js) can't be removed here
    const fromRace = (r) => kind !== 'items' && (live()[K.list] || []).some(x => lcn(x?.name) === lcn(r?.name) && String(x?.race ?? '').trim());
    // everything earnable is listed; what the character can't take now (its requires, a lock) is faded, with what it
    // still needs, so a build can be planned. A non-earnable trait (noEarn: a race's, Undead…) isn't listed at all
    // (only on the sheet already, to remove it); the library window (Extensions → TTRPG Rules) still has them.
    const gated = ['skills', 'traits', 'abilities'].includes(kind) && !isLibraryDraft(live());
    const whyNot = (r) => {
        if (!gated || onSheet(r)) return '';
        // another trait shuts the rest out (locksTraits: a sold soul)
        const lock = traitLock(live(), kind, r);
        if (lock) return lock;
        if (!String(r?.requires ?? '').trim()) return '';
        const miss = unmetRequires(live(), r.requires, cardVars(live()));
        return miss.length ? `Needs ${miss.map(m => m.need).join('; ')}` : '';
    };
    // sections (the rules' trait / ability categories): closed until opened, open while searching
    const openSecs = new Set();
    watchSections(dlg, openSecs);
    const render = () => {
        const words = nameWords(dlg.querySelector('.gs-libq').value);
        const curLevel = Number(live()?.level) || 1;
        const all = library(kind).map((r, i) => ({ r, i, why: whyNot(r), hay: `${nameWords(r.name).join(' ')} ${nameWords(entryLine(kind, r, !gated)).join(' ')} ${nameWords(r.lore).join(' ')} ${nameWords(r.description).join(' ')}` }))
            .filter(x => !(kind === 'traits' && x.r?.requiresExtension && !hasExtension(x.r.requiresExtension) && !onSheet(x.r)))
            .filter(x => !(gated && kind === 'traits' && x.r?.noEarn === true && !onSheet(x.r)))
            // Lv1-9: keep Level 10 defining traits out of the regular trait list (shown in Archetypes tree instead)
            .filter(x => !(gated && kind === 'traits' && curLevel < 10 && /\bLevel\s*==\s*10\b/i.test(String(x.r?.requires ?? '')) && !onSheet(x.r)))
            // with the rules' spellKinds only spells are picked: the other abilities are earned (a trait's, a race's)
            .filter(x => !(gated && kind === 'abilities' && !pickableAbility(x.r) && !onSheet(x.r)));
        if (gated) dlg.querySelector('.gs-libcount').textContent = `${all.filter(x => !x.why && !onSheet(x.r)).length} of ${all.filter(x => !onSheet(x.r)).length} available with your traits, skills and attributes${kind === 'traits' && curLevel < 10 ? ' (Level 10 defining traits are in Archetypes)' : ' (the rest are faded)'}`;
        // what can be added first, then what is on the sheet, then the faded rest; each by name
        const rank = (x) => (onSheet(x.r) ? 1 : x.why ? 2 : 0);
        const rows = all
            .filter(x => words.every(w => x.hay.includes(w)))
            .sort((a, b) => (gated ? rank(a) - rank(b) : 0) || String(a.r.name).localeCompare(String(b.r.name)));
        dlg.querySelector('.gs-liblist').innerHTML = sectionedRows(kind, rows, ({ r, i, why }) => `
            <div class="gs-librow${why ? ' gs-libunmet' : ''}${entryColor(kind, r) ? ' gs-outlined' : ''}" data-i="${i}"${entryColor(kind, r) ? ` style="--gs-outline:${entryColor(kind, r)}"` : ''}${why ? ` title="${esc(why)}"` : ''}>
              <div class="gs-libmain"><b>${esc(r.name)}</b>${kind === 'traits' ? loreAfterName(r) : ''}${r.auto ? ' <span class="gs-dim" title="Made by the AI">(AI)</span>' : ''}${kind === 'traits' ? descriptionLine(r, 'gs-libtdesc') : loreLine(r, 'gs-liblore')}<div class="gs-dim">${esc(entryLine(kind, r, !gated))}</div>${why ? `<div class="gs-libwhy">${esc(why)}</div>` : ''}</div>
              ${fromRace(r) ? '<span class="gs-racelock" title="From the race: can\'t be removed"><i class="fa-solid fa-lock"></i> Race</span>' : onSheet(r) ? '<button class="menu_button gs-libpick-rm" title="On this sheet: remove it"><i class="fa-solid fa-minus"></i> Remove</button>' : why ? '<span class="gs-libno" title="Can\'t be taken yet"><i class="fa-solid fa-lock"></i></span>' : '<button class="menu_button gs-libpick-add"><i class="fa-solid fa-plus"></i> Add</button>'}
            </div>`, { open: openSecs, searching: words.length > 0 }) || (!library(kind).length ? '' : '<div class="gs-dim">Nothing matches.</div>');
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

/**
 * BOOOM! (Madness Incarnate): switch an existing spell on `sheet` at `index` for another spell from the abilities
 * library that the character meets the school/tier requirements for (outside of combat only).
 */
export async function swapSpellFromLibrary(sheet, index, onSwap) {
    const live = () => (typeof sheet === 'function' ? sheet() : sheet) || {};
    const cur = (live().abilities || [])[index];
    if (!cur) return false;
    if (inCombat()) {
        if (typeof toastr !== 'undefined') toastr.warning('BOOOM!: spells can only be switched outside of combat.', TITLE);
        return false;
    }
    const c = ctx();
    const html = `
      <div class="gs-libpick">
        <h3><i class="fa-solid fa-shuffle"></i> Switch Spell: ${esc(cur.name || 'Spell')}</h3>
        <input class="text_pole gs-libq" placeholder="Search spells…">
        <small class="gs-dim gs-libcount"></small>
        <div class="gs-liblist"></div>
        <small class="gs-dim">BOOOM! lets you switch this spell for any spell whose school requirements you meet (outside of combat).</small>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.TEXT, '', { okButton: 'Cancel', wide: true, allowVerticalScrolling: true });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    const dlg = popup.dlg;
    const lcn = (s) => String(s ?? '').trim().toLowerCase();
    const onSheet = (r) => (live().abilities || []).some(x => lcn(x?.name) === lcn(r?.name));
    const whyNot = (r) => {
        if (onSheet(r)) return '';
        const lock = traitLock(live(), 'abilities', r);
        if (lock) return lock;
        if (!String(r?.requires ?? '').trim()) return '';
        const miss = unmetRequires(live(), r.requires, cardVars(live()));
        return miss.length ? `Needs ${miss.map(m => m.need).join('; ')}` : '';
    };
    const openSecs = new Set();
    watchSections(dlg, openSecs);
    let swapped = false;
    const render = () => {
        const words = nameWords(dlg.querySelector('.gs-libq').value);
        const all = library('abilities')
            .map((r, i) => ({ r, i, why: whyNot(r), hay: `${nameWords(r.name).join(' ')} ${nameWords(entryLine('abilities', r, false)).join(' ')} ${nameWords(r.lore).join(' ')} ${nameWords(r.description).join(' ')}` }))
            .filter(x => isSpell(x.r) && pickableAbility(x.r));
        dlg.querySelector('.gs-libcount').textContent = `${all.filter(x => !x.why && !onSheet(x.r)).length} of ${all.filter(x => !onSheet(x.r)).length} spells available with your school requirements`;
        const rank = (x) => (onSheet(x.r) ? 1 : x.why ? 2 : 0);
        const rows = all
            .filter(x => words.every(w => x.hay.includes(w)))
            .sort((a, b) => (rank(a) - rank(b)) || String(a.r.name).localeCompare(String(b.r.name)));
        dlg.querySelector('.gs-liblist').innerHTML = sectionedRows('abilities', rows, ({ r, i, why }) => `
            <div class="gs-librow${why ? ' gs-libunmet' : ''}${entryColor('abilities', r) ? ' gs-outlined' : ''}" data-i="${i}"${entryColor('abilities', r) ? ` style="--gs-outline:${entryColor('abilities', r)}"` : ''}${why ? ` title="${esc(why)}"` : ''}>
              <div class="gs-libmain"><b>${esc(r.name)}</b>${loreLine(r, 'gs-liblore')}<div class="gs-dim">${esc(entryLine('abilities', r, false))}</div>${why ? `<div class="gs-libwhy">${esc(why)}</div>` : ''}</div>
              ${onSheet(r) ? '<span class="gs-dim">Known</span>' : why ? '<span class="gs-libno" title="School requirements not met"><i class="fa-solid fa-lock"></i></span>' : '<button class="menu_button gs-libpick-swap"><i class="fa-solid fa-shuffle"></i> Switch</button>'}
            </div>`, { open: openSecs, searching: words.length > 0 }) || '<div class="gs-dim">Nothing matches.</div>';
    };
    dlg.querySelector('.gs-libq').addEventListener('input', render);
    dlg.addEventListener('click', (e) => {
        const b = e.target.closest('.gs-libpick-swap');
        if (!b) return;
        const r = library('abilities')[Number(b.closest('.gs-librow').dataset.i)];
        if (!r) return;
        const res = switchSpell(live(), index, libraryRow('abilities', r), { inCombat: inCombat(), vars: cardVars(live()) });
        if (!res.ok) {
            if (typeof toastr !== 'undefined') toastr.warning(res.error, TITLE);
            return;
        }
        swapped = true;
        onSwap?.(res.added, res.replaced);
        popup.complete?.(1);
    });
    render();
    setTimeout(() => dlg.querySelector('.gs-libq')?.focus(), 50);
    await showing;
    return swapped;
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
    races: () => ({ name: '', playable: true, effect: '', stats: '', effects: '', traits: [], skills: [], abilities: [] }),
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
    // Playmode: no new library entries by hand (existing ones can still be edited)
    if (name === null && playmodeBlock()) { toastr.warning(playmodeBlock(`a new ${K.one}`), TITLE); return null; }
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
    reactions: 'Reaction modifiers you add to any sheet with <b>+ Reaction modifier</b>: how others react to the character (Ugly −10, Beautiful +10…).',
    races: 'Races a new character is picked from in the New character window: stat changes, effects, and the traits, skills and abilities it is born with (free and locked). Playable ones are offered for your own character; creatures only for NPCs.',
};
const ICON = { items: 'fa-sack-dollar', abilities: 'fa-hat-wizard', traits: 'fa-dna', skills: 'fa-person-running', reactions: 'fa-face-smile', races: 'fa-paw' };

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
        list: () => {
            const one = (r, section = '') => ({ name: r.name, meta: [entryLine(kind, { ...r, effect: '' }), r.auto ? 'made by the AI' : ''].filter(Boolean).join(' · '), aliases: [], text: kind === 'traits' ? String(r.description ?? '').trim() : String(r.lore ?? '').trim() || String(r.effect ?? ''), ...(kind === 'traits' && String(r.lore ?? '').trim() ? { lore: String(r.lore).trim() } : {}), color: entryColor(kind, r), ...(section ? { section } : {}) });
            const byName = (a, b) => a.name.localeCompare(b.name);
            // traits and abilities: in the rules' sections (traitCategories / abilityCategories), each sorted by name
            if (kind === 'traits' || kind === 'abilities') {
                const secs = sectionsFor(kind, library(kind));
                if (!(secs.length === 1 && !secs[0].name)) return secs.flatMap(s => s.rows.map(r => one(r, s.name)).sort(byName));
            }
            return library(kind).map(r => one(r)).sort(byName);
        },
        edit: (name) => editLibraryEntry(kind, name, renderSection),
        remove: (name) => removeLibraryEntry(kind, name),
        exportOne: (name) => ({ obj: { ...exportLibrary(kind), [kind]: library(kind).filter(r => lcn(r.name) === lcn(name)).map(copy) }, file: `${String(name).replace(/[^\w-]+/g, '-')}.${kind}.json` }),
        exportAll: () => ({ obj: exportLibrary(kind), file: `${kind}-library.json` }),
        import: (json, mode) => importLibrary(kind, json, mode),
        hasDefaults: () => hasCoreDefaults(kind),
        restore: () => restoreCoreLibrary(kind),
        templateName,
        // Playmode: no new entries by hand, so the window has no New
        canCreate: () => !playmode(),
    };
}

/** A library's row (heading, button, count) in `host`. */
export const mountLibrary = (host, kind, renderSection) => mountLibraryLauncher(host, libraryOptions(kind, renderSection));
