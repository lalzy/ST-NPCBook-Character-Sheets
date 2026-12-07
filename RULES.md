# Rules config (NPC Book - Character Sheet)

Go to **Extensions → TTRPG Rules → Rules → Character Sheet**, click **New** (it starts with every key, empty), fill in the JSON in the box and click **Save**.

This file describes exactly what the code reads. Everything else is ignored.

---

## How saving works

1. The box must hold valid JSON. If it doesn't, nothing is saved and you get the parser error.
2. The object is stored **as you wrote it**, then normalized each time it is used (`src/rules/ruleset.js → normalizeRules`):
   - **Unknown keys are dropped without a warning.** That includes keys from older examples that the code never reads: `attrCost`, a secondary stat's `cost`, and `sheetXml.relative`. `armorCategories` and `gearBonuses` are not used for items: armor and bonuses are set in each item's blocks (see *Items*).
   - Entries that break a rule below (for example a key with a space in it) are dropped one by one, also without a warning.
3. After saving, these formulas are checked for **syntax only**: every `secondary[].base`, `basicLift`, every `defenses[].formula` and `unskilled`. The check doesn't look at names, so a typo like `Stregth` passes the check and only fails when the sheet is computed. These formulas are **not checked at all**: `unarmedLevel`, `resources[].max`, and an ability's `dc`.
4. A formula that fails at run time (unknown name, bad syntax, division by zero) gives **0** for a secondary stat's base. For `resources[].max` and `[bracket]` formulas in item text it gives **0**. For every other formula it gives **"not set"**: the sheet shows "—" and that feature switches off.

Only the active template's name (an internal id made from it) is kept in the settings. **Built-in templates are never stored**: they are read from the extension's code. Make your own template from one of them, click **New**, or import one. A template id that no longer exists falls back to the default built-in template. Your own templates are stored, and the active one is read by its id. Picking another template loads it into the sheet at once.

Every key is optional. With no rules at all the sheet still works as a plain record: it stores what you type and rolls against any number.

**With NPC Book - Progression on**, the extension's settings have **Playmode** (on by default; the setting isn't there while Progression is off). On: character sheets are **view only**: fields are read-only and the edit buttons are hidden (not greyed out: + Create …, + Trait/Ability/Skill, ✕, − / +, the [+] option rows); rolls, opening cards, the Enable switch, *New character sheet* and **+ Item** (items from the library into the inventory) still work. The sheet then changes by level-ups (Sheet API). Nothing new is made by hand: no new traits, abilities, skills or items on a sheet (**+ Create …**, the item presets), no new library entries (the library window has no **New**, Progression no **+ Create New**: Sheet API `openCreator` resolves null), no **Create new item** on the scene card's Inventory tab (**Add item (from library)** stays). NPCs can always be made, added and removed by hand in NPC Book. Library entries that exist can still be edited, and the library editors are never view only. **The New character window in Playmode** only builds what the rules define: the race, the attributes, skill levels, **Exchange…**, picks from the libraries (+ Trait, + Skill, + Ability, + Reaction modifier, + Item) and ✕ on a pick work; **+ Create …**, the item presets and a picked row's name, attribute, stats, effects, requirements and blocks are hidden or read-only (a Description can still be written). Off: sheets can be changed by hand.

**Only what can be taken is offered**: + Skill / + Trait / + Ability on a sheet (and in the New character window) list only the library entries whose `requires` prerequisites the character currently meets (its traits, skills, and attributes), with "N of M available with your traits, skills and attributes". Library editors list everything.

---

## Names (keys)

Attribute keys, secondary keys, role values, `hpRoll.per` and `sheetXml` tags must match `^[A-Za-z_][A-Za-z0-9_]*$`: a letter or `_` first, then letters, digits and `_`. No spaces, dashes or dots. Keys are **case-sensitive** in formulas (`ST` is not `st`).

---

## Formula language (sheet formulas)

| Allowed | Notes |
|---|---|
| numbers | `3`, `0.25`, `.5` |
| `+ - * /`, brackets, unary minus | normal precedence |
| `floor ceil round min max abs` | function names are case-insensitive; `min`/`max` take any number of arguments |
| names | attribute keys, secondary keys (only those **above** the formula in `secondary`), `lift`, `HPRolls`, plus the extra names listed for each key below |

There are no comparisons, no `if`, no `^` and no `%`. To get a step function, use `floor`/`min`/`max`. For example, `min(1, floor(x / 10))` is 0 below 10 and 1 from 10 up.

---

## Key reference

### `name` (text)
Shown at the top of every sheet. Default: "Character sheet".

### `attributes` (list of `{ key, label }`)
The main stats. `label` defaults to `key`. Duplicate keys are dropped (the first one is kept).
```json
"attributes": [ { "key": "ST", "label": "Strength" }, { "key": "DX", "label": "Dexterity" } ]
```
Each attribute gets a stepper and a roll button on the sheet. It also becomes a rollable in Roll Dice under *Attributes*, using its **label** as the roll name.

### `attrBase` (number)
The value a new or unset attribute starts at. If you leave it out it's **10**. Sheets the LLM writes clamp attributes to 1–99.

### `secondary` (list of `{ key, label, base, step, roll }`)
Stats worked out from other stats, computed **in list order**.

| Field | Meaning |
|---|---|
| `key` | Required. Must not be the same as an attribute key, or the entry is dropped. |
| `label` | Shown on the sheet. Default: `key`. |
| `base` | Formula. It can use attributes, secondary keys **above** this one, and `HPRolls` (see `hpRoll`). It **cannot** use `lift`, because lift is computed after all secondary stats. |
| `step` | Default 1 (`0` also counts as 1). The sheet stores how many steps you clicked up or down, and **value = base + step × clicks**. Use `0.25` for something like Basic Speed. |
| `roll` | Optional. If set, the stat gets a roll button, and Roll Dice gets a *Checks* rollable with this name. |

There is no point cost. A `cost` field is ignored.

### `roles` (object)
Tells the code which of your keys does what. Each value must be a key name.

| Role | Must name | Used for |
|---|---|---|
| `damage` | an **attribute** | Picks the `damageTable` row. |
| `defaultAttr` | an attribute or a secondary stat | The attribute of a skill that names none. The fallback level for untrained and unarmed attacks. The base that `unarmedSkills[].over` counts from. If left out: the first attribute. |
| `health` | a **secondary** stat | HP sent to Roll Dice and Combat Mode. A heal ability's text uses its label. |
| `stamina` | a **secondary** stat | FP sent to Combat Mode, and the default ability resource (named after its label) when `resources` is empty. |
| `speed` | a **secondary** stat | Speed sent to Combat Mode (used for initiative). |
| `move` | a **secondary** stat | The sheet's Move. Encumbrance multiplies it, and it is sent to Combat Mode. |

`health`, `stamina`, `speed` and `move` are read from secondary stats only. If you point one at an attribute, the result is empty.

### `basicLift` (formula) and `liftUnit` (text)
`basicLift` can use attributes and secondary stats. Its result is available as **`lift`** to the `defenses` formulas, `unskilled`, `unarmedLevel`, `resources` and ability `dc` formulas. `liftUnit` is printed after the lift and after every item weight on the sheet, and after item weights in the XML (the lift in the XML `<stats>` has no unit).

### `damageTable` (list of `{ at, thrust, swing }`)
A row needs a numeric `at` (the old name `st` is also read) and at least one of `thrust` / `swing`. Rows are sorted by `at`. The sheet uses the row with the highest `at` that is at or below the `roles.damage` attribute. **A value below the lowest row uses the lowest row.**
Dice text is `NdM±K`. A bare `d` means d6, so `1d-2` is 1d6−2. Negative adds are allowed.

### `encumbrance` (list of `{ name, load, move, defense }`)
`name` and a numeric `load` are required. `move` defaults to 1 and `defense` to 0. Rows are sorted by `load`.

- Carried weight is the sum of `weight × qty` over **all** equipment.
- The level is the first row where carried ≤ `load × lift`.
- Above the last row the character is **Overloaded**: Move becomes 0, and the encumbered defenses use the last row's `defense`.
- Move = `floor(move role value × row.move)`. A defense with `encumbered: true` = its formula + `row.defense`.
- Without `basicLift` there is no encumbrance at all.

### `defenses` (list of `{ key, label, from, formula, encumbered }`)
The defenses of your game. Nothing about defenses is built in: a game with Dodge, Parry and Block lists those three, a game with one armor class lists one passive defense, a game with none lists none. `key` (letters, digits, `_`; default: the label in lowercase) is what modifiers, `gearBonuses` and Combat Mode's rules pack (`defense.names`) use; `label` is shown on the sheet and in roll names.

- `from: "self"` (default): one roll for the character. The formula can use attributes, secondary stats, `lift`, `armor` and `HPRolls`. Shown on the sheet with a roll button, and sent as a combat entry named by its label.
- `from: "weapon"`: one roll per carried item that has an `attack` block with `use: "melee"` (unless the item also has a `defense` block with `kind: "block"`), and one for your best unarmed skill (see `unarmedSkills`, only when `unarmedAttacks` has an entry). Named "<label> (<item>)". The formula's variable `skill` is that weapon's level; attributes and secondary stats can be used too.
- `from: "shield"`: one roll per `defense` block with `kind: "block"` on an item in use (see *Items: in use*), with `skill` as for weapons. The block's `value` and its item's `item:block` modifiers are added.
- `from: "passive"`: a fixed number attacks must reach (an armor class). Vars as for `self`; `armor` is the sum of the `value` of every `defense` block with `kind: "armor"` on items in use, each plus its item's `item:armor` modifiers, plus `modifier` blocks aimed at `armor`. It is sent as `ac` and used when the game system attacks against a fixed defense.
- `encumbered: true`: the encumbrance level's `defense` modifier is added.

Every result is rounded down, then the `modifier` blocks and trait stats aimed at its key are added; combat entries also add the `defenseTraits` bonus. Each combat entry carries `def`: its key.

Example (three active defenses): `[ { "key": "dodge", "label": "Dodge", "formula": "floor(Speed) + 3", "encumbered": true }, { "key": "parry", "label": "Parry", "from": "weapon", "formula": "floor(skill / 2) + 3" }, { "key": "block", "label": "Block", "from": "shield", "formula": "floor(skill / 2) + 3" } ]`. Example (passive AC): `[ { "key": "ac", "label": "AC", "from": "passive", "formula": "10 + floor((Dex - 10) / 2) + armor" } ]`.

### `unskilled` (formula)
The level for a weapon or ability with no matching skill (rounded down). It can use attributes, secondary stats and `lift`. If it's empty, the `defaultAttr` value is used.

### `unarmedLevel` (formula)
The level of unarmed attacks when the sheet has **none** of the `unarmedSkills`, or when this is higher than the best of them (e.g. `"Str * 5"`). If it's empty, the `defaultAttr` value is used. This formula isn't checked when you save.

### `unarmedAttacks` (list of `{ name, levelMod, damage }`)
If this list is empty, characters have no unarmed attacks and no unarmed Parry. Each entry is rolled at the unarmed level + `levelMod`. Its `damage` uses the weapon damage grammar below.

### `unarmedSkills` (list of `{ name, bonus: [{ over, perDie }] }`)
`name` is matched against skill names exactly (case is ignored), and the highest one on the sheet is used. `over` = that skill's level − the `defaultAttr` value. The bonus with the highest `over` that is reached adds `perDie × (number of thrust dice)` to every unarmed attack whose damage starts with `thr` or `sw`. Swing attacks also count thrust dice. That skill also gets a Parry (only when `unarmedAttacks` isn't empty).

### `woundMultipliers` (object, type → number) and `defaultDamageType` (text)
Keys are lower-cased. Types that aren't listed multiply by 1. The keys are the **damage types**: offered in the *Damage type* field of attacks and abilities, and listed to the LLM as the `damage_type` words it may use (e.g. `{ "slashing": 1, "piercing": 1, "bludgeoning": 1, "fire": 1 }`). `defaultDamageType` is used when damage text has no type word.

### `resources` (list of `{ name, max }`)
What abilities spend (FP, mana, spell slots…). `max` is a formula. The result is rounded down, with a minimum of 0. A formula that fails gives 0. When more than one resource is set, an ability has a *Paid from* field. If the list is empty there is one resource: the `stamina` stat, named after its label. `max` isn't checked when you save.

### `hpRoll` (`{ per, dice, first }`)
HP from dice. One roll of `dice` is made per point of the value of `per`, which must be a key that comes before the secondary stat that uses it. With `first: "max"`, the first roll is the highest the dice can show. Rolls not made yet count as average (`n × (floor(sides/2)+1) + add`). The total is the formula variable **`HPRolls`**.

### `defenseTraits` (list of `{ name, bonus }`)
A trait whose name **starts with** `name` (case ignored) adds `bonus` to every defense (`defenses`) in the combat entries sent to Combat Mode. It is not added to the sheet's own defense numbers or to the Roll Dice *Defense* rollables. All matching entries add up.

### `skillCosts` (list of `{ pts, level }`), `skillCostEach` (`{ pts, level }`) and `skillDifficulties` (list of `{ name, base }`)
Skill points turned into levels. If `skillCosts` is empty (the default), skill levels are typed in.

With a table, each skill row gets a **Pts** field (and a **Diff** dropdown when `skillDifficulties` has entries). A skill with points gets:

**level = its attribute + the difficulty's `base` + the `level` of the last `skillCosts` row whose `pts` ≤ the points**

- Points below the first row's `pts` give no level (the skill shows "—").
- `skillCostEach`: past the last row, every `pts` more points add `level` more.
- A skill whose Pts field is empty keeps its typed level, so sheets the LLM writes (levels only) still work.

```json
"skillCosts": [ { "pts": 1, "level": 0 }, { "pts": 2, "level": 1 }, { "pts": 4, "level": 2 } ],
"skillCostEach": { "pts": 4, "level": 1 },
"skillDifficulties": [ { "name": "Easy", "base": 0 }, { "name": "Hard", "base": -2 } ]
```
→ Dex 12, 8 points in a Hard skill: 12 − 2 + 3 = 13.

### `categorySkills` (list of `{ category, skill }`)
The skill an item of that category uses when its *skill* field is empty (or names a skill the sheet doesn't have) and no skill is named like the item. Example: `[ { "category": "buckler", "skill": "Buckler Use" } ]`.

### `abilityKinds` (list of names)
The **Kind** choices of an ability (and of an item's Ability block): a Kind is picked from this list, never typed in. Empty: no kinds (an older ability's kind is still shown, marked *not in the rules*). Example: `["spell", "prayer", "power", "innate"]`.

### `spellKinds` (list of ability kinds, default `[]`)
The ability kinds that are **spells**. Set, the sheet splits them: **Spells** (abilities of these kinds) and **Abilities** (every other kind: a prayer, a power, a natural attack), each section shown only when the character has one; **+ Spell** (from the library) and **+ Create ability** stay below them. **Only spells can be picked**: + Spell offers only the library's spells, a new character (the New character window) can't take another ability, and a level-up never offers one (Sheet API `canAcquire` refuses it, `getRequirements` says `earnable: false`). The other abilities are earned: a trait's, a race's, or put on the sheet by hand. Combat Mode gets spells in a **Spells** group and the rest in **Abilities**. Empty (the default): no split, one Abilities section, and every ability can be picked. Example: `["spell"]`.

### `materialCosts` (`true` / `false`, default `false`)
`true`: an ability's **Cost** block also offers **+ Item**, a material component: an inventory item (by name) and how many each use consumes. Combat Mode tracks the carried quantity, spends it on each cast, writes what is left back to the sheet, and won't let the ability be used without enough of it. `false` (default): abilities cost only their resource pool.

### `targetAnywhere` (`true` / `false`, default `false`)
`true`: abilities (and an item's Ability block) offer **[+] Can target anywhere**. An ability with it can be aimed at a **spot** on the field instead of at someone: a number of yards from its user, toward a combatant (past them when farther). Its range is checked at the spot. With an area effect (`blast`, `cone`, etc.) everyone near the spot is caught; without one, whoever stands on the spot is the target. `false` (default): abilities are always aimed at someone.

### Abilities: [+] Charges per cast
Offered on every ability (and an item's Ability block). Nothing is hardcoded: what it does comes from the number you set. (Areas of effect come from effects in Combat Mode's effects library.)
- **Charges per cast**: how many charges one cast makes, each aimed at its own target (a number, or a formula with `{LEVEL}` and `{N}`, the extra power put in). Each charge is rolled and resolved on its own.

### `reactionGroups` (list of names)
The groups a **Reactions** row can name (who the modifier counts for), offered on the sheet. Typed names that aren't in the list are kept. Empty: nothing is offered. Example: `["everyone", "same race", "other races", "authorities"]`.

A reaction modifier's card is outlined like a trait's: green when its groups' modifiers add up above 0, red below 0 (on the sheet and in the library).

### `levels` (`{ start }`, or left out)
The game has character levels. The sheet keeps the character's **level** (`level` on the sheet; a new character starts at `start`, default 1): the Overview tab shows it and it can be set there by hand; NPC Book - Progression raises it on a level-up. Formulas (secondary stats, resources), trait stat blocks and requirements read it as **`Level`** (or `LEVEL`). Left out: no level is shown (the sheet still keeps one, 1). Example: `{ "start": 1 }`.

### `abilityCategories` (list of names)
Like `traitCategories`, for abilities: an ability names its section in its **Section** cell (`category`, offered from this list; the cell is there when the rules have sections or the ability names one). The abilities library and **+ Ability** show one collapsible section each, in the rules' order, then sections only abilities name, then *Other*. Example: `["Evocation", "Abjuration", "Necromancy"]`.

### `traitCategories` (list of names)
The sections traits are sorted into, in this order (e.g. `["Combat", "Metamagic", "Racial", "Flaws"]`). A trait names its section in its **Section** field (`category`, offered from this list). The traits library and **+ Trait** show one collapsible section each (closed until opened; a search opens them), in the rules' order, then sections only traits name, then *Other* (traits with none). Empty, and no trait names one: one plain list.

### `armorSlots` (list of names, or `{ key, label }`)
The armor slots of the **Inventory** tab's paperdoll (its *Worn & held* side). The paperdoll is built from the rules: the two hands (`hands`, below) and these slots, nothing else. `["Head", "Torso", "Arms", "Legs"]` or `["Arm1", "Arm2", "Arm3", "Arm4"]` defines those slots. A name is its own label; its key is the name in lowercase.

An armor item (an item with an armor `defense` block) goes in the slots its block's `slots` names, by key or label (`"slots": "torso, arms"`). Put on in one of them, it fills all of them and takes off what was there. One with no `slots` (or `all`) fits any single slot. Armor that fits a slot counts only while it is worn, and its card says where it is worn. Armor that names no slot of these rules counts while it is carried (or, with an `equipFlag`, while that is on). Empty list: no armor slots; the paperdoll has the hands only.

### `equipFlag` (optional: `{ label, on, off, default }`, or `true`)
A carry state per item, for games where it matters *where* a carried item is: sheathed at the belt or deep in the pack. **Not set (default): items have no such state.** Every carried item counts, the inventory shows no Equipped / Unequipped toggle, and nothing is called "equipped" (an older sheet's stored `equipped: false` is ignored).

Set, every item that isn't paperdoll armor gets a toggle in the inventory (on its card, and as a button in its pop-up on the Inventory tab):

| Key | Default | Meaning |
|---|---|---|
| `label` | `on`, else `"Equipped"` | What the toggle is called on the item card. |
| `on` | `label` | What the "on" state is called (`"Sheathed"`, `"At hand"`, `"Readied"`). |
| `off` | `"Not <label>"` | What the "off" state is called (`"In the pack"`, `"Stowed"`). |
| `default` | `"on"` | The state of an item that has none stored (an older item, one the AI made) and of a new item: `"on"` or `"off"`. |

`true` is the plain toggle: *Equipped* / *Not equipped*, default on. Stored per item as `equipped` (true / false).

What an item switched off does: its **In use** modifiers, its armor and block defenses and its item abilities don't count; its attacks stay (Combat Mode decides what is in hand). Putting it away also takes it out of its hands; taking it in hand (the paperdoll, Combat Mode, the AI's `"held"`) switches it on. **Carried** and **Always** modifiers, weight and value count either way. The sheet tells the AI (`state="In the pack"` on the item) and sends Combat Mode the items put away (`stowed`), where readying one can cost more (Combat Mode's `economy.costs.ready_stowed`).

```json
"equipFlag": { "label": "Ready", "on": "Sheathed", "off": "In the pack", "default": "off" }
```
→ A new dagger goes in the pack. Tick *Ready* (or **Sheathed** in its pop-up) to wear it at the belt; with Combat Mode's `"ready_stowed": "main"`, drawing it from the pack takes the main action, drawing a sheathed one the usual move.

### `hands` (`{ primary, off, handedness }`)
The two hand slots of the **Inventory** tab's paperdoll: a primary hand and an off-hand. The off-hand holds a one-handed item; a two-handed item takes both. What each hand is called, and whether there is a handedness choice, are yours. Nothing is enforced: they are labels.

| Key | Default | Meaning |
|---|---|---|
| `primary` | `"Primary hand"` | The primary hand's name. |
| `off` | `"Off-hand"` | The off-hand's name. |
| `handedness` | `[]` | `[{ name, primary, off }]`: choices shown on the Inventory tab (right-handed, left-handed…). The one picked names the hands with its `primary` / `off`. Empty: no choice, the hands are always `primary` / `off`. |

With a handedness system, the off-hand is the non-dominant hand:
```json
"hands": { "handedness": [
  { "name": "Right-handed", "primary": "Right hand", "off": "Left hand" },
  { "name": "Left-handed", "primary": "Left hand", "off": "Right hand" } ] }
```
Without one, the rules say which hand is the off-hand:
```json
"hands": { "primary": "Right hand", "off": "Off-hand (left)" }
```

### `creation` (`{ pools, newSkillCost, skillStep, reactionStep, negativeTraitGain, maxNegativeTraits, reactionCost, maxNegativeReactions, lockSecondary, exchanges }`)
Character creation: what a new (level 1) character starts with, and the exchanges allowed at creation only. Used by the **New character** window: a sheet that is switched off (your own, and an NPC's) shows **New character sheet** (instead of *Enable sheet*). It opens the sheet's editor on a blank character with the budget at the top (*Available: …* per pool) and **Exchange…**; an edit that goes over the budget is undone, and **Create character** only closes once everything fits. Non-earnable traits (`noEarn: true`) are not offered and are refused. The new character then replaces the sheet, switches it on and marks it made (`created`). The sheet itself is never checked against the budget afterwards (level-ups take it past it). **Lost requirements are refunded**: in the New character window, an edit that removes a prerequisite of a skill, trait, or ability automatically removes that dependent row (and anything that depended on it) and refunds its points. A race's rows stay. **Library-defined rule properties are locked during creation**: a trait's negative mark, its Stat increase / decrease blocks, and a skill's Roll bonus / penalty come from its library entry and can't be modified in the creation window. **Skills have − / + buttons** next to their level (or points with `skillCosts`). Left out (or no pools): no budget, and *New character sheet* just switches the sheet on. **LLM-Assist** (the wand at the top of the window) generates a draft sheet from the character card and optional prompt (not checked against the starting budget).

| Key | Default | Meaning |
|---|---|---|
| `pools` | `[]` | `[{ key, label, start, refundMax? }]`: what there is to spend. `key` is one of `attributes` (points above `attrBase`, over all attributes; lowering one gives its point back), `skills` (skill points), `traits` (positive traits; each negative one gives `negativeTraitGain` back), `abilities`, `reaction` (the reaction modifier, in steps of `reactionStep`; a negative one gives steps back). A kind of thing whose pool is left out can't be on a new character. `refundMax` (optional): maximum points refunded by spending a pool below 0. |
| `newSkillCost` | `1` | Skill points a new skill costs (it starts at `skillBase`). |
| `skillStep` | `1` | Skill levels above `skillBase` that 1 more skill point buys (part of a step costs a whole point). With `skillCosts`, the points typed on the sheet are used instead. |
| `reactionStep` | `1` | Reaction modifier per step (e.g. `1` or `10`). |
| `negativeTraitGain` | `0` | Trait points each negative trait gives back (`0`: negative traits are free and give nothing). |
| `maxNegativeTraits` | `null` | Maximum negative traits a new character can take (`null`: no limit). |
| `reactionCost` | `null` | `{ pool, cost, gain }`: reaction modifiers are paid from `pool` (another pool, e.g. `skills`) instead of the `reaction` pool, per modifier: a positive one (its groups add up above 0) costs `cost`, a negative one gives `gain` back. A race's modifiers are free. Left out: uses the `reaction` pool in steps of `reactionStep`. |
| `maxNegativeReactions` | `null` | Maximum negative reaction modifiers a new character can take (`null`: no limit). |
| `lockSecondary` | `false` | `true`: secondary stats can't be adjusted by hand in the New character window (they come from attributes only). |
| `exchanges` | `[]` | `[{ from, to, cost, gain }]`: `cost` of pool `from` becomes `gain` of pool `to`, as often as needed. The sheet's **Exchange…** button performs them by hand (stored on the sheet as `creationTrades`); nothing is exchanged automatically. Every pool must stay at 0 or more. No exchanges = no Exchange button. |

Example:

```json
"creation": {
  "pools": [
    { "key": "attributes", "label": "Attribute points", "start": 6 },
    { "key": "skills", "label": "Skill points", "start": 10 },
    { "key": "traits", "label": "Feats", "start": 1 },
    { "key": "abilities", "label": "Spells", "start": 2 }
  ],
  "newSkillCost": 1, "skillStep": 1, "lockSecondary": true,
  "negativeTraitGain": 1, "maxNegativeTraits": 2,
  "exchanges": [
    { "from": "traits", "to": "attributes", "cost": 1, "gain": 2 },
    { "from": "attributes", "to": "skills", "cost": 1, "gain": 2 }
  ]
}
```

Prerequisites (`requires` on library skills, traits and abilities) are separate: they are always checked when a skill, trait or ability is picked on a sheet, whatever the mode.

### `skillHint` (text) and `skillExample` (number)
What a skill level means on your scale, told to the LLM when it writes a sheet (e.g. `"training only, never the attribute; at most 99"`), and a typical trained level for its examples (`45`; empty: 12). The example sheets' skill levels are scaled to it.

### `itemPresets` (list of `{ name, category, qty, effect, hands, blocks }`)
Your rule set's **New item** buttons in the inventory. `name` is the button's label only: the new item has no name until the user types one, and an item without a name isn't used or sent anywhere. `category` (a label only, it changes nothing), `qty`, `effect` and `hands` (1 or 2) are copied onto the item. `blocks` are the item's blocks (see *Items* below). A block with an unknown `type` is dropped. Fields left out get the defaults listed there.

```json
"itemPresets": [
  { "name": "Melee weapon", "category": "weapon", "hands": 1, "blocks": [
    { "type": "attack", "label": "Swing", "use": "melee", "damage": "sw+0 cut" },
    { "type": "attack", "label": "Thrust", "use": "melee", "damage": "thr+0 imp" } ] },
  { "name": "Weapon", "category": "weapon", "blocks": [
    { "type": "attack", "roll": "fixed", "level": "floor((Str-10)/2)+Prof", "use": "melee", "damage": "1d8+[floor((Str-10)/2)]" } ] },
  { "name": "Two-handed weapon", "category": "weapon", "hands": 2, "blocks": [
    { "type": "attack", "label": "Swing", "use": "melee", "damage": "sw+2 cut" } ] },
  { "name": "Bow", "category": "weapon", "hands": 2, "blocks": [
    { "type": "attack", "use": "ranged", "range": 150, "damage": "thr+1 imp" } ] },
  { "name": "Shield", "category": "shield", "hands": 1, "blocks": [
    { "type": "defense", "kind": "block", "value": 1 },
    { "type": "modifier", "target": "dodge", "amount": 1, "when": "equipped" } ] },
  { "name": "Breastplate", "category": "armor", "blocks": [
    { "type": "defense", "kind": "armor", "value": 4, "slots": "torso" } ] }
]
```

### Items: blocks
Every item is made of blocks. Each block is optional and can be repeated. Item fields: `name`, `qty` (default 1; 0 = not carried), `weight`, `value`, `category` (label only), `equipped` (only with the rules' `equipFlag`: the item's carry state, true / false; without one it is not used, except that the paperdoll keeps it in step with what is worn), `hands` (weapons only, 1 or 2: how many hands it takes to hold; empty = 1; set per item in the inventory's *Hands* field, so a crossbow can be either), `effect` (the item's **notes**: text for the LLM; `{{macros}}` allowed), `effects` (the item's **Effects** field: rule effects, see *Effects*), `blocks`. Attack and ability blocks have their own `effects` too.

### After a fight
Combat Mode writes back what a fight used when it ends with **End & send summary**: health and resources left (stored on the sheet as `current`, `{ [health key or resource name]: value }`, only while below the max; above it too for a stat a trait's `overMax` names), ammo shot (the ammo item's quantity), item charges used, and the kind of ammo a weapon was last loaded with. The next fight starts from them. The Secondary stats section shows *After the last fight: Health 7/12 left ↺ · Fatigue 3/10 left ↺* with **Restore all** (rest): ↺ puts one back to full.

### Items: in use
An item is **in use** while it is carried (`qty` above 0), except: armor that goes in one of the rules' `armorSlots` is in use only while worn on the paperdoll, and with the rules' `equipFlag` an item switched off (in the pack) is not. In use, its **In use** modifiers (stored as `when: "equipped"`), its `defense` blocks and its item abilities count. There is no other "equipped" switch.

### Removing an item
The ✕ on an item card, the ✕ on an Inventory tab tile (shown on hover) and **Remove item** on an opened item all ask first, right under the item (*Remove Dagger from the inventory?* **Remove** / **Keep it**); never in a separate pop-up, so NPC Book's scene card stays open. Remove takes it off the sheet; when no other item of that name is left, it also leaves the hands and the armor slots. As with every edit, it is stored with the card's Save.

### Quantity
How many of an item a character carries belongs to the inventory, not to the item: there is no Qty field in the item editor (nor in the library). It is the **− n +** on the item's card line and on an opened item on the Inventory tab. 0 = not carried (it stays listed). Combat Mode's ammo comes from it, and a fight ended with *End & send summary* writes back what was shot.

### Ammo types
A weapon consumes an **ammo type**, not one item: a bow consumes `arrow`, a crossbow `bolt`, a sling `sling stone`. Any item can be ammo of a type: give it an **Ammo type** (`ammoType`, shown on items whose category says ammo, else under *+ Ammo type*). *Arrows* is an item of type `arrow`, and so is every copy of it you make (*Arrows of fire*, *Bodkin arrows*…): copy Arrows, rename it, and give it its own modifiers and effects. No weapon × ammo combinations to define.
- **What ammo does goes on the shot.** An ammo item's Modifier blocks (this item's attack / damage, or all attacks / damage) are added to the attack while the weapon is loaded with it, and its effects (and `{{macros}}` in its notes) go on that attack in Combat Mode. They never count for the one carrying it.
- **Loaded with.** Open a weapon that consumes a type (on the Inventory tab, or its card in the Sheet tab) and pick, in **Loaded with**, which carried item of that type it shoots (stored on the weapon as `loadedWith: { arrow: "Arrows of fire" }`, per character, not in the library). The list holds only carried items of that type (qty above 0); with none it is empty, and Combat Mode starts that weapon unloaded. The pick stays selected next time; when the picked item is gone, the first carried one is used.
- **In a fight** Combat Mode's Reload has a **Load with** list of the same items, preselected with the last one loaded. The ammo shot goes back to each item's qty, and the kind last loaded back to *Loaded with*, on *End & send summary* (Sheet API v2.2 `setLoadedWith`).

### The Inventory tab (Worn & held | Inventory)
A tab on the character's card in NPC Book's scene (the in-scene card, for NPCs and for you), separate from the outfit. It replaces the old Equipment tab:
- **Worn & held** (left): the paperdoll, one slot per hand (named by `hands`) and one per armor slot (`armorSlots`), and a handedness choice when the rules have one. Click a slot to pick what goes in it.
- **Inventory** (right): every item as a tile (its name, qty, category, whether it is held or worn, and its `equipFlag` state when the rules have one; ✕ removes it, after asking), with a **category filter**, a **sort** button (name → category → weight → value) and **+** (add an item from the items library, or create one from a preset). Click an item to open it **in place of the tiles** (no pop-up: NPC Book's scene card closes on a click outside it, which would lose what was edited): its info, its quantity (**− n +**), its `equipFlag` switch (when the rules have one), **Edit item** for the full item editor right there, **Remove item**, and **← Inventory** back to the tiles.

On a scene character (an NPC's chat instance) the inventory lives here: that character sheet has no Inventory section. The NPC's card (template) and your persona sheet keep their Inventory section. **Weapons and shields are held** (items with an attack block, and items with a block Defense block): every carried one can go in the primary hand; the off-hand takes one-handed ones only, and is empty while a two-handed item is held. One item can't be in both hands unless there are two of it (`qty` 2+). It is stored on the sheet as `held: { primary, off }` (item names) and `handedness`.

Only what is in hand can attack or parry in Combat Mode (with its `held.hands` rule): a dagger in the backpack can't be used until it is readied. A shield blocks only while it is held, usually in the off-hand. Other items are never held. Combat Mode reads `held` when a fight starts, and writes it back when the fight ends.

A character the LLM makes (Bestiary, new NPC) can say what it holds: a weapon or shield with `"held": "primary"` or `"held": "off"`, and `"hands": 2` for a two-handed one (`hands` on anything else is dropped).
```json
"equipment": [
  { "name": "Shortsword", "hands": 1, "held": "primary", "damage": "1d6+1", "damage_type": "cut" },
  { "name": "Dagger", "hands": 1, "held": "off", "damage": "1d4", "damage_type": "pierce" },
  { "name": "Shield", "category": "shield" }
]
```
→ Shortsword in the primary hand, dagger in the off-hand; the shield is carried but not held, so it doesn't block until it is taken up (`"held": "off"` on it instead of the dagger).

| Block `type` | Fields (default) |
|---|---|
| `attack` | On the sheet: **Name (optional)** · **Damage** · **Damage type** · **Reach** (melee) or **Range** (ranged) · **Hits**, then **Rolled against** and the attack's own **[+]** options: **Skill** (`skill`: a sheet skill, searched by name; nothing is guessed from the item's name), **Attribute** (`attr`: used when the wielder lacks the skill), **Effect** (`effects`: this attack only), **Notes** (`notes`: for the AI), **Modifier** (`mod`: added to this attack's roll), **Ability** (`ability`: a sheet ability whose effects go on this attack), **Uses / charges** (`charges: { max, left, recharge }`: one per use, stored on the item and carried past the fight; out of charges, the attack can't be used; [+] **Rechargeable** `recharge`: `after-combat` (every fight starts full) or `story` (a Recharge button, when the narrative allows it); off = used up for good), **Consumes** (`consumes: { from: item \| pool, item, pool, per }`: this attack only; it replaces the item's Consumes blocks for it). With neither Skill nor Attribute: the untrained level. An item made by the AI or added from the library gets its attacks' Skill filled in once. Other fields: `label`; `roll`: `skill` (default) or `fixed`; `level` (with `roll: "fixed"`); `damage` (grammar below; `[formula]` parts are worked out from the character); `dmgType`; `use`: `melee` (default) or `ranged`, set by how the attack was made; `range`: yards (melee: reach, default 1); `hits`: `roll` · `direct` · `auto`. Counts while the item is carried. Example *Sword of fire stabbing*: the item has no effect; attack *Swing* 1d6; attack *Thrust* 1d6 + Effect `burn` + Uses / charges 3. |
| `defense` | `kind`: `armor` (default) or `block`. For `armor`: `value` = armor points, `slots` = where it is worn, a comma list (`"torso, arms"`; empty or `all` = everywhere). For `block`: `value` = bonus added to the Block, `skill` = what it rolls with (as for `attack`). Counts only while the item is in use. |
| `modifier` | `amount`: a number; `target`: `item:attack`, `item:damage`, `item:both`, `item:armor`, `item:block` (this item only), `attack`, `damage`, `armor`, any `defenses` key (everything), `attr:<attribute key>`, `sec:<secondary key>`, `skill:<skill name>`; `when`: `equipped` (default; shown as **In use**, see *Items: in use*), `carried` or `always`. |
| `ability` | `name`: an abilities library entry (what it does lives there: its fields, plus `roll`: `fixed` or `skill`, and `level`, a number or formula used with `roll: "fixed"`). On the sheet: **Ability** (picked from the library), **Paid from** and **Cost**. The item adds only how it pays: `resource: "charges:<name>"` and `cost` pay each use from this item's `charges` block of that name (no Paid from: the ability's own cost). A name the library doesn't have does nothing. Counts while the item is in use. |
| `charges` | `name` (default `Charges`); `left` (empty = unlimited); `max`. |
| `consumes` | `from`: `type` (new blocks), `item` (older blocks without `from`) or `pool`; `ammo`: an ammo type (`arrow`, `bolt`…: see *Ammo types*); `item`: the name of one inventory item (a thrown weapon using itself up); `pool`: a resource name (FP, mana, HP…); `per`: amount used per attack (default 1). With `item`, an attack whose ammo has run out is not offered; with `type` it is always sent, unloaded when none of that type is carried. |

### Traits (positive and negative) and skills
A trait card shows **Name | Lore**, and under it the trait's **Description**. Open, a trait row has:
- **Name** and **Lore** (`lore`): flavor text ("Big brain | Your head is bigger!"). For people only, **never sent to the AI**.
- **Description** (`description`): what the trait does, in plain words ("Your max Stamina is +1 for every level."). It is what every trait listing shows: the sheet's cards, **+ Trait**, the library window and Progression's level-up lists. It is not sent to the AI.
- **Story note** (`effect`): sent to the AI with the trait. It is never shown in a listing. Give a trait a Story note when it matters outside combat or changes how the AI plays the character/world.

Then optional blocks added with the buttons under it:
- **+ Set as negative**: the trait is negative. Without it the trait is positive (stored as `kind: "negative"` / empty).
- **+ Effect**: one effect (any number of Effect blocks; stored together in `effects`, separated by `;`).
- **+ Stat increase** / **+ Stat decrease**: one stat and an amount (any number of each; stored together in `stats`, e.g. `Str +3; Health -1`). Written by hand, an amount can grow with the level: `Health +1 per Level` is +1 Health for each level of the character. A set value (`Initiative = 99`) replaces the stat after every other change.

- **+ Lore** (skills, abilities and items; a trait has its own Lore field): flavor text, how it looks and feels (`lore`). For people only: **never sent to the AI** and never read by Combat Mode. It shows in italics under the name in **+ Ability / + Skill / + Item**, in the library window, and in Progression's level-up lists. On the sheet, the **Lore** button toggles showing a closed row's lore instead of its effects summary.
- **Abilities live in the abilities library.** Every ability a trait, a race or an item gives is an entry there, named by the trait's `grants`, the race's `abilities` and the item's Ability block. Only a **spell** (a kind in the rules' `spellKinds`) that is not **Not learnable** can be picked; every other ability comes only from a trait, a race or an item. **+ Not learnable** (ability editor): `noEarn: true` on an ability prevents it from being picked directly (Sheet API `getRequirements` gives `earnable: false`).
- **+ Non-earnable**: a level-up can never give it (`noEarn: true`; Sheet API `canAcquire` refuses it). It can still be added to a sheet by hand, by a race, or by the AI (e.g. creature natures like `Undead`, `Construct`, `Summoned`).
- **Hidden** (`hidden: true`, set in the rules' library data): a trait whose mechanics are hidden from the player. On a sheet and in **+ Trait** it shows only its name, description and requirements; it has no story note. Its effects and stat changes are hidden (*Its workings are hidden.*). Its macros go to Combat Mode marked `hidden`, so a fight never logs them or tells the AI. The library window still shows everything.
- **Requirements** (traits, skills and abilities, on the sheet and in the library editors): **+ Required skill** (a skill, and the lowest level; empty = any level), **+ Required attribute** (an attribute or secondary stat, and the lowest value), **+ Required ability**, **+ Required trait** (skills offer attribute, trait and skill). Any number of each; all must be met. Stored as `requires`, one condition per `;`: e.g. `Str >= 12; skill: Climbing >= 40`. **+ Either / or** is a group of alternatives separated by `|`: e.g. `skill: Bows >= 60 | skill: Crossbows >= 60`. Additional conditions written by hand (`Level >= 3`, `not trait: Undead`, `race: Human`, `not race: Orc`, `card: gender = female`, `3 of: a | b | c | d`, `no gain: Health`, `no effect: heal`) are kept and evaluated. Requirements read the **final** computed values (including race/trait modifiers and set values), and `Level` is the character's level.
- **+ Trait / + Ability / + Skill list everything earnable**: available entries come first, then entries the sheet already has, then entries whose requirements aren't met yet (faded, showing what is missing). Non-earnable traits (`noEarn: true`) aren't listed in **+ Trait** (unless already on the sheet).

- **Penalties** (`penalties`, e.g. `Athletics x0.5; Stealth x0.5`): negative modifiers items give those stats are multiplied by that factor (rounded toward 0); multiple entries multiply. Bonuses are untouched.

- **Additional trait JSON fields** (written in the library JSON):
  - `stats` also takes a **set value**, e.g. `Int = 1`: sets that attribute or secondary stat to that exact number after all other modifiers. If two traits set the same stat, the lower value wins.
  - `cost` (number, default `1`): how much of the creation `traits` pool it costs. Negative traits cost nothing.
  - `pools` (e.g. `"Abilities +2"`): added to that creation pool's start while the trait is on the sheet (pool key or label).
  - `grants` (array of ability names from the abilities library): abilities granted by the trait. Shown on the Abilities tab with a lock, cost nothing at creation, and removed when the trait is removed. A granted ability with its own `requires` is active only while those requirements are met.
  - `countsAs` (array of trait names): counts as those traits for `requires` checks.
  - `locksTraits` (`true`): while on the sheet, no other traits can be taken (race traits unaffected).
  - `creationOnly` (`true`): only selectable at character creation; refused by level-ups (`canAcquire`).
  - `overMax` (stat name, e.g. `"Health"`): that stat's current value may stay above its maximum across fights.
  - `forbids` (`"armor"`, or `"armor: Head, Feet"`): forbids wearing armor altogether or in specific paperdoll slots.
- A **reaction modifier** may also have `stats` (e.g. `"Persuasion -10; Deception -10"`): applied like a trait's `stats`.
- Positive traits have a green outline and negative traits a red outline. A trait, skill, or ability with a `color` (`#rrggbb`) uses that outline color instead.

A skill row has the same notes, **Effect** and **Stat increase / decrease** blocks (no Set as negative, no Non-earnable). A skill's stat blocks and effects count for the whole character, like a trait's.
- **Stat blocks** are always-on stat changes: an attribute or a secondary stat, a defense key (`Dodge`, `Parry`, `Block`, `AC`, etc.), or a skill on the sheet. They count everywhere, like an item's Modifier block.
- **Effects** (with Combat Mode) are what the trait does in a fight: any effect defined in Combat Mode's effects library.
- The LLM writes traits as `["Name", "note"]` or `{"name", "kind", "stats", "effect"}`.

### Effects (what a row does by rule)
Traits, items, item attack and ability blocks, and abilities each have an optional **Effects** field (`effects`): effect names with their arguments, one per line or separated by `;`: `name arg1 arg2` or `name: one argument with spaces`. A `{{name arg}}` in a row's **notes** (`effect`) counts the same.

**A damage type written as its type word** (e.g. `resist poison`) is treated the same as its effect name (`resist damage-poison`).

**With Combat Mode installed, effects are picked, not typed.** Every effect is defined once in Combat Mode's **Effects library** (Extensions → TTRPG Rules → Libraries → Combat Mode → Effects library). The Effects field is then a list of chips with a search box over that library: pick `haste`, or pick `resist` and type its value (`resist cold`), then Enter. A name the library doesn't have is refused, and one already on a sheet that the library has lost is shown crossed out (it does nothing). Effects the LLM gives a new character are kept only when the library has them. **Without Combat Mode** the field is free text.

**Only these two places count. A name never does anything**: an item called "Sword of Attack" gives no extra attack and a "Longsword of Fire" does no fire damage, unless its Effects say so. **Effects are optional**: a row can have none and only notes, which the LLM reads (a *Wish* spell: no effects, notes "The caster summons a genie who grants one wish."). Plain words in notes are never keywords for Combat Mode; only effects are.

Where an effect is written decides what it applies to (Combat Mode): on a **trait** or an **item**, the character as a whole (and that item's attacks); on an **ability** or an item's **attack block**, only that ability or attack.
```json
"traits": [{ "name": "Snow-born", "effects": "immunity cold" }],
"equipment": [{ "name": "Longsword", "effects": "", "blocks": [{ "type": "attack", "label": "Swing", "damage": "sw+1 cut", "effects": "fire-damage 1d6" }] }],
"abilities": [{ "name": "Fireball", "effects": "fire; area 5" }, { "name": "Wish", "effect": "The caster summons a genie who grants one wish." }]
```
→ Immune to cold; the longsword's swing does +1d6 fire (keyword `fire-damage`); Fireball has the keyword `fire` and a 5 yd area; Wish does nothing by rule and is narrated.

## Items, abilities, traits, skills, reaction modifiers and races libraries
Items, abilities, traits, skills, reaction modifiers and races you define once and add to any sheet (Extensions → TTRPG Rules → Libraries → Character Sheet). Each library opens in the same window as Combat Mode's effects library: search, **New**, **Import**, **Export**, **Restore defaults**, and a row per entry with **Edit**, **Export** and **Delete**.
- **Edit** (and **New**) opens the sheet's own editor (Inventory, Abilities, Traits or Skills) on that one entry, so a library item has blocks exactly like one on a sheet. Renaming an entry replaces it under the new name. **Import / Export** read and write JSON: `{ "format": "npcbook-sheet-items", "version": 1, "items": [ … ] }` (abilities: `npcbook-sheet-abilities`, `abilities`; traits: `npcbook-sheet-traits`, `traits`; skills: `npcbook-sheet-skills`, `skills`; reaction modifiers: `npcbook-sheet-reactions`, `reactions`; races: `npcbook-sheet-races`, `races`); a bare list, or a sheet with `equipment` / `abilities`, imports too.
- On a sheet, each section has **+ Create skill** / **+ Create trait** / **+ Create ability** / **+ Create reaction modifier** (a new row, made on the sheet) and, under it at the bottom, **+ Skill** / **+ Trait** / **+ Ability** / **+ Reaction modifier** (search the library and add a copy). A reaction modifier is a name, notes (sent to the AI) and its groups (`who` and the modifier). The Inventory section: **Create item:** (Blank, Melee weapon, Ranged weapon…, and the rules' presets), then **+ Item** (from the library). The Inventory tab's **+** opens **Create new item** (it expands to the same presets) and, under it, **+ Add item (from library)**. The bookmark button on a sheet row saves it to its library.
- **New characters from the LLM**: the LLM is told the library names. Each item it writes is matched to the items library by name: a library name matches when all of its words are in the LLM's name (whole words, plurals ignored, "short sword" = "shortsword"), and the longest match wins. "Shortsword +1 of the north" uses your *Shortsword* (not *Sword*): its blocks and numbers, with the LLM's name, qty and effects. Abilities and traits match their libraries the same way and keep the library's name (a library trait brings its kind, stats and effects; the LLM's note is kept when the library's has none; a library skill brings its attribute, difficulty, notes, stats and effects, and keeps the LLM's level). An item that matches nothing is built from what the LLM wrote and, when **Add new items the AI makes** is on, added to the items library (marked AI), like a new NPC to NPC Book's library.

### Races
A race is what a character is born with: `{ name, playable, size, noArms, effect, stats, effects, traits, skills, abilities, reactions }`. Its editor (**New** / **Edit** in the races library) has the name, **Playable**, notes, stat changes (`"Str +2; Health +2"`, as a trait's) and effects (Combat Mode effects, `"resist poison"`), then the race's traits, skills, abilities and reaction modifiers, edited like a sheet's (with **+ Trait / Skill / Ability / Reaction modifier from library**). A trait, skill, ability or reaction modifier matching its library entry is stored by name; one customized in the race is stored whole. Every ability a race brings is an abilities library entry; a creature build (Combat Mode) may replace one with `{ name, replaces }`.
- `size` (number, default `1`): tile footprint on a 2D tactical grid (`1` = 1×1, `2` = 2×2, `3` = 3×3). Stored on `sheet.size` and forwarded to Combat Mode; unused in 1D combat.
- `noArms` (`true` / `false`, default `false`): a character of that race has no unarmed attacks (beasts use their natural abilities).
- **Picked in the New character window only.** Your own character is offered `playable: true` races; an NPC is offered every race (non-playable races appear under *Creatures (not playable)*). Changing the pick swaps the old race's rows for the new one's. With no budget in the rules, the sheet gets the first race. The race can't be changed after creation (except via `applyChanges`).
- **On the sheet**, the race's notes, stats and effects are a trait named after the race, and the race's traits, skills, abilities and reaction modifiers are rows marked with the race (`race: "Elf"`). They are free at creation (no trait, ability or reaction point; no skill acquisition cost; negative race traits give nothing back and do not count toward `maxNegativeTraits`) and locked. A race's skill starts at the rules' `skillBase`, or at its own level when given (`{ "name": "Arcana", "level": 50 }`; a skill the character already has at a higher level keeps it), and can be raised, never lowered below it.
- **The AI**: a new NPC's sheet gets the race its `"race"` names, else the new card's Identity race, matched to the races library like other names ("dire wolf" → *Wolf*). No match: no race.
- **NPC Book**: while a sheet is on, the card's Identity *race* is the sheet's race and read-only (NPC Book's `lockedTraits`, API 20). With the sheet off, race is free text again.
- The XML starts with `<race>` when the sheet has one.
- **Transformations** (Combat Mode): a spell that turns a character into a race gets the sheet as that race from the Sheet API's `formCharacter`: same attributes and skills, the race's traits, skills, abilities and stats, and none of the character's own traits, abilities or equipment. With `{ keepOwn: true }` (a condition's `keepOwn`) it keeps everything of its own and only changes the race.
- **Creatures of a race**: the Sheet API's `raceSheet(race)` gives a new sheet of that race, made and enabled: base attributes and the race's traits, skills, abilities and stats. `extId` names the key a card keeps it under.
- **Creature builds** (Combat Mode Bestiary): a race is a template, a creature is a race plus a build. The Sheet API's `creatureSheet(build)` creates a sheet from `{ race, level, size, attrs, sec, skills, traits, abilities, reactions, items, held }`: the race's sheet, then the level, allocated attribute scores (race stat changes stack on top), secondary stat steps (`sec`), skills (`{ name: level }`), library entries by name or full row (an item may be `{ name, qty }`), and held items. Armor is worn automatically, weapons roll their skill. A row with the same name as one of the race's rows replaces it and stays locked. A bare `{ race }` is equivalent to `raceSheet`.

### Items: [+] Effects and Story notes
An item's own **Effects** (on every attack of it and on whoever carries it) and **Story notes** are **[+]** options too: shown only when added or filled in. An item's effect is not an attack's effect: put an effect that only one attack has on that attack.

### Libraries belong to the rules template
**Each rules template has its own items, abilities, traits, skills, reaction modifiers and races libraries.** Picking another template switches to its libraries: its default entries and the ones you made while it was in use. Your own entries stay with the template they were made under.

A template brings its default entries in its rules, under `library`:
```json
"library": { "items": [ … ], "abilities": [ … ], "traits": [ … ], "skills": [ … ], "reactions": [ … ], "races": [ … ] }
```
Each entry has the shape of a sheet row. Default entries are populated into that template's libraries once (a deleted entry stays deleted). **Restore defaults** replaces the whole library with the template's `library` defaults (deleting custom edits and additions after a confirmation countdown; export first to keep a copy). A duplicated template copies its `library` with it, so a custom template (e.g. D&D 5e, GURPS, sci-fi) carries its own skills, spells, races, and gear.

### `sheetXml` (`{ stats, level, cost }`)
- `stats`: lines of `{ tag, of }`. `tag` is the XML name the LLM sees and must be key-like. `of` is an attribute key, a secondary key or `lift`. Secondary stats you don't list go on one extra line. If there are no lines and no secondary stats, no `<stats>` block is sent.
- `level`: renames the `level="…"` attribute on skills and abilities. Default `level`.
- `cost`: renames an ability's `cost="…"` attribute. Default `cost`.

---

## What is fixed in the code (not configurable)

- **Skill levels** are typed in, unless the rules have a `skillCosts` table (see above). Without one, a skill's *Attr* dropdown is a label only.
- **What counts as a weapon:** an item with an `attack` block. The category changes nothing.
- **An item's level** (attack or block): with `roll: "fixed"`, the block's `level`. Otherwise the block's `skill` if it is an attribute or secondary key; else the first skill on the sheet that matches, in this order: the block's `skill`; a skill named exactly like the item; `categorySkills` for its category; a skill named like a word of its category; a skill named like a word of its name ("Kite Shield" → "Shield"). With no match it uses `unskilled`.
- **Damage grammar** (attack block `damage` and ability `damage`):
  - `thr` / `thrust` / `sw` / `swing` / `NdM`, then optional `±N` terms and extra dice of other sizes, then one type word: `sw+1 cut`, `thr-1 cr`, `2d+1 pi+`, `1d8+2d6+3 fire`. A subtracted dice term (`-1d6`) is ignored.
  - A plain number is flat damage: `5`, `3 fire`.
  - An armor divisor in brackets after the type, `2d cut (2)` or `1d pi (0.5)`, is sent with the damage as `div` (Combat Mode uses it when `armorDivisors` is on).
  - The type word is any lower-case letters, `+` or `-` (`pi++`, `pi-`). Only the first type word is read.
- **Abilities**: these fields are set on the sheet, not in the rules.
  - `use` (Delivery) is ranged or melee.
  - `hits` is roll (the target can defend), direct (rolled, no defense) or auto (always: no roll, defense or resistance).
  - `dmgType` (Damage type) is the type of its `damage`.
  - `aim` is enemy, ally, self or any.
  - `kind` is one of the rules' `abilityKinds`.
  - On the sheet an ability is **Name | Kind | Cast time | Level**, then [+] **Effect** (any number) and only the blocks it needs, each added with **[+]**: **Cost** (`cost`, `resource`) · **Vs roll** (`defendWith`) · **Success roll** (`skill`) · **Target** (`aim`) · **Delivery** (`use`; Range only when ranged, melee reach is 1) · **Resisted by** (`resist`) · **Hit type** (`hits`, roll unless set) · **DC** (`dc`) · **On save** (`save`) · **Story note** (`effect`). **What an ability does comes only from its effects** (`effects`, Combat Mode's effects library): each effect brings the inputs it declares (`ui.fields`), the blocks it uses (`ui.uses`: `heal` brings Success roll and Target) and, when the ability has no Target yet, its aim (`ui.aim`, else enemy). Damage is the effect `damage <dice> <type>` (type: a damage-type effect such as `damage-cold`), any number per attack or ability; each is checked against immunity on its own. An ability with no effects is still rolled; the narration or the user decides what it does. Example *Wish*: Name Wish · Kind spell · Cast time 1 · Success roll Int · DC 25 · Story note "summons a genie who does what the caster asks".
  - The other fields are `name`, `kind`, `skill`, `damage` (dice the AI gave, sent as the ability's damage entry), `range`, `effect`, `resist` (an attribute or secondary key), `dc`, `save` (none or half), `castTime`, `defendWith` (with hits roll: which defenses work), `cost` and `resource`.
  - The ability's level: a *skill* field that is an attribute or secondary key gives that value; one that names a skill on the sheet gives its level; one that names anything else gives `unskilled`. Only an empty *skill* field tries a skill named like the ability first, then `unskilled`.
- **Macros** in trait, item or ability text: `{{name}}`, `{{name arg}}`, `{{name arg1 arg2}}`, `{{name:arg}}`, `{{name=arg}}` or `{{name a, b}}`. Searched: a trait's name and effect; an item's name and effect; an ability's (or ability block's) name, kind and effect. A macro is sent with `from` = the trait, item or ability it was written on, so its attack fields apply to that attack or ability. What they do comes from `macros` (above) and Combat Mode's rules pack; only `{{extra-turn}}` / `{{extra-turn:N}}` is built in.

---

## What other extensions receive

The sheet registers with Roll Dice. For each enabled sheet it sends:
`{ key, name, rollables, combat, dr, hp (health role), fp (stamina role), move, speed (speed role), ac, attrs (every attribute, every secondary stat and lift, under their keys), resources, macros ([{ name, arg, args, from, row }]: every Effects entry and notes `{{macro}}`; `from` = the trait, item, ability or attack it is written on, as sent in `combat` (an attack block: "Longsword Swing"; an item's ability: "Fireball (Oak wand)"); `row` = `trait` · `item` · `ability` · `attack`), armor ([{ name, dr, covers }]: each armor `defense` block of an equipped item, with its `slots`), held ({ primary, off }: the Equipment tab's items), hands ({ primary, off }: what the hands are called), holdable ([{ name, hands }]: every carried item and the hands it takes), worn ({ [slot key]: item name }: the paperdoll's armor), slots ([{ key, label }]: the rules' `armorSlots`), stowed ([item names]: what the rules' `equipFlag` has put away and isn't in hand; [] without an `equipFlag`), posture (the character's live posture in NPC Book's scene: Standing, Lying down…) }`. Each `combat` entry from an item has its `item`; defenses have their key (`def`: the rules' `defenses[].key`) and unarmed attacks `unarmed: true`.

**`window.NPCBookSheet`** (after the event `npcbooksheet:ready`): what other extensions may read and change on a scene character's sheet. `key` is `'user'` or an NPC Book instance id (as in the entries above).
- `getHeld(key)` → `{ primary, off, twoHanded, labels: { primary, off }, items: [{ name, hands }] }`, or null.
- `getWorn(key)` → `{ slots: [{ key, label }], worn: { [slot key]: item name } }`, or null. `setWorn(key, slot, item)` puts an armor item on (`''` takes it off), as on the paperdoll, and stores it. Returns the new `worn`, or null. (API 2)
- `setHeld(key, { primary, off })` puts items in hands (names; `''` = empty; left out = unchanged), with the same checks as the tab, and stores it. Returns the new `held`, or null.
```js
window.NPCBookSheet.setHeld('user', { primary: 'Dagger' });
```

**API version 2** (`apiVersion: 2`, for a progression / level-up extension). Writes go to this chat's copy (an NPC's instance; your chat copy, made from the persona's sheet on the first write), so a swipe or a deleted message rolls them back. Library cards are never changed. Your persona sheet editor shows and saves the chat copy while the chat has one.
- `getSheet(key)` → a normalized copy of the sheet (`attrs`, `sec`, `traits`, `skills`, `abilities`, `equipment`, `hpRolls`…), or null when there is none or it is off.
- `getComputed(key)` → `compute(sheet)`: `level` (the character's level, v2.5), `attrs`, `values` (secondary stats), `bases`, `skills` (`level`, `points`, `diff`, `fromPoints`), `abilities`, `lift`, `defenses` (self and passive: `{ key, label, from, value }`), `ac`, `move`, `resources`…, or null.
- `getRules()` → `{ templateId, attributes: [{ key, label }], secondary: [{ key, label, step, roll }], skillAttrs, skillsUsePoints, skillDifficulties, skillCosts, skillCostEach, resourceNames, hpRoll, attrBase, abilityKinds, spellKinds, levels }` of the rules template in use (`levels`: `{ start }` or null, v2.5; `spellKinds`: the ability kinds that are spells, [] = no split).
- `skillLevelFor(diff, points)` / `skillPointsFor(diff, level)`: the cost table both ways (levels relative to the attribute).
- `getLibrary(kind)` → copies of the template's library: `'skills'` · `'traits'` · `'abilities'` · `'items'`.
- `canAcquire(key, kind, entryOrName, vars?, { patch }?)` → `{ allowed, reason? }`: the entry's requirements (its Required skill / attribute / trait / ability blocks) against the sheet. No requirements: allowed. A trait or ability the character has already is refused (skills can be raised), and so is a **non-earnable** trait. `patch` (v2.7, an `applyChanges` patch): checked as if it were applied (a level-up's picks so far). `card:` requirements read that character's NPC Book card.
- `getRequirements(kind, entryOrName)` → `{ name, requires: [{ type: 'attr', key, min } | { type: 'skill', name, min } | { type: 'trait' | 'ability', name } | { type: 'other', text }], earnable }`, or null: the entry's requirements as blocks (to show them), and whether a level-up may give it (`earnable`: false for a non-earnable trait, and for an ability that is not a spell when the rules have `spellKinds`). (1.12) `vars` adds formula names, e.g. `{ Level: 3 }`.
  Requires, one condition per `;`: a formula (`Int >= 12`, `Str + Int > 10`, `Level >= 3`), `skill: Lore` / `skill: Lore >= 30` (computed level), `trait: Mage`, `ability: Firebolt`, `item: Spellbook`, `not trait: Undead`, `3 of: a | b | c`. `no gain: Health`: no trait row (including the race's own row) or ability row has stats that add to it (`Health +3`, `Health +1 per Level`; a set value `Health = 1` is no gain); the stat by name, ignoring case and spaces. `no effect: heal`: no trait or ability row has that Combat effect (the first word of each part of its effects: `regeneration 2` is `regeneration`). `race: Human` / `not race: Orc`: the sheet's race is (is not) that one. `card: <field> = <value>` (also `!=`, and `not card: …`): a field of the character's NPC Book card: its traits (`gender`, `age`…) and `sexual experience`, `sexuality`, `pronouns`, `height`; field names ignore case, spaces and dashes, values match whole words ignoring case. A card field that isn't there (no NPC Book, or the field is empty/missing) is not met. `vars.card` (an object of those fields) supplies them; the sheet fills it from NPC Book for the character being changed. `Level` is the sheet's level unless `vars` gives another (a level-up checks the next one). `no other: <clause>` (`no other: Level == 10`): met only when no other library trait whose requirements have that clause can be taken now (with the same `vars`); traits that ask a `no other:` themselves don't count.
- `applyChanges(key, patch)` → `{ ok, sheet, computed }` or `{ ok: false, error }`. One save; nothing is stored when any part fails. `patch`:
  - `attrs: { Str: 1 }` with `mode: 'delta'` (default) or `'set'`; `sec: { Health: 2 }` (steps) with `secMode: 'delta'` / `'set'`
  - `skills: [{ name, attr?, diff?, levelDelta?, pointsDelta?, setLevel?, setPoints? }]`: a skill not on the sheet is added (from the skills library when it has it). With a cost table, `levelDelta` / `setLevel` buy the fewest points for that level; without one, `pointsDelta` is an error.
  - `traits` / `abilities` / `items`: `{ add: [name | row], remove: [name] }`. Names come from the library (an unknown name is an error); one it has already is kept once (an item adds to its quantity).
  - `hpRolls: [n…]`: rolled HP dice to append (rules `hpRoll`).
  - `level: n` (v2.5): sets the character's level (0 or more). Progression sends it on a level-up.
  - `reset: true` (applied first): a respec. Every spec goes: the sheet is a fresh one at the first level, attributes at their base, no secondary stat changes, skills, traits, abilities or reactions, only its race's rows. Its race, items (carried, held, worn), notes and handedness stay; health is full. Progression uses it for a respec (its `respecs`).
  - `race: name`: the sheet becomes that race (a race of the races library); an unknown race is refused. A race change for good: the old race's traits (its own row, its positives and negatives) and abilities (natural attacks) go and the new race's come, while the old race's skills stay as the character's own, at their level; the character's own traits, abilities, attributes and items stay. Combat Mode uses it for a permanent transformation, Progression for a milestone race change. Combat Mode's `formCharacter(key, race, { keepOwn: true })` gives the same.
- `setAttr(key, attr, value)`, `setSkill(key, change)`, `addTrait(key, nameOrRow)`, `addAbility(key, nameOrRow)`: one-change shortcuts for `applyChanges`.
- `openCreator(kind)` → `Promise<entry | null>`: the sheet's own editor for a new library entry; resolves with the saved entry, or null when cancelled (or in Playmode).
- `playmode()` (v2.6) → `true` while Playmode is on (and Progression): nothing new is made by hand, so hide your own "create new" buttons.
- Event **`npcbooksheet:changed`** on `document`, `detail: { key, scope, source }`: after every API write (`source: 'api'`) and every save in NPC Book's sheet editors (`'ui'`; `key` is `'user'`, the NPC's id, or a card id with `scope: 'template'`).
```js
const S = window.NPCBookSheet;
if (S?.apiVersion >= 2 && S.canAcquire('user', 'abilities', 'Fireball', { Level: 3 }).allowed)
    S.applyChanges('user', { attrs: { Int: 1 }, skills: [{ name: 'Arcana', levelDelta: 5 }], abilities: { add: ['Fireball'] } });
```
Combat Mode finds attributes by these **keys**. For Combat's free-form checks and resistance rolls (strength, agility, will…), the Roll Dice game system pack has to name your keys under `stats`. See RollDice/RULES.md.

---

## Complete example

Here is a small config:

```json
{
  "name": "Example Rules",
  "attributes": [ { "key": "Str", "label": "Strength" }, { "key": "Agi", "label": "Agility" } ],
  "attrBase": 10,
  "secondary": [
    { "key": "Health", "label": "Health", "base": "Str", "step": 1 },
    { "key": "Stamina", "label": "Stamina", "base": "Str", "step": 1 },
    { "key": "Speed", "label": "Speed", "base": "(Agi + Str) / 4", "step": 0.25 },
    { "key": "Move", "label": "Move", "base": "floor(Speed)", "step": 1 }
  ],
  "roles": { "damage": "Str", "defaultAttr": "Agi", "health": "Health", "stamina": "Stamina", "speed": "Speed", "move": "Move" },
  "basicLift": "Str * 2", "liftUnit": "kg",
  "damageTable": [ { "at": 1, "thrust": "1d-2", "swing": "1d-1" }, { "at": 12, "thrust": "1d", "swing": "1d+2" } ],
  "encumbrance": [ { "name": "Light", "load": 2, "move": 1, "defense": 0 }, { "name": "Heavy", "load": 5, "move": 0.5, "defense": -2 } ],
  "defenses": [ { "key": "dodge", "label": "Dodge", "formula": "floor(Speed) + 3", "encumbered": true }, { "key": "parry", "label": "Parry", "from": "weapon", "formula": "floor(skill / 2) + 3" }, { "key": "block", "label": "Block", "from": "shield", "formula": "floor(skill / 2) + 3" } ],
  "unskilled": "Agi - 4",
  "unarmedAttacks": [ { "name": "Punch", "levelMod": 0, "damage": "thr-1 blunt" } ],
  "woundMultipliers": { "blunt": 1, "edge": 1.5 }, "defaultDamageType": "blunt",
  "sheetXml": { "stats": [ [ { "tag": "STR", "of": "Str" }, { "tag": "AGI", "of": "Agi" } ] ] }
}
```

## Buttons

All rules templates live in their own settings panel: **Extensions → TTRPG Rules**. It has two tabs. **Rules**: a collapsible section for each loaded TTRPG extension (Roll Dice, Character Sheet, Combat Mode, Progression) with its rules templates; an extension that isn't loaded has none. **Libraries**: every extension's libraries (Character Sheet: items, abilities, traits, skills, reaction modifiers, races; Combat Mode: effects), and **Reset all to default**, which puts every library back to the defaults of its rules template in use after one warning. The block in each Rules section works the same:

- **Dropdown**: your templates and the built-in ones. Picking one puts it in use at once.
- **New** / **Duplicate** / **Rename** / **Delete** (the icons next to it): New and Duplicate ask for a name and make the new template the one in use. The name is never read from the JSON. Built-in templates can't be renamed, deleted or edited: use **Duplicate to edit**.
- **The box**: the rules of the picked template. Formula syntax problems are listed under it.
- **Every key** (under the box, in Roll Dice and Combat Mode): the template as it is used, with every key its base or the defaults fill in. Read-only; it follows what you type.
- **Save** (bottom right) writes the box back into the picked template and puts it in use. **Revert** throws your changes away. Switching to another template with unsaved changes asks first.
- **Import** makes a new template from a `.json` file (named after the file). **Export** downloads the box as `.json`.

Built-in templates (including **None (no rules)**, `{}`) are read-only; duplicate one or click **New** to author a custom ruleset.

### `skillBase` (formula, default `""`)
The level a newly learned skill starts at (e.g. `"5"` or `"ATTR"`). `ATTR` is the value of the skill's attribute; attribute keys can also be named directly. Used when a skill is added to a sheet (library, + Skill, a level-up, or the LLM learning one) and the skill has no level yet. Empty, or rules with a `skillCosts` table: no baseline (typed in / set by points).

### `skillRollBonus` (formula, default `""`)
What a skill's attribute adds to that skill's **rolls** (e.g. `"floor((ATTR - 10) / 2)"`). `ATTR` is the value of the skill's attribute. It never changes the skill's stored level (requirements and level-ups use the level). The resulting roll number is what Roll Dice and Combat Mode roll against, and what abilities rolled with the skill use. Empty: the attribute adds nothing.

### `attrReaction` (formula, default `""`)
The reaction modifier (from `everyone`) each attribute gives by itself (e.g. `"-10 * max(0, 3 - ATTR)"`). `ATTR` is that attribute's value; evaluated for every attribute and non-zero results add up. Shown at the top of the sheet's Reaction modifiers section and sent first in `<reaction_modifiers>`. Empty: none.


## Overview tab (scene cards)
The scene cards (your own and each NPC's in the scene bar) open on **Overview** (the house icon, before State). Without a sheet it holds only **New character sheet**; a sheet that was made and is off shows the **Enable sheet** switch. A sheet that is on shows its **level** (rules with `levels`; it can be set here by hand), its **race** (no longer repeated on the State tab) and then the sections other extensions add: NPC Book - Progression's experience and advancement. A new character made here, and the Enable switch, are stored at once; a level-up made from the Overview reaches the card's other tabs, so the card's Save keeps it.
