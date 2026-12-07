// Races: a race (an entry of the races library) is what a character is born with. Picked in the New character window
// (only there: afterwards it is locked) and then fixed on the sheet:
//   its own trait row, named after the race: the race's always-on stat changes (stats: "Acuity +1; Appearance +20") and
//     effects (Combat Mode effects: "resist poison"), with its notes
//   the traits, skills and abilities it brings (traits: ["Frail"], skills: ["Bows"], abilities: natural attacks such as
//     a bear's claws or a spider's web). Each is a library entry's name, or a whole row written in the race
// Every row a race puts on a sheet is marked `race: <race name>`: it is free at creation (no skill, trait or ability
// point; a negative one gives nothing back) and locked (it can't be removed). A skill of the race starts at the rules'
// baseline (skillBase) and can be raised, never lowered below it.
// A race entry: { name, playable (true: a player can pick it; false: creatures, for NPCs only), effect, stats, effects,
// traits, skills, abilities, reactions (reaction modifiers: an Orc's Unsettling) }.
import { library, libraryEntry } from '../library/store.js';
import { bestMatch } from '../library/match.js';
import { normalizeSheet, defaultSheet } from './sheet.js';
import { compute } from './compute.js';
import { skillBaseLevel } from './skills.js';

const str = (v) => String(v ?? '').trim();
const lc = (v) => str(v).toLowerCase();
const copy = (o) => JSON.parse(JSON.stringify(o));

/** The sheet lists a race fills. */
export const RACE_LISTS = ['traits', 'skills', 'abilities', 'reactions'];

/** True for a row a race put on the sheet (free at creation, locked). */
export const isRaceRow = (row) => !!str(row?.race);

/** Can a player pick this race (a race library entry)? */
export const isPlayable = (race) => race?.playable === true;

/** The races library's race a text names ("Dire wolf" → Wolf), or '' when none. */
export const raceNamed = (text) => (str(text) ? str(bestMatch(str(text), library('races'))?.entry?.name) : '');

/** The race's own trait row (its stats, effects and notes), or null when it has none of them. */
function ownTrait(race) {
    const name = str(race.name);
    if (!str(race.stats) && !str(race.effects) && !str(race.effect)) return null;
    return { name, effect: str(race.effect), kind: '', stats: str(race.stats), effects: str(race.effects), noEarn: true, race: name };
}

/**
 * One entry of a race's traits / skills / abilities: a library entry by name (a bare row when there is none), or a row.
 * A skill may be `{ name, level }`: the library's skill, starting at that level for the race (a Lich's Necrotic Magic 99).
 */
function rowOf(kind, x, name) {
    const lib = (n) => libraryEntry(kind, n) || { name: str(n) };
    const row = typeof x === 'string' ? lib(x) : kind === 'skills' ? { ...copy(lib(x?.name)), ...copy(x || {}) } : copy(x || {});
    delete row.auto;
    if (kind === 'skills') { row.level = typeof x === 'object' && str(x?.level) !== '' ? Number(x.level) : ''; row.points = ''; }
    return { ...row, race: name };
}

/** Every row a race (a races library entry) puts on a sheet: { traits, skills, abilities, reactions }. */
export function raceRows(race) {
    const name = str(race?.name);
    const out = { traits: [], skills: [], abilities: [], reactions: [] };
    if (!name) return out;
    const own = ownTrait(race);
    if (own) out.traits.push(own);
    for (const kind of RACE_LISTS) {
        for (const x of Array.isArray(race[kind]) ? race[kind] : []) {
            const row = rowOf(kind, x, name);
            if (str(row.name) && !out[kind].some(r => lc(r.name) === lc(row.name))) out[kind].push(row);
        }
    }
    return out;
}

/**
 * Give a sheet a race (in place): the rows of the race it had go, the new race's rows go first in each list. A row of
 * the same name the sheet already had becomes the race's (a skill keeps its level). An unknown or empty name: no race.
 * `keepSkills` (a race change for good: an ascension): the old race's traits (its positives and negatives) and
 * abilities go, but its skills stay, as the character's own, at their level. Returns the race's name ('' for none).
 */
export function setRace(sheet, name, { keepSkills = false } = {}) {
    const race = str(name) ? libraryEntry('races', name) : null;
    if (keepSkills) sheet.skills = (Array.isArray(sheet.skills) ? sheet.skills : []).map(r => { if (!isRaceRow(r)) return r; const own = { ...r }; delete own.race; return own; });
    for (const kind of RACE_LISTS) sheet[kind] = (Array.isArray(sheet[kind]) ? sheet[kind] : []).filter(r => !isRaceRow(r));
    sheet.race = race ? str(race.name) : '';
    sheet.size = Number(race?.size) || 1;
    if (!race) return '';
    const rows = raceRows(race);
    for (const kind of RACE_LISTS) {
        const had = sheet[kind];
        for (const row of rows[kind]) {
            const i = had.findIndex(r => lc(r?.name) === lc(row.name));
            if (i < 0) continue;
            // a skill it had keeps its level, or the race's own starting level when that is higher
            if (kind === 'skills') {
                const raceLv = str(row.level) !== '' ? Number(row.level) : null;
                if (raceLv !== null && !(Number(had[i].level) >= raceLv)) row.points = '';
                else { row.level = had[i].level ?? ''; row.points = had[i].points ?? ''; }
                if (had[i].diff) row.diff = had[i].diff;
            }
            had.splice(i, 1);
        }
        sheet[kind] = [...rows[kind], ...had];
    }
    // a race's new skill starts at the rules' baseline (Core: 5), like any newly learned skill, unless the race gives it a level
    const attrVal = compute(sheet).attrVal;
    for (const sk of sheet.skills) {
        if (!isRaceRow(sk) || str(sk.level) !== '' || str(sk.points) !== '') continue;
        const b = skillBaseLevel(sk.attr, attrVal);
        if (b !== null) sk.level = b;
    }
    return sheet.race;
}

/** Can a character of this race hold things and fight unarmed? A race with `noArms: true` (a wolf, a bear) can't. */
export const hasArms = (sheet) => libraryEntry('races', str(sheet?.race))?.noArms !== true;

/**
 * The sheet as it is while transformed into race `name` (Combat Mode's transformations, e.g. Bear Form): the same
 * attributes and skills (not its own race's), the new race's rows in place of its traits and abilities, nothing
 * carried or held. Its own traits, abilities and items are kept on the real sheet; they just don't exist in the form.
 * null when the races library has no such race.
 */
export function formSheet(sheet, name) {
    const race = libraryEntry('races', name);
    if (!race) return null;
    const f = normalizeSheet(copy(sheet));
    f.traits = [];
    f.abilities = [];
    f.equipment = [];
    f.held = { primary: '', off: '' };
    delete f.worn;
    delete f.current;
    setRace(f, race.name);
    return f;
}

/**
 * A new, made and enabled sheet of race `name` (base attributes, the race's rows): what a Bestiary creature of that race
 * fights with (Combat Mode's Core Bestiary: summons, walls, risen dead). null when the races library has no such race.
 */
export function raceSheet(name) {
    if (!libraryEntry('races', name)) return null;
    const f = { ...defaultSheet(), enabled: true, created: true };
    setRace(f, name);
    return f;
}
