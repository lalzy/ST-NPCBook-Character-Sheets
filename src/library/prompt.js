// What the AI is told about the libraries when it makes a new character: the names it may use.
import { library } from './store.js';

const names = (kind, max) => library(kind).map(r => String(r.name || '').trim()).filter(Boolean).slice(0, max);

export function libraryHint() {
    const items = names('items', 80);
    const abilities = names('abilities', 60);
    const traits = names('traits', 60);
    const skills = names('skills', 60);
    const out = [];
    if (items.length) out.push(` Items library (the sheet fills in their stats; give them the library's name, a story name that holds it such as "${items[0]} of the north" is fine too): ${items.join(', ')}. Equipment not in this list is fine: describe it as above.`);
    if (abilities.length) out.push(` Abilities library (the sheet fills in how they work; name only, e.g. {"name": "${abilities[0]}"}): ${abilities.join(', ')}. Other abilities: describe them as above.`);
    if (traits.length) out.push(` Traits library (the sheet fills in their stats and effects; name only, e.g. ["${traits[0]}"]): ${traits.join(', ')}. Other traits: [name, short note].`);
    if (skills.length) out.push(` Skills library (the sheet fills in how they work; give the name and the level): ${skills.join(', ')}. Other skills are fine too.`);
    return out.join('');
}
