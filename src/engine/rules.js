// Sheet vocabulary (no rule numbers). Costs, tables and formulas live in the user's rules config (../rules/ruleset.js).

import { skillAttrs } from '../rules/ruleset.js';

/** How an ability reaches its target. */
export const ABILITY_USES = ['ranged', 'melee'];
/** Delivery choices offered on the sheet. */
export const USES_SHOWN = ['ranged', 'melee'];
/**
 * How an attack or ability hits: roll (rolled, the target can defend), direct (rolled, no defense),
 * auto (always: no roll, no defense, no resistance).
 */
export const HITS = ['roll', 'direct', 'auto'];
/** hits of a block / ability. */
export const hitsOf = (x) => (HITS.includes(x?.hits) ? x.hits : 'roll');
/** What happens when the target makes its save against an ability with a DC: nothing happens, or half damage. */
export const SAVE_RESULTS = ['none', 'half'];
/** Who an ability may be used on. */
export const ABILITY_AIMS = ['enemy', 'ally', 'self', 'any'];
/** What a target can resist with (opposed roll against the caster): the attributes and the rules' secondary keys. '' = not resisted. */
export const resistAttrs = () => ['', ...skillAttrs()];
