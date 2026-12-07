// Traits: positive or negative qualities (Might, Weakness, Undead, Berserk…). A trait row is
// { name, effect (notes), kind: 'negative' (Set as negative) | '' (positive), stats, effects }.
// On the sheet: name and notes, then blocks: Set as negative · Effect (one per entry of effects) · Stat increase /
// decrease (one per part of stats). Skill rows have the same stats and effects (no kind).
//   stats    always-on stat modifiers, written "Vigor +3; Limb Health -1; Dodge +1" (attributes, secondary stats,
//            skills or the defenses by name or key); they count everywhere on the sheet, like an item's Modifier block
//   effects  Combat Mode effects (behaviour in a fight: immune to bleeding, a berserk state that starts on a trigger…)
//   penalties  how much of the penalties items give it keeps: "Athletics x0.5; Stealth x0.5" (armor hinders less)
//   stats "Acuity = 1"  a set value (an attribute or secondary stat): it replaces the value after every modifier (madness)
//   cost       how many of the creation Traits pool it takes (default 1; a costly trait 2)
//   pools      what it adds to the creation pools: "Abilities +2" (a learned character starts with two more)
//   countsAs   other traits it counts as for requirements: "Magic Capacity" (a pact that brings magic with it)
//   grants     abilities that come with it (abilities library names): they are on the character while it has the trait,
//              free, and go with it (marked grantedBy: <trait>; the sheet's own abilities keep their places first)
//   creationOnly  taken only when the character is made (never on a level-up)
//   locksTraits  no other trait can be taken while it is on the sheet (a race's traits don't count)
//   forbids    armor it can't wear: "armor" (none at all) or "armor: Head" (those slots)
//   hidden     true: its workings are secret (The Ritual). The sheet and the pickers show only its name and notes, never its
//              effects or stats (what it takes is still shown); its macros reach Combat Mode marked hidden (not shown, not told to the AI).
//              The library window (the rules author's) still shows all of it
import { attrKeys, secondaryList, statLabel, defenseList } from '../rules/ruleset.js';
import { modTargetsAll } from './items.js';
import { libraryEntry, libraryRow } from '../library/store.js';

export const TRAIT_KINDS = ['positive', 'negative'];

/** Is this trait row hidden (its effects and stats not shown on the sheet or in the pickers)? */
export const isHiddenRow = (row) => row?.hidden === true;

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

/** "Vigor +3; Limb Health -1" → [{ target, amount, label }]; parts that don't read are left out. */
export function parseTraitStats(text, vars = {}) {
    const out = [];
    for (const part of String(text ?? '').split(/[;,\n]+/)) {
        // "Health +1 per Level": the amount times a sheet value (the character's level)
        const m = part.trim().match(/^(.*?)\s*([+-−]\s*\d+(?:\.\d+)?)(?:\s+per\s+([A-Za-z_]\w*))?$/i);
        if (!m || !m[1].trim()) continue;
        let amount = Number(m[2].replace(/\s+/g, '').replace('−', '-'));
        if (m[3]) {
            const by = Object.entries(vars || {}).find(([k]) => k.toLowerCase() === m[3].toLowerCase())?.[1];
            if (!Number.isFinite(Number(by))) continue;
            amount *= Number(by);
        }
        const target = statTarget(m[1]);
        if (target && amount) out.push({ target, amount, label: m[1].trim() });
    }
    return out;
}

/** "Acuity = 1; Move = 0" → [{ target, value, label }]: values a trait sets (attributes and secondary stats only). */
export function parseTraitSets(text) {
    const out = [];
    for (const part of String(text ?? '').split(/[;,\n]+/)) {
        const m = part.trim().match(/^(.*?)\s*=\s*(-?\d+(?:\.\d+)?)$/);
        if (!m || !m[1].trim()) continue;
        const target = statTarget(m[1]);
        if (/^(attr|sec):/.test(target)) out.push({ target, value: Number(m[2]), label: m[1].trim() });
    }
    return out;
}

/** Every set value of the sheet's traits: { [target]: value } (the lowest wins when two set the same one). */
export function traitSets(traits) {
    const out = {};
    for (const t of traits || []) for (const s of parseTraitSets(t?.stats)) out[s.target] = s.target in out ? Math.min(out[s.target], s.value) : s.value;
    return out;
}

const names = (v) => (Array.isArray(v) ? v : String(v ?? '').split(/[;,\n]+/)).map(x => String(x ?? '').trim()).filter(Boolean);
/** The trait names a trait row counts as besides its own (its `countsAs`). */
export const countsAsOf = (row) => names(row?.countsAs);

/** "Abilities +2; Skills +5" (a trait's `pools`) → { abilities: 2, skills: 5 } over every trait; unknown pools are left out. */
export function poolBonuses(traits, pools, labels = {}) {
    const out = {};
    for (const t of traits || []) {
        for (const part of String(t?.pools ?? '').split(/[;,\n]+/)) {
            const m = part.trim().match(/^(.*?)\s*([+-−]\s*\d+)$/);
            if (!m) continue;
            const key = pools.find(k => squash(k) === squash(m[1]) || squash(labels[k]) === squash(m[1]));
            if (key) out[key] = (out[key] || 0) + Number(m[2].replace(/\s+/g, '').replace('−', '-'));
        }
    }
    return out;
}

/**
 * The abilities the sheet's traits bring (their `grants`: abilities library names), each marked grantedBy, none the sheet
 * already has by name. A name the library doesn't have brings nothing.
 */
export function grantedAbilities(traits, own = [], ok = null) {
    const seen = new Set((own || []).map(r => lc(r?.name)));
    const out = [];
    for (const t of traits || []) {
        for (const g of Array.isArray(t?.grants) ? t.grants : []) {
            const e = libraryEntry('abilities', String(g ?? '').trim());
            const r = e ? libraryRow('abilities', e) : null;
            if (!r || !String(r.name ?? '').trim() || seen.has(lc(r.name))) continue;
            // a granted row with its own `requires` comes only while they are met (`ok`: a spellsword's Channel Fire needs Fire Magic 50)
            if (ok && String(r.requires ?? '').trim() && !ok(r.requires)) continue;
            seen.add(lc(r.name));
            out.push({ ...r, grantedBy: String(t.name ?? '').trim() });
        }
    }
    return out;
}

/**
 * Armor slots the traits forbid (their `forbids`: "armor" = every slot, "armor: Head, Feet" = those): ['*'] or
 * slot names as written. [] when none.
 */
export function forbiddenArmor(traits) {
    const out = [];
    for (const t of traits || []) {
        for (const part of String(t?.forbids ?? '').split(/[;\n]+/)) {
            const m = part.trim().match(/^armou?r\s*(?::\s*(.+))?$/i);
            if (!m) continue;
            if (!m[1]) return ['*'];
            out.push(...names(m[1]));
        }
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
export function traitMods(traits, skills = [], reactions = [], vars = {}) {
    const out = [];
    // a reaction row's stats count too (Arrogant: -10 to its own social skills)
    (reactions || []).forEach((t, n) => { for (const m of parseTraitStats(t?.stats, vars)) out.push({ i: `reaction:${n}`, target: m.target, amount: m.amount }); });
    (traits || []).forEach((t, n) => { for (const m of parseTraitStats(t?.stats, vars)) out.push({ i: `trait:${n}`, target: m.target, amount: m.amount }); });
    (skills || []).forEach((t, n) => { for (const m of parseTraitStats(t?.stats, vars)) out.push({ i: `skill:${n}`, target: m.target, amount: m.amount }); });
    return out;
}

/**
 * Roll modifiers of the sheet's skills (a skill's rollMods: "Vigor +10; Climbing +5"): they change how likely a roll
 * succeeds, not the stat itself (no Health from Vigor, no skill baselines). { [lower-case roll name]: total }.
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
