// Combat Mode, when it is installed: its effects library (window.CombatMode.effects) is where every effect is defined.
// The sheet then picks effects by name; without Combat Mode the effects fields stay free text.

/** Combat Mode's effects API, or null when Combat Mode isn't loaded. Throws when it is loaded without one (too old). */
export function combatEffects() {
    const cm = globalThis.window?.CombatMode;
    if (!cm) return null;
    if (!cm.effects || Number(cm.effects.version) < 2) throw new Error('The character sheet needs Combat Mode with effects API 2 or newer.');
    return cm.effects;
}

/** The effects library as [{ name, text, params, aliases }], or null without Combat Mode. */
export function effectLibrary() {
    const fx = combatEffects();
    if (!fx) return null;
    return fx.list();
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

/** True when Combat Mode currently has an active (non-finished) fight running. */
export function inCombat() {
    const cm = globalThis.window?.CombatMode;
    if (!cm) return false;
    if (typeof cm.isCombatActive === 'function') return Boolean(cm.isCombatActive());
    if (typeof cm.api?.isCombatActive === 'function') return Boolean(cm.api.isCombatActive());
    const f = cm.api?.fight?.();
    return Boolean(f && f.phase !== 'over');
}

