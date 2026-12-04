// Character creation budget (new-game mode). Pure: no DOM, no settings.
// The rules' `creation` key sets what a new (level 1) character starts with and the exchanges allowed at creation.
// Nothing here is hard-coded: a ruleset without `creation` has no budget (new-game mode then checks nothing).
//
// Pools (each a number to spend; what a sheet spends is worked out from the sheet):
//   attributes  points above the rules' attrBase, summed over the attributes (lowering one gives points back)
//   skills      skill points: a new skill costs `newSkillCost`, and every `skillStep` levels above its baseline 1 more
//               (rules with a skillCosts table: the points typed on the sheet)
//   traits      positive traits (each its `cost`, default 1); each negative one gives `negativeTraitGain` back (0: they are free)
// A trait's `pools` ("Abilities +2") adds to a pool's start (a learned character starts with two more abilities).
// A race's rows (race.js) are free: its traits (no point back for a negative one), abilities, and its skills' cost of
// taking them (raising one still costs).
//   abilities   abilities on the sheet
//   reaction    reaction modifier, in steps of `reactionStep` (a negative modifier gives steps back, at most the pool's
//               `refundMax` when the rules set one). With `reactionCost: { pool, cost, gain }` reaction modifiers are paid
//               from that pool instead, per modifier: a positive one costs `cost`, a negative one gives `gain` back
//               (`maxNegativeReactions` caps how many negative ones a new character takes).
// Exchanges: { from, to, cost, gain }: `cost` of `from` becomes `gain` of `to`. Strict: an exchange counts only once it
// is made on the sheet (its Exchange button; stored as `creationTrades: { "from>to": times }`), never on its own.
// lockSecondary: secondary stats can't be adjusted by hand (they come from the attributes).
import { attrKeys, attrBase, rules, skillsUsePoints, CREATION_POOLS, CREATION_POOL_LABEL as POOL_LABEL } from '../rules/ruleset.js';
import { normalizeSheet } from './sheet.js';
import { compute } from './compute.js';
import { skillBaseLevel } from './skills.js';
import { isRaceRow } from './race.js';
import { num } from '../utils/number.js';
import { poolBonuses } from './traits.js';

export { CREATION_POOLS };

const str = (v) => String(v ?? '').trim();

/** The active rules' creation budget, or null. */
export const creationRules = () => rules().creation || null;

const named = (list) => (Array.isArray(list) ? list : []).filter(r => str(r?.name));
/** The rows a character pays for: a race's rows (race.js) are free. */
const bought = (list) => named(list).filter(r => !isRaceRow(r));

/** A reaction modifier's groups added up (Ugly −10; above 0 positive, below 0 negative). */
const reactionMod = (r) => (Array.isArray(r?.groups) ? r.groups : []).reduce((u, g) => u + num(g?.mod), 0);

/** How many negative reaction modifiers a sheet has taken (a race's don't count). */
const negativeReactions = (sheet) => bought(normalizeSheet(sheet).reactions).filter(r => reactionMod(r) < 0).length;

/** What a sheet spends from each pool: { attributes, skills, traits, abilities, reaction }. */
export function creationNeeds(sheet, cr = creationRules()) {
    const sh = normalizeSheet(sheet);
    const c = cr || { newSkillCost: 1, skillStep: 1, reactionStep: 1 };
    const base = attrBase();
    const attributes = attrKeys().reduce((t, k) => t + (num(sh.attrs[k], base) - base), 0);
    let skills = 0;
    if (skillsUsePoints()) skills = named(sh.skills).reduce((t, s) => t + Math.max(0, num(s.points)), 0);
    else {
        const attrVal = compute(sh).attrVal;
        for (const s of named(sh.skills)) {
            const b = skillBaseLevel(s.attr, attrVal) ?? 0;
            const lvl = str(s.level) === '' ? b : num(s.level, b);
            // a race's skill comes free: only raising it costs
            skills += (isRaceRow(s) ? 0 : c.newSkillCost) + Math.max(0, Math.ceil((lvl - b) / c.skillStep));
        }
    }
    // a race's traits (its negative ones too: they give nothing back) and abilities are free
    const negative = bought(sh.traits).filter(t => str(t.kind).toLowerCase() === 'negative').length;
    const cost = (t) => (str(t.kind).toLowerCase() === 'negative' ? 0 : Math.max(0, num(t.cost, 1)));
    const traits = bought(sh.traits).reduce((n, t) => n + cost(t), 0) - negative * (c.negativeTraitGain || 0);
    const abilities = bought(sh.abilities).length;
    const out = { attributes, skills, traits, abilities, reaction: 0 };
    if (c.reactionCost) {
        // per modifier, from another pool: a positive one costs, a negative one gives back
        for (const r of bought(sh.reactions)) {
            const m = reactionMod(r);
            out[c.reactionCost.pool] += m > 0 ? c.reactionCost.cost : m < 0 ? -c.reactionCost.gain : 0;
        }
        return out;
    }
    const mod = (Array.isArray(sh.reactions) ? sh.reactions : []).reduce((t, r) => t + reactionMod(r), 0);
    const steps = mod / c.reactionStep;
    out.reaction = steps >= 0 ? Math.ceil(steps) : -Math.floor(-steps);
    return out;
}

/** An exchange's id on a sheet (`creationTrades`): "from>to". */
export const tradeId = (x) => `${x.from}>${x.to}`;

/** How many negative traits (flaws) a sheet has taken (a race's don't count). */
const flawCount = (sheet) => bought(normalizeSheet(sheet).traits).filter(t => str(t.kind).toLowerCase() === 'negative').length;

/** The exchanges made on a sheet: { "from>to": times }, only those the rules allow, times > 0. */
export function sheetTrades(sheet, cr = creationRules()) {
    const t = sheet?.creationTrades && typeof sheet.creationTrades === 'object' ? sheet.creationTrades : {};
    const out = {};
    for (const x of cr?.exchanges || []) { const n = Math.floor(num(t[tradeId(x)])); if (n > 0) out[tradeId(x)] = n; }
    return out;
}

/**
 * What is left in each pool: its start − what the sheet spends + what the exchanges made on the sheet move in − out.
 * Strict: a pool is only ever covered by its own points and the exchanges actually made (the Exchange button).
 */
export function creationLeft(sheet, cr = creationRules()) {
    const used = creationNeeds(sheet, cr);
    // a pool spent below 0 gives back at most its refundMax
    // a trait's pool bonus ("Abilities +2") adds to the pool's start
    const bonus = poolBonuses(normalizeSheet(sheet).traits, cr.pools.map(p => p.key), Object.fromEntries(cr.pools.map(p => [p.key, p.label])));
    const left = Object.fromEntries(cr.pools.map(p => [p.key, p.start + (bonus[p.key] || 0) - (Number.isFinite(p.refundMax) ? Math.max(used[p.key], -p.refundMax) : used[p.key])]));
    const trades = sheetTrades(sheet, cr);
    for (const x of cr.exchanges) {
        const n = trades[tradeId(x)] || 0;
        if (!n) continue;
        left[x.from] -= n * x.cost;
        left[x.to] += n * x.gain;
    }
    return { used, left };
}

/**
 * Check a sheet against the creation budget (strict: every pool at 0 or more by itself).
 * Returns { budget: false } when the rules set none, else { budget: true, fits, pools: [{ key, label, start, used, left }], left, reason }.
 */
export function checkCreation(sheet, cr = creationRules()) {
    if (!cr) return { budget: false, fits: true, pools: [] };
    const { used, left } = creationLeft(sheet, cr);
    const keys = cr.pools.map(p => p.key);
    // a pool the rules leave out has nothing to spend: anything used there is over
    const outside = CREATION_POOLS.filter(k => !keys.includes(k) && used[k] > 0);
    const pools = cr.pools.map(p => ({ ...p, used: used[p.key], left: left[p.key] }));
    const short = pools.filter(p => p.left < 0).map(p => `${p.label} ${p.left} (${-p.left} too many spent)`);
    const none = outside.map(k => `${POOL_LABEL[k]}: none allowed`);
    // the rules' most flaws (maxNegativeTraits)
    const flaws = flawCount(sheet);
    const tooMany = Number.isFinite(cr.maxNegativeTraits) && flaws > cr.maxNegativeTraits ? `At most ${cr.maxNegativeTraits} negative traits (${flaws} taken).` : '';
    // the rules' most negative reaction modifiers (maxNegativeReactions)
    const negR = negativeReactions(sheet);
    const tooManyR = Number.isFinite(cr.maxNegativeReactions) && negR > cr.maxNegativeReactions ? `At most ${cr.maxNegativeReactions} negative reaction modifiers (${negR} taken).` : '';
    if (!short.length && !none.length && !tooMany && !tooManyR) return { budget: true, fits: true, pools, left };
    return { budget: true, fits: false, pools, left, reason: [short.length || none.length ? `Not enough points: ${[...short, ...none].join(', ')}.` : '', tooMany, tooManyR].filter(Boolean).join(' ') };
}

/**
 * Is a change from `before` to `after` allowed in new-game mode? Allowed when every pool stays at 0 or more, or when no
 * pool goes lower than it was (a character already past the budget, e.g. after level-ups, can still lower things).
 * { allowed, reason? }
 */
export function creationAllows(before, after, cr = creationRules()) {
    if (!cr) return { allowed: true };
    const r = checkCreation(after, cr);
    if (r.fits) return { allowed: true };
    const b = checkCreation(before, cr);
    const worse = (Number.isFinite(cr.maxNegativeTraits) && flawCount(after) > cr.maxNegativeTraits && flawCount(after) > flawCount(before))
        || (Number.isFinite(cr.maxNegativeReactions) && negativeReactions(after) > cr.maxNegativeReactions && negativeReactions(after) > negativeReactions(before))
        || cr.pools.some(p => r.left[p.key] < b.left[p.key]) || CREATION_POOLS.some(k => !cr.pools.some(p => p.key === k) && creationNeeds(after, cr)[k] > creationNeeds(before, cr)[k]);
    return worse ? { allowed: false, reason: r.reason } : { allowed: true };
}

/**
 * Make (dir 1) or undo (dir −1) one exchange on a sheet, in place. Making it needs `cost` left in its `from` pool;
 * undoing it needs `gain` left in its `to` pool. { ok, reason? }
 */
export function trade(sheet, id, dir, cr = creationRules()) {
    const x = (cr?.exchanges || []).find(e => tradeId(e) === id);
    if (!x) return { ok: false, reason: 'These rules have no such exchange.' };
    const { left } = creationLeft(sheet, cr);
    const label = (k) => cr.pools.find(p => p.key === k)?.label || POOL_LABEL[k];
    const t = sheetTrades(sheet, cr);
    if (dir > 0) {
        if (left[x.from] < x.cost) return { ok: false, reason: `Needs ${x.cost} ${label(x.from)}: ${Math.max(0, left[x.from])} available.` };
        t[id] = (t[id] || 0) + 1;
    } else {
        if (!t[id]) return { ok: false, reason: 'Nothing to undo.' };
        if (left[x.to] < x.gain) return { ok: false, reason: `Undoing it takes back ${x.gain} ${label(x.to)}: only ${Math.max(0, left[x.to])} available (they are spent).` };
        t[id] -= 1;
        if (!t[id]) delete t[id];
    }
    sheet.creationTrades = t;
    return { ok: true };
}
