// Requirements of a skill, trait or ability (what a character needs before it can take it, e.g. on a level-up).
// Stored as the entry's `requires` text, one condition per `;`, so Sheet API canAcquire (advance.js checkRequires)
// reads them as before. The sheet edits them as [+] blocks:
//   attr     "Body >= 3"                 an attribute (or secondary stat) at least this value
//   skill    "skill: Climbing >= 40"     has the skill (at least this level when one is given)
//   trait    "trait: Mage"               has the trait
//   ability  "ability: Firebolt"         has the ability
//   any      "skill: Bows >= 60 | skill: Crossbows >= 60"   either / or: any one of its parts (each one of the
//            types above) is enough. The parts are separated by "|"
//   other    anything else ("Level >= 3", "not trait: Undead"): kept as written
// A trait can also be non-earnable (`noEarn: true`): canAcquire refuses it (a level-up can't give it); it can still be
// put on a sheet by hand or by the AI.
import { attrKeys, secondaryList, statLabel } from '../rules/ruleset.js';

/** Requirement block types, in the order the [+] buttons show them. */
export const REQ_TYPES = ['attr', 'skill', 'trait', 'ability', 'any'];

const str = (v) => String(v ?? '').trim();
const lc = (v) => str(v).toLowerCase();
const squash = (v) => lc(v).replace(/[^a-z0-9]+/g, '');

/** The attribute / secondary key a name means (key or label), or ''. */
function statKey(name) {
    const n = squash(name);
    if (!n) return '';
    const keys = [...attrKeys(), ...secondaryList().map(x => x.key)];
    return keys.find(k => squash(k) === n || squash(statLabel(k)) === n) || '';
}

/** The parts of an either / or condition ("a | b"): [a, b], or [cond] when it has none. */
export const anyParts = (cond) => String(cond ?? '').split('|').map(str).filter(Boolean);

/** `requires` text (or a list of conditions) → [{ type, key?, name?, min?, text?, parts? }] (type any: parts). */
export function parseRequires(requires) {
    const list = (Array.isArray(requires) ? requires : String(requires ?? '').split(/[;\n]+/)).map(str).filter(Boolean);
    return list.map(cond => {
        const alts = anyParts(cond);
        if (alts.length > 1) return { type: 'any', parts: alts.map(one) };
        return one(cond);
    });
}

/** One condition (not either / or) → { type, … }. */
function one(cond) {
    const m = /^(skill|trait|ability)\s*:\s*(.+?)(?:\s*>=\s*(-?\d+(?:\.\d+)?))?$/i.exec(cond);
    if (m && !/[<>=!]/.test(m[2])) {
        const type = m[1].toLowerCase();
        if (type === 'skill') return { type, name: m[2].trim(), min: m[3] === undefined ? null : Number(m[3]) };
        if (m[3] === undefined) return { type, name: m[2].trim() };
    }
    const a = /^(.+?)\s*>=\s*(-?\d+(?:\.\d+)?)$/.exec(cond);
    const key = a ? statKey(a[1]) : '';
    if (key) return { type: 'attr', key, min: Number(a[2]) };
    return { type: 'other', text: cond };
}

/** One requirement → its condition text ('' when it is not filled in yet). */
function partText(r) {
    switch (r?.type) {
        case 'attr': return str(r.key) ? `${str(r.key)} >= ${Number(r.min) || 0}` : '';
        case 'skill': return str(r.name) ? `skill: ${str(r.name)}${r.min === null || r.min === undefined || r.min === '' ? '' : ` >= ${Number(r.min) || 0}`}` : '';
        case 'trait': case 'ability': return str(r.name) ? `${r.type}: ${str(r.name)}` : '';
        case 'any': return (Array.isArray(r.parts) ? r.parts : []).map(partText).filter(Boolean).join(' | ');
        default: return str(r?.text);
    }
}

/** [{ type, … }] → `requires` text ("Body >= 3; skill: Climbing >= 40"). */
export const requiresText = (list) => (Array.isArray(list) ? list : []).map(partText).filter(Boolean).join('; ');

/** Can a level-up (Sheet API canAcquire) give this entry? Only traits can be set as non-earnable. */
export const isEarnable = (entry) => entry?.noEarn !== true;
