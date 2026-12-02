// Abilities: spells, psionics, powers or anything else the user calls them.
// Each one is rolled against a skill or attribute and can work as an attack (ranged / melee) beside inventory weapons.
import { ABILITY_USES, ABILITY_AIMS, SAVE_RESULTS, resistAttrs, hitsOf } from './rules.js';
import { rules, statLabel as keyLabel, role, defaultAttr, skillAttrs } from '../rules/ruleset.js';
import { evalFormula } from '../rules/formula.js';
import { weaponDamage, typedDamage } from './dice.js';
import { expandFormulas } from './items.js';
import { num } from '../utils/number.js';

const lc = (s) => String(s ?? '').trim().toLowerCase();

export const abilityUse = (ab) => (ABILITY_USES.includes(ab?.use) ? ab.use : 'ranged');

/** Who it is used on: the ability's aim (set from its effects' ui.aim when an effect is picked), else an enemy. */
export const abilityAim = (ab) => (ABILITY_AIMS.includes(ab?.aim) ? ab.aim : 'enemy');

/**
 * The level an ability is rolled at.
 * skill = an attribute or secondary key → that value; = a skill on the sheet → its level;
 * empty → a skill named like the ability (a spell is just a skill); otherwise the untrained level from the rules.
 */
export function abilityLevel(ab, skills, attrVal) {
    const link = String(ab.skill ?? '').trim();
    if (skillAttrs().includes(link)) return { level: attrVal[link] ?? null, via: link };
    const byName = (n) => skills.find(s => lc(s.name) === lc(n) && s.level !== null);
    const sk = link ? byName(link) : byName(ab.name);
    if (sk) return { level: sk.roll ?? sk.level, via: sk.name };
    return untrainedLevel(attrVal);
}

/** Level for an action with no matching skill: the rules' "unskilled" formula, else the default attribute. */
export function untrainedLevel(attrVal) {
    const f = rules().unskilled;
    const v = evalFormula(f, attrVal, null);
    const da = defaultAttr();
    return v === null ? { level: attrVal[da] ?? null, via: da } : { level: Math.floor(v), via: `untrained (${f})` };
}

/** Computed abilities: level, roll source, parsed damage. */
export function computeAbilities(abilities, skills, attrVal, thrust, swing) {
    return abilities.map(ab => {
        const use = abilityUse(ab);
        const { level, via } = abilityLevel(ab, skills, attrVal);
        // what it does comes from its effects (Combat Mode's library); damage dice are its own
        const dmg = String(ab.damage ?? '').trim() ? typedDamage(weaponDamage(expandFormulas(ab.damage, attrVal), thrust, swing), ab.dmgType) : null;
        const resist = resistAttrs().includes(ab.resist) ? ab.resist : '';
        // a DC: the target rolls its resist stat against this number (no caster roll); save = what a made save leaves
        const dcRaw = String(ab.dc ?? '').trim();
        const dc = dcRaw === '' ? null : (Number.isFinite(Number(dcRaw)) ? Number(dcRaw) : evalFormula(dcRaw, attrVal, null));
        const save = SAVE_RESULTS.includes(ab.save) ? ab.save : 'none';
        const resource = resourceOf(ab.resource);
        const out = { ...ab, use, aim: abilityAim(ab), level, via, dmg, resist, range: num(ab.range), cost: Math.max(0, num(ab.cost)), resource, dc: dc === null ? null : Math.floor(dc), save,
            castTime: Math.max(0, Math.round(num(ab.castTime, 0))), hits: hitsOf(ab), dmgType: String(ab.dmgType ?? '').trim().toLowerCase() };
        return out;
    });
}

/** The resources abilities can spend (the rules' list; none = the stamina value, under its label). */
export function resourceNames() {
    const list = rules().resources.map(x => x.name);
    return list.length ? list : (role('stamina') ? [keyLabel(role('stamina'))] : []);
}

/** The resource an ability spends: the one it names, else the first. '' when there are none. */
export function resourceOf(name) {
    const list = resourceNames();
    const n = String(name ?? '').trim();
    return list.find(x => x.toLowerCase() === n.toLowerCase()) || list[0] || '';
}

/** "Range 25" / "Reach 1" / "" for notes the combat system reads. */
export function abilityReachText(a) {
    if (a.use === 'ranged') return a.range > 0 ? `Range ${a.range}` : '';
    if (a.use === 'melee') return `Reach ${a.range > 0 ? a.range : 1}`;
    if (a.hits === 'direct') return a.range > 0 ? `Range ${a.range}` : '';
    return a.range > 0 ? `Range ${a.range}` : '';
}
