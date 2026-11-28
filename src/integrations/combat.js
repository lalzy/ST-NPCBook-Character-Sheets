// Combat Mode, when it is installed: its effects library (window.CombatMode.effects) is where every effect is defined.
// The sheet then picks effects by name; without Combat Mode the effects fields stay free text.

/** Combat Mode's effects API, or null when Combat Mode (version 3+) isn't loaded. */
export function combatEffects() {
    try {
        const fx = globalThis.window?.CombatMode?.effects;
        return fx && typeof fx.list === 'function' && typeof fx.has === 'function' ? fx : null;
    } catch { return null; }
}

/** The effects library as [{ name, text, params, aliases }], or null without Combat Mode. */
export function effectLibrary() {
    const fx = combatEffects();
    if (!fx) return null;
    try { return fx.list() || []; } catch { return []; }
}

/** One effects entry ("name args") split into its name and the rest. */
export function splitEffect(entry) {
    const t = String(entry ?? '').trim().replace(/^\{\{|\}\}$/g, '').trim();
    const m = /^([A-Za-z][A-Za-z0-9-]*)(?:\s*[:=]\s*|\s+|$)(.*)$/.exec(t);
    return m ? { name: m[1].toLowerCase(), rest: String(m[2] || '').trim() } : { name: '', rest: t };
}

/** An effects field ("a; b 2") as a list of entries. */
export const effectEntries = (v) => (Array.isArray(v) ? v : String(v ?? '').split(/[;\n]+/)).map(x => String(x ?? '').trim()).filter(Boolean);

/**
 * Keep only effects the library has (with Combat Mode): { kept: "a; b 2", dropped: ["x"] }.
 * Without Combat Mode everything is kept.
 */
export function libraryEffectsOnly(v) {
    const fx = combatEffects();
    const list = effectEntries(v);
    if (!fx) return { kept: list.join('; '), dropped: [] };
    const kept = [], dropped = [];
    for (const e of list) (fx.has(splitEffect(e).name) ? kept : dropped).push(e);
    return { kept: kept.join('; '), dropped };
}
