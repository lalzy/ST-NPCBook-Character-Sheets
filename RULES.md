# Rules config (NPC Book - Character Sheet)

Go to **Extensions → NPC Book - Character Sheet → Rules templates**, click **New** (it starts with every key, empty), fill in the JSON in the box and click **Save**.

This file describes exactly what the code reads. Everything else is ignored.

---

## How saving works

1. The box must hold valid JSON. If it doesn't, nothing is saved and you get the parser error.
2. The object is stored **as you wrote it**, then normalized each time it is used (`src/rules/ruleset.js → normalizeRules`):
   - **Unknown keys are dropped without a warning.** That includes keys from older examples that the code never reads: `attrCost`, a secondary stat's `cost`, and `sheetXml.relative`. `armorCategories` and `gearBonuses` are not used for items: armor and bonuses are set in each item's blocks (see *Items*).
   - Entries that break a rule below (for example a key with a space in it) are dropped one by one, also without a warning.
3. After saving, these formulas are checked for **syntax only**: every `secondary[].base`, `basicLift`, `dodge`, `parry`, `block`, `armorClass` and `unskilled`. The check doesn't look at names, so a typo like `Stregth` passes the check and only fails when the sheet is computed. These formulas are **not checked at all**: `unarmedLevel`, `resources[].max`, and an ability's `dc`.
4. A formula that fails at run time (unknown name, bad syntax, division by zero) gives **0** for a secondary stat's base. For `resources[].max` and `[bracket]` formulas in item text it gives **0**. For every other formula it gives **"not set"**: the sheet shows "—" and that feature switches off.

Only the active template's name (an internal id made from it) is kept in the settings. **Built-in templates are never stored**: *Core rules* (the default) and *None* (no rules) are read from the extension's code. Make your own template from one of them or import one. A template id that no longer exists (such as the removed *Generic (default)*) falls back to *Core rules*. Your own templates are stored, and the active one is read by its id. Picking another template loads it into the sheet at once.

Every key is optional. With no rules at all the sheet still works as a plain record: it stores what you type and rolls against any number.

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
`basicLift` can use attributes and secondary stats. Its result is available as **`lift`** to `dodge`, `armorClass`, `unskilled`, `unarmedLevel`, `resources` and ability `dc` formulas. `liftUnit` is printed after the lift and after every item weight on the sheet, and after item weights in the XML (the lift in the XML `<stats>` has no unit).

### `damageTable` (list of `{ at, thrust, swing }`)
A row needs a numeric `at` (the old name `st` is also read) and at least one of `thrust` / `swing`. Rows are sorted by `at`. The sheet uses the row with the highest `at` that is at or below the `roles.damage` attribute. **A value below the lowest row uses the lowest row.**
Dice text is `NdM±K`. A bare `d` means d6, so `1d-2` is 1d6−2. Negative adds are allowed.

### `encumbrance` (list of `{ name, load, move, dodge }`)
`name` and a numeric `load` are required. `move` defaults to 1 and `dodge` to 0. Rows are sorted by `load`.

- Carried weight is the sum of `weight × qty` over **all** equipment.
- The level is the first row where carried ≤ `load × lift`.
- Above the last row the character is **Overloaded**: Move becomes 0, and Dodge uses the last row's `dodge`.
- Move = `floor(move role value × row.move)`. Dodge = the `dodge` formula + `row.dodge`.
- Without `basicLift` there is no encumbrance at all.

### `dodge` (formula)
It can use attributes, secondary stats, `lift` and `HPRolls` (only when `hpRoll` is set and the rules have at least one secondary stat). The result is **not rounded**, so wrap it in `floor()` if you need a whole number. The encumbrance `dodge` and every active `modifier` block aimed at `dodge` are added. For combat entries the `defenseTraits` bonus is added too. The sheet's own Dodge display and the Roll Dice *Defense → Dodge* rollable don't include that trait bonus.

### `parry` / `block` (formulas)
Their **only** variable is `skill`, the level of the weapon or shield. Any other name makes the result empty. The result is rounded down, then the `defenseTraits` bonus and the item `modifier` blocks aimed at `parry` / `block` are added.

- A **Parry** is made once per carried item that has an `attack` block with `use: "melee"`, unless that item also has a `defense` block with `kind: "block"`. Your best unarmed skill (see `unarmedSkills`) also gets a Parry, only when `unarmedAttacks` has at least one entry.
- A **Block** is made for every `defense` block with `kind: "block"` on an equipped item. The block's `value` is added to it.
- The skill an attack or block rolls with: see *An item's level* under "What is fixed in the code".

### `armorClass` (formula)
It can use attributes, secondary stats, `lift` and **`armor`** (the sum of the `value` of every `defense` block with `kind: "armor"` on equipped items, each plus its item's `item:armor` modifiers, plus `modifier` blocks aimed at `armor`). The result is rounded down, then `modifier` blocks aimed at `armorClass` are added, and it is shown as AC. It is sent as `ac` and used when the game system attacks against a fixed defense.

### `unskilled` (formula)
The level for a weapon or ability with no matching skill (rounded down). It can use attributes, secondary stats and `lift`. If it's empty, the `defaultAttr` value is used.

### `unarmedLevel` (formula)
The level of unarmed attacks when the sheet has **none** of the `unarmedSkills`. If it's empty, the `defaultAttr` value is used. This formula isn't checked when you save.

### `unarmedAttacks` (list of `{ name, levelMod, damage }`)
If this list is empty, characters have no unarmed attacks and no unarmed Parry. Each entry is rolled at the unarmed level + `levelMod`. Its `damage` uses the weapon damage grammar below.

### `unarmedSkills` (list of `{ name, bonus: [{ over, perDie }] }`)
`name` is matched against skill names exactly (case is ignored), and the highest one on the sheet is used. `over` = that skill's level − the `defaultAttr` value. The bonus with the highest `over` that is reached adds `perDie × (number of thrust dice)` to every unarmed attack whose damage starts with `thr` or `sw`. Swing attacks also count thrust dice. That skill also gets a Parry (only when `unarmedAttacks` isn't empty).

### `woundMultipliers` (object, type → number) and `defaultDamageType` (text)
Keys are lower-cased. Types that aren't listed multiply by 1. The keys are the **damage types**: offered in the *Damage type* field of attacks and abilities, and listed to the LLM as the `damage_type` words it may use. The Core rules list cut, pierce, blunt, fire, cold, shock, poison, arcane, necrotic and holy (all ×1). `defaultDamageType` is used when damage text has no type word.

### `resources` (list of `{ name, max }`)
What abilities spend (FP, mana, spell slots…). `max` is a formula. The result is rounded down, with a minimum of 0. A formula that fails gives 0. When more than one resource is set, an ability has a *Paid from* field. If the list is empty there is one resource: the `stamina` stat, named after its label. `max` isn't checked when you save.

### `hpRoll` (`{ per, dice, first }`)
HP from dice. One roll of `dice` is made per point of the value of `per`, which must be a key that comes before the secondary stat that uses it. With `first: "max"`, the first roll is the highest the dice can show. Rolls not made yet count as average (`n × (floor(sides/2)+1) + add`). The total is the formula variable **`HPRolls`**.

### `defenseTraits` (list of `{ name, bonus }`)
A trait whose name **starts with** `name` (case ignored) adds `bonus` to every Dodge, Parry and Block in the combat entries sent to Combat Mode. It is not added to the sheet's Dodge or to the Roll Dice *Defense → Dodge* rollable. All matching entries add up.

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
The **Kind** choices of an ability (and of an item's Ability block): a Kind is picked from this list, never typed in. Empty: no kinds (an older ability's kind is still shown, marked *not in the rules*). The Core rules: `["spell", "prayer", "power", "innate"]`.

### `restoreTypes` (list of names)
What an ability with **Does: Restore** can restore, picked from this list. Empty: the health role's label and the resources (`resources`, else the stamina role). A type that is the health role (by key or label) restores health in Combat Mode (`fx: "heal"`); the stamina role, or a resource whose `max` is the stamina value, restores stamina (`fx: "fp"`); any other type (Mana…) is rolled and narrated (`fx: "none"`, with `restore` naming it). The Core rules: `["Health", "Fatigue"]`.

### `armorSlots` (list of names, or `{ key, label }`)
The armor slots of the **Inventory** tab's paperdoll (its *Equipped* side). The paperdoll is built from the rules: the two hands (`hands`, below) and these slots, nothing else. `["Arm1", "Arm2", "Arm3", "Arm4"]` gives four arm slots. A name is its own label; its key is the name in lowercase.

An armor item (an item with an armor `defense` block) goes in the slots its block's `slots` names, by key or label (`"slots": "torso, arms"`). Put on in one of them, it fills all of them and takes off what was there. One with no `slots` (or `all`) fits any single slot. Armor that fits a slot counts only while it is worn: the Inventory has no Equipped box for it, and its card says where it is worn. Armor that names no slot of these rules is equipped on the Inventory as before. Empty list: no armor slots; the paperdoll has the hands only.

The Core rules: `["Head", "Torso", "Arms", "Hands", "Legs", "Feet"]`.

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

### `skillHint` (text) and `skillExample` (number)
What a skill level means on your scale, told to the LLM when it writes a sheet (`"attribute x 5 plus training, at most 99"`), and a typical trained level for its examples (`45`; empty: 12). The example sheets' skill levels are scaled to it.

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
Every item is made of blocks. Each block is optional and can be repeated. Item fields: `name`, `qty` (default 1; 0 = not carried), `weight`, `value`, `category` (label only), `equipped` (default true), `hands` (weapons only, 1 or 2: how many hands it takes to hold; empty = 1; set per item in the inventory's *Hands* field, so a crossbow can be either), `effect` (the item's **notes**: text for the LLM; `{{macros}}` allowed), `effects` (the item's **Effects** field: rule effects, see *Effects*), `blocks`. Attack and ability blocks have their own `effects` too.

### The Inventory tab (Equipped | Inventory)
A tab on the character's card in NPC Book's scene (the in-scene card, for NPCs and for you), separate from the outfit. It replaces the old Equipment tab:
- **Equipped** (left): the paperdoll, one slot per hand (named by `hands`) and one per armor slot (`armorSlots`), and a handedness choice when the rules have one. Click a slot to pick what goes in it.
- **Inventory** (right): every item as a tile (its name, qty, category, and whether it is held, worn or equipped), with a **category filter**, a **sort** button (name → category → weight → value) and **+** (add an item from the items library, or create one from a preset). Click an item to open it in a pop-up: its info, and **Edit item** for the full item editor.

On a scene character (an NPC's chat instance) the inventory lives here: that character sheet has no Inventory section. The NPC's card (template) and your persona sheet keep their Inventory section. **Only weapons are held** (items with an attack block): every carried weapon can go in the primary hand; the off-hand takes one-handed weapons only, and is empty while a two-handed item is held. One item can't be in both hands unless there are two of it (`qty` 2+). It is stored on the sheet as `held: { primary, off }` (item names) and `handedness`.

Only what is in hand can attack or parry in Combat Mode (with its `held.hands` rule): a dagger in the backpack can't be used until it is readied. Other items are never held: a shield blocks without being in a hand. Combat Mode reads `held` when a fight starts, and writes it back when the fight ends.

A character the LLM makes (Bestiary, new NPC) can say what it holds: a weapon with `"held": "primary"` or `"held": "off"`, and `"hands": 2` for a two-handed one (`hands` on anything else is dropped).
```json
"equipment": [
  { "name": "Shortsword", "hands": 1, "held": "primary", "damage": "1d6+1", "damage_type": "cut" },
  { "name": "Dagger", "hands": 1, "held": "off", "damage": "1d4", "damage_type": "pierce" },
  { "name": "Shield", "category": "shield" }
]
```
→ Shortsword in the primary hand, dagger in the off-hand; the shield is carried (never held) and blocks.

| Block `type` | Fields (default) |
|---|---|
| `attack` | On the sheet: **Name (optional)** · **Damage** · **Damage type** · **Reach** (melee) or **Range** (ranged) · **Hits**, then **Rolled against** and the attack's own **[+]** options: **Skill** (`skill`: a sheet skill, searched by name; nothing is guessed from the item's name), **Attribute** (`attr`: used when the wielder lacks the skill; older sheets' attribute under Skill used reads as this), **Effect** (`effects`: this attack only), **Notes** (`notes`: for the AI), **Modifier** (`mod`: added to this attack's roll), **Ability** (`ability`: a sheet ability whose effects go on this attack), **Uses / charges** (`charges: { max, left, recharge }`: one per use, stored on the item and carried past the fight; out of charges, the attack can't be used; [+] **Rechargeable** `recharge`: `after-combat` (every fight starts full) or `story` (a Recharge button, when the narrative allows it); off = used up for good), **Consumes** (`consumes: { from: item \| pool, item, pool, per }`: this attack only; it replaces the item's Consumes blocks for it). With neither Skill nor Attribute: the untrained level. An item made by the AI or added from the library gets its attacks' Skill filled in once. Other fields: `label`; `roll`: `skill` (default) or `fixed`; `level` (with `roll: "fixed"`); `damage` (grammar below; `[formula]` parts are worked out from the character); `dmgType`; `use`: `melee` (default) or `ranged`, set by how the attack was made; `range`: yards (melee: reach, default 1); `hits`: `roll` · `direct` · `auto`. Counts while the item is carried. Example *Sword of fire stabbing*: the item has no effect; attack *Swing* 1d6; attack *Thrust* 1d6 + Effect `burn` + Uses / charges 3. |
| `defense` | `kind`: `armor` (default) or `block`. For `armor`: `value` = armor points, `slots` = where it is worn, a comma list (`"torso, arms"`; empty or `all` = everywhere). For `block`: `value` = bonus added to the Block, `skill` = what it rolls with (as for `attack`). Counts only while the item is equipped. |
| `modifier` | `amount`: a number; `target`: `item:attack`, `item:damage`, `item:both`, `item:armor`, `item:block` (this item only), `attack`, `damage`, `armor`, `dodge`, `parry`, `block`, `armorClass` (everything), `attr:<attribute key>`, `sec:<secondary key>`, `skill:<skill name>`; `when`: `equipped` (default), `carried` or `always`. |
| `ability` | The ability fields listed under *Abilities* below, plus `roll`: `fixed` (default) or `skill`, and `level` (number or formula, used with `roll: "fixed"`). `resource: "charges:<name>"` pays the cost from this item's `charges` block of that name. Counts while the item is equipped. |
| `charges` | `name` (default `Charges`); `left` (empty = unlimited); `max`. |
| `consumes` | `from`: `item` (default) or `pool`; `item`: the name of another inventory item (arrows…); `pool`: a resource name (FP, mana, HP…); `per`: amount used per attack (default 1). An attack whose ammo has run out is not offered. |

### Traits (positive and negative) and skills
A trait row is **name | notes**, then optional blocks added with the buttons under it:
- **+ Set as negative**: the trait is negative. Without it the trait is positive (stored as `kind: "negative"` / empty).
- **+ Effect**: one effect (any number of Effect blocks; stored together in `effects`, separated by `;`).
- **+ Stat increase** / **+ Stat decrease**: one stat and an amount (any number of each; stored together in `stats`, e.g. `Body +3; Health -1`).

- **+ Non-earnable**: a level-up can never give it (`noEarn: true`; Sheet API `canAcquire` refuses it). It can still be put on a sheet by hand, or by the AI (a character who becomes a skeleton gets Undead). The Core library's Summoned, Short-lived, Undead, Construct, Frost-born and Flame-born are non-earnable.
- **Requirements** (traits, skills and abilities, on the sheet and in the library editors): **+ Required skill** (a skill, and the lowest level; empty = any level), **+ Required attribute** (an attribute or secondary stat, and the lowest value), **+ Required ability**, **+ Required trait** (skills offer attribute, trait and skill). Any number of each; all must be met. Every choice is picked from a list: the rules' attributes, and the skills / traits / abilities on the sheet and in the libraries. Stored as `requires`, one condition per `;`: *Expert Climber* = `Body >= 3; skill: Climbing >= 40; skill: Juggling >= 30`. A condition written by hand that is none of these (`Level >= 3`, `not trait: Undead`) is kept and shown as written.

A skill row has the same notes, **Effect** and **Stat increase / decrease** blocks (no Set as negative, no Non-earnable). A skill's stat blocks and effects count for the whole character, like a trait's.
- **Stat blocks** are always-on stat changes: an attribute or a secondary stat, `Dodge` / `Parry` / `Block` / `Defense`, or a skill on the sheet. They count everywhere, like an item's Modifier block: *Might* (Stat increase Body +3) raises Health and everything worked out from Body.
- **Effects** (with Combat Mode) are what the trait does in a fight: `bloodless` (can't bleed), `no-condition: Blinded`, `berserk` (a state that starts on a trigger and ends on its own), or any effect of your own in Combat Mode's effects library.
- The LLM writes traits as `["Name", "note"]` or `{"name", "kind", "stats", "effect"}`.

### Effects (what a row does by rule)
Traits, items, item attack and ability blocks, and abilities each have an optional **Effects** field (`effects`): effect names with their arguments, one per line or separated by `;`: `name arg1 arg2` or `name: one argument with spaces`. A `{{name arg}}` in a row's **notes** (`effect`) counts the same.

**With Combat Mode installed, effects are picked, not typed.** Every effect is defined once in Combat Mode's **Effects library** (Extensions → NPC Book - Combat Mode → Effects library). The Effects field is then a list of chips with a search box over that library: pick `haste`, or pick `resist` and type its value (`resist cold`), then Enter. A name the library doesn't have is refused, and one already on a sheet that the library has lost is shown crossed out (it does nothing). Effects the LLM gives a new character are kept only when the library has them. **Without Combat Mode** the field is free text.

**Only these two places count. A name never does anything**: an item called "Sword of Attack" gives no extra attack and a "Longsword of Fire" does no fire damage, unless its Effects say so. **Effects are optional**: a row can have none and only notes, which the LLM reads (a *Wish* spell: no effects, notes "The caster summons a genie who grants one wish."). Plain words in notes are never keywords for Combat Mode; only effects are.

Where an effect is written decides what it applies to (Combat Mode): on a **trait** or an **item**, the character as a whole (and that item's attacks); on an **ability** or an item's **attack block**, only that ability or attack.
```json
"traits": [{ "name": "Snow-born", "effects": "immunity cold" }],
"equipment": [{ "name": "Longsword", "effects": "", "blocks": [{ "type": "attack", "label": "Swing", "damage": "sw+1 cut", "effects": "fire-damage 1d6" }] }],
"abilities": [{ "name": "Fireball", "effects": "fire; area 5" }, { "name": "Wish", "effect": "The caster summons a genie who grants one wish." }]
```
→ Immune to cold; the longsword's swing does +1d6 fire (keyword `fire-damage`); Fireball has the keyword `fire` and a 5 yd area; Wish does nothing by rule and is narrated.

### `macros` (old): effects written in the rules
Effects used to be defined here. They now live in Combat Mode's effects library (see *Effects* above, and NPC-Book-Combat/RULES.md → *Effects library*, which lists every field). An old template's `macros` are still read and sent with each character, and Combat Mode copies them into its library once; new templates leave the key out.

## Items, abilities, traits and skills libraries
Items, abilities, traits and skills you define once and add to any sheet (Extensions → NPC Book - Character Sheet):
- **Edit** opens the sheet's own Inventory or Abilities editor on the library, so a library item has blocks exactly like one on a sheet. **Import / Export** read and write JSON: `{ "format": "npcbook-sheet-items", "version": 1, "items": [ … ] }` (abilities: `npcbook-sheet-abilities`, `abilities`; traits: `npcbook-sheet-traits`, `traits`; skills: `npcbook-sheet-skills`, `skills`); a bare list, or a sheet with `equipment` / `abilities`, imports too.
- On a sheet: **Add item** (Inventory) and **+ From library** (Abilities, Traits, Skills) search the library and add a copy. **Create item** is the item editor as before (Blank, Melee weapon, Ranged weapon…). The bookmark button on a sheet row saves it to its library.
- **New characters from the LLM**: the LLM is told the library names. Each item it writes is matched to the items library by name: a library name matches when all of its words are in the LLM's name (whole words, plurals ignored, "short sword" = "shortsword"), and the longest match wins. "Shortsword +1 of the north" uses your *Shortsword* (not *Sword*): its blocks and numbers, with the LLM's name, qty and effects. Abilities and traits match their libraries the same way and keep the library's name (a library trait brings its kind, stats and effects; the LLM's note is kept when the library's has none; a library skill brings its attribute, difficulty, notes, stats and effects, and keeps the LLM's level). An item that matches nothing is built from what the LLM wrote and, when **Add new items the AI makes** is on, added to the items library (marked AI), like a new NPC to NPC Book's library.

### Items: [+] Effects and Story notes
An item's own **Effects** (on every attack of it and on whoever carries it) and **Story notes** are **[+]** options too: shown only when added or filled in. An item's effect is not an attack's effect: put an effect that only one attack has on that attack.

### Libraries belong to the rules template
**Each rules template has its own items, abilities, traits and skills libraries.** Picking another template switches to its libraries: its default entries and the ones you made while it was in use. Your own entries stay with the template they were made under. An older install's single libraries go to the template in use when this version first starts.

A template brings its default entries in its rules, under `library`:
```json
"library": { "items": [ … ], "abilities": [ … ], "traits": [ … ], "skills": [ … ] }
```
Each entry has the shape of a sheet row. They go in that template's libraries once (one you delete stays deleted); **Restore defaults** puts them back. A duplicated template copies its `library` with it, so a new *Core-fantasy* or *Core-sci-fi* template can carry its own skills, spells and gear.

### Core library entries (put in once)
The libraries start with core entries (src/library/core.js), each added once: edit or delete them like your own, and a deleted one doesn't come back on its own. **Restore defaults** (Skills, Abilities and Traits libraries in settings) puts them all back: missing ones are added, changed ones reset, your own kept.
- **Skills** (passive: their level is what combat rolls use): combat (Blades, Axes and Maces, Polearms, Bows, Crossbows, Throwing, Brawling, Shield, Athletics: dodging uses it), general (Stealth, Perception, First Aid, Survival, Lore, Persuasion, Intimidation, Deception), and seven **magic schools**, one per magical damage type: Fire, Cold, Shock, Poison, Arcane, Necrotic and Holy Magic.
- **Abilities: spells only.** Each spell rolls its school, costs Fatigue (raises it: low 1-2, mid 3-5, high 6-9; some high spells take 2 turns to cast) and says its tier first in its notes. Every school has low, mid and high spells, for combat and utility. Summon spells (Summon Fire Spirit, Summon Ice Wraith, Summon Arcane Construct, Raise Dead, Summon Guardian Spirit) bring in a Bestiary creature of that name for a number of rounds; add the creature to Combat Mode's Bestiary.
- **Traits** for summons: *Summoned* (`temporary 5 vanish`: desummoned after 5 rounds) and *Short-lived* (`temporary 3 die`). Put one on the summoned creature's sheet.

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
  - `use` (Delivery) is ranged or melee (an older `utility` reads as ranged, hits direct).
  - `hits` is roll (the target can defend), direct (rolled, no defense) or auto (always: no roll, defense or resistance).
  - `dmgType` (Damage type) is the damage's type, for damage abilities.
  - `fx` is damage, heal, fp, buff, debuff, stun, disarm, haste, poison, bleed or none.
  - `aim` is enemy, ally, self or any.
  - `stat` is attack, defense, skill, resist, dr, move or all.
  - `restore` (Does: Restore) is one of the rules' `restoreTypes`; `kind` is one of the rules' `abilityKinds`.
  - On the sheet an ability is **Name | Kind | Cast time**, then only the blocks it needs, each added with **[+]**: **Cost** (`cost`, `resource`) · **Vs roll** (`defendWith`) · **Success roll** (`skill`) · **Does** (`fx`: Damage, Restore + type + amount, Buff / Debuff + stat, mod and turns, Stun + turns, Disarm, Extra actions, Poison / Bleeding + per turn and turns) · **Target** (`aim`) · **Delivery** (`use`; Range only when ranged, melee reach is 1) · **Damage** (`damage` + `dmgType`; Does: Damage shows it) · **Resisted by** (`resist`) · **Hit type** (`hits`, roll unless set) · **DC** (`dc`) · **On save** (`save`) · **Effect** (`effects`) · **Story note** (`effect`). A new ability does nothing automatically (`fx: "none"`) until Does is set. Example *Wish*: Name Wish · Kind spell · Cast time 1 · Success roll Mind · DC 25 · Story note "summons a genie who does what the caster asks".
  - **1.13:** Does and Damage are no longer offered. On the sheet an ability is **Name | Kind | Cast time | Level**, then [+] **Effect** (any number) and the blocks above. Each effect brings the inputs it declares in Combat Mode's effects library (`ui.fields`) and the blocks it uses (`ui.uses`: `heal` brings Success roll and Target). Damage is the effect `damage <dice> <type>` (type: a damage-type effect such as `damage-cold`), any number per attack or ability; each is checked against immunity on its own. Older abilities keep `fx` / `damage` (Combat Mode still reads them) and show *Does (older)* with a **→ Effect** button: damage → `damage`, heal → `heal`, fp → `rest`, stun/disarm/haste/poison → that effect, bleed → `bleed`.
  - The other fields are `name`, `kind`, `skill`, `damage`, `range`, `effect`, `duration` (turns; default 3, or 1 for stun), `mod` (0 or empty = +2 for buff, −2 for debuff, 1 for haste), `resist` (an attribute or secondary key), `dc`, `save` (none or half), `castTime`, `defendWith` (with hits roll: which defenses work), `cost` and `resource`.
  - The ability's level: a *skill* field that is an attribute or secondary key gives that value; one that names a skill on the sheet gives its level; one that names anything else gives `unskilled`. Only an empty *skill* field tries a skill named like the ability first, then `unskilled`.
- **Macros** in trait, item or ability text: `{{name}}`, `{{name arg}}`, `{{name arg1 arg2}}`, `{{name:arg}}`, `{{name=arg}}` or `{{name a, b}}`. Searched: a trait's name and effect; an item's name and effect; an ability's (or ability block's) name, kind and effect. A macro is sent with `from` = the trait, item or ability it was written on, so its attack fields apply to that attack or ability. What they do comes from `macros` (above) and Combat Mode's rules pack; only `{{extra-turn}}` / `{{extra-turn:N}}` is built in.

---

## What other extensions receive

The sheet registers with Roll Dice. For each enabled sheet it sends:
`{ key, name, rollables, combat, dr, hp (health role), fp (stamina role), move, speed (speed role), ac, attrs (every attribute, every secondary stat and lift, under their keys), resources, macros ([{ name, arg, args, from, row }]: every Effects entry and notes `{{macro}}`; `from` = the trait, item, ability or attack it is written on, as sent in `combat` (an attack block: "Longsword Swing"; an item's ability: "Fireball (Oak wand)"); `row` = `trait` · `item` · `ability` · `attack`), macroDefs (the rules' macros), armor ([{ name, dr, covers }]: each armor `defense` block of an equipped item, with its `slots`), held ({ primary, off }: the Equipment tab's items), hands ({ primary, off }: what the hands are called), holdable ([{ name, hands }]: every carried item and the hands it takes), worn ({ [slot key]: item name }: the paperdoll's armor), slots ([{ key, label }]: the rules' `armorSlots`), posture (the character's live posture in NPC Book's scene: Standing, Lying down…) }`. Each `combat` entry from an item has its `item`; defenses have their kind (`def`: `parry`, `block`, `dodge`) and unarmed attacks `unarmed: true`.

**`window.NPCBookSheet`** (after the event `npcbooksheet:ready`): what other extensions may read and change on a scene character's sheet. `key` is `'user'` or an NPC Book instance id (as in the entries above).
- `getHeld(key)` → `{ primary, off, twoHanded, labels: { primary, off }, items: [{ name, hands }] }`, or null.
- `getWorn(key)` → `{ slots: [{ key, label }], worn: { [slot key]: item name } }`, or null. `setWorn(key, slot, item)` puts an armor item on (`''` takes it off), as on the paperdoll, and stores it. Returns the new `worn`, or null. (API 2)
- `setHeld(key, { primary, off })` puts items in hands (names; `''` = empty; left out = unchanged), with the same checks as the tab, and stores it. Returns the new `held`, or null.
```js
window.NPCBookSheet.setHeld('user', { primary: 'Dagger' });
```

**API version 2** (`apiVersion: 2`, for a progression / level-up extension). Writes go to this chat's copy (an NPC's instance; your chat copy, made from the persona's sheet on the first write), so a swipe or a deleted message rolls them back. Library cards are never changed. Your persona sheet editor shows and saves the chat copy while the chat has one.
- `getSheet(key)` → a normalized copy of the sheet (`attrs`, `sec`, `traits`, `skills`, `abilities`, `equipment`, `hpRolls`…), or null when there is none or it is off.
- `getComputed(key)` → `compute(sheet)`: `attrs`, `values` (secondary stats), `bases`, `skills` (`level`, `points`, `diff`, `fromPoints`), `abilities`, `lift`, `dodge`, `move`, `resources`…, or null.
- `getRules()` → `{ templateId, attributes: [{ key, label }], secondary: [{ key, label, step, roll }], skillAttrs, skillsUsePoints, skillDifficulties, skillCosts, skillCostEach, resourceNames, hpRoll, attrBase }` of the rules template in use.
- `skillLevelFor(diff, points)` / `skillPointsFor(diff, level)`: the cost table both ways (levels relative to the attribute).
- `getLibrary(kind)` → copies of the template's library: `'skills'` · `'traits'` · `'abilities'` · `'items'`.
- `canAcquire(key, kind, entryOrName, vars?)` → `{ allowed, reason? }`: the entry's requirements (its Required skill / attribute / trait / ability blocks) against the sheet. No requirements: allowed. A trait or ability the character has already is refused (skills can be raised), and so is a **non-earnable** trait.
- `getRequirements(kind, entryOrName)` → `{ name, requires: [{ type: 'attr', key, min } | { type: 'skill', name, min } | { type: 'trait' | 'ability', name } | { type: 'other', text }], earnable }`, or null: the entry's requirements as blocks (to show them), and whether a level-up may give it. (1.12) `vars` adds formula names, e.g. `{ Level: 3 }`.
  Requires, one condition per `;`: a formula (`Mind >= 12`, `Body + Mind > 10`, `Level >= 3`), `skill: Lore` / `skill: Lore >= 30` (computed level), `trait: Mage`, `ability: Firebolt`, `item: Spellbook`, `not trait: Undead`.
- `applyChanges(key, patch)` → `{ ok, sheet, computed }` or `{ ok: false, error }`. One save; nothing is stored when any part fails. `patch`:
  - `attrs: { Body: 1 }` with `mode: 'delta'` (default) or `'set'`; `sec: { Health: 2 }` (steps) with `secMode: 'delta'` / `'set'`
  - `skills: [{ name, attr?, diff?, levelDelta?, pointsDelta?, setLevel?, setPoints? }]`: a skill not on the sheet is added (from the skills library when it has it). With a cost table, `levelDelta` / `setLevel` buy the fewest points for that level; without one, `pointsDelta` is an error.
  - `traits` / `abilities` / `items`: `{ add: [name | row], remove: [name] }`. Names come from the library (an unknown name is an error); one it has already is kept once (an item adds to its quantity).
  - `hpRolls: [n…]`: rolled HP dice to append (rules `hpRoll`).
- `setAttr(key, attr, value)`, `setSkill(key, change)`, `addTrait(key, nameOrRow)`, `addAbility(key, nameOrRow)`: one-change shortcuts for `applyChanges`.
- `openCreator(kind)` → `Promise<entry | null>`: the sheet's own editor for a new library entry; resolves with the saved entry, or null when cancelled.
- Event **`npcbooksheet:changed`** on `document`, `detail: { key, scope, source }`: after every API write (`source: 'api'`) and every save in NPC Book's sheet editors (`'ui'`; `key` is `'user'`, the NPC's id, or a card id with `scope: 'template'`).
```js
const S = window.NPCBookSheet;
if (S?.apiVersion >= 2 && S.canAcquire('user', 'abilities', 'Fireball', { Level: 3 }).allowed)
    S.applyChanges('user', { attrs: { Mind: 1 }, skills: [{ name: 'Fire Magic', levelDelta: 5 }], abilities: { add: ['Fireball'] } });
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
  "encumbrance": [ { "name": "Light", "load": 2, "move": 1, "dodge": 0 }, { "name": "Heavy", "load": 5, "move": 0.5, "dodge": -2 } ],
  "dodge": "floor(Speed) + 3", "parry": "floor(skill / 2) + 3", "block": "floor(skill / 2) + 3",
  "unskilled": "Agi - 4",
  "unarmedAttacks": [ { "name": "Punch", "levelMod": 0, "damage": "thr-1 blunt" } ],
  "woundMultipliers": { "blunt": 1, "edge": 1.5 }, "defaultDamageType": "blunt",
  "sheetXml": { "stats": [ [ { "tag": "STR", "of": "Str" }, { "tag": "AGI", "of": "Agi" } ] ] }
}
```

## Buttons

The **Rules templates** block works the same in Roll Dice, NPC Book - Character Sheet and NPC Book - Combat Mode:

- **Dropdown**: your templates and the built-in ones. Picking one puts it in use at once.
- **New** / **Duplicate** / **Rename** / **Delete** (the icons next to it): New and Duplicate ask for a name and make the new template the one in use. The name is never read from the JSON. Built-in templates can't be renamed, deleted or edited: use **Duplicate to edit**.
- **The box**: the rules of the picked template. Problems are listed under it.
- **Every key** (under the box, in Roll Dice and Combat Mode): the template as it is used, with every key its base or the defaults fill in. Read-only; it follows what you type.
- **Save** (bottom right) writes the box back into the picked template and puts it in use. **Revert** throws your changes away. Switching to another template with unsaved changes asks first.
- **Import** makes a new template from a `.json` file (named after the file). **Export** downloads the box as `.json`.

Formula syntax problems are listed under the box. The built-in **Core rules** (the default) are the core system: Body, Mind and Personality (1-10, 5 = average; rolled at × 5 on 1d100); Health = 5 + Body; Limb Health = Health ÷ 3; Max Fatigue = 10 + (Body + Mind) ÷ 2 (the resource spells and reactions are paid from); Initiative = Body + Mind (sent as speed: Combat Mode's side order); Appearance in steps of 20 (a social modifier); Move 5; Defense (AC) = the worn armor's value; untrained skills at Body × 5; skills are typed in as attribute × 5 plus training, at most 99. No skills or items are defined. It goes with Roll Dice's *Core d100* pack and Combat Mode's *Core rules*. The built-in **None (no rules)** is `{}`: the sheet only adds up what you type in.


### `skillBase` (formula, `""`; Core rules `"ATTR * 5"`)
The level a newly learned skill starts at. `ATTR` is the value of the skill's attribute; the attributes can also be named (`Body`). Used when a skill is added to a sheet (library, + Skill, a level-up or the LLM learning one) and the skill has no level yet. Empty, or rules with a skill cost table: no baseline (typed in / set by points).
