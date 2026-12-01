// Skill level ↔ points, from the rules' cost table (skillCosts, skillCostEach) and difficulties (skillDifficulties).
// Levels are relative: attribute + difficulty base + the table's level. Without a table, levels are typed in.
import { rules, diffBase, skillsUsePoints, skillAttrs, defaultAttr } from '../rules/ruleset.js';
import { evalFormula } from '../rules/formula.js';
import { num } from '../utils/number.js';

/** Relative skill level for points spent (or the typed relative level without a cost table). null = no level. */
export function relativeLevel(diff, pts) {
    const b = diffBase(diff);
    if (!skillsUsePoints()) return b + Math.round(num(pts));
    const p = num(pts);
    const table = rules().skillCosts;
    if (p <= 0 || p < table[0].pts) return null;
    let i = 0;
    while (i + 1 < table.length && table[i + 1].pts <= p) i++;
    let level = table[i].level;
    const each = rules().skillCostEach;
    if (i === table.length - 1 && each) level += Math.floor((p - table[i].pts) / each.pts) * each.level;
    return b + level;
}

/** Minimum points needed to reach a relative level (or the relative level itself without a cost table). */
export function pointsForRelative(diff, rel) {
    const b = diffBase(diff);
    if (!skillsUsePoints()) return Math.round(rel - b);
    const want = rel - b;
    const table = rules().skillCosts;
    const row = table.find(r => r.level >= want);
    if (row) return row.pts;
    const last = table[table.length - 1];
    const each = rules().skillCostEach;
    if (!each || each.level <= 0) return last.pts;
    return last.pts + Math.ceil((want - last.level) / each.level) * each.pts;
}

/**
 * The level a newly learned skill starts at (rules.skillBase, ATTR = the value of its attribute `attr`, the other
 * attributes by name). null when the rules have no skillBase or use skill points (the points set the level).
 */
export function skillBaseLevel(attr, attrVal = {}) {
    const f = rules().skillBase;
    if (!f || skillsUsePoints()) return null;
    const a = skillAttrs().includes(attr) ? attr : defaultAttr();
    const v = evalFormula(f, { ...attrVal, ATTR: Number(attrVal?.[a]) }, null);
    return v === null || !Number.isFinite(v) ? null : Math.floor(v);
}

/** What a skill's attribute adds to its rolls (rules.skillRollBonus, ATTR = the attribute's value); 0 without it. */
export function skillRollBonus(attr, attrVal = {}) {
    const f = rules().skillRollBonus;
    if (!f) return 0;
    const a = skillAttrs().includes(attr) ? attr : defaultAttr();
    const v = evalFormula(f, { ...attrVal, ATTR: Number(attrVal?.[a]) }, null);
    return v === null || !Number.isFinite(v) ? 0 : Math.floor(v);
}
