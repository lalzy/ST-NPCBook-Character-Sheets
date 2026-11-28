// The items, abilities and traits libraries: items, abilities and traits you define once (Settings → Character sheet), then
// add to any sheet by search. Stored in this extension's settings; imported and exported as JSON like the rules.
// An entry has exactly the shape of a sheet row (an inventory item with its blocks, or an ability).
import { MODULE } from '../core/constants.js';

export const LIBRARY_KINDS = {
    items: { key: 'itemLibrary', list: 'equipment', label: 'Items library', one: 'item', format: 'npcbook-sheet-items' },
    abilities: { key: 'abilityLibrary', list: 'abilities', label: 'Abilities library', one: 'ability', format: 'npcbook-sheet-abilities' },
    traits: { key: 'traitLibrary', list: 'traits', label: 'Traits library', one: 'trait', format: 'npcbook-sheet-traits' },
};

const lc = (s) => String(s ?? '').trim().toLowerCase();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));

/** This extension's settings, or a scratch object outside SillyTavern (tests). */
let scratch = {};
function bag() {
    try {
        const es = SillyTavern.getContext().extensionSettings;
        if (!es[MODULE]) es[MODULE] = {};
        return es[MODULE];
    } catch { return scratch; }
}
/** Tests: start from an empty library. */
export const resetLibraries = () => { scratch = {}; };

function save() { try { SillyTavern.getContext().saveSettingsDebounced?.(); } catch { /* tests */ } }

/** The live list of a library ('items' | 'abilities' | 'traits'). */
export function library(kind) {
    const k = LIBRARY_KINDS[kind];
    if (!k) return [];
    const s = bag();
    if (!Array.isArray(s[k.key])) s[k.key] = [];
    return s[k.key];
}

/** A clean copy of a row for the library (no per-character state). */
export function libraryRow(kind, row) {
    const r = copy(row) || {};
    r.name = String(r.name ?? '').trim();
    if (kind === 'items') { delete r.equipped; if (!(Number(r.qty) > 0)) r.qty = 1; }
    return r;
}

/** Replace a library with a list of rows (unnamed rows dropped, the first of each name kept). */
export function setLibrary(kind, rows) {
    const list = library(kind);
    const seen = new Set();
    const out = [];
    for (const r of rows || []) {
        const row = libraryRow(kind, r);
        if (!row.name || seen.has(lc(row.name))) continue;
        seen.add(lc(row.name));
        out.push(row);
    }
    list.length = 0;
    list.push(...out);
    save();
    return list;
}

/** An entry by name (case ignored), as a copy; null when there is none. */
export function libraryEntry(kind, name) {
    const hit = library(kind).find(r => lc(r.name) === lc(name));
    return hit ? copy(hit) : null;
}

/** Add a row, or replace the one of the same name. `auto`: made by the AI. Returns 'added' | 'replaced' | 'kept'. */
export function putLibraryEntry(kind, row, { replace = true, auto = false } = {}) {
    const r = libraryRow(kind, row);
    if (!r.name) return 'kept';
    if (auto) r.auto = true; else delete r.auto;
    const list = library(kind);
    const i = list.findIndex(x => lc(x.name) === lc(r.name));
    if (i >= 0 && !replace) return 'kept';
    if (i >= 0) list[i] = r; else list.push(r);
    save();
    return i >= 0 ? 'replaced' : 'added';
}

export function removeLibraryEntry(kind, name) {
    const list = library(kind);
    const i = list.findIndex(x => lc(x.name) === lc(name));
    if (i < 0) return false;
    list.splice(i, 1);
    save();
    return true;
}

/** The library as a file: { format, version, items | abilities: [...] }. */
export function exportLibrary(kind) {
    const k = LIBRARY_KINDS[kind];
    return { format: k.format, version: 1, [kind]: library(kind).map(copy) };
}

/** Rows in an imported file: the export shape, a bare list, or a sheet ({ equipment } / { abilities }). */
export function rowsIn(kind, json) {
    if (Array.isArray(json)) return json;
    if (!json || typeof json !== 'object') return [];
    if (Array.isArray(json[kind])) return json[kind];
    const list = LIBRARY_KINDS[kind].list;
    if (Array.isArray(json[list])) return json[list];
    return [];
}

/** Import rows. mode 'merge': same names replaced; 'keep': same names kept; 'replace': the library becomes the file. */
export function importLibrary(kind, json, mode = 'merge') {
    const rows = rowsIn(kind, json).filter(r => r && typeof r === 'object' && String(r.name ?? '').trim());
    const out = { added: 0, replaced: 0, kept: 0 };
    if (mode === 'replace') { setLibrary(kind, rows); out.added = library(kind).length; return out; }
    for (const r of rows) out[putLibraryEntry(kind, r, { replace: mode !== 'keep' })]++;
    return out;
}

/** Settings of the libraries: add new items the AI makes to the items library (default on). */
export const autoAddItems = () => bag().libraryAutoAddItems !== false;
export const setAutoAddItems = (on) => { bag().libraryAutoAddItems = !!on; save(); };
