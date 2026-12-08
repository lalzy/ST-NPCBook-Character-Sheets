// Character sheet engine (pure, no DOM). Testable in Node.
// Every rule number comes from the user's rules config (../rules/ruleset.js), which ships empty.

export { ABILITY_USES, USES_SHOWN, HITS, hitsOf, ABILITY_AIMS, SAVE_RESULTS, resistAttrs } from './rules.js';
export { macrosIn, sheetMacros } from './macros.js';
export { EMPTY_RULES, BLANK_TEMPLATE, normalizeRules, setRules, rules, skillsUsePoints, diffBase, rulesConfigured, attrBase, secondaryList, attrKeys, statLabel, role, defaultAttr, skillAttrs, woundMult, damageTypes, abilityKinds, spellKinds, splitsSpells, isSpell, pickableAbility, traitCategories, traitSections, abilityCategories, abilitySections, sectionsOf, materialCosts, targetAnywhere, equipFlag, defenseList, DEFENSE_FROM } from '../rules/ruleset.js';
export { evalFormula, formulaError } from '../rules/formula.js';
export { abilityUse, abilityAim, abilityLevel, untrainedLevel, computeAbilities, abilityReachText, resourceNames, resourceOf } from './abilities.js';
export { defaultSheet, normalizeSheet, captureLevel1Snapshot } from './sheet.js';
export { RACE_LISTS, isRaceRow, isPlayable, raceRows, setRace, raceNamed, hasArms, formSheet, raceSheet } from './race.js';
export { creatureSheet } from './creature.js';
export { itemHands, isWeapon, isShield, isHoldable, holdable, heldOf, handednessOf, handLabels, setHeld, letGo, setEquipFlag, stowedOf, twoOf } from './held.js';
export { basicLift, damage } from './strength.js';
export { compute, hpRollInfo } from './compute.js';
export { TRAIT_KINDS, parseTraitStats, parseTraitSets, traitSets, grantedAbilities, poolBonuses, countsAsOf, forbiddenArmor, traitMods, statTarget, rollModsOf } from './traits.js';
export { xmlName, toXml } from './xml.js';
export { signed } from '../utils/number.js';
export { sheetFromLLM } from './llm.js';
export { parseDice, weaponDamage, typedDamage, totalDR, armorList, gearBonuses } from './dice.js';
export { relativeLevel, pointsForRelative, skillBaseLevel, skillRollBonus } from './skills.js';
export { combatActions, weaponSkill, linkAttackSkills } from './combat.js';
export { BLOCK_TYPES, MOD_WHEN, NEW_BLOCK, blocksFromText, itemFromText, itemBlocks, isCarried, isEquipped, equipFlagOn, modTargets, modTargetLabel, slotList, ammoOf, findItem, ammoTypeOf, isAmmo, ammoTypes, ammoItemsOf, loadedAmmo, setLoadedWith, ammoBonus, consumesAmmo, ammoTypesUsed, chargesOf, spendUse, ammoCandidates, poolCostsOf, consumablePools, expandFormulas } from './items.js';
export { LIST_OF, checkRequires, unmetRequires, canTake, traitLock, applyPatch, canSwitchSpells, canSwitchSpell, switchSpell } from './advance.js';
export { CREATION_POOLS, creationRules, creationNeeds, creationLeft, checkCreation, creationAllows, trade, tradeId, sheetTrades } from './creation.js';
export { parseRequires, requiresText, isEarnable } from './requires.js';
export { armorSlots, slotOf, isArmor, itemSlots, fits, isSlotted, wearable, wornOf, setWorn, syncEquipped, slotForbidden } from './worn.js';
export { currentStats, currentList, setCurrent, restoreCurrent, currentEntry } from './current.js';
