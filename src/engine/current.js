// What is left of health, stamina and the other resources after a fight (Combat Mode writes it back when a fight ends
// with "End & send summary"): sheet.current = { [name]: value }, by the health stat's key (rules roles.health) and each
// resource's name (compute().resources). A value is stored only while it is below its max; the next fight starts from it.
// A trait's `overMax` (The Last Supper: "Health") lets that stat's value stay above its max too (health it ate).
import { compute } from './compute.js';
import { role } from '../rules/ruleset.js';

const str = (v) => String(v ?? '').trim();

/** The stat names the sheet's traits let go above their max (overMax), lower case. */
const overMaxOf = (sheet) => new Set((sheet?.traits || []).flatMap(t => String(t?.overMax ?? '').split(/[;,]+/)).map(x => str(x).toLowerCase()).filter(Boolean));

/**
 * The stats that can be below their max: [{ name, label, max, over? }] (health first, then the resources). over: a
 * trait lets it stay above its max too (overMax).
 */
export function currentStats(sheet) {
    const c = compute(sheet);
    const out = [];
    const over = overMaxOf(sheet);
    const hp = role('health');
    const ov = (name) => (over.has(str(name).toLowerCase()) ? { over: true } : {});
    if (hp && Number.isFinite(Number(c.values?.[hp]))) out.push({ name: hp, max: Number(c.values[hp]), ...ov(hp) });
    for (const r of c.resources || []) if (str(r.name) && !out.some(x => x.name.toLowerCase() === str(r.name).toLowerCase())) out.push({ name: str(r.name), max: Number(r.max) || 0, ...ov(r.name) });
    return out;
}

/** Is a stored value kept (below its max; above it too for an overMax stat)? */
const kept = (st, n) => Number.isFinite(n) && (n < st.max || (st.over && n > st.max));

/** The stored current values that still apply (known stat, below its max, or above it for an overMax stat): [{ name, max, now }]. */
export function currentList(sheet) {
    const cur = sheet?.current && typeof sheet.current === 'object' ? sheet.current : {};
    const by = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k.toLowerCase(), v]));
    return currentStats(sheet).map(x => ({ ...x, now: Number(by[x.name.toLowerCase()]) }))
        .filter(x => kept(x, x.now));
}

/**
 * Store current values ({ [name]: number }); one at its max, above it (but for an overMax stat), or not a number is cleared. Unknown names are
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
        if (kept(st, n)) cur[st.name] = Math.floor(n);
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
