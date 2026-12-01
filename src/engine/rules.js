// Sheet vocabulary (no rule numbers). Costs, tables and formulas live in the user's rules config (../rules/ruleset.js).

import { skillAttrs } from '../rules/ruleset.js';

// Older suggestion list (kinds now come from the rules' abilityKinds; kept for other readers)
export const ABILITY_KINDS = ['spell', 'psionic', 'power', 'prayer', 'chi', 'innate', 'tech'];
/** How an ability reaches its target: ranged or melee ('utility' is from older sheets: ranged, hits direct). */
export const ABILITY_USES = ['ranged', 'melee', 'utility'];
/** Delivery choices offered on the sheet. */
export const USES_SHOWN = ['ranged', 'melee'];
/**
 * How an attack or ability hits: roll (rolled, the target can defend), direct (rolled, no defense),
 * auto (always: no roll, no defense, no resistance).
 */
export const HITS = ['roll', 'direct', 'auto'];
/** hits of a block / ability, with older sheets' delivery 'utility' read as direct. */
export const hitsOf = (x) => (HITS.includes(x?.hits) && x.hits !== 'roll' ? x.hits : x?.use === 'utility' ? 'direct' : 'roll');
/**
 * What an ability does when it works (applied by Combat Mode):
 * damage · heal (HP) · fp (restore FP) · buff / debuff (a modifier for some turns) · stun · disarm ·
 * haste (extra actions each turn for some turns) · poison / bleed (damage at the end of each of the target's turns) ·
 * none (no automatic effect: the roll is made, and the narration or the user decides what happens).
 */
export const ABILITY_FX = ['damage', 'heal', 'fp', 'buff', 'debuff', 'stun', 'disarm', 'haste', 'poison', 'bleed', 'none'];
/** Effects whose dice are rolled (damage, healing, restoring, damage over time). */
export const DICE_FX = ['damage', 'heal', 'fp', 'poison', 'bleed'];
/** What happens when the target makes its save against an ability with a DC: nothing happens, or half damage. */
export const SAVE_RESULTS = ['none', 'half'];
/** Who an ability may be used on. */
export const ABILITY_AIMS = ['enemy', 'ally', 'self', 'any'];
/** What a buff / debuff modifies. 'all' = attack, defense, skill and resistance rolls. */
export const ABILITY_STATS = ['attack', 'defense', 'skill', 'resist', 'dr', 'move', 'all'];
/** What a target can resist with (opposed roll against the caster): the attributes and the rules' secondary keys. '' = not resisted. */
export const resistAttrs = () => ['', ...skillAttrs()];
