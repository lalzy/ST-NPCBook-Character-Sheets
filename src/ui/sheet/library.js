// The library editors draw one section of the sheet (Abilities or Inventory) on a library draft, with the sheet's handlers.
// A race has its own editor (raceEditor.js).
import { compute } from '../../engine/index.js';
import { abilities } from './sections/abilities.js';
import { inventory } from './sections/inventory.js';
import { traits } from './sections/traits.js';
import { skills } from './sections/skills.js';
import { reactions } from './sections/reactions.js';
import { bindSheetEvents } from './events.js';
import { refreshComputed } from './refresh.js';
import { raceSection } from './raceEditor.js';

const SECTION = { abilities, items: inventory, traits, skills, reactions };

/** `(host, draft)` → draws and binds the section of `kind` ('items' | 'abilities' | 'traits' | 'skills' | 'reactions'). */
export const librarySection = (kind) => (kind === 'races' ? raceSection : (host, draft) => {
    const draw = () => host.html(SECTION[kind](draft, compute(draft)));
    const refresh = () => refreshComputed(host, draft);
    bindSheetEvents(host, draft, { prefix: '', key: 'library' }, { draw, refresh });
    draw();
});
