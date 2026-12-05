# NPC Book Character Sheet: technical spec

For users, see [README.md](README.md). This file is for anyone changing the code or building on it.

The extension ships **no rules data**. Every table, multiplier and formula comes from the user's rules config (`settings.rules`), which is empty by default. The engine only does generic arithmetic on what the user typed in.

## Code layout

`index.js` is the entry point (the file `manifest.json` loads). It only connects the modules below, in this order: settings → rules → settings panel → Roll Dice → NPC Book.

```
index.js                      entry point
src/
  core/
    constants.js              MODULE (settings key) and EXT_ID (NPC Book / Roll Dice id), both 'NPC_Book_character_sheet';
                              TITLE, DEFAULTS, CATEGORIES
    context.js                ctx(), settings(), chatMeta(), applyRules()
  rules/
    ruleset.js                EMPTY_RULES, BLANK_TEMPLATE, normalizeRules, setRules / rules(), helpers
    formula.js                evalFormula, formulaError (safe arithmetic, no eval)
  utils/
    number.js                 num, fmt, signed
    html.js                   esc
  engine/                     pure sheet engine, no DOM (runs in Node)
    index.js                  public API
    rules.js                  sheet vocabulary only (attribute names, ability kinds / uses / effects)
    strength.js               lift and thrust/swing lookups from the user's config
    sheet.js                  defaultSheet, isBlankSheet, normalizeSheet
    compute.js                compute(): derived values, encumbrance, skills
    xml.js                    toXml, xmlName
    llm.js                    sheetFromLLM
    dice.js                   parseDice, weaponDamage, parseDR, totalDR, gearBonuses
    combat.js                 combatActions, weaponSkill
    skills.js                 relativeLevel / pointsForRelative (skillCosts table)
    worn.js                   armorSlots, wearable, wornOf, setWorn (the Inventory tab's paperdoll armor; held.js has the hands)
    requires.js               parseRequires, requiresText, isEarnable (requirement blocks ↔ the `requires` text; non-earnable traits)
    advance.js                checkRequires / canTake (library entries' Requires), applyPatch (Sheet API v2 batch)
    race.js                   setRace / raceRows / raceNamed / isRaceRow (a race's rows on a sheet: free at creation, locked; its new skills start at skillBase, and ui/sheet/mutations.js setListField keeps them there or above); hasArms (a race with noArms: true has no unarmed attacks); formSheet (a copy of the sheet as another race: same attributes and own skills, no traits, abilities or equipment)
  chat/
    generation.js             per-chat "generate sheets for new NPCs" choice + change listeners
  integrations/
    rollDice/                 api.js (open), rollables.js, source.js (character source)
    npcBook/                  register.js (registerExtension, sheetOfKey / chat copy of your sheet, npcbooksheet:changed), sceneButton.js, prompt.js
    progression.js            progressionActive() / onProgressionChange(): NPC Book - Progression's public API (window.NPCBookProgression.isEnabled, npcb-prog:enabled-changed)
    sheetApi.js               window.NPCBookSheet (v2; see RULES.md "What other extensions receive")
  ui/
    settings/                 template.js (markup, notice), panel.js (bindings, rules editor, chat state line)
    sheet/
      index.js                renderSheet(): normalize → bind events → draw
      sections/               one file per sheet section + index.js assembler
      widgets.js              stepper, roll button, empty row
      labels.js               computed labels shared by render and refresh
      refresh.js              in-place refresh of computed values (keeps input focus)
      mutations.js            pure edits to the sheet draft
      events.js               delegated DOM handlers
      abilityEditor.js        the ability editor (Name | Kind | Cast time, then [+] blocks), shared by the Abilities section and item Ability blocks
      requirements.js         requirement blocks (Required skill / attribute / trait / ability) of skills, traits and abilities
      rowBlocks.js            trait / skill blocks (Set as negative, Non-earnable, Effect, Stat increase / decrease)
      guard.js                prerequisite checks, and the creation budget on New character drafts (creationDrafts)
      creation.js             the New character window: race picker, the sheet's editor on a blank draft, budget + Exchange, Create character
      raceEditor.js           the races library's editor (one race: its fields, and its traits / skills / abilities as sheet sections)
      viewOnly.js             view-only sheets (Progression on, allowSheetEdits off): applyViewOnly after each draw / refresh
      inventoryTab.js         the Inventory scene tab: Equipped (paperdoll) | Inventory (filter, sort, +), item pop-up
      pending.js              [+] blocks added but not filled in yet (UI state)
```

Dependency direction: `ui` / `integrations` → `engine` → `rules` → `utils`. `engine` and `rules` never touch the DOM or SillyTavern. The storage keys (`MODULE`, `EXT_ID`) never change, so saved settings and sheets still load.

## Settings

Stored in `extensionSettings[MODULE]`, back-filled from `DEFAULTS`:

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Master switch. |
| `sendXml` | `true` | Send `toXml()` of enabled sheets through `sceneXml`. |
| `generateForNew` | `true` | Default for "ask the AI for a sheet for new NPCs". |
| `rules` | `{}` | The user's rules config. See RULES.md for every key. `applyRules()` loads it into the engine at start-up and on save. |

Per-chat override: `chatMetadata[MODULE].generate` (`true` / `false`; absent = follow `generateForNew`). See `src/chat/generation.js`.

## Rules config (`src/rules`)

`normalizeRules()` validates an object and drops unknown keys. `setRules()` makes it the engine's active config; `rules()` returns it. When a value is missing, the engine leaves the derived value out (`null`, shown as "—") instead of guessing:

- No `attributes` → the sheet has no attributes; skills are just their number. No `attrBase` → sheets start at an engine fallback of 10.
- No `secondary` → no secondary stats. No `roles.health` / `stamina` / `speed` → hp / fp / speed passed to Roll Dice are `null`.
- No `basicLift` or `encumbrance` → no encumbrance; Move = the `roles.move` secondary if defined.
- No `damageTable` or `roles.damage` → no thrust / swing (hidden on the sheet); `thr` / `sw` damage stats don't parse.
- No `dodge`, `parry`, `block` → those defenses are not offered (Dodge is hidden on the sheet).
- No `armorClass` → no armor class (`ac` is null; Combat Mode works one out when the game system needs it).
- No `unskilled` → untrained attacks use the `roles.defaultAttr` attribute (else the first attribute).
- No `woundMultipliers` → multiplier 1.

`formula.js` is a recursive-descent parser for numbers, `+ - * /`, brackets, unary minus, `floor ceil round min max abs`, and named variables. Unknown names or anything else is an error, and the formula then evaluates to `null`.

## Sheet data

Stored by NPC Book under the extension id `EXT_ID` (card: `template.ext[EXT_ID]`; persona: `getPersonaData(EXT_ID)`). `normalizeSheet()` fills missing structure; a sheet saved without `enabled` is switched on only if it is not blank.

```js
{
  version: 1,
  enabled: false,          // only enabled sheets are sent / rollable
  created: false,          // made (New character window, or the AI): switched off it shows Enable sheet, not New character sheet
  race: '',                // the race's name (races library), set in the New character window / by the AI; locked after (engine/race.js)
  attrs: { [attribute key]: value },   // keys from rules.attributes
  sec: { [secondary key]: steps },   // each a number of steps from its base
  traits:    [{ name, effect }]   // rows a race put on the sheet (traits, skills, abilities) have race: '<race name>': free at creation, can't be removed
  skills:    [{ name, attr, level, color? }],  // color: an outline (#rrggbb; abilities too); level: the number typed in ('' = none); attr: an attribute or secondary key, a label only
  equipment: [{ name, qty, weight, value, category, stat, skill, effect }],  // weight and value per item
  abilities: [{ name, kind, use, fx, aim, skill, damage, stat, mod, duration, resist, range, cost, effect }],
                           // kind: free text; use: ranged | melee | utility (= direct, no defense);
                           // fx: damage | heal | fp | buff | debuff | stun | disarm | none;
                           // aim: enemy | ally | self | any ('' = ally for heal/fp/buff, any for none, else enemy);
                           // skill: a skill name or attribute, '' = skill named like the ability
  reactions: [{ name, effect, groups: [{ who, mod }] }],   // effect: notes for the AI (the XML's note)
  notes: '',               // never sent
}
```

`isBlankSheet()`: all attributes at the start value, all secondary steps 0, all lists empty. Blank sheets are never sent.

## Combat actions (`combatActions`)

Items count as weapons when `category` matches `weapon|shield|ranged|melee`.

- Attack level: the item's `skill`, else a skill named like the item, else the `unskilled` formula.
- Damage from `stat`: `sw` / `thr` (from `damageTable`) or `Nd`, an optional ± modifier and an optional damage type word. Multiplier from `woundMultipliers`.
- Parry (non-ranged, non-shield) and Block (shield) from the `parry` / `block` formulas, plus `defenseTraits` and `gearBonuses` bonuses. The skill is found by `weaponSkill()` (skill field, item name, `categorySkills`, category word, name word).
- Unarmed attacks from `unarmedAttacks`, at the best `unarmedSkills` level (else the default attribute), with the per-die damage bonus from that skill's `bonus` rows.
- Dodge from `compute()` (with `gearBonuses`) plus `defenseTraits` bonuses, then every skill with a level under "Skills & spells".
- Total armor: sum of `DR n` / `armor n` in `stat` over items whose category matches `armor`.
- Abilities (group `Abilities`): every ability with a level gives a roll entry `{ name, target, ability: kind, attack: true, use, fx, aim, resist, stat, mod, duration, amount, ranged, range, reach, cost, effect, skillName }` (`skillName`: the sheet skill it is rolled with, when it is one; Combat's `costSkill` matches it); damage abilities also give a damage entry flagged `ability`.
- Item penalties: a trait or skill row's `penalties` (`"Athletics x0.5; Stealth x0.5"`, `penaltyScales()`) multiplies the negative item modifiers on those targets (`scalePenalties()`, rounded toward 0) in `compute()` and `gearBonuses()`.
- The Roll Dice character entry also carries `hp`, `fp`, `move`, `speed`, `ac` (from the `armorClass` formula, else null) and `attrs` (attributes, secondary stats and lift, for resistance rolls).
- Dice: `Nd` (six-sided), `NdS` (any die size, e.g. `1d8+2`), `sw` / `thr` from the damage table. Damage entries carry `n`, `sides`, `add`.

## LLM output (`sheetFromLLM`)

`src/integrations/npcBook/prompt.js` builds the rule from the active config (attribute keys from `rules.attributes`; without attributes, skills are `["Skill name", 12]`). It asks only for numbers and invented names:

```
"sheet": {"<attribute key>": n, …, "skills": [["Skill name", "<default attribute>", 12]], "traits": [["Trait name", "short note"]], "equipment": [{"name": "Item", "category": "weapon", "use": "melee", "damage": "1d6+1", "weight": 2}, {"name": "Bow", "category": "weapon", "use": "ranged", "damage": "1d6", "range": 60, "ammo": "Arrows", "hands": 2}, {"name": "Arrows", "category": "ammo", "qty": 20}], "abilities": [{"name": "Ability", "kind": "spell", "use": "ranged", "fx": "damage", "on": "enemy", "skill": "Ability", "damage": "2d", "range": 20, "fp": 2}]}
```

Accepted shapes:

- Attributes: numbers, clamped to 1–99 and rounded.
- `skills`: `[name, attr, level]`, `[name, level]`, `{ name, attr, level }`, or `{ "Name": level }` (with more than three items the last one is the level). Unknown attr → the default attribute.
- `traits`: `[name, note]`, `{ name, effect }`, or a bare string (number items are ignored).
- `equipment`: a string, or `{ name, qty, weight, value, category, damage | stat, armor, skill, use, range, reach, ammo, hands, held, effect, effects }`. First the items library is searched by name (`src/library/match.js`: all words of a library name in the LLM's name, longest wins); a match gives the library item with the LLM's name, qty and effects. Otherwise blocks are made: an attack is `ranged` when `use` says so, or it has a `range` or `ammo`, or its category says ranged / bow / sling / gun / thrown…; `range` (ranged) or `reach` (melee) go on the attack; `ammo` adds a Consumes block. New items go into the items library when that setting is on.
- `race`: a race of the races library (`raceNamed`, best match) is applied with `setRace`.
- `effects` (traits, items, abilities): with Combat Mode, only names its effects library has are kept.
- `abilities`: a match in the abilities library (by name, as for items) is used as it is; else `{ name, kind, use, fx, on | aim, skill, damage | amount, stat, mod, turns | duration, resist, range | reach, fp | cost, effect }`, `[name, kind, use, damage, range, fp]`, or a bare string.

The result is enabled.

## XML sent to the AI (`toXml`)

`sceneXml` returns `toXml()` wrapped in one `<sheet>` element for every sheet that is switched on (also when it holds only defaults; the chat copy, else the library card), which NPC Book places inside the character's `<char>` / `<user>` entry. Empty blocks are left out. `<stats>` holds the lines from `rules.sheetXml.stats` (`{ tag, of }`, `of` = attribute, secondary key or `lift`), then one line with any secondary key not in that layout; with neither, there is no `<stats>`. Skill/ability level and ability cost use `sheetXml.level` / `cost` (default `level`, `cost`); item weight is followed by `liftUnit`. Free-text names become element/attribute names through `xmlName()` (spaces and `/` → `_`, characters other than letters, digits, `_ . -` dropped, `_` prefix if it does not start with a letter)

## NPC Book hooks (`register.js`)

Registered with `registerExtension` (on `window.NPCBook` if present, else on the `npcbook:ready` event; a toast warns after 15 s if NPC Book never appears):

| Hook | Use |
|---|---|
| `defaultData` | `defaultSheet()`. |
| `cardTab` | "Sheet" tab (`fa-users-viewfinder`) → `renderSheet`. |
| `personaSheet` | "Character Sheet" tab → `renderSheet` with key `user`. |
| `sceneXml` | `toXml()` when enabled, `sendXml` on, sheet enabled and not blank. |
| `instructions` | Adds `newNpcRule()` when enabled, `autoCreate` and generation is on for the chat. |
| `fromTracker` | `sheetFromLLM(entry.sheet ?? entry[EXT_ID])` when enabled and generation is on for the chat; without a `race` in the sheet, the new card's Identity race (`raceNamed`). |
| `lockedTraits` | (NPC Book API 20) `{ race }` while the sheet is on and has a race; a chat NPC without its own sheet that is on uses its card's. `traitLocksChanged()` (Enable switch, New character) calls `refreshTraitLocks`. |
| `sceneButton` | `fa-users-viewfinder`; `active` = generation on for this chat; click toggles the chat's override. |
| `sceneTabs` | `overview` (NPC Book API 21 `first: true`, `iconOnly`, `fa-house`) → `renderOverview` (`ui/sheet/overview.js`); `inventory` → `renderInventoryTab`. |
| `lockedTraitsInState` | `false` (API 21): the race lock isn't repeated on the scene card's State tab; the Overview shows the race. |

## Roll Dice hooks (`integrations/rollDice`)

- Registers source `{ id: EXT_ID, label: 'Character sheet', getCharacters }` when `window.RollDice` exists and again on every `rolldice:ready` event.
- `getCharacters()` returns the persona (key `user`) and each scene NPC with an enabled sheet: `{ key, name, prefix, rollables, combat, dr, hp, fp, move, speed, attrs }`.
- `rollables`: attributes, secondary stats that have a `roll` name, Dodge (if defined), each skill and ability with a level.
- Sheet buttons call `RollDice.open({ preset: 'skill' | 'combat', skill, target, character, rollable })`. Dice, comparison and criticals come from the chat's game system in Roll Dice (1.2+): the sheet value is a target to roll under, or a bonus against a target number.


## Effect blocks (1.13.0)
`src/ui/sheet/effectBlocks.js` renders a row's `effects` text (`"name a b; name2 …"`) as one block per effect: a name input (datalist `gs-fxnames`, damage-type effects left out) and one input per param, by the effect's `ui.fields` widget from Combat Mode's effects API 2 (`damageType` is a select of the library's `kind: 'damage-type'` effects). `usesOf(row)` collects the `ui.uses` of the row's effects; the ability editor shows those blocks without [+]. Picking a first effect that uses `target` on an ability with no `aim` sets it (`ally` for helpful effects, else `enemy`). Without Combat Mode the effects stay free text.

The ability's `fx` (Does) is no longer offered. New abilities use `fx: 'none'` and effects. Old rows keep their `fx` (Combat Mode still reads it) and show *Does (older)* with a convert button (`convertOlder`: damage → `damage <dice> damage-<type>`, restore → `heal`/`rest`). Core library spells keep `fx: 'none'` and put their damage in `damage <dice> damage-<school>`.

## 1.14.0: magic requirements
`library/core.js`: `MAGIC_TRAIT` ('Magic Capacity'), `SPELL_TIER_SKILL` ({ 1: 20, 2: 50, 3: 80 }; tiered magic: a spell's notes start *Tier N*); `school()` skills require `trait: Magic Capacity`; `spell()` rows require `skill: <School> Magic >= <tier>`. New traits Magic Capacity and Immaterial (nature, effect `immaterial`). `store.js` `upgradeCoreEntries` (run once per template from `seedCoreLibraries`, marker `coreUpgrades: ['1.13-magic']`): copies a core entry's `requires` into a stored entry of that name that has none, and moves a stored core spell still in the `fx: damage` form into a `damage <dice> damage-<type>` effect.

## 1.15.0: skill baseline
`skills.js` `skillBaseLevel(attr, attrVal)` (rules.skillBase, `ATTR` + attributes; null with points or no formula). `advance.js` `changeSkill`: a skill new to the sheet starts there before `levelDelta`. `mutations.js` `startSkillAtBase` (+ Skill, library pick; never on a library draft) and `setListField` (attr change keeps a skill at its baseline). Sheet API: `skillBaseFor(attr, attrs)`, `getRules().skillBase`.

## Transformations
`window.NPCBookSheet.formCharacter(key, race)` returns the Roll Dice character of an NPC's (or the user's) sheet turned into `race` (`formSheet`, then `entryFor`), or null when there is no sheet or no such race. Combat Mode calls it through its `hooks.form` when a condition with a `race` starts; the sheet keeps no state about the form. v2.9: `formCharacter(key, race, { keepOwn })`: with `keepOwn` it is `setRace` on a copy of the sheet (its own rows stay, `current` dropped) instead of `formSheet`. The Roll Dice character now carries `race` and `level`. `sheetMacros` marks the macros of a `hidden` trait `hidden: true`; `isHiddenRow` (engine/traits.js) is what the traits section and the + Trait picker (`entryLine(kind, r, reveal)`) read.

`window.NPCBookSheet.raceSheet(race)` (v2.3) returns a new sheet (`defaultSheet`, enabled and created, then `setRace`), or null when the races library has no such race. `extId` is `EXT_ID`.

`window.NPCBookSheet.creatureSheet(build)` (v2.8, `src/engine/creature.js`) starts from `raceSheet(build.race)` and puts the build on: `level`, `attrs` (scores), `sec` (secondary steps), `traits` / `abilities` / `reactions` / `items` (a library name is the library row via `libraryRow`; an object is merged over the library row of its name; a row of the same name as one already there replaces it, and a race row keeps its `race` mark), `skills` (`{ name: level }`, a race skill takes the level), then `linkAttackSkills` and `setHeld(build.held)`. null when the races library has no such race. Combat Mode seeds its template creatures (the Core Bestiary) with it.
- A race entry may have `noArms: true` (beasts, elementals without hands): `combatActions` then lists no unarmed attacks.

## Overview tab (Sheet API v2.4)
`ui/sheet/overview.js` draws the scene cards' Overview: New character sheet (no sheet), the Enable switch (made, off), or the race and the registered sections. `window.NPCBookSheet.registerOverview({ id, label, order, render(host, ctx) })` adds a section (same id: replaced; lower `order` first), `unregisterOverview(id)` removes it. `ctx`: `{ kind: 'char' | 'user', id, key, name }`. A section stores its own extension's data. A new character and the Enable switch are stored at once (`setExtData` in the card's scope, `npcbooksheet:changed` source `ui`). On `npcbooksheet:changed` with source `api` for that character, the card's draft takes the stored sheet (so the card's Save doesn't undo a level-up); the listener goes with the host.

## LLM-Assist (New character window)
The wand calls SillyTavern `generateRaw(assistPrompt(info, races))` (`integrations/npcBook/prompt.js`): the `newNpcRule()` sheet format plus `"race"` (every race of the races library, creatures marked). `info` is `characterInfo(key)` (`register.js`: your persona's name and description, or the NPC card without its `ext`) and the idea line. `assistAnswer(text)` takes the JSON object (or its `sheet`); `sheetFromLLM` builds the draft. An LLM-made draft skips `checkCreation` and the non-earnable check on Create.

## The character's level (Sheet API v2.5)
The sheet owns the level: `level` in the sheet data (`defaultSheet`: `rules.levels.start`, else 1; `normalizeSheet`: a whole number, 0 or more). `compute()` returns it as `level` and puts `Level` / `LEVEL` into the formula variables (secondary stats, resources) and `levelVars(sheet)` into the trait-stat parser (`parseTraitStats(text, vars)`: `"Health +1 per Level"`). `unmetRequires` reads `Level` from the sheet unless `vars` gives one. `applyPatch` takes `level` (set). The Overview draws a level field when the rules have `levels`. NPC Book - Progression reads `getComputed(key).level` and sends `{ level }` with a level-up.

## Sections and faded picks (batch 8)
`sectionsOf(rows, order)` (rules/ruleset.js) sorts rows by `category`; `traitSections` and `abilitySections` use the rules' `traitCategories` / `abilityCategories`. `ui/library.js` `pickFromLibrary` lists every entry except non-earnable traits (`noEarn`, unless on the sheet); `whyNot(row)` (a trait lock, the unmet requirements' `need`) fades a row (`gs-libunmet`) and replaces its Add button. Rows sort addable → on the sheet → faded, then by name (batch 9). `unmetRequires` also reads `"N of: a | b | c"`.

## Lore, descriptions and Playmode (batch 10)
`ui/sheet/lore.js`: a row's `lore` (flavor text) — `loreBlock` / `loreAddButton` ([+] Lore on skills via `rowBlocks`, on abilities via `abilityEditor`; items use the inventory's optional fields; a trait has a fixed Lore field), `cardSummary(row, summary)` (closed cards: the lore while `settings().showLore`), `loreLine` (the pickers, `ui/library.js`), `loreToggle` + `bindLore`. A trait's `description` (what it does, plain words): `loreAfterName` (Name | Lore) and `descriptionLine` on the trait cards (`sections/traits.js`), the + Trait picker and the library window. Nothing in `engine/` reads `lore` or `description`, so they never reach the XML, the combat rows or the LLM; a trait's `effect` (Story note) is what the XML sends. The Core traits' three texts are in `library/traitText.js` (`CORE_TRAIT_TEXT`).
`ui/sheet/viewOnly.js`: `playmode()` (Progression on and the setting `playmode`, default on), `playmodeBlock(what)` (the reason, or ''), `viewOnly(data)`. Playmode blocks new library entries (`editLibraryEntry(kind, null)`: the library window's New, Sheet API `openCreator`), and edits on sheets (view only; `KEEP` leaves rolls, cards, the Lore toggle and **+ Item** working). Sheet API v2.6 `playmode()`.

Batch 11: `applyViewOnly` hides what it turns off instead of greying it out: every button it disables gets `.gs-pm-hide` (style.css: `display: none !important`), and so does a `.gs-addblocks` / `.gs-optadds` row left with nothing usable. Fields stay, read-only, since they show the values. The library window takes `canCreate()` (shared `ui/libraryWindow.js`, LW_VERSION 3): false hides **New** (`libraryOptions` passes `!playmode()`). The Inventory tab leaves out **Create new item** while `viewOnly(data)`. The sheet no longer registers NPC Book's `newNpcBlocked`: NPCs are never blocked by Playmode. `creationLocked(data)` (Playmode and a New character window draft): `applyViewOnly` then runs `applyCreationLock` instead: the `MAKE` buttons (+ Create …, presets, row-block / effect / requirement / item-block adders and removers, save-to-library) are hidden and a row's fields read-only, except a skill's level stepper, an item's quantity and the Description. The `.gs-add` / `.gs-additem` handlers refuse too.
