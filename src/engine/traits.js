// Traits: positive or negative qualities (Might, Weakness, Undead, Berserk…). A trait row is
// { name, effect (notes), kind: 'negative' (Set as negative) | '' (positive), stats, effects }.
// On the sheet: name and notes, then blocks: Set as negative · Effect (one per entry of effects) · Stat increase /
// decrease (one per part of stats). Skill rows have the same stats and effects (no kind).
//   stats    always-on stat modifiers, written "Body +3; Limb Health -1; Dodge +1" (attributes, secondary stats,
//            skills or the defenses by name or key); they count everywhere on the sheet, like an item's Modifier block
//   effects  Combat Mode effects (behaviour in a fight: immune to bleeding, a berserk state that starts on a trigger…)
//   penalties  how much of the penalties items give it keeps: "Athletics x0.5; Stealth x0.5" (armor hinders less)
import { attrKeys, secondaryList, statLabel, defenseList } from '../rules/ruleset.js';
import { modTargetsAll } from './items.js';

export const TRAIT_KINDS = ['positive', 'negative'];

const lc = (s) => String(s ?? '').trim().toLowerCase();
const squash = (s) => lc(s).replace(/[^a-z0-9]+/g, '');

/** One "Name +n" part's target: an attribute, a secondary stat, a defense / armor key, else a skill by that name. */
export function statTarget(name) {
    const n = squash(name);
    if (!n) return '';
    const attr = attrKeys().find(k => squash(k) === n || squash(statLabel(k)) === n);
    if (attr) return `attr:${attr}`;
    const sec = secondaryList().find(x => squash(x.key) === n || squash(x.label) === n);
    if (sec) return `sec:${sec.key}`;
    const def = defenseList().find(d => squash(d.key) === n || squash(d.label) === n);
    if (def) return def.key;
    const fixed = modTargetsAll().find(k => squash(k) === n);
    if (fixed) return fixed;
    return `skill:${String(name).trim()}`;
}

/** "Body +3; Limb Health -1" → [{ target, amount, label }]; parts that don't read are left out. */
export function parseTraitStats(text) {
    const out = [];
    for (const part of String(text ?? '').split(/[;,\n]+/)) {
        const m = part.trim().match(/^(.*?)\s*([+-−]\s*\d+(?:\.\d+)?)$/);
        if (!m || !m[1].trim()) continue;
        const amount = Number(m[2].replace(/\s+/g, '').replace('−', '-'));
        const target = statTarget(m[1]);
        if (target && amount) out.push({ target, amount, label: m[1].trim() });
    }
    return out;
}

/**
 * How a trait (or skill) row scales the penalties items give (its `penalties`: "Athletics x0.5; Stealth x0.5"): an
 * armored veteran's armor hinders less. { [target]: factor } over every trait and skill; several multiply.
 */
export function penaltyScales(traits, skills = []) {
    const out = {};
    for (const row of [...(traits || []), ...(skills || [])]) {
        for (const part of String(row?.penalties ?? '').split(/[;\n]+/)) {
            const m = part.trim().match(/^(.*?)\s*[x×*]\s*(\d+(?:\.\d+)?)$/i);
            if (!m || !m[1].trim()) continue;
            const t = statTarget(m[1]);
            if (t) out[t] = (out[t] ?? 1) * Number(m[2]);
        }
    }
    return out;
}

/** Item modifiers with the penalties scaled (penaltyScales): only negative ones, rounded toward 0. */
export const scalePenalties = (mods, scales) => mods.map(m => (m.amount < 0 && scales[m.target] !== undefined ? { ...m, amount: Math.trunc(m.amount * scales[m.target]) } : m));

/**
 * The always-on modifiers of every trait, and of every skill's stat blocks (as compute's item modifiers:
 * { i, target, amount }; i = 'trait:<n>' / 'skill:<n>').
 */
export function traitMods(traits, skills = []) {
    const out = [];
    (traits || []).forEach((t, n) => { for (const m of parseTraitStats(t?.stats)) out.push({ i: `trait:${n}`, target: m.target, amount: m.amount }); });
    (skills || []).forEach((t, n) => { for (const m of parseTraitStats(t?.stats)) out.push({ i: `skill:${n}`, target: m.target, amount: m.amount }); });
    return out;
}

/**
 * Roll modifiers of the sheet's skills (a skill's rollMods: "Body +10; Climbing +5"): they change how likely a roll
 * succeeds, not the stat itself (no Health from Body, no skill baselines). { [lower-case roll name]: total }.
 * A name is an attribute (key or label), a skill, an ability, Dodge, or another rollable check.
 */
export function rollModsOf(sheet) {
    const out = {};
    for (const s of sheet?.skills || []) {
        for (const part of String(s?.rollMods ?? '').split(/[;\n]+/)) {
            const m = part.trim().match(/^(.*?)\s*([+-−]\s*\d+(?:\.\d+)?)$/);
            if (!m || !m[1].trim()) continue;
            const k = m[1].trim().toLowerCase();
            out[k] = (out[k] || 0) + Number(m[2].replace(/\s+/g, '').replace('−', '-'));
        }
    }
    return out;
}
