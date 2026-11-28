// The items and abilities libraries in the UI: "Add item" / "+ From library" on a sheet (search the library), the
// save-to-library button on a sheet row, the library editors (the sheet's own Abilities / Inventory editor on the
// library's list) and import / export.
import { normalizeSheet, itemBlocks } from '../engine/index.js';
import { esc } from '../utils/html.js';
import { TITLE } from '../core/constants.js';
import { LIBRARY_KINDS, library, libraryRow, setLibrary, putLibraryEntry, exportLibrary, importLibrary, libraryEntry } from '../library/store.js';
import { nameWords } from '../library/match.js';

const ctx = () => SillyTavern.getContext();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));

/** Sheet drafts that are a library being edited (their sections leave out the library buttons). */
const drafts = new WeakSet();
export const isLibraryDraft = (data) => drafts.has(data);

function download(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** One line about an entry, for the search list. */
function entryLine(kind, r) {
    if (kind === 'traits') return [r.kind, r.stats, r.effects, r.effect].filter(Boolean).map(String).join(' · ');
    if (kind === 'abilities') return [r.kind, r.fx && r.fx !== 'none' ? r.fx : '', r.damage, r.use, r.cost ? `${r.cost} ${r.resource || ''}`.trim() : '', r.effects].filter(Boolean).map(String).join(' · ');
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
 * `onAdd(row)` is called for each added row. Resolves when the window closes.
 */
export async function pickFromLibrary(kind, data, onAdd) {
    const K = LIBRARY_KINDS[kind];
    const c = ctx();
    const html = `
      <div class="gs-libpick">
        <h3>${K.label}</h3>
        <input class="text_pole gs-libq" placeholder="Search ${K.label.toLowerCase()}…">
        <div class="gs-liblist"></div>
        <small class="gs-dim">${library(kind).length ? `Click to add a copy to this sheet. Edit the library in Extensions → ${TITLE}.` : `The ${K.label.toLowerCase()} is empty. Fill it in Extensions → ${TITLE}, or save a row from a sheet with its bookmark button.`}</small>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.TEXT, '', { okButton: 'Done', wide: true, allowVerticalScrolling: true });
    const showing = popup.show();
    const dlg = popup.dlg;
    const render = () => {
        const words = nameWords(dlg.querySelector('.gs-libq').value);
        const rows = library(kind).map((r, i) => ({ r, i, hay: `${nameWords(r.name).join(' ')} ${nameWords(entryLine(kind, r)).join(' ')}` }))
            .filter(x => words.every(w => x.hay.includes(w)))
            .sort((a, b) => String(a.r.name).localeCompare(String(b.r.name)));
        dlg.querySelector('.gs-liblist').innerHTML = rows.map(({ r, i }) => `
            <div class="gs-librow" data-i="${i}">
              <div class="gs-libmain"><b>${esc(r.name)}</b>${r.auto ? ' <span class="gs-dim" title="Made by the AI">(AI)</span>' : ''}<div class="gs-dim">${esc(entryLine(kind, r))}</div></div>
              <button class="menu_button gs-libpick-add"><i class="fa-solid fa-plus"></i> Add</button>
            </div>`).join('') || (library(kind).length ? '<div class="gs-dim">Nothing matches.</div>' : '');
    };
    dlg.querySelector('.gs-libq').addEventListener('input', render);
    dlg.addEventListener('click', (e) => {
        const b = e.target.closest('.gs-libpick-add');
        if (!b) return;
        const r = library(kind)[Number(b.closest('.gs-librow').dataset.i)];
        if (!r) return;
        const row = libraryRow(kind, r);
        delete row.auto;
        if (kind === 'items') row.equipped = true;
        data[K.list].push(row);
        onAdd?.(row);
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
        const ok = await ctx().Popup.show.confirm(K.label, `The ${K.label.toLowerCase()} already has "${esc(name)}". Replace it with this one?`);
        if (!ok) return false;
    }
    const r = putLibraryEntry(kind, row);
    toastr.success(`"${name}" ${r === 'replaced' ? 'replaced in' : 'saved to'} the ${K.label.toLowerCase()}.`, TITLE);
    return true;
}

/**
 * Edit a library with the sheet's own editor (the Abilities or Inventory section), on a copy that is stored on Save.
 * `renderSection(host, draft)` draws and binds it (see ui/sheet/library.js).
 */
export async function editLibrary(kind, renderSection) {
    const K = LIBRARY_KINDS[kind];
    const c = ctx();
    const draft = normalizeSheet({ enabled: true, [K.list]: copy(library(kind)) });
    drafts.add(draft);
    const html = `
      <div class="gs-libedit">
        <h3>${K.label}</h3>
        <small class="gs-dim">${kind === 'items' ? 'Items you can add to any sheet with Add item. Each is built from blocks, like on a sheet.' : kind === 'traits' ? 'Traits you can add to any sheet with + From library: their stats count on the sheet, their effects in a fight.' : 'Abilities you can add to any sheet with + From library.'} Levels shown here are for an empty sheet.</small>
        <div class="gs-libhost gs-sheet"></div>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.CONFIRM, '', { okButton: 'Save', cancelButton: 'Cancel', wide: true, large: true, allowVerticalScrolling: true });
    const showing = popup.show();
    renderSection($(popup.dlg.querySelector('.gs-libhost')), draft);
    const result = await showing;
    if (result !== c.POPUP_RESULT.AFFIRMATIVE) return false;
    const before = library(kind).length;
    setLibrary(kind, draft[K.list]);
    const dropped = draft[K.list].length - library(kind).length;
    toastr.success(`${K.label}: ${library(kind).length} saved (was ${before})${dropped > 0 ? `; ${dropped} without a name or with a name used twice left out` : ''}.`, TITLE);
    return true;
}

/** Settings block: count, Edit, Import, Export for one library. */
export function libraryBlockHtml(kind) {
    const K = LIBRARY_KINDS[kind];
    return `
      <div class="gs-libblock" data-kind="${kind}">
        <b>${K.label}</b> <span class="gs-dim gs-libcount"></span>
        <div class="gs-libbtns">
          <div class="menu_button gs-lib-edit"><i class="fa-solid fa-pen"></i> Edit</div>
          <div class="menu_button gs-lib-import" title="Import (JSON)"><i class="fa-solid fa-file-import"></i> Import</div>
          <div class="menu_button gs-lib-export" title="Export (JSON)"><i class="fa-solid fa-file-export"></i> Export</div>
          <input type="file" class="gs-lib-file" accept=".json,application/json" hidden>
        </div>
      </div>`;
}

export function bindLibraryBlock(el, kind, renderSection) {
    const K = LIBRARY_KINDS[kind];
    const count = () => { const n = library(kind).length; el.find('.gs-libcount').text(`${n} ${n === 1 ? K.one : kind}`); };
    el.on('click', '.gs-lib-edit', async () => { await editLibrary(kind, renderSection); count(); });
    el.on('click', '.gs-lib-export', () => download(exportLibrary(kind), `${kind}-library.json`));
    el.on('click', '.gs-lib-import', () => el.find('.gs-lib-file').trigger('click'));
    el.on('change', '.gs-lib-file', async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const json = JSON.parse(await file.text());
            const keep = library(kind).length ? await ctx().Popup.show.confirm(K.label, `Keep the ${kind} you already have when the file has one of the same name? (No: the file's replaces yours.)`) : false;
            const r = importLibrary(kind, json, keep ? 'keep' : 'merge');
            count();
            toastr.success(`${K.label}: ${r.added} added${r.replaced ? `, ${r.replaced} replaced` : ''}${r.kept ? `, ${r.kept} kept` : ''}.`, TITLE);
        } catch (err) {
            console.error(`[${TITLE}] library import failed`, err);
            toastr.error(`Import failed: ${err.message}`, TITLE);
        }
    });
    count();
}
