// What is left of health, stamina and the other resources after a fight (Combat Mode writes it back when a fight ends
// with "End & send summary"): sheet.current = { [name]: value }, by the health stat's key (rules roles.health) and each
// resource's name (compute().resources). A value is stored only while it is below its max; the next fight starts from it.
import { compute } from './compute.js';
import { role } from '../rules/ruleset.js';

const str = (v) => String(v ?? '').trim();

/** The stats that can be below their max: [{ name, label, max }] (health first, then the resources). */
export function currentStats(sheet) {
    const c = compute(sheet);
    const out = [];
    const hp = role('health');
    if (hp && Number.isFinite(Number(c.values?.[hp]))) out.push({ name: hp, max: Number(c.values[hp]) });
    for (const r of c.resources || []) if (str(r.name) && !out.some(x => x.name.toLowerCase() === str(r.name).toLowerCase())) out.push({ name: str(r.name), max: Number(r.max) || 0 });
    return out;
}

/** The stored current values that still apply (known stat, below its max): [{ name, max, now }]. */
export function currentList(sheet) {
    const cur = sheet?.current && typeof sheet.current === 'object' ? sheet.current : {};
    const by = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k.toLowerCase(), v]));
    return currentStats(sheet).map(x => ({ ...x, now: Number(by[x.name.toLowerCase()]) }))
        .filter(x => Number.isFinite(x.now) && x.now < x.max);
}

/**
 * Store current values ({ [name]: number }); one at or above its max (or not a number) is cleared. Unknown names are
 * ignored. Returns the stored values.
 */
export function setCurrent(sheet, values = {}) {
    const stats = currentStats(sheet);
    const cur = sheet.current && typeof sheet.current === 'object' ? { ...sheet.current } : {};
    for (const [k, v] of Object.entries(values || {})) {
        const st = stats.find(x => x.name.toLowerCase() === str(k).toLowerCase());
        if (!st) continue;
        for (const old of Object.keys(cur)) if (old.toLowerCase() === st.name.toLowerCase()) delete cur[old];
        const n = Number(v);
        if (Number.isFinite(n) && n < st.max) cur[st.name] = Math.floor(n);
    }
    if (Object.keys(cur).length) sheet.current = cur; else delete sheet.current;
    return sheet.current || {};
}

/** Back to full (all, or one name). */
export function restoreCurrent(sheet, name = '') {
    if (!name) { delete sheet.current; return; }
    setCurrent(sheet, { [name]: Infinity });
}

/** What the roll source sends: { hp, resources: { name: n } } (only what is below its max), or null. */
export function currentEntry(sheet) {
    const list = currentList(sheet);
    if (!list.length) return null;
    const hp = role('health');
    const out = { resources: {} };
    for (const x of list) {
        if (hp && x.name.toLowerCase() === hp.toLowerCase()) out.hp = x.now;
        else out.resources[x.name] = x.now;
    }
    return out;
}
