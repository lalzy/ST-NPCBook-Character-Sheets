// Advancement (Sheet API v2): prerequisites on library entries and one batch of sheet changes, applied to a copy.
// Pure (no DOM, no storage): the API (integrations/sheetApi.js) looks up library entries and stores the result.
import { attrKeys, attrBase, secondaryList, skillsUsePoints, skillAttrs, defaultAttr, rules } from '../rules/ruleset.js';
import { evalFormula } from '../rules/formula.js';
import { normalizeSheet } from './sheet.js';
import { compute } from './compute.js';
import { relativeLevel, pointsForRelative, skillBaseLevel } from './skills.js';
import { num } from '../utils/number.js';

const lc = (s) => String(s ?? '').trim().toLowerCase();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));
const given = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));

/** The sheet list a library kind adds to. */
export const LIST_OF = { skills: 'skills', traits: 'traits', abilities: 'abilities', items: 'equipment' };

const has = (sheet, kind, name) => (sheet[LIST_OF[kind]] || []).find(r => lc(r?.name) === lc(name)) || null;

const CMP = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b, '=': (a, b) => a === b, '==': (a, b) => a === b, '!=': (a, b) => a !== b };
const CMP_RE = /^(.+?)\s*(>=|<=|!=|==|=|>|<)\s*(.+)$/;

/**
 * Prerequisites of an entry (its `requires` text), checked against a sheet. One condition per `;` or line:
 *   "Body >= 12", "Mind + Personality >= 20", "Level >= 3"       a formula on attributes / secondary stats / `vars`
 *   "skill: Fire Magic", "skill: Fire Magic >= 12"                has the skill (at that computed level)
 *   "trait: Mage", "ability: Firebolt", "item: Spellbook"         has it on the sheet
 *   "not trait: Undead"                                           does not have it
 * `vars`: extra names for the formulas (e.g. { Level: 3 } from a progression extension).
 * Returns { allowed: true } or { allowed: false, reason }.
 */
export function checkRequires(sheet, requires, vars = {}) {
    const miss = unmetRequires(sheet, requires, vars, true);
    return miss.length ? { allowed: false, reason: miss[0].reason } : { allowed: true };
}

const minText = (op, v) => (op === '>=' ? `at ${v} or more` : `${op} ${v}`);

/**
 * Every requirement a sheet doesn't meet: [{ cond, reason, need }]. `need` is what the character still needs, in
 * words ("the trait Magic Capacity", "the skill Fire Magic at 20 or more"). `first`: stop at the first one.
 */
export function unmetRequires(sheet, requires, vars = {}, first = false) {
    const list = (Array.isArray(requires) ? requires : String(requires ?? '').split(/[;\n]+/)).map(x => String(x ?? '').trim()).filter(Boolean);
    const out = [];
    if (!list.length) return out;
    const sh = normalizeSheet(sheet);
    const c = compute(sh);
    const fvars = { ...c.attrVal, ...(vars || {}) };
    for (const cond of list) {
        if (first && out.length) break;
        // either / or ("skill: Bows >= 60 | skill: Crossbows >= 60"): met when any one of its parts is
        const alts = cond.split('|').map(x => x.trim()).filter(Boolean);
        if (alts.length > 1) {
            const misses = alts.map(a => unmetRequires(sh, [a], vars, true)[0] || null);
            if (misses.some(x => !x)) continue;
            out.push({ cond, reason: `Requires one of: ${alts.join(' or ')}`, need: `one of: ${misses.map(x => x.need).join(', or ')}` });
            continue;
        }
        const m = /^(not\s+|!\s*)?(skill|trait|ability|item)\s*:\s*(.+)$/i.exec(cond);
        if (m) {
            const neg = !!m[1];
            const word = m[2].toLowerCase();
            const kind = { skill: 'skills', trait: 'traits', ability: 'abilities', item: 'items' }[word];
            const cm = CMP_RE.exec(m[3]);
            const name = (cm ? cm[1] : m[3]).trim();
            const row = has(sh, kind, name);
            if (neg) { if (row) out.push({ cond, reason: `Must not have ${word} ${name}`, need: `not to have the ${word} ${name}` }); continue; }
            const need = `the ${word} ${name}${cm ? ` ${minText(cm[2], cm[3].trim())}` : ''}`;
            if (!row) { out.push({ cond, reason: `Requires ${word} ${name}${cm ? ` ${cm[2]} ${cm[3].trim()}` : ''}`, need }); continue; }
            if (cm) {
                const val = kind === 'skills' ? c.skills.find(s => lc(s.name) === lc(name))?.level ?? null
                    : kind === 'items' ? num(row.qty, 1) : 1;
                const want = evalFormula(cm[3], fvars, null);
                if (val === null || want === null || !CMP[cm[2]](val, want)) out.push({ cond, reason: `Requires ${word} ${name} ${cm[2]} ${cm[3].trim()}`, need: `${need} (now ${val ?? 'none'})` });
            }
            continue;
        }
        const cm = CMP_RE.exec(cond);
        if (!cm) { out.push({ cond, reason: `Can't read the requirement "${cond}"`, need: cond }); continue; }
        const a = evalFormula(cm[1], fvars, null);
        const b = evalFormula(cm[3], fvars, null);
        if (a === null || b === null) { out.push({ cond, reason: `Can't check "${cond}" (unknown name)`, need: cond }); continue; }
        if (!CMP[cm[2]](a, b)) out.push({ cond, reason: `Requires ${cond}`, need: `${cm[1].trim()} ${minText(cm[2], cm[3].trim())} (now ${a})` });
    }
    return out;
}

/**
 * Can this sheet take `entry` (a library row of `kind`)? Its prerequisites, and: a trait / ability it already has
 * can't be taken again (skills can be raised); a non-earnable trait (noEarn) is never allowed. { allowed, reason? }
 */
export function canTake(sheet, kind, entry, vars = {}) {
    if (!LIST_OF[kind]) return { allowed: false, reason: `Unknown kind "${kind}"` };
    const sh = normalizeSheet(sheet);
    const name = String(entry?.name ?? '').trim();
    if (!name) return { allowed: false, reason: 'No such entry' };
    if ((kind === 'traits' || kind === 'abilities') && has(sh, kind, name)) return { allowed: false, reason: `Already has ${name}` };
    if (kind === 'traits' && entry?.noEarn === true) return { allowed: false, reason: `${name} can't be earned (non-earnable trait)` };
    return checkRequires(sh, entry?.requires, vars);
}

/** A library row as a new sheet row (no library-only state). */
function sheetRow(kind, row) {
    const r = copy(row) || {};
    r.name = String(r.name ?? '').trim();
    delete r.auto;
    if (kind === 'items' && !(Number(r.qty) > 0)) r.qty = 1;
    if (kind === 'skills') { if (!skillAttrs().includes(r.attr)) r.attr = defaultAttr(); if (r.level === undefined) r.level = ''; if (r.points === undefined) r.points = ''; if (r.diff === undefined) r.diff = rules().skillDifficulties[0]?.name || ''; }
    return r;
}

/** One skill change on a sheet (in place). Throws on a bad change. */
function changeSkill(sh, ch, lookup) {
    const name = String(ch?.name ?? '').trim();
    if (!name) throw new Error('A skill change needs a name');
    const pts = skillsUsePoints();
    let sk = has(sh, 'skills', name);
    const isNew = !sk;
    if (!sk) {
        const lib = lookup('skills', name);
        sk = sheetRow('skills', lib || { name });
        sk.level = ''; sk.points = '';
        sh.skills.push(sk);
    }
    if (ch.attr !== undefined) { if (!skillAttrs().includes(ch.attr)) throw new Error(`Unknown attribute "${ch.attr}" for skill ${name}`); sk.attr = ch.attr; }
    // a newly learned skill starts at the rules' baseline (skillBase: Core rules 20); raises add to that
    if (isNew && !pts) { const base = skillBaseLevel(sk.attr, compute(sh).attrVal); if (base !== null) sk.level = base; }
    if (ch.diff !== undefined) sk.diff = String(ch.diff);
    if (given(ch.setPoints)) sk.points = Math.max(0, Number(ch.setPoints));
    if (given(ch.setLevel)) {
        if (pts) sk.points = pointsForRelative(sk.diff, Number(ch.setLevel)); // setLevel with points: the relative level wanted
        else sk.level = Number(ch.setLevel);
    }
    if (given(ch.pointsDelta)) {
        if (!pts) throw new Error(`These rules have no skill points (skill ${name}): use levelDelta`);
        sk.points = Math.max(0, num(sk.points) + Number(ch.pointsDelta));
    }
    if (given(ch.levelDelta)) {
        if (pts) {
            // levels from points: the fewest points that reach the level wanted ('' below the table's first level)
            const first = rules().skillCosts[0].pts;
            const low = relativeLevel(sk.diff, first);
            const now = given(sk.points) ? relativeLevel(sk.diff, Number(sk.points)) : null;
            const want = (now === null ? low - 1 : now) + Number(ch.levelDelta);
            sk.points = want < low ? '' : pointsForRelative(sk.diff, want);
        } else sk.level = num(sk.level) + Number(ch.levelDelta);
    }
}

/** add / remove for traits, abilities and items (in place). Throws on an unknown name. */
function changeList(sh, kind, ch, lookup) {
    const list = sh[LIST_OF[kind]];
    for (const n of ch?.remove || []) {
        const i = list.findIndex(r => lc(r?.name) === lc(n));
        if (i >= 0) list.splice(i, 1);
    }
    for (const x of ch?.add || []) {
        const row = typeof x === 'string' ? lookup(kind, x) : x;
        if (!row || !String(row.name ?? '').trim()) throw new Error(typeof x === 'string' ? `"${x}" is not in the ${kind} library` : `A ${kind} row needs a name`);
        const r = sheetRow(kind, row);
        const at = list.findIndex(e => lc(e?.name) === lc(r.name));
        if (at >= 0 && kind !== 'items') continue; // already there
        if (at >= 0) { list[at].qty = num(list[at].qty, 1) + num(r.qty, 1); continue; }
        list.push(r);
    }
}

/**
 * Apply a batch of changes to a copy of `sheet`. `lookup(kind, name)`: a library entry (a copy) or null.
 * patch = { attrs: { ST: 1 }, mode: 'delta' | 'set' (attrs), sec: { HP: 2 }, secMode: 'delta' | 'set',
 *           skills: [{ name, attr?, diff?, levelDelta?, pointsDelta?, setLevel?, setPoints? }],
 *           traits: { add, remove }, abilities: { add, remove }, items: { add, remove }, hpRolls: [n…] }
 * Returns { ok: true, sheet } or { ok: false, error } (nothing applied).
 */
export function applyPatch(sheet, patch = {}, lookup = () => null) {
    try {
        const sh = normalizeSheet(copy(sheet));
        const p = patch || {};
        const keys = attrKeys();
        for (const [k, v] of Object.entries(p.attrs || {})) {
            if (!keys.includes(k)) throw new Error(`Unknown attribute "${k}"`);
            if (!given(v)) throw new Error(`Attribute ${k}: not a number`);
            const now = num(sh.attrs[k], attrBase());
            sh.attrs[k] = Math.max(1, Math.round(p.mode === 'set' ? Number(v) : now + Number(v)));
        }
        const secKeys = secondaryList().map(x => x.key);
        for (const [k, v] of Object.entries(p.sec || {})) {
            if (!secKeys.includes(k)) throw new Error(`Unknown secondary stat "${k}"`);
            if (!given(v)) throw new Error(`Secondary ${k}: not a number`);
            sh.sec[k] = Math.round(p.secMode === 'set' ? Number(v) : num(sh.sec[k]) + Number(v));
        }
        for (const ch of Array.isArray(p.skills) ? p.skills : []) changeSkill(sh, ch, lookup);
        for (const kind of ['traits', 'abilities', 'items']) if (p[kind]) changeList(sh, kind, p[kind], lookup);
        if (p.hpRolls !== undefined) {
            const add = Array.isArray(p.hpRolls) ? p.hpRolls : [p.hpRolls];
            if (!add.every(given)) throw new Error('hpRolls: numbers only');
            sh.hpRolls = [...sh.hpRolls, ...add.map(Number)];
        }
        return { ok: true, sheet: sh };
    } catch (e) {
        return { ok: false, error: e.message };
    }
}
