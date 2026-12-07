// Derive every computed value of a sheet from the user's rules config (secondary stats, encumbrance, skills).
import { traitMods, penaltyScales, scalePenalties, traitSets, grantedAbilities } from './traits.js';
import { unmetRequires } from './advance.js';
import { attrKeys, role, defaultAttr, rules, attrBase, secondaryList, skillAttrs, skillsUsePoints, defenseList, statLabel as statLabelOf } from '../rules/ruleset.js';
import { relativeLevel, skillRollBonus } from './skills.js';
import { evalFormula } from '../rules/formula.js';
import { normalizeSheet } from './sheet.js';
import { basicLift, damage } from './strength.js';
import { computeAbilities } from './abilities.js';
import { totalDR, parseDice, gearBonuses } from './dice.js';
import { num } from '../utils/number.js';
import { itemAbilityRow } from './itemAbility.js';
import { itemBlocks, isEquipped, activeMods, modSum, chargePool } from './items.js';

/**
 * HP gained by dice (rules hpRoll): one roll per point of the `per` value. Rolls not made yet count as the
 * average (half the die + 1 per die); the first one is the dice's maximum when first is 'max'.
 * Returns { count, rolls, total } or null when the rules have no hpRoll.
 */
export function hpRollInfo(rolls, perValue) {
    const R = rules().hpRoll;
    const d = parseDice(R.dice);
    if (!R.per || !d) return null;
    const count = Math.max(0, Math.floor(num(perValue)));
    const avg = d.n * (Math.floor(d.sides / 2) + 1) + d.add;
    const max = d.n * d.sides + d.add;
    const got = Array.isArray(rolls) ? rolls : [];
    const used = Array.from({ length: count }, (_, i) => (i === 0 && R.first === 'max' ? max : Number.isFinite(Number(got[i])) && got[i] !== null ? Number(got[i]) : null));
    const total = used.reduce((s, x) => s + (x === null ? avg : x), 0);
    return { count, rolls: used, missing: used.filter(x => x === null).length, total, dice: d, max };
}

/** Secondary values in list order; each base formula sees the attributes and the secondaries before it. */
function secondaryValues(a, sec, hpRolls, mods = [], sets = {}) {
    const vars = { ...a };
    const v = {};
    const bases = {};
    const per = rules().hpRoll.per;
    for (const x of secondaryList()) {
        if (per && vars[per] !== undefined) vars.HPRolls = hpRollInfo(hpRolls, vars[per])?.total ?? 0;
        bases[x.key] = evalFormula(x.base, vars, 0);
        v[x.key] = bases[x.key] + x.step * num(sec[x.key]) + modSum(mods, `sec:${x.key}`);
        // a trait's set value ("Move = 0") replaces it
        if (`sec:${x.key}` in sets) v[x.key] = sets[`sec:${x.key}`];
        vars[x.key] = v[x.key];
    }
    const lift = basicLift(vars);
    if (lift !== null) vars.lift = lift;
    return { v, bases, vars, lift };
}

function encumbrance(equipment, v, vars, lift) {
    const carried = equipment.reduce((sum, e) => sum + num(e.weight) * Math.max(0, num(e.qty, 1)), 0);
    const totalValue = equipment.reduce((sum, e) => sum + num(e.value) * Math.max(0, num(e.qty, 1)), 0);
    const levels = rules().encumbrance;
    const baseMove = v[role('move')] ?? null;
    if (!levels.length || lift === null) {
        return { carried, totalValue, encIdx: -1, enc: null, overloaded: false, move: baseMove, defenseMod: 0 };
    }
    let encIdx = levels.findIndex(x => carried <= x.load * lift);
    const overloaded = encIdx < 0;
    if (overloaded) encIdx = levels.length;
    const enc = levels[Math.min(encIdx, levels.length - 1)];
    const move = baseMove === null ? null : overloaded ? 0 : Math.floor(baseMove * enc.move);
    return { carried, totalValue, encIdx, enc, overloaded, move, defenseMod: enc.defense };
}

const given = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));

/**
 * Skill levels. With a skillCosts table in the rules, a skill with points gets attribute + difficulty + the level
 * those points buy (fromPoints true); otherwise, and for a skill without points, the typed level is used.
 */
function computeSkills(skills, attrVal, mods = []) {
    // level: the skill itself; roll: what it is rolled at (+ its attribute's roll bonus, rules.skillRollBonus)
    const withRoll = (s) => { const bonus = s.level === null ? 0 : skillRollBonus(s.attr, attrVal); return { ...s, bonus, roll: s.level === null ? null : s.level + bonus }; };
    const attrs = skillAttrs();
    const usePts = skillsUsePoints();
    return skills.map(sk => {
        const attr = attrs.includes(sk.attr) ? sk.attr : defaultAttr();
        if (usePts && given(sk.points)) {
            const rel = relativeLevel(sk.diff, Number(sk.points));
            const base = Number(attrVal?.[attr]);
            const level = rel === null || !Number.isFinite(base) ? null : base + rel + modSum(mods, `skill:${String(sk.name || '').trim()}`);
            return withRoll({ name: sk.name, attr, level, points: Number(sk.points), diff: sk.diff || '', fromPoints: true });
        }
        return withRoll({ name: sk.name, attr, level: given(sk.level) ? Number(sk.level) + modSum(mods, `skill:${String(sk.name || '').trim()}`) : null, points: given(sk.points) ? Number(sk.points) : null, diff: sk.diff || '', fromPoints: false });
    });
}

/**
 * Abilities used through equipped items (a wand of fireball, a flaming sword, a ring…): each an abilities library entry the
 * item's Ability block names (itemAbilityRow). The wielder does not need to know them.
 * roll fixed: the level is the block's own number or formula; roll skill: like a character ability (skill / attribute / auto).
 * Cost can be paid from one of the item's charge pools ("charges:<name>"); an empty pool marks it empty.
 */
function computeItemAbilities(equipment, skills, attrVal, thrust, swing) {
    const out = [];
    (equipment || []).forEach((e, i) => {
        if (!isEquipped(e)) return;
        itemBlocks(e).forEach((b, bi) => {
            if (b.type !== 'ability') return;
            const row = itemAbilityRow(b);
            if (!row) return;
            const [a] = computeAbilities([row], skills, attrVal, thrust, swing);
            if (row.roll === 'fixed') {
                const raw = String(row.level ?? '').trim();
                const lv = raw === '' ? null : (Number.isFinite(Number(raw)) ? Number(raw) : evalFormula(raw, attrVal, null));
                a.level = lv === null ? (a.hits === 'auto' ? 0 : null) : Math.floor(lv);
                a.via = String(e.name || 'item');
            }
            const pool = chargePool(e, row.resource);
            if (pool) a.resource = `${pool.name} (${String(e.name || '').trim()})`;
            out.push({ ...a, item: String(e.name || ''), itemIndex: i, blockIndex: bi, pool, empty: !!pool && pool.left !== null && pool.left < a.cost });
        });
    });
    return out;
}

/** All computed values for a sheet. Values the rules don't define are null. */
/** rules.attrReaction for each attribute: [{ attr, label, value, mod }], only the ones that aren't 0. */
export function attrReactionsOf(attrs) {
    const f = rules().attrReaction;
    if (!f) return [];
    return attrKeys().map(k => {
        const mod = Math.floor(evalFormula(f, { ...attrs, ATTR: Number(attrs?.[k]) }, 0) ?? 0);
        return { attr: k, label: statLabelOf(k), value: Number(attrs?.[k]), mod };
    }).filter(x => x.mod);
}

/** The character's level as formula names (Level, LEVEL): trait stats ("Health +1 per Level"), requirements, formulas. */
export const levelVars = (sh) => ({ Level: sh.level, LEVEL: sh.level });

export function compute(sheet) {
    const sh = normalizeSheet(sheet);
    const base = attrBase();
    // item Modifier blocks and trait stats (attributes, secondary stats, skills, defenses…)
    // item penalties scaled by trait / skill `penalties` (an armored veteran)
    const mods = [...scalePenalties(activeMods(sh.equipment), penaltyScales(sh.traits, sh.skills)), ...traitMods(sh.traits, sh.skills, sh.reactions, levelVars(sh))];
    // a trait's set value ("Acuity = 1": madness) replaces the attribute after every modifier
    const sets = traitSets(sh.traits);
    const a = Object.fromEntries(attrKeys().map(k => [k, `attr:${k}` in sets ? sets[`attr:${k}`] : num(sh.attrs[k], base) + modSum(mods, `attr:${k}`)]));
    const { v, bases, vars, lift } = secondaryValues({ ...levelVars(sh), ...a }, sh.sec, sh.hpRolls, mods, sets);
    const dmg = damage(a[role('damage')]);
    const e = encumbrance(sh.equipment, v, vars, lift);
    const gear = gearBonuses(sh);
    const attrVal = vars;
    const skills = computeSkills(sh.skills, attrVal, mods);
    // the sheet's own abilities, then those its traits bring (grants: after them, so the rows keep their places)
    // a granted ability with its own requirements comes only while they are met
    const grantOk = (req) => !unmetRequires(sh, req, {}, true, { attrVal, skills, level: sh.level }).length;
    const abilities = computeAbilities([...sh.abilities, ...grantedAbilities(sh.traits, sh.abilities, grantOk)], skills, attrVal, dmg.thrust, dmg.swing);
    const itemAbilities = computeItemAbilities(sh.equipment, skills, attrVal, dmg.thrust, dmg.swing);
    // the rules' self and passive defenses: one number each (weapon and shield defenses are worked out per item in combat.js)
    const defVars = { ...vars, armor: totalDR(sh) };
    const defenses = defenseList().filter(d => d.from === 'self' || d.from === 'passive').map(d => {
        const raw = evalFormula(d.formula, defVars, null);
        return { key: d.key, label: d.label, from: d.from, value: raw === null ? null : Math.floor(raw) + (gear[d.key] || 0) + (d.encumbered ? e.defenseMod : 0) };
    });
    const ac = defenses.find(d => d.from === 'passive')?.value ?? null;
    const per = rules().hpRoll.per;
    const hpRoll = per ? hpRollInfo(sh.hpRolls, vars[per]) : null;
    // resources abilities spend: the rules' list (max formulas), else the stamina value
    const resources = rules().resources.length
        ? rules().resources.map(x => ({ name: x.name, max: Math.max(0, Math.floor(evalFormula(x.max, vars, 0) ?? 0)) }))
        : (role('stamina') && v[role('stamina')] !== undefined ? [{ name: statLabelOf(role('stamina')), max: v[role('stamina')] }] : []);

    // the reaction modifiers the attributes give by themselves (rules.attrReaction): Guile 1 → -20 from everyone
    const attrReactions = attrReactionsOf(a);

    return {
        level: sh.level, attrs: a, values: v, bases, lift, attrVal, thrust: dmg.thrust, swing: dmg.swing, attrReactions,
        carried: Math.round(e.carried * 100) / 100, totalValue: e.totalValue,
        encumbrance: e.overloaded ? 'Overloaded' : e.enc ? e.enc.name : '—',
        encIndex: e.encIdx, move: e.move, defenses, defenseMod: e.defenseMod, ac, gear,
        skills,
        abilities,
        itemAbilities,
        mods,
        hpRoll,
        resources,
    };
}
