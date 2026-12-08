// Extension-wide identifiers and defaults.
// MODULE: this extension's key in SillyTavern's settings and chat metadata. EXT_ID: its id with NPC Book and Roll Dice
// (sheets are stored under it in NPC Book cards and personas). Both match the folder name.
export const MODULE = 'NPC_Book_character_sheet';
export const EXT_ID = 'NPC_Book_character_sheet';
export const TITLE = 'NPC Book - Character Sheet';


/** New installs start with None (Settings → Rules: make or import your own template). */
// rules: only the active template's id is stored (rulesTemplates); the rules are read by it (core/context.js activeRules)
// playmode: with NPC Book - Progression on, sheets are view only (level-ups change them) and nothing new is made by hand:
// no new rows or library entries (see ui/sheet/viewOnly.js). NPCs are not Playmode's: they can always be added and removed. Off: sheets can be changed by hand.
// showLore: sheet rows show their Lore (flavor text) instead of their effects when closed
// showSheetAbilities: optional override to show Spells & Abilities inline on the Sheet tab even when the ruleset hides them by default
export const DEFAULTS = { enabled: true, sendXml: true, generateForNew: true, playmode: true, showLore: false, showSheetAbilities: false };

/** Suggested inventory categories (datalist). */
export const CATEGORIES = ['weapon', 'armor', 'shield', 'clothing', 'tool', 'supplies', 'valuable', 'consumable', 'misc'];
