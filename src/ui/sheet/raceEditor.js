// The races library's editor (one race): name, Playable, notes, stat changes and effects (they go on the race's own
// trait), then the traits, skills, abilities and reaction modifiers it brings, edited with the sheet's own sections (cards
// like a sheet's: name and description, a click opens one). A row the same as a
// library entry is stored by its name (later changes to that entry count); one changed here is stored whole.
import { compute, normalizeSheet, RACE_LISTS } from '../../engine/index.js';
import { esc } from '../../utils/html.js';
import { libraryEntry } from '../../library/store.js';
import { markCardDraft, pickFromLibrary } from '../library.js';
import { sameAsLibrary } from './cards.js';
import { traits } from './sections/traits.js';
import { skills } from './sections/skills.js';
import { abilities } from './sections/abilities.js';
import { reactions } from './sections/reactions.js';
import { bindSheetEvents } from './events.js';
import { refreshComputed } from './refresh.js';

const str = (v) => String(v ?? '').trim();
const copy = (o) => JSON.parse(JSON.stringify(o ?? null));

/** A race's entry (a library name or a row) as a row to edit. */
const rowOf = (kind, x) => (typeof x === 'string' ? (libraryEntry(kind, x) || { name: x })
    // a skill with the level it starts at for the race: the library's skill at that level
    : kind === 'skills' ? { ...copy(libraryEntry(kind, x?.name) || {}), ...copy(x) } : copy(x));

/** A row as the race stores it: its name when it is that library entry, else the row. */
function packed(kind, row) {
    const lib = libraryEntry(kind, row.name);
    const lv = kind === 'skills' ? String(row.level ?? '').trim() : '';
    if (lib && sameAsLibrary(kind, row, lib)) return lv ? { name: lib.name, level: Number(lv) } : lib.name;
    const r = copy(row);
    // a skill keeps the level it starts at for the race (empty: the rules' baseline)
    if (kind === 'skills') { delete r.points; if (String(r.level ?? '').trim() === '') delete r.level; }
    return r;
}

const field = (f, value, placeholder) => `<input class="text_pole gs-race-f" data-field="${f}" value="${esc(value ?? '')}" placeholder="${esc(placeholder)}">`;

/** `(host, draft)`: draft.races[0] is the race being edited (the library editor's draft). */
export function raceSection(host, draft) {
    const race = draft.races[0];
    const sub = markCardDraft(normalizeSheet({ enabled: true, ...Object.fromEntries(RACE_LISTS.map(k => [k, (race[k] || []).map(x => rowOf(k, x))])) }));
    const sync = () => { for (const k of RACE_LISTS) race[k] = sub[k].filter(r => str(r?.name)).map(r => packed(k, r)); };
    host.html(`
        <div class="gs-raceform">
          <div class="gs-row">${field('name', race.name, 'Race name')}
            <label class="checkbox_label"><input type="checkbox" class="gs-race-playable" ${race.playable ? 'checked' : ''}> Playable <small class="gs-dim">(off: a creature, for NPCs only)</small></label></div>
          ${field('effect', race.effect, 'Notes (sent to the AI)')}
          ${field('stats', race.stats, 'Stat changes, e.g. Vigor +2; Acuity -1; Health +2')}
          ${field('effects', race.effects, 'Effects in a fight, e.g. resist poison; immune cold')}
          <small class="gs-dim">Stat changes, effects and notes go on a trait named after the race. Everything below is free for a new character of this race and locked on its sheet.</small>
          <div class="gs-row gs-race-pick">
            <button class="menu_button gs-race-lib" data-kind="traits">+ Trait from library</button>
            <button class="menu_button gs-race-lib" data-kind="skills">+ Skill from library</button>
            <button class="menu_button gs-race-lib" data-kind="abilities">+ Ability from library</button>
            <button class="menu_button gs-race-lib" data-kind="reactions">+ Reaction modifier from library</button>
          </div>
          <div class="gs-race-lists gs-sheet"></div>
        </div>`);
    const lists = host.find('.gs-race-lists');
    const draw = () => { const c = compute(sub); lists.html(`${traits(sub, c)}${skills(sub, c)}${abilities(sub, c)}${reactions(sub, c)}`); };
    bindSheetEvents(lists, sub, { prefix: '', key: 'library' }, { draw, refresh: () => refreshComputed(lists, sub) });
    draw();
    host.off('.gsrace');
    host.on('input.gsrace change.gsrace', '.gs-race-f', (e) => { race[e.target.dataset.field] = e.target.value; });
    host.on('change.gsrace', '.gs-race-playable', (e) => { race.playable = e.target.checked; });
    host.on('click.gsrace', '.gs-race-lib', async (e) => { e.preventDefault(); await pickFromLibrary(e.currentTarget.dataset.kind, () => sub); sync(); draw(); });
    // every edit of the lists is stored in the race (after the sheet's own handler ran)
    host.on('input.gsrace change.gsrace click.gsrace', '.gs-race-lists', () => setTimeout(sync, 0));
}
