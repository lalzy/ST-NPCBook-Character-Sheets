// Advancement (Sheet API v2): prerequisites on library entries and one batch of sheet changes, applied to a copy.
// Pure (no DOM, no storage): the API (integrations/sheetApi.js) looks up library entries and stores the result.
import { attrKeys, attrBase, secondaryList, skillsUsePoints, skillAttrs, defaultAttr, rules, pickableAbility, isSpell } from '../rules/ruleset.js';
import { evalFormula } from '../rules/formula.js';
import { normalizeSheet, defaultSheet, captureLevel1Snapshot } from './sheet.js';
import { compute } from './compute.js';
import { relativeLevel, pointsForRelative, skillBaseLevel } from './skills.js';
import { num } from '../utils/number.js';
import { isRaceRow, setRace } from './race.js';
import { library, libraryEntry } from '../library/store.js';
import { countsAsOf } from './traits.js';

const lc = (s) => String(s ?? '').trim().toLowerCase();
const str = (s) => String(s ?? '').trim();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));
const given = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));

/** The sheet list a library kind adds to. */
export const LIST_OF = { skills: 'skills', traits: 'traits', abilities: 'abilities', items: 'equipment' };

// a trait also counts as the traits in its `countsAs` (a pact that brings Magic Capacity with it)
const has = (sheet, kind, name) => (sheet[LIST_OF[kind]] || []).find(r => lc(r?.name) === lc(name) || (kind === 'traits' && countsAsOf(r).some(n => lc(n) === lc(name)))) || null;

/**
 * Can't take this trait because of another (a `locksTraits` trait: no other trait while it is on the sheet; a race's
 * traits don't count, and neither does a race's own row being added)? The reason, or ''.
 */
export function traitLock(sheet, kind, entry) {
    if (kind !== 'traits' || isRaceRow(entry)) return '';
    const name = String(entry?.name ?? '').trim();
    const lock = (normalizeSheet(sheet).traits || []).find(r => r?.locksTraits === true && !isRaceRow(r) && lc(r.name) !== lc(name));
    return lock ? `${lock.name}: no other trait can be taken` : '';
}

const CMP = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b, '=': (a, b) => a === b, '==': (a, b) => a === b, '!=': (a, b) => a !== b };
const CMP_RE = /^(.+?)\s*(>=|<=|!=|==|=|>|<)\s*(.+)$/;

/**
 * Prerequisites of an entry (its `requires` text), checked against a sheet. One condition per `;` or line:
 *   "Vigor >= 12", "Acuity + Guile >= 20", "Level >= 3"       a formula on attributes / secondary stats / `vars`
 *   "skill: Fire Magic", "skill: Fire Magic >= 12"                has the skill (at that computed level)
 *   "trait: Mage", "ability: Firebolt", "item: Spellbook"         has it on the sheet
 *   "not trait: Undead"                                           does not have it
 *   "race: Human", "not race: Orc"                                 the sheet's race is (is not) that one
 *   "card: gender = female", "card: sexual experience != virgin"   a field of the character's NPC Book card (vars.card,
 *                                                                  given by the caller: { field squashed: value }), = / != ignoring case
 *   "3 of: skill: Fire Magic >= 99 | skill: Cold Magic >= 99 | …"  at least that many of its parts
 *   "no gain: Health"                                              no trait (its race's too) or ability whose stats add to it
 *   "no effect: heal"                                              no trait (its race's too) or ability with that Combat effect
 *   "no other: Level == 10"                                        no other library trait asking that clause can be taken now
 *                                                                  (a fallback: Core's What a horrid mess, when no other level 10
 *                                                                  perk is open); traits that ask a "no other:" themselves don't count
 * `vars`: extra names for the formulas, over the sheet's own (its Level; a level-up checks the next one: { Level: 4 }).
 * Returns { allowed: true } or { allowed: false, reason }.
 */
export function checkRequires(sheet, requires, vars = {}) {
    const miss = unmetRequires(sheet, requires, vars, true);
    return miss.length ? { allowed: false, reason: miss[0].reason } : { allowed: true };
}

const squashName = (v) => lc(v).replace(/[^a-z0-9]+/g, '');

/** Does a row's stats raise `stat` ("Health +3", "Health +1 per Level"; a set value "Health = 1" is no gain)? */
function statGains(row, stat) {
    const want = squashName(stat);
    return String(row?.stats ?? '').split(/[;\n]+/).some(part => {
        const m = /^(.+?)\s*\+\s*\d/.exec(part.trim());
        return !!m && squashName(m[1]) === want;
    });
}

/** The Combat effect names on a row (its effects text: "regeneration 2; weak fire" → ['regeneration', 'weak']). */
const effectNames = (row) => String(row?.effects ?? '').split(/[;\n]+/).map(x => lc(x.trim().split(/\s+/)[0])).filter(Boolean);

const clauseKey = (x) => lc(x).replace(/\s+/g, ' ');
/** Does a requirement text (clauses split by ';') have this clause ("Level == 10"), spaces and case aside? */
export const hasClause = (requires, clause) => !!clauseKey(clause) && String(requires ?? '').split(/[;\n]+/).some(x => clauseKey(x) === clauseKey(clause));

const minText = (op, v) => (op === '>=' ? `at ${v} or more` : `${op} ${v}`);

/**
 * Every requirement a sheet doesn't meet: [{ cond, reason, need }]. `need` is what the character still needs, in
 * words ("the trait Magic Capacity", "the skill Fire Magic at 20 or more"). `first`: stop at the first one.
 */
export function unmetRequires(sheet, requires, vars = {}, first = false, computed = null) {
    const list = (Array.isArray(requires) ? requires : String(requires ?? '').split(/[;\n]+/)).map(x => String(x ?? '').trim()).filter(Boolean);
    const out = [];
    if (!list.length) return out;
    const sh = normalizeSheet(sheet);
    // `computed`: what compute() already worked out ({ attrVal, skills, level }), when called from inside it
    const c = computed || compute(sh);
    // the character's level (Level, LEVEL) and the attributes / secondary stats; `vars` over them (vars.card: the
    // character's card fields, for "card:" conditions, not a formula name)
    const { card = null, ...fv } = vars || {};
    const fvars = { ...c.attrVal, Level: c.level, LEVEL: c.level, ...fv };
    for (const cond of list) {
        if (first && out.length) break;
        // "N of: a | b | c" (Archmage: 3 of the magic schools at 99): met when at least N of its parts are
        const nOf = /^(\d+)\s+of\s*:\s*(.+)$/i.exec(cond);
        if (nOf) {
            const need = Number(nOf[1]);
            const parts = nOf[2].split('|').map(x => x.trim()).filter(Boolean);
            const misses = parts.map(a => unmetRequires(sh, [a], vars, true, c)[0] || null);
            const met = misses.filter(x => !x).length;
            if (met < need) out.push({ cond, reason: `Requires ${need} of: ${parts.join(', ')} (has ${met})`, need: `${need - met} more of: ${misses.filter(Boolean).map(x => x.need).join(', ')}` });
            continue;
        }
        // either / or ("skill: Bows >= 60 | skill: Crossbows >= 60"): met when any one of its parts is
        const alts = cond.split('|').map(x => x.trim()).filter(Boolean);
        if (alts.length > 1) {
            const misses = alts.map(a => unmetRequires(sh, [a], vars, true, c)[0] || null);
            if (misses.some(x => !x)) continue;
            out.push({ cond, reason: `Requires one of: ${alts.join(' or ')}`, need: `one of: ${misses.map(x => x.need).join(', or ')}` });
            continue;
        }
        // the race ("race: Human", "not race: Orc")
        const rc = /^(not\s+|!\s*)?race\s*:\s*(.+)$/i.exec(cond);
        if (rc) {
            const want = rc[2].trim(), is = lc(sh.race) === lc(want);
            if (rc[1] && is) out.push({ cond, reason: `Not for the race ${want}`, need: `another race than ${want}` });
            if (!rc[1] && !is) out.push({ cond, reason: `Requires the race ${want}`, need: `the race ${want}${str(sh.race) ? ` (now ${str(sh.race)})` : ''}` });
            continue;
        }
        // a field of the character's NPC Book card ("card: gender = female")
        const cd = /^(not\s+|!\s*)?card\s*:\s*(.+?)\s*(!=|==|=)\s*(.+)$/i.exec(cond);
        if (cd) {
            const field = cd[2].trim(), want = cd[4].trim();
            const have = card ? card[lc(field).replace(/[^a-z0-9]+/g, '')] : undefined;
            const eq = lc(have) === lc(want);
            const ok = (cd[3] === '!=') !== !!cd[1] ? !eq : eq;
            if (have === undefined) out.push({ cond, reason: `Can't check ${field} (not on the character's card)`, need: `${field} ${cd[3] === '!=' || cd[1] ? 'not ' : ''}${want} on the character's card` });
            else if (!ok) out.push({ cond, reason: `Requires ${field} ${cd[3] === '!=' || cd[1] ? 'not ' : ''}${want}`, need: `${field} ${cd[3] === '!=' || cd[1] ? 'not ' : ''}${want} (now ${have || 'none'})` });
            continue;
        }
        // nothing on the sheet raises a stat ("no gain: Health"): no trait (its race's too) or ability whose stats add to it
        const ng = /^no\s+gain\s*:\s*(.+)$/i.exec(cond);
        if (ng) {
            const want = ng[1].trim();
            const rows = [...(sh.traits || []), ...(sh.abilities || [])].filter(r => statGains(r, want));
            if (rows.length) out.push({ cond, reason: `Must have nothing that adds ${want} (${rows.map(r => r.name).join(', ')})`, need: `nothing that adds ${want} (now: ${rows.map(r => r.name).join(', ')})` });
            continue;
        }
        // nothing on the sheet has a Combat effect ("no effect: heal"): no trait (its race's too) or ability with it
        const ne = /^no\s+effect\s*:\s*(.+)$/i.exec(cond);
        if (ne) {
            const want = lc(ne[1]);
            const rows = [...(sh.traits || []), ...(sh.abilities || [])].filter(r => effectNames(r).includes(want));
            if (rows.length) out.push({ cond, reason: `Must have nothing with the effect ${want} (${rows.map(r => r.name).join(', ')})`, need: `nothing with the effect ${want} (now: ${rows.map(r => r.name).join(', ')})` });
            continue;
        }
        // no other library trait asking this clause can be taken now ("no other: Level == 10": the fallback perk)
        const no = /^no\s+other\s*:\s*(.+)$/i.exec(cond);
        if (no) {
            const open = library('traits').filter(t => hasClause(t.requires, no[1]) && !String(t.requires ?? '').split(/[;\n]+/).some(x => /^no\s+other\s*:/i.test(x.trim()))
                && canTake(sh, 'traits', t, vars).allowed);
            if (open.length) out.push({ cond, reason: `Only when no other trait asking ${no[1].trim()} can be taken (open: ${open.map(t => t.name).join(', ')})`, need: `no other trait asking ${no[1].trim()} open (now: ${open.map(t => t.name).join(', ')})` });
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
            } else if (kind === 'skills') {
                // Bare skill requirement (no level given) defaults to >= 5
                const val = c.skills.find(s => lc(s.name) === lc(name))?.level ?? null;
                if (val === null || val < 5) out.push({ cond, reason: `Requires skill ${name} >= 5`, need: `the skill ${name} at 5 or more (now ${val ?? 'none'})` });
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
 * can't be taken again (skills can be raised); a non-earnable trait (noEarn) is never allowed, nor an ability that is not a
 * spell when the rules split spells (spellKinds). { allowed, reason? }
 */
export function canTake(sheet, kind, entry, vars = {}) {
    if (!LIST_OF[kind]) return { allowed: false, reason: `Unknown kind "${kind}"` };
    const sh = normalizeSheet(sheet);
    const name = String(entry?.name ?? '').trim();
    if (!name) return { allowed: false, reason: 'No such entry' };
    if ((kind === 'traits' || kind === 'abilities') && has(sh, kind, name)) return { allowed: false, reason: `Already has ${name}` };
    if (kind === 'traits' && entry?.noEarn === true) return { allowed: false, reason: `${name} can't be earned (non-earnable trait)` };
    // with the rules' spellKinds, only spells are picked: any other ability is earned (a trait's, a race's)
    if (kind === 'abilities' && !pickableAbility(entry)) return { allowed: false, reason: `${name} can't be picked: only spells can (it is earned)` };
    // a creation-only trait (creationOnly: a gift of birth) is taken when the character is made, never on a level-up
    if (kind === 'traits' && entry?.creationOnly === true) return { allowed: false, reason: `${name} can only be taken when the character is made` };
    const locked = traitLock(sh, kind, entry);
    if (locked) return { allowed: false, reason: locked };
    return checkRequires(sh, entry?.requires, vars);
}

/**
 * A respec (Progression's: Core What a horrid mess): reverts the character back to Level 1 (their initial creation
 * state, set in stone) so they can re-allocate levels 2-10 without losing EXP, inventory, worn gear, race, or notes.
 *
 * Priority:
 *   1. Restore from `sh.level1Snapshot` (captured at character creation or right before the first level-up).
 *   2. If no snapshot exists yet (legacy characters leveled before this update), unwind `undoHistory` in reverse.
 *   3. Fallback: clean Level 1 sheet for their race (never Level 0).
 */
function resetSheet(sh, undoHistory = []) {
    const startLvl = Math.max(1, rules().levels?.start ?? 1);

    // 1. Exact Level 1 creation snapshot
    if (sh.level1Snapshot && typeof sh.level1Snapshot === 'object') {
        const snap = copy(sh.level1Snapshot);
        const out = {
            ...copy(sh),
            level: Math.max(1, Number(snap.level) || startLvl),
            attrs: snap.attrs ? copy(snap.attrs) : copy(sh.attrs),
            sec: snap.sec ? copy(snap.sec) : {},
            skills: Array.isArray(snap.skills) ? copy(snap.skills) : [],
            traits: Array.isArray(snap.traits) ? copy(snap.traits) : [],
            abilities: Array.isArray(snap.abilities) ? copy(snap.abilities) : [],
            reactions: Array.isArray(snap.reactions) ? copy(snap.reactions) : [],
            hpRolls: Array.isArray(snap.hpRolls) ? copy(snap.hpRolls) : [],
        };
        delete out.earnedAttrs;
        delete out.current;
        return normalizeSheet(out);
    }

    // 2. Unwind recorded Progression history (levels 2..N) for characters created before snapshots
    const steps = Array.isArray(undoHistory) ? undoHistory.filter(h => h && h.patch && !h.patch.reset) : [];
    if (steps.length) {
        const out = copy(sh);
        for (let idx = steps.length - 1; idx >= 0; idx--) {
            const p = steps[idx].patch || {};
            if (p.attrs && p.mode !== 'set') {
                for (const [k, d] of Object.entries(p.attrs)) {
                    if (given(d) && k in out.attrs) out.attrs[k] = Math.max(1, num(out.attrs[k], attrBase()) - Math.round(Number(d)));
                }
            }
            if (p.sec && p.secMode !== 'set') {
                for (const [k, d] of Object.entries(p.sec)) {
                    if (!given(d)) continue;
                    const next = num(out.sec[k], 0) - Math.round(Number(d));
                    if (next === 0) delete out.sec[k]; else out.sec[k] = next;
                }
            }
            for (const s of Array.isArray(p.skills) ? p.skills : []) {
                const name = str(s?.name);
                if (!name) continue;
                const pos = out.skills.findIndex(x => lc(x?.name) === lc(name));
                if (pos < 0) continue;
                const row = out.skills[pos];
                if (given(s.levelDelta)) {
                    const next = num(row.level, 0) - Math.round(Number(s.levelDelta));
                    if (next <= 0 && !isRaceRow(row)) out.skills.splice(pos, 1);
                    else row.level = Math.max(0, next);
                }
            }
            const dropLast = (list, names) => {
                for (const n of Array.isArray(names) ? names : []) {
                    const key = lc(n);
                    for (let i = list.length - 1; i >= 0; i--) {
                        if (lc(list[i]?.name) === key && !isRaceRow(list[i])) { list.splice(i, 1); break; }
                    }
                }
            };
            dropLast(out.traits, p.traits?.add);
            dropLast(out.abilities, p.abilities?.add);
        }
        out.level = startLvl;
        delete out.earnedAttrs;
        delete out.current;
        out.level1Snapshot = captureLevel1Snapshot(out);
        return normalizeSheet(out);
    }

    // 3. Fallback when neither snapshot nor history is available: clean Level 1 sheet (never Level 0)
    const fresh = defaultSheet();
    const out = { ...fresh, level: startLvl, enabled: sh.enabled, created: sh.created, race: '', equipment: sh.equipment, held: sh.held, notes: sh.notes, handedness: sh.handedness };
    if (sh.worn) out.worn = sh.worn;
    for (const k of Object.keys(sh)) if (!(k in out) && !['current', 'worn', 'earnedAttrs', 'level1Snapshot'].includes(k)) out[k] = sh[k];
    setRace(out, sh.race);
    return normalizeSheet(out);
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
    // a newly learned skill starts at the rules' baseline (skillBase: Core rules 5); raises add to that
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
        if (i >= 0 && isRaceRow(list[i])) throw new Error(`"${list[i].name}" comes from the race ${list[i].race}: it can't be removed`);
        if (i >= 0) list.splice(i, 1);
    }
    for (const x of ch?.add || []) {
        const row = typeof x === 'string' ? lookup(kind, x) : x;
        if (!row || !String(row.name ?? '').trim()) throw new Error(typeof x === 'string' ? `"${x}" is not in the ${kind} library` : `A ${kind} row needs a name`);
        const locked = traitLock(sh, kind, row);
        if (locked && !has(sh, kind, row.name)) throw new Error(locked);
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
 *           traits: { add, remove }, abilities: { add, remove }, items: { add, remove }, hpRolls: [n…], race: name,
 *           level: n (the character's level, set), reset: true (first: a respec, see resetSheet) }
 * Returns { ok: true, sheet } or { ok: false, error } (nothing applied).
 */
export function applyPatch(sheet, patch = {}, lookup = () => null) {
    try {
        const find = typeof lookup === 'function' ? lookup : (k, n) => (lookup?.[k] || []).find(x => lc(x?.name) === lc(n)) || null;
        const p = patch || {};
        const startLvl = Math.max(1, rules().levels?.start ?? 1);
        const sh = p.reset === true ? resetSheet(normalizeSheet(copy(sheet)), p.undoHistory || []) : normalizeSheet(copy(sheet));
        if (p.reset !== true && !sh.level1Snapshot && given(p.level) && Math.floor(Number(p.level)) > startLvl && sh.level <= startLvl) {
            sh.level1Snapshot = captureLevel1Snapshot(sh);
        }
        if (sheet?.earnedAttrs && !sh.earnedAttrs && p.reset !== true) sh.earnedAttrs = copy(sheet.earnedAttrs);
        const keys = attrKeys();
        for (const [k, v] of Object.entries(p.attrs || {})) {
            if (!keys.includes(k)) throw new Error(`Unknown attribute "${k}"`);
            if (!given(v)) throw new Error(`Attribute ${k}: not a number`);
            const now = num(sh.attrs[k], attrBase());
            const next = Math.max(1, Math.round(p.mode === 'set' ? Number(v) : now + Number(v)));
            const delta = next - now;
            sh.attrs[k] = next;
            if (p.trackEarnedAttrs && delta !== 0) {
                sh.earnedAttrs = sh.earnedAttrs || {};
                sh.earnedAttrs[k] = (Number(sh.earnedAttrs[k]) || 0) + delta;
            }
        }
        const secKeys = secondaryList().map(x => x.key);
        for (const [k, v] of Object.entries(p.sec || {})) {
            if (!secKeys.includes(k)) throw new Error(`Unknown secondary stat "${k}"`);
            if (!given(v)) throw new Error(`Secondary ${k}: not a number`);
            sh.sec[k] = Math.round(p.secMode === 'set' ? Number(v) : num(sh.sec[k]) + Number(v));
        }
        if (p.level !== undefined) {
            if (!given(p.level) || Number(p.level) < 0) throw new Error('level: a number, 0 or more');
            sh.level = Math.floor(Number(p.level));
        }
        for (const ch of Array.isArray(p.skills) ? p.skills : []) changeSkill(sh, ch, find);
        // race: a race of the races library (a transformation for good, from Combat Mode, or an ascension); its rows replace
        // the old race's traits and abilities, and the old race's skills stay as the character's own.
        // On ascension: original starting attributes (15 points) are NOT transferred; only the new race baseline + earned level-up attrs remain.
        if (typeof p.race === 'string') {
            const raceEntry = p.race.trim() ? (libraryEntry('races', p.race) || find('races', p.race)) : null;
            if (p.race.trim() && !raceEntry) throw new Error(`Unknown race "${p.race}"`);
            if (p.ascension === true) {
                const earned = sh.earnedAttrs || {};
                for (const k of keys) sh.attrs[k] = attrBase() + (Number(earned[k]) || 0);
            }
            setRace(sh, p.race, { keepSkills: true });
        }
        for (const kind of ['traits', 'abilities', 'items']) if (p[kind]) changeList(sh, kind, p[kind], find);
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

/** True when `sheet` has the BOOOM! trait (allows switching spells outside of combat). */
export function canSwitchSpells(sheet) {
    const traits = sheet?.traits || [];
    return traits.some(t => lc(t?.name) === 'booom!' || String(t?.effects || '').toLowerCase().split(/[;\n]+/).some(e => e.trim() === 'booom'));
}

/**
 * Can `sheet` switch its spell at `index` for `newSpell`?
 * Requires BOOOM!, outside of combat, an existing non-race spell at `index`, and `newSpell` passing `canTake` (school/tier requirements).
 */
export function canSwitchSpell(sheet, index, newSpell, { inCombat = false, vars = {} } = {}) {
    if (!canSwitchSpells(sheet)) return { allowed: false, reason: 'Requires the BOOOM! trait' };
    if (inCombat) return { allowed: false, reason: 'Spells can only be switched outside of combat' };
    const sh = normalizeSheet(sheet);
    const old = Array.isArray(sh.abilities) ? sh.abilities[index] : null;
    if (!old) return { allowed: false, reason: 'No spell at that slot' };
    if (!isSpell(old)) return { allowed: false, reason: `${old.name || 'That ability'} is not a spell` };
    if (isRaceRow(old)) return { allowed: false, reason: `${old.name} comes from your race and cannot be switched` };
    if (!newSpell || !isSpell(newSpell) || !pickableAbility(newSpell)) return { allowed: false, reason: 'Replacement must be a pickable spell' };
    return canTake(sh, 'abilities', newSpell, vars);
}

/**
 * Switch the spell at `index` on `sheet` (in place) for `newSpell`, keeping total spell count unchanged.
 * Returns { ok: true, replaced, added } or { ok: false, error }.
 */
export function switchSpell(sheet, index, newSpell, opts = {}) {
    const check = canSwitchSpell(sheet, index, newSpell, opts);
    if (!check.allowed) return { ok: false, error: check.reason };
    const replaced = sheet.abilities[index];
    const added = sheetRow('abilities', newSpell);
    sheet.abilities[index] = added;
    return { ok: true, replaced, added };
}

