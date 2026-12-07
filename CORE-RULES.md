# Default Ruleset (character creation):

## Core Rules
The default ruleset is a d100 skill system where fights are short and lethal. It plays simple and builds are defined with skills/traits and spell first and foremost. 

A skill starts at 5 points when learned.

# Attributes
There are 2 types of attributes. Primary, and secondary. Secondary attributes can not be increased directly and require traits or primary attributes to change them.

| attribute | type | effect |
| -- | -- | -- |
| Vigor | Primary | Affects Health, Limb-Health, |
| Acuity | Primary | Affects Max Fatigue |
| Guile | Primary | Affects Iniative, common resistance against spell effects. |
| Health | Secondary | If it reach 0 it's death. |
| Limb Health | secondary | the max-health of an individual limb. Each limb has it's own health, but this are all their max |
| Max Fatigue | secondary | if your fatigue rises beyond this you pass out |
| Initiative | secondary | Defines where in the combat-turn order you go. Combat is done in 1d6 + initiative |
| Move | secondary | How many yards (tiles) you can move |
| Apperance | secondary | How attractive you look. A social stat |


#  Formulas:
**Note that Vigor, Acuity and Guile do NOT AFFECT damage. None will give higher damage. Damage is given from weapon/spell/ability itself, and/or traits.**

| What for | formula |
| -- | -- |
| health | 5 + vigor |
| max fatigue | 10 + acuity |
| limb-health | health / 3 rounded down |
| unarmed-skill| max(brawling (vigor * 5)) |




# Races
Currently there are 6 playable races. A race's positives and negatives can not be removed or traded in, they are permanent part of the race. For easy usage consider The Building a character to be all baselines and any stats added by a race to be added ontop. So if you reduce Vigor  to 1(giving you +4 attribute to spend elsewhere) once you're done with your character, add the +1 Vigor  for a dwarf ontop of that (making your Vigor  2 and not 1).

**hint: DO NOT UNDERESTIMATE THE NEGATIVE TRAITS, THEY ARE BRUTAL.**

| Race | Positives | negatives | notes |
| -- | -- | -- | -- |
| Human | N/A |  N/A | |
| Elf | Elf Trait (+1 Acuity, +20 apperance), bow-skill |  Frail (-2 health, -1 limbhealth) | |
| Dwarf | Dwarf Trait (resist poison, +1 Vigor , -1 Guile, +1 limb health), axes and maces skill |  Sluggish (-2 initaitve, -1 move) |  |
| Orc | Orc Trait (Vigor +2, Acuity-1, Guile-1, health+4), intimidation skill |  Unsettling (-20 apperance, -10 Persuation), Berserk (Lock on to anyone else that starts to bleed and do not regain composure until they are dead, +10 attack when in berserk trance) | Unsettling is an reaction-modifier. |
| Beastkin (Wolf) | Beastkin-Wolf trait(Vigor +1, Acuity-1, move+1), survival skill, perception skill, ability: bite |  Unsettling (-20 apperance, -10 Persuation)  | |
| Beastkin (cat) | Beastkin-Cat trait(move+1, initiative+1), stealth, atheltics, Ability: Claws |  Frail (-2 health, -1 limbhealth) | |


### Building a character (level 1)
To start with you have:

| Type | Value |
| --- | --- |
| Vigor  | 5 |
| Acuity | 5 |
| Guile | 5 |
| skill-points | 30 |
| traits | 2 |
| spells | 0|

### Exchange
Exchange rate (only allowed at character creation) for the above are as follows:

**NOTE: you are limited 2 negative traits and 2 negative reactions. racial negative COUNTS TO THIS. so an ELf can only pick 1 negative trait**

| From-Value | To-Value | Cost | gain |
| --- | --- | --- | --- |
| attribute (Vigor , etc) | attribute | 1 | 1 | 
| attribute | skill | 1 | 5 |
| attribute | trait | 2 | 1 |
| attribute | spell | 2 | 1 |
| skill-point| **new-skill** | 1 | 1 |
| skill-point | attribute | 5 | 1 |
| skill-point | trait | N/A | N/A |
| skill-point | spell | 10 | 1 |
| skill-point | (positive) reaction-modifier | 5 | +2 reaction |
| reaction-modifier (negative) | skill | N/A | 5 |
| trait | attribute | 1 | 2 |
| trait | spell | 1 | 1 |
| negative trait (picked) | Trait | 0 | 1 |
| spell | skill | 1 | 5 |
| spell | attribute | 1 | 2 |
| spell | trait | 1 | 1 |



# Example builds 
**NOTE: These are not optimized builds. Think of them as generic NPCs like level0 D&D characters.**

### Example character (soldier)
| Attributes | Value | Note |
| --- | --- | --- |
| Race | Human | |
| Vigor | 7 | +2 from the other 2 |
| Acuity | 4 |
| Guile| 4 |
| one-handed sword | 16 | +11 above base 5, 1sp to buy  |
| Shield | 16 | +11 above base 5, 1sp to buy |
| First Aid | 10 | +5 above base of 5, 1sp to buy|
| trait | Armored Veteran | |
| trait | Combat Reflexes | |

### Example character (fire-mage)
| Attributes | Value | Note |
| --- | --- | --- |
| Race | Human | |
| Vigor | 4 |  |
| Acuity | 7 |  +2 from the other 2 |
| Guile| 4 |
| Fire Magic | 20 | +15 above base of 5 |
| Lore | 18 | +14 above base of 5 |
| trait | Magic Capacity | Required to do magic |
| spell | Firebolt | instead of second trait |

### Example Dwarf Figther

| Attributes | Value | Note |
| --- | --- | --- |
| Race | Dwarf | |
| Vigor | 7 | +2 from the other 2 |
| Acuity | 4 |   |
| Guile| 4 |
| Axes| 20 | Required and given for free. +15 over base 5 |
| Shields | 19 | +14 over base 5 , costed 1 SP to gain|
| trait | Dwarf | Required for dwarf cost nothing.|
| (negative) trait | Sluggish | Required for dwarf. Grant no +1 trait |
| trait | Combat Reflexes | |
| trait | Iron Grip | |



# Skills, Traits, Spells and Abilities
Traits are passives that grant various benefits. These can range from extra actions, more dice, more attributes or secondary attributes or grant you actual abilities or spells.

# Skill list
**Note: Do not think too hard on the governing attribute.** It affects SPECIFIC abilities from SPECIFIC traits and is to an degree "future-proofing" in-case new traits arrive. Outside of spells, it effectively do not matter. Word of advice; focus on traits, what traits you want and build the path you want and focus your attributes that way. Progression-table in the Progression-extension give you a nice table but long story short: expect to have +5 attributes by lv10, where you'll have +3 by lv8 (last trait until lv10) - build around understanding that your lv8 trait's requirement must be settled by that time.

| name | governing Attribute | notes |
| -- | -- |-- |
| Arcane Magic  | Acuity    | Required to cast Arcane Spells. tier 1: 20, Tier 2: 50, Tier 3: 80 |
| Athletics | Vigor | Used in dodge calculations and skill checks |
| Axes | Vigor | Combat skill for axes (both two-handed and one-handed) |
| Bows | Vigor | Bow-based skill |
| Brawling | Vigor | Unarmed skill |
| Cold Magic | Acuity | Required to cast Cold spells. Tier 1: 20, Tier 2: 50, Tier 3: 80 |
| Crossbows | Acuity | Crossbow skill |
| Dagger | Guile | Using daggers. Note daggers use minor-action to attack |
| Deception | Guile | Skill checks, also used for things like disarm (do not underestimate this skill, it is powerfull in the right trait build) |
| Fire Magic | Acuity | Required to cast Fire spells. Tier 1: 20, Tier 2: 50, Tier 3: 80 |
| First Aid | Acuity | Skill used to help others, such as first-aid. Success-chance on applying a bandage is directly tied to this |
| Holy Magic | Guile | Required to cast Holy spells. Tier 1: 20, Tier 2: 50, Tier 3: 80 |
| Instruments | Guile | Let's you play instruments |
| Intimidation | Guile | Similar to Deception used with some traits and you can also use free-action of intimidation which would be a resistance check of this skill+it's attribute. |
| Lore | Acuity | Skill check and  is a requirement for traits (especially those allowing you to use scrolls and wands). Success on scroll-cast success is directly tied to this |
| Necrotic Magic | Guile | Required to cast Necrotic spells. Tier 1: 20, Tier 2: 50, Tier 3:80 |
| One-handed Swords | Vigor | Figthing with 1-handed swords |
| Perception | Acuity | Used for rolls against ambushes (outside-of-combat). Some traits may use it in their rolls |
| Polearms | Vigor | Polearm Skill |
| Primal Magic |Acuity | Required to cast Primal Spells. Tier 1: 20, Tier 2: 50, Tier 3: 80 |
| Shield | Vigor | Required to do active block |
| Shock Magic | Acuity | Required to cast Shock Spells. Tier 1: 20, Tier 2: 50, Tier 3: 80 |
| Stealth | Vigor | Affect chance to get detected in and out of combat. |
| Survival |  Acuity | Skill Rolls |
| Throwing | Vigor | Throwing weapon skill |
| Two handed Swords | Vigor | Two handed sword skill |

	
## Trait list
### Combat
| name |  requirements| effect |
| --- | --- | --- |
| Ambidextrous | Vigor:8 | Let's you use your off-hand weapon (or it's ability) as a minor action | 
| Armored Veteran | Vigor:7 | Armor and shields give half Athletic and stealth penalty | 
| Battle Cry | Guile: 7 | +10 Intimidation, and allies within 2 yards of you are Inspired (+5 to all rolls). |
| Bulwark | Vigor:8, Shield:50 | +10 to resist a hooked shield or a disarm. Gives you Shield Bash (minor action, shield in hand, 1 Fatigue): 1d4, knocks down and pushes 1 yard. |
| Bunny Lover | Acuity:1 | Every melee attack costs 8 Fatigue, but all the damage you deal is doubled. |
| Combat Reflexes | Vigor:8 | +2 initiative, +1 minor action |
| Deadeye | Acuity:7 | Aimed attacks lose 10 less: an arm or leg -10, the head -30. |
| Disarm Specialist | Guile:7 | Gives you Disarm: a weapon strike that does no damage; the target drops its weapon unless it makes a roll with it. |
| Duelist | Vigor:7 | +5 Defense while your off-hand is empty, and you can Parry with a melee weapon in hand. |
| Executioner | Vigor:11, any of: (one-handed swords, two-handed swords, axes, polearms) | A cutting hit with a (relevant-skill) weapon severs a limb at half the usual injury. |
| Fast batter | Vigor:12, any melee-weapon skill:60 | An opportunity attack on every enemy that steps away from you, every time, without being asked. |
| Fast-reload | Vigor: 6, any of (bows:60, Crossbows:60) | Reloading costs one action less: a crossbow takes the minor action instead of the primary, a bow no action at all. |
| Gangster | Vigor:8, any of (bows:99, Throwing:99) | after a ranged attack you may choose to jump 4 yards back for free. The step draws no opportunity attack. |
| Grappler | Vigor:8, brawling:5 | Gives you Pin: with empty hands, the target is Pinned (rooted, -20 to attacks and skills) until it breaks free with its primary action. One at a time. |
| Guardian | Vigor:8 | Enemies and attacks can't get past you! Will stop most attacks from reaching those behind(as long as they are line-of-fire attacks) |
| I...Am...In..Control! | Guile:12 | You lose the compulsion of Berserk; it becomes an innate ability (2 Fatigue: Berserker Rage). |
| Iron Fist | Vigor:8, Brawling:5 | +4 unarmed damage, and you can Parry with empty hands. |
| Iron Grip | Vigor:6 | +1 Limb Health, and you can never be disarmed. |
| Juggler | throwing: 50 | A thrown weapon or item doesn't need to be in hand. |
| Lenny NO! | Bunny Lover, lv:4, Acuity:1 | Your melee attacks smash what blocks them: a shield (or another held item) that blocks one is destroyed. |
| Makes your teeth go gray | Acuity: 10, any of (bows:99 or Crossbow:99) | A ranged piercing hit on the torso that isn't a critical rolls 4d100 more: any critical success among them makes it a critical hit. |
| Ninja | Juggler, throwing:90 | Throwing is the minor action. |
| Quick Draw | Vigor:6 | Swapping the weapon in hand is a minor action instead of a primary. |
| Quick Hands | Vigor: 6 | Using a consumable (a potion, a bomb) is a minor action. |
| Relentless | Vigor:10 | Your minor action becomes a second primary action |
| Smith's prodigy | Vigor: 10 | A blunt hit of at least 3/4 of the target's Limb Health stuns it. Gives you Smash: a weapon strike that pushes the target 1 yard. |
| Standing-wall  | Guardian, guile:4 | Enemies can't walk past you while you stand: an enemy next to you can't move away. |
| Strategist | Acuity:10 | Gives you Command (minor action, once a turn, 2 Fatigue): an ally gets an extra minor action on its next turn. |
| Trigger-discipline | Any of (Bows:99, throwing:99) | Once a fight, a reaction shot with your bow or a thrown weapon at an enemy that moves. |
| War God's Favor | Vigor:8 | +2 Vigor, +5 Health, +1 Limb Health and one more damage die on melee attacks, but you can't block, parry or dodge, and you wear no armor. |

### Physical
| name |  requirements| effect |
| --- | --- | --- |
| Big Brain | Acuity:14 | +1 Fatigue for every level (not static at time of taking. taken at Lv1 it will be +10 at Lv10)  |
| Can't catch me! | Pathfinder, Fleet-footed | Initiative+5, Move+2 |
| Feral | Vigor:6, Beastkin | your bites and claws go through armor. |
| Fleet-footed | Vigor:6 | Move+2 Athletics+10 |
| Hardy | Vigor: 6 | Once a fight you get 2 fatigue back at the start of your turn (once you have spent at least 2). |
| Healthy boy | Vigor:14 | +1 health for every level (not static at time of taking. taken at Lv1 it will be +10 at Lv10) |
| I am the wind! | Can't catch me | Initiative: +5, move+2 |
| Nimble | Vigor:7 | Defense+5, Athletics+10 |
| Shipped | human, I am the wind! Heavy-feet | Your move is permanently 20 yards. | 
| Thick-skinned | Vigor: 8 | Defense: 5 |
| Tireless | Vigor:6 | Max Fatigue: 4 |
| Tough | Vigor:7 | Health: +3, Limb Health: +1 |

### Magic
| name |  requirements| effect |
| --- | --- | --- |
| Armored Caster | Vigor:7, Magic Capacity | Armor hinders your spell 10 less (Light: None, Medium-10, Heavy-30)|
| Booksmart | Acuity: 6, Lore: 50 | You can use scrolls (required to use scrolls). Uses your lore skill for attack-roll success |
| Caretaker | Acuity: 8, Necrotic Magic: 90, NOT ORC | The zombies and skeletons you raise have +5 health, +4 damage |
| Controlled Chaos | Acuity: 12 | Your spells (That you can directly control) never harm your own side or you |
| Double spells | Acuity: 8, Magic Capacity | Casting a spell takes the minor action instead of the primary |
| Focused Caster (school) | Magic Capacity, Magic School Skill:5, Acuity: 7 | Spells of (school) cost 1 less fatigue (never below 1) |
| Magic Capacity | Acuity: 6 OR guile: 6, NOT trait mana-drained, ONLY ON Level 1 | Let's you learn magic schools, and through them learn and use magic |
| Magic Synergy | Acuity: 8, Magic Capacity | You can learn opposed schools (FIre and cold, Necrotic and Holy, Arcane and Primal, shock has no opposite).|
| Magically Charged | Guile:8 | When attacked by a magic spell (counter-spell counts), you gain +10 yards Move for 2 turns. |
| Mute | acuity:8 | Immune to silence spells |
| Necromancer | Acuity: 10, Caretaker | Raise dead is cast one turn sooner and takes the minor action | 
| Need friends | Magic Capacity, Guile: 8 | What you summon stays 5 rounds longer and has +10 health |
| Sold Soul | Guile: 6 DOES NOT HAVE SKILLS: (HOLY MAGIC AND/OR PRIMAL MAGIC) | Counts as Magic Capacity (allowing you to learn spells) but you can take no other trait and holy and primal magic is forever shut to you. Gives you grant success (twice a fight) - your next necrotic spell is cast instantly |
| Spellsword | Any Spell-school:50, 50 in at least one of: (one-handed Sword, two-handed sword, Axe or Mace skill). | Gives you Channel (school) to weapon. (Minor action, 2 Fatigue: 1d6 of that school's damage on melee hits for 3 turns). - School is all schools you have at least 50 skill in. |
| Spellwarden | Guile: 7 | Arcane, Fire, Cold and Shock damage is halved |
| You're a wizard Harry! | Guile:10, Lore:80| You can use wands (required to use wands). Uses your lore skill for attack-roll success |

### Skills and Knowledge
| Alert | Guile: 6 | Initiative+1, Perception+15 |
| Field Medic | First aid: 50 | One bandage a turn is a free action on you or anyone in reach |
| Learned | Acuity: 10 | YOu start with two more spells |
| Madman | Lore:30, either Acuity < 4, or acuity>12| Drinking a potion or coating a weapon is a free action.|
| Pathfinder | Acuity:6 | Survival+15, Move+1 |
| Quick Study | Acuity:6 | +10 skill points on every level-up after you take it.(not retroactivly granted) |
| Sneakily | Vigor: 6, Stealth: 50 | Gives you hide (A stealth roll): on success you are hidden. |

# Social and Will:
| Blessed | Guile:7, Race: Human OR elf, Devout | Gives you Sermon (once a fight): Everyone on your side within 4 yards (you too) heals 3d6 health |
| Devout | Guile: 6 | Gives you Prayer (primary and minor action): your next holy spell has one more die |
| Fortunous | Guile: 6, Only on Lv1 | +20 to every roll.  |
| Iron Will | Guile:10 | You can't be frigthend or charmed |
| Let me spin you a tale | Guile:8, Persuation:60, instrument:60 | Requires a held instrument: your performance gives -10 to all enemy attacks and defenses within 20 yards for 1 turn (non-stacking). |
| Magic Trick | Deception: 50, Guile:10 | Gives you feint (minor action, 2 fatigue) a deception roll against the target's defense; the target can't block, parry or dodge for a turn |
| Performer | Persuation: 50, Guile:10 | Gives you Distraction (A persusion roll) The target loses it's next turn (resisted with Acuity)
| Silver-Tongued | Guile:6 | +15 to your persuation and deception rolls |
| Sit a while and listen | Guile: 6 | Once per battle (requires a held instrument): reduce Fatigue by 5 for everyone within 5 yards (allies and enemies). |

# FLAWS
| name |  requirements| effect |
| --- | --- | --- |
| Allergic to Metal | N/A | Metal armor and metal weapons do 1d6 more to you (including if you have equipped or holding)|
| Berserker | N/A | Whenever anyone else starts bleeding you go Berserk: +10 attack, +3 damage. Compulsion: you must fight the bleeding target until it's dead (an ally too, even once the bleeding stops).  |
| Blood Magic | Magic Capacity | Your spells cost health instead of Fatigue |
| Brittle Bones | Limb Health>1 | Double damage from blunt, -1 limb health|
| Claustraphobic | N/A | -10 to every roll indorrs and you can never wear a helmet. |
| Clubbish Hands | N/A | You can't hold anything: No weapon, shield, or item in hand. Unarmed you fight on. |
| Clumsy | N/A | -15 Athletics (Dodge too!) and -15 Stealth |
| Corrupted | N/A | No magic heals you |
| Cowardly | N/A | -15 intimidation, can not resist fear or charm effects |
| Endless Hunger | Gourmet | Healing and temporary health have no effect on you |
| Frail |  > 1 limb-health | -2 Health and -1 Limb Health |
| Gourmet | N/A | Ability: Bite (Minor action, 1d3 + d100 < 25 - success:poison), Ability: Eat Corpse (primary action, 2d6 temporary health from a fresh corpse). COMPULSION: when anyone (including YOU) starts to bleed MUST bite (you may not do any other actions except go towards the target, and bite. No agency until you do). COMPULSION: Fresh corpse you MUST eat it (may not do any other actions except move to the corpse, and eat it, once done you regain compolsure).|
| Heavy-feet | N/A | Moving takes a primary action, never a minor one |
| Hemophiliac | N/A | Bleed damage is doubled on you |
| Honorbound | N/A | No critical hits, you can not poison, you can not ambush (in an ambush you are visible and do normal initiative, if party is with you they may be hidden and go their rounds unless you are noticed in which case party lose initiative) |
| Insanity | N/A | Your Acuity counts as 1, and 25% of your turns are lost to madness (a d6 table, 1: do nothing (random ability), 2: attack self (random ability), 3: attack ally, 4: attack enemy (random ability), 5: flee, 6: Surrender). Your non-holy spells roll twice (the best counts) and have one more damage die. |
| Jinxed | N/A | Your rolls fail critically on 96-100, and so do rolls made against you. |
| Loner | N/A | -20 to every roll while you have allies in a fight (summons not included) |
| Mage-phobic | N/A | You will not use magic items or magic consumables. |
| Magic Anomaly | Magic Capacity | Half your spells bakckfire: a harmful one hits you, a heal hurts. |
| Mana Drained | NOT MAgic Capacity | Can never take Magic Capacity |
| Missing arm | N/A | Only one hand to use and hold with |
| Missing Leg | N/A | -5 yards move + You only have one leg |
| Missing one eye | N/A | -10 to attack and defense rolls |
| Near-sigthed | -20 to ranged attacks and -10 perception |
| Pacifist | NOT ORC | You deal no damage, and neither does anything you summon, raise or place (control and help are fine). |
| Sluggish | N/A | -2 initiative, -1 yard move |
| War god's curse | N/A | COMPULSION: must move towards nearest target. COMPULSION: may not move away from nearest target, COMPULSION: may not flee or surrender. |
| Weak Constitution | N/A | -4 Max Fatigue, and poison Hurts you double |
| Weak Willed | N/A | One minor action less every turn |

## Spell List
To keep it simple. School = that spell-school (skill) is required. And tiers are:
tier 1: 20
Tier 2: 50
Tier 3: 80

| name | school | tier | effect  |
| --- | --- | --- | -- |
| Cauterize | fire | 1 | Sears a wound shut stopping any kind of bleed (normal bleed or severe-bleed from severed limb) |

## Defining Traits (Lv10 required)
These traits can only be taken at lv10 and cements your build.
| name |  requirements| effect |
| Archmage | 3 spell schools at 99 | Gain six spells of your choosing |
| Assassin | Vigor:10, Acuity:8, Stealth:99 | Your attacks always hit when unseen (hidden or invisible), includes aimed shots |
| Bridge-cover | Vigor:8, Polearms:99 | A reaction attack with your polearm on each enemy that comes into its reach. The first each round is free, each after it costs 1 Fatigue; free again from your turn. |
| By the power of my quil! | Guile:12, Persuation:99, Deception:99, Instrument:99, Let me spin you a tale | Once per battle (requires a held instrument): take control of all enemies on the battlefield, acting out their turns (against Awesome Beasts, you may stop 1 of their actions as a reaction once per battle). |
| Death to all Mages! | Vigor:10, Guile:8, Spellwarded | Grants you Ability: (innate) counter-spell 5 times per battle. Countering a spell will trigger Spellwarden |
| It is glowing! | spellsword, Armored Caster, magic capacity, guile:10 | You suffer no armor penalties and can imbue your weapon with 2 Channel elements at once |
| It was so fluffy... | Bunny Lover, Lenny, NO!, Acuity: 1, DOES NOT HAVE: Relentless |  Your attacks cost no Fatigue (Bunny lover's neither), and your melee damage rolls one more die. |
| Let me just put that back... | Acuity:12, First Aid:99 | Ability: Field SUrgery (1 fatigue): an ally gains 2d6 temporary health and every bleeding stops. Ability: Transplant (4 fatigue) A fresh limb given back to an ally losing it this round or the previous round. The limb is permanently numb (-50 rolls with that arm).
| Not my table! | Makes your teeth go gray | Your critical successes come one sooner: 01-02 instead of 01 (on the 4d100 of Makes your teeth go gray too). |
| Regenerating | Vigor: 14| You heal 6 health at the start of each turn. Fire hurts you double and stops this healing until the end of your next turn.|
| Signature School (school) | Magic Capacity, School-skill: 99 | Roll one more primary die for a spell of his school. A volley add one more strike, a summon gets one more damage die, a damage spell does one more die of damage |
| Thorn-hide | Vigor: 8 | +5 Defense, and half the injury a melee or ranged hit does to you goes back to the attacker.
| What a horrid mess | No requirements (only accessible once!) | Respect from Lv1 |
| Wild Wild West | Vigor: 8, Crossbow:99 | Crossbows are 1 handed to you. When dual-wielding crossbows reloading reloads both |

## Ascension Traits (Lv10 perks that are the pre-requisit to gain the right to fulfill the trials to be ascended).
**WARNING: you DO NOT get any hidden ability or HIDDEN bonuses.**
The perks unlock the path. You must decypher the description and fulfill the requirement, to become ascended. These perks only give you the key. You must find the door yourself.

| name |  requirements| effect |
| --- | --- | --- | -- |
| Blessed Virgin | Guile:8, EITHER (human or elf), gender:female, sexual-experience: virgin, blessed | Are you truly devoted? |
| Peacekeeper  | Vigor: 14, Pacifist, Disarm Specialist, Grappler. NOT: Magic Capacity, NONE OF THESE SKILLS:(blades,  axes and maces, polearms, bows, crossbows, throwing, shields, athletics) | Hold hands with your own visage |
| Mail Order Bride! | Shipped, Sluggish, Athletics | Flee, Flee and seek freedom. |
| The Last Supper | Gourmet, Endless Hunger, No regeneration, No holy spells, No +# limb effects | To consume That which you should not |
|  War God's Trial | War God's Favor, War God's Curse, Any of (blades:99, axes and maces:99, Polearms:99, Brawling:99) NOT: Magic Capacity, Sold Soul | The war god judges you. Prove yourself worthy |