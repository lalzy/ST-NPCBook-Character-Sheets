// The items, abilities, traits and skills libraries: rows you define once (Settings → Character sheet), then
// add to any sheet by search. Stored in this extension's settings; imported and exported as JSON like the rules.
// An entry has exactly the shape of a sheet row (an inventory item with its blocks, or an ability).
import { MODULE } from '../core/constants.js';
import { rules } from '../rules/ruleset.js';

export const LIBRARY_KINDS = {
    items: { key: 'itemLibrary', list: 'equipment', label: 'Items library', one: 'item', format: 'npcbook-sheet-items' },
    abilities: { key: 'abilityLibrary', list: 'abilities', label: 'Abilities library', one: 'ability', format: 'npcbook-sheet-abilities' },
    traits: { key: 'traitLibrary', list: 'traits', label: 'Traits library', one: 'trait', format: 'npcbook-sheet-traits' },
    skills: { key: 'skillLibrary', list: 'skills', label: 'Skills library', one: 'skill', format: 'npcbook-sheet-skills' },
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
/** Tests: act as if template `id` were in use. */
export const useLibraryScope = (id) => { bag().rulesTemplates = { active: id, items: {} }; };

function save() { try { SillyTavern.getContext().saveSettingsDebounced?.(); } catch { /* tests */ } }

/**
 * The libraries of the rules template in use: settings.libraries[template id] = { itemLibrary: [...], ...,
 * coreSeen: { kind: [names] } }. Each template has its own items, abilities, traits and skills (yours and its
 * defaults). An older install's single libraries go to the template in use when this version starts.
 */
export function libraryScopeId() {
    return String(bag().rulesTemplates?.active || 'builtin:core');
}
function scope() {
    const b = bag();
    const id = libraryScopeId();
    if (!b.libraries || typeof b.libraries !== 'object' || Array.isArray(b.libraries)) b.libraries = {};
    if (!b.libraries[id] || typeof b.libraries[id] !== 'object') b.libraries[id] = {};
    const sc = b.libraries[id];
    // older versions: one set of libraries for everything → the template in use now
    for (const k of Object.values(LIBRARY_KINDS)) {
        if (!Array.isArray(b[k.key])) continue;
        if (!Array.isArray(sc[k.key]) || !sc[k.key].length) sc[k.key] = b[k.key];
        delete b[k.key];
    }
    if (b.coreLibrarySeen && typeof b.coreLibrarySeen === 'object') { if (!sc.coreSeen) sc.coreSeen = b.coreLibrarySeen; delete b.coreLibrarySeen; }
    return sc;
}

/** The live list of a library ('items' | 'abilities' | 'traits' | 'skills') of the template in use. */
export function library(kind) {
    const k = LIBRARY_KINDS[kind];
    if (!k) return [];
    const s = scope();
    if (!Array.isArray(s[k.key])) s[k.key] = [];
    return s[k.key];
}

/** A clean copy of a row for the library (no per-character state). */
export function libraryRow(kind, row) {
    const r = copy(row) || {};
    r.name = String(r.name ?? '').trim();
    if (kind === 'items') { delete r.equipped; if (!(Number(r.qty) > 0)) r.qty = 1; }
    if (kind === 'traits' && r.kind === 'positive') r.kind = '';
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

/** The template's own entries of a library (its rules' `library`). */
const defaultsOf = (kind) => (Array.isArray(rules().library?.[kind]) ? rules().library[kind] : []);

/** True when the template in use has default entries for a library (a Restore defaults button). */
export const hasCoreDefaults = (kind) => defaultsOf(kind).length > 0;

/**
 * Restore defaults: every entry the template brings, back as it ships (missing ones added, ones of the same name
 * reset). Your own entries are kept. Returns { added, replaced }.
 */
export function restoreCoreLibrary(kind) {
    const out = { added: 0, replaced: 0 };
    for (const r of defaultsOf(kind)) { const x = putLibraryEntry(kind, r, { replace: true }); if (x in out) out[x]++; }
    return out;
}

/**
 * Put the template's own entries (its rules' `library`) in its libraries, each name once: one already there is kept,
 * and one you delete doesn't come back (coreSeen, per template). Called at start and when another template is picked.
 */
/**
 * One-time upgrades of the template's own entries already in a library (by name), keeping your edits:
 * 1.13 magic: a missing `requires` is copied in (magic schools need Magic Capacity, spells their school's level), and a
 * core spell still in the older damage form (fx damage + Damage) gets its damage as a damage effect.
 */
function upgradeCoreEntries(sc) {
    const done = Array.isArray(sc.coreUpgrades) ? sc.coreUpgrades : (sc.coreUpgrades = []);
    let n = upgradeFireball(done);
    if (done.includes('1.13-magic')) return n;
    done.push('1.13-magic');
    for (const kind of Object.keys(LIBRARY_KINDS)) {
        const lib = library(kind);
        for (const r of defaultsOf(kind)) {
            const e = lib.find(x => lc(x.name) === lc(r.name));
            if (!e) continue;
            if (r.requires && !String(e.requires ?? '').trim()) { e.requires = r.requires; n++; }
            if (kind === 'abilities' && r.fx === 'none' && /(^|;\s*)damage\s/.test(r.effects || '') && e.fx === 'damage' && e.damage && !/(^|;\s*)damage\s/.test(e.effects || '')) {
                const t = String(e.dmgType || '').trim().toLowerCase();
                e.effects = [`damage ${String(e.damage).replace(/\s+/g, '')}${t ? ` damage-${t}` : ''}`, String(e.effects || '').trim()].filter(Boolean).join('; ');
                e.fx = 'none'; e.damage = ''; e.dmgType = '';
                n++;
            }
        }
    }
    return n;
}

/**
 * 1.17: Fireball is a low fire spell (the Core fire-mage starts with Fire Magic 25 and Fireball). A Fireball still on the
 * older mid-tier requirement (Fire Magic >= 40) gets the new one; one you changed is kept.
 */
function upgradeFireball(done) {
    if (done.includes('1.17-fireball')) return 0;
    done.push('1.17-fireball');
    const r = defaultsOf('abilities').find(x => lc(x.name) === 'fireball');
    const e = r && library('abilities').find(x => lc(x.name) === 'fireball');
    if (!e || String(e.requires ?? '').trim() !== 'skill: Fire Magic >= 40') return 0;
    e.requires = r.requires;
    if (/^Mid fire spell/.test(String(e.effect ?? ''))) e.effect = String(e.effect).replace(/^Mid fire spell/, 'Low fire spell');
    return 1;
}

export function seedCoreLibraries() {
    const sc = scope();
    const seen = sc.coreSeen && typeof sc.coreSeen === 'object' ? sc.coreSeen : (sc.coreSeen = {});
    let added = 0;
    for (const kind of Object.keys(LIBRARY_KINDS)) {
        const done = Array.isArray(seen[kind]) ? seen[kind] : (seen[kind] = []);
        for (const r of defaultsOf(kind)) {
            if (done.includes(lc(r.name))) continue;
            done.push(lc(r.name));
            if (putLibraryEntry(kind, r, { replace: false }) === 'added') added++;
        }
    }
    try { upgradeCoreEntries(sc); } catch (e) { console.warn('[Character Sheet] library upgrade', e); }
    save();
    return added;
}
