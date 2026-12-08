# Building on NPC Book - Character Sheet (`window.NPCBookSheet`)

NPC Book - Character Sheet owns **character sheets, computed stats, ruleset-driven formulas, libraries (items, abilities, traits, skills, reactions, races), inventory/paperdoll state, and character creation**. It exposes `window.NPCBookSheet` so other extensions (such as advancement, combat, or UI plugins) can read or mutate sheets cleanly without touching internal storage.

## Getting the API

`window.NPCBookSheet` (current `apiVersion: 2`). Dispatches `npcbooksheet:ready` on `document` when initialized:

```js
function withSheet(fn) {
    if (window.NPCBookSheet) return fn(window.NPCBookSheet);
    document.addEventListener('npcbooksheet:ready', (e) => fn(e.detail), { once: true });
}
```

Every character-targeted method takes `key`: `'user'` (the player) or an NPC instance id. All v2 writes go to the **current chat's copy** (never mutating library templates), so message swipes and deletes roll back cleanly.

## Public API (`window.NPCBookSheet`)

### Metadata & Mode
| Member | Signature / Value | Description |
|---|---|---|
| `apiVersion` | `2` | API major version. |
| `extId` | `string` | Extension data key (`card.ext[extId]`) where a character sheet is stored. |
| `playmode()` | `() → boolean` | Returns `true` when view-only Playmode is active (extensions should hide manual "create new" controls). |

### Reading Sheets, Rules & Libraries
| Member | Signature | Description |
|---|---|---|
| `getSheet(key)` | `(key) → Sheet \| null` | Normalized deep copy of the character's sheet, or `null` if missing/disabled. |
| `getComputed(key)` | `(key) → Computed \| null` | Full computed sheet (`level`, `attrs`, `values`, `bases`, `skills`, `abilities`, `lift`, `defenses`, `ac`, `move`, `resources`, `traitNames`, etc.), or `null`. |
| `getRules()` | `() → RulesSummary` | Read-only copy of the active rules template structure (`templateId`, `attributes`, `secondary`, `skillAttrs`, `skillsUsePoints`, `skillDifficulties`, `skillCosts`, `skillCostEach`, `resourceNames`, `hpRoll`, `attrBase`, `abilityKinds`, `spellKinds`, `equipFlag`, `skillBase`, `levels`). |
| `getLibrary(kind)` | `('items' \| 'abilities' \| 'traits' \| 'skills' \| 'reactions' \| 'races') → Entry[]` | Deep copies of all entries in the active template's library of `kind`. |
| `skillLevelFor(diff, points)` | `(diff, points) → number \| null` | Relative skill level granted by `points` at difficulty `diff` (for `skillCosts` rulesets). |
| `skillPointsFor(diff, level)` | `(diff, level) → number \| null` | Minimum points required to reach relative `level` at difficulty `diff`. |
| `skillBaseFor(attr, attrs?)` | `(attr, attrs?) → number \| null` | Evaluates `rules.skillBase` for a newly learned skill. |
| `canAcquire(key, kind, entryOrName, vars?, opts?)` | `(key, kind, entry, vars?, { patch? }) → { allowed, reason? }` | Checks `requires`, duplicates, and earnability against the sheet. `vars` supplies extra formula variables (e.g. `{ Level: 3 }`). `opts.patch` previews an `applyChanges` patch without saving. |
| `getRequirements(kind, entryOrName)` | `(kind, entry) → { name, requires, earnable } \| null` | Parses a library entry's `requires` into structured blocks and reports whether it is earnable. |

### Mutating Sheets (v2 Writes)
| Member | Signature | Description |
|---|---|---|
| `applyChanges(key, patch)` | `(key, patch) → { ok, sheet, computed } \| { ok: false, error }` | Atomic batch write (all-or-nothing). `patch` supports: `reset: true`, `race`, `level`, `attrs` (`mode: 'delta' \| 'set'`), `sec` (`secMode: 'delta' \| 'set'`), `skills: [{ name, attr?, diff?, levelDelta?, pointsDelta?, setLevel?, setPoints? }]`, `traits` / `abilities` / `items` (`{ add, remove }`), `hpRolls`. |
| `setAttr(key, attrKey, value)` | `(key, attrKey, value) → Result` | Shortcut for `applyChanges(key, { attrs: { [attrKey]: value }, mode: 'set' })`. |
| `setSkill(key, skillChange)` | `(key, skill) → Result` | Shortcut for `applyChanges(key, { skills: [skill] })`. |
| `addTrait(key, traitOrName)` | `(key, trait) → Result` | Shortcut for `applyChanges(key, { traits: { add: [trait] } })`. |
| `addAbility(key, abilityOrName)` | `(key, ability) → Result` | Shortcut for `applyChanges(key, { abilities: { add: [ability] } })`. |
| `openCreator(kind)` | `(kind) → Promise<Entry \| null>` | Opens the sheet's library entry editor for `kind`; resolves with the saved entry or `null` (cancelled or Playmode). |

### Equipment, Inventory & Post-Action State
| Member | Signature | Description |
|---|---|---|
| `getHeld(key)` | `(key) → { primary, off, twoHanded, labels, items } \| null` | Current held items, hand labels, and holdable inventory list. |
| `setHeld(key, held)` | `(key, { primary?, off? }) → Held \| null` | Updates held items (`""` clears a hand; omitted hand stays unchanged). |
| `getWorn(key)` | `(key) → { slots, worn } \| null` | Paperdoll armor slots and currently worn item names. |
| `setWorn(key, slot, item)` | `(key, slot, item) → Worn \| null` | Equips `item` into `slot` (`""` unequips). |
| `setCurrent(key, values)` | `(key, { [statOrResource]: number }) → object \| null` | Stores remaining health/resource values (e.g. after an encounter). |
| `setItemQty(key, item, qty)` | `(key, item, qty) → boolean` | Updates carried quantity of an inventory item (clamped ≥ 0). |
| `setItemCharges(key, item, name, left)` | `(key, item, name, left) → boolean` | Updates remaining charges on an item's `charges` block (no-op if unlimited). |
| `setAttackCharges(key, item, attack, left)` | `(key, item, attack, left) → boolean` | Updates remaining charges on a specific `attack` block of `item`. |
| `setLoadedWith(key, item, type, ammo)` | `(key, item, type, ammo) → boolean` | Records which carried ammo item `item` is loaded with for ammo type `type`. |

### Races, Forms & Creature Builders
| Member | Signature | Description |
|---|---|---|
| `formCharacter(key, race, opts?)` | `(key, race, { keepOwn? }) → RollDiceCharacter \| null` | Builds a temporary character projection as `race` without writing to the sheet. `keepOwn: true` preserves the character's own traits/abilities/items and swaps only the race. |
| `raceSheet(race)` | `(race) → Sheet \| null` | Creates a fresh enabled sheet for `race` (base attributes + race rows) suitable for storing in `card.ext[extId]`. |
| `creatureSheet(build)` | `(build) → Sheet \| null` | Creates a fresh enabled sheet from `{ race, level?, size?, attrs?, sec?, skills?, traits?, abilities?, reactions?, items?, held? }`. |

### Overview Tab Registration
| Member | Signature | Description |
|---|---|---|
| `registerOverview(section)` | `({ id, label, order?, render(host, ctx) }) → void` | Registers a UI section on the character sheet's Overview tab (e.g. for an advancement or status extension). |
| `unregisterOverview(id)` | `(id: string) → void` | Removes a registered Overview section. |

## Document Events

| Event | `e.detail` | When |
|---|---|---|
| `npcbooksheet:ready` | `window.NPCBookSheet` | Dispatched once when the Character Sheet API is exposed. |
| `npcbooksheet:changed` | `{ key, scope, source }` | Dispatched after every API write (`source: 'api'`) or UI save (`source: 'ui'`). `scope` is `'instance'`, `'user'`, or `'template'`. |
| `npcbooksheet:library` | `null` | Dispatched when any library (items, abilities, traits, skills, reactions, races) changes or when switching rules templates. |
