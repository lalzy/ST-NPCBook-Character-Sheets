// Instruction appended to NPC Book's tracker prompt when new NPCs should get a sheet.
// It asks only for numbers and free-text names: no game-book data.
import { rules, skillAttrs, attrBase, attrKeys, defaultAttr, damageTypes, secondaryList, statLabel, targetAnywhere } from '../../rules/ruleset.js';
import { effectLibrary } from '../combat.js';
import { libraryHint } from '../../library/prompt.js';

export function newNpcRule() {
    const r = rules();
    const avg = r.attrBase !== null ? `${r.attrBase} = an average person` : 'plain numbers';
    const types = damageTypes();
    const typeHint = types.length ? `, "damage_type" for weapons and damage abilities: one of ${types.join(', ')} (optional)` : '';
    const base = attrBase();
    const attrs = attrKeys().map(k => `"${k}": ${base}, `).join('');
    const da = defaultAttr();
    const lv = r.skillExample ?? 12;
    const kinds = r.abilityKinds;
    // a stat-change example from the rules' own names: the first attribute up, the first secondary value down
    const sec = secondaryList().find(x => x.key);
    const statEx = [attrKeys()[0] && `${statLabel(attrKeys()[0])} +2`, sec && `${sec.label || sec.key} -1`].filter(Boolean).join('; ');
    // the effects a trait, item or ability may have: Combat Mode's effects library
    const defs = effectLibrary() || [];
    const mac = defs.slice(0, 80).map(m => `${m.name}${m.params.map(p => ` <${p}>`).join('')}${m.text ? ` (${m.text})` : ''}`);
    const macHint = mac.length ? ` A trait, item or ability may have "effects": a list of these effects (by name, values after the name), only when it fits: ${mac.join('; ')}. No other effect exists. Names never do anything by themselves: a "Sword of Fire" only burns with a fire effect. Things with no effect are fine: their note tells the story.` : '';
    const libHint = libraryHint();
    return `- For a NEW character also add "sheet": {${attrs}"skills": [${da ? `["Skill name", "${da}", ${lv}]` : `["Skill name", ${lv}]`}], "traits": [["Trait name", "short note"]], "equipment": [{"name": "Item", "category": "weapon", "use": "melee", "damage": "1d6+1", ${types[0] ? `"damage_type": "${types[0]}", ` : ''}"weight": 2, "hands": 1, "held": "primary"}, {"name": "Bow", "category": "weapon", "use": "ranged", "damage": "1d6", "range": 60, "ammo": "Arrows", "hands": 2}, {"name": "Arrows", "category": "ammo", "qty": 20}], "abilities": [{"name": "Ability", "kind": "spell", "use": "ranged", "on": "enemy", "skill": "Ability", "damage": "2d6", ${types.length ? `"damage_type": "${types[types.length - 1]}", ` : ''}"range": 20, "fp": 2}]} — ${attrs ? `attributes are ${avg}; ` : ''}skills as ${da ? `[name you invent, attribute (${skillAttrs().join(' / ')}), level as a number]` : '[name you invent, level as a number]'}${r.skillHint ? ` (${r.skillHint})` : ''}; traits as [name you invent, short note], or {"name", "kind": "positive" or "negative", "stats": always-on stat changes like "${statEx}" (only when the trait changes a number), "effect": short note}; equipment: category is free text (weapon, armor, shield, tool…), "damage" is dice like 2d6+1 or 1d8+2${typeHint}, for weapons "use": "melee" or "ranged" (bows, slings, guns, thrown weapons are ranged), "range" for ranged weapons and "reach" for long melee weapons as numbers, "ammo": the name of the ammo item it uses up (also list that item with its "qty"), "armor": a number for protective items, weight and value as numbers, "hands": 1 or 2 for weapons only (how many hands it takes to hold; only weapons are held), "held": "primary" or "off" for the weapon or shield the character has in hand right now (a shield only blocks while held, usually "off") (a two-handed item only in "primary"; leave it out for things carried but not in hand); abilities only if the character has spells, psionics, powers or natural attacks (kind${kinds.length ? ` is one of ${kinds.join(', ')}` : ' is free text'}; use ranged / melee; on = enemy / ally / self / any; skill = the skill or attribute rolled; damage = dice; what else it does goes in its "effects"; "resist": an attribute if the target can resist, and "dc": a number if it is a save against that number; range as a number, reach for melee; fp = the cost as a number; "cast_time": turns to cast when it takes more than one; "charges": a number when one cast makes several separate attacks, each at its own target;${targetAnywhere() ? ' "anywhere": true when it can be aimed at a spot on the field instead of at someone (blasts, clouds, walls);' : ''} "hits": "direct" if it is rolled but can't be defended against, "auto" if it always hits with no roll, defense or resistance; damage may add dice of another size, e.g. 1d8+2d6). Use only numbers and names you make up; do not quote any rulebook.${macHint}${libHint}`;
}

/** The "sheet" object shown in NPC Book's example entries (built from the active rules: attribute keys, default attribute). */
function exampleSheet(enemy) {
    const base = attrBase();
    const da = defaultAttr();
    // skill levels on the rules' own scale (skillExample: a typical trained level; 12 when not set)
    const ex = rules().skillExample;
    const at = (lvl) => (ex ? Math.max(1, Math.min(99, Math.round(lvl * ex / 12))) : lvl);
    const sk = (name, lvl) => (da ? [name, da, at(lvl)] : [name, at(lvl)]);
    const sheet = Object.fromEntries(attrKeys().map(k => [k, base]));
    if (enemy) {
        sheet.skills = [sk('Knife', 11), sk('Stealth', 12)];
        sheet.traits = [['Cowardly', 'flees when hurt']];
        sheet.equipment = [{ name: 'Rusty knife', category: 'weapon', damage: '1d4', weight: 1, hands: 1, held: 'primary' }];
    } else {
        sheet.skills = [sk('Herbalism', 13), sk('Haggling', 11)];
        sheet.traits = [['Blunt', 'says what she thinks']];
        sheet.equipment = [{ name: 'Herb satchel', category: 'tool', weight: 2, value: 15 }];
    }
    return JSON.stringify(sheet).replace(/([,:])(?=["\[{\d-])/g, '$1 ');
}

/**
 * Extend NPC Book's example: every new character in the <npcs> example gets a "sheet" inside its own entry
 * (before the entry's closing brace). Entries that already have one are left alone.
 */
export function addSheetToExample(text) {
    const out = String(text ?? '');
    const at = out.search(/\n\s*Example:\s*\n/);
    if (at < 0) return out;
    const lines = out.slice(at).split('\n').map((line) => {
        if (!/"new":\s*true/.test(line) || /"sheet":/.test(line)) return line;
        const end = line.lastIndexOf('}');
        if (end < 0) return line;
        return `${line.slice(0, end)}, "sheet": ${exampleSheet(/"enemy":\s*true/.test(line))}${line.slice(end)}`;
    });
    return out.slice(0, at) + lines.join('\n');
}

/**
 * The LLM-Assist request of the New character window: a whole sheet for this character as JSON (the same "sheet"
 * object new NPCs get, plus "race": one of `races`, creatures too). who: { name, about (what is known of the
 * character), idea (the user's own words) }. { systemPrompt, prompt }.
 */
export function assistPrompt({ name = '', about = '', idea = '' } = {}, races = []) {
    const rule = newNpcRule().replace(/^-\s*For a NEW character also add "sheet":\s*/, '');
    const raceHint = races.length ? ` "race": one of ${races.map(r => `"${r.name}"${r.playable ? '' : ' (creature)'}`).join(', ')} (the one that fits the character best; a creature race only when the character is one).` : '';
    return {
        systemPrompt: 'You build tabletop RPG character sheets. Answer with one JSON object only: no prose, no code fences.',
        prompt: [
            `Character: ${name || 'a new character'}.`,
            about ? `What is known about them:\n${about}` : '',
            idea ? `The player's idea: ${idea}` : '',
            `Write their sheet as one JSON object:${raceHint} The rest of the object: ${rule}`,
        ].filter(Boolean).join('\n\n'),
    };
}

/** The JSON object in an LLM answer (its "sheet" when it wrapped it), or null. */
export function assistAnswer(text) {
    const s = String(text ?? '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    try {
        const o = JSON.parse(s.slice(a, b + 1));
        const g = o?.sheet && typeof o.sheet === 'object' ? { ...o.sheet, race: o.sheet.race ?? o.race } : o;
        return g && typeof g === 'object' ? g : null;
    } catch { return null; }
}
