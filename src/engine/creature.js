// Creatures: a race with a build on top (Combat Mode's Bestiary). A race is only a template: a Dragon with nothing
// allocated is like a fresh Human (attributes at base, no skills, traits or abilities of its own), only with the race's
// rows. "Ancient Dragon" is a creature: the Dragon race plus a level and what it put its points into.
//
// A build (rule-set data: the rules template's bestiary entries) is
//   { race, level, attrs: { Vigor: 9 }, sec: { Health: 40 }, skills: { Blades: 45 }, traits: [..], abilities: [..],
//     reactions: [..], items: [..], held: { primary, off } }
// attrs are the allocated scores (the race's own stat changes still come on top); sec the steps bought on secondary
// stats (a boss's extra Health), as the sheet's own `sec`. traits / abilities / reactions /
// items are library names or whole rows (an item may be { name, qty }). A row named like one of the race's rows takes
// that row's place and stays the race's (an adult hydra's Many Heads with five heads in place of three); so does a row
// with `replaces`: the name of the race's row it takes the place of ({ name: 'Fire Breath (Adult Dragon)', replaces: 'Fire Breath' }).
import { libraryEntry, libraryRow } from '../library/store.js';
import { raceSheet, isRaceRow } from './race.js';
import { compute } from './compute.js';
import { skillBaseLevel } from './skills.js';
import { linkAttackSkills } from './combat.js';
import { setHeld } from './held.js';

const str = (v) => String(v ?? '').trim();
const lc = (v) => str(v).toLowerCase();
const copy = (o) => JSON.parse(JSON.stringify(o));
const LISTS = { traits: 'traits', abilities: 'abilities', reactions: 'reactions', items: 'equipment' };

/** A build entry as a sheet row: a library entry by name (a bare row when there is none), or a row. */
function rowOf(kind, x) {
    if (typeof x === 'string') return libraryEntry(kind, x) ? libraryRow(kind, libraryEntry(kind, x)) : { name: str(x) };
    const lib = libraryEntry(kind, x?.name);
    return { ...(lib ? libraryRow(kind, lib) : {}), ...copy(x || {}) };
}

/**
 * Put a row on a list: in place of a row of the same name, or of the one it `replaces` (a race row stays the race's: an
 * adult dragon's Fire Breath (Adult Dragon) in place of the Dragon race's Fire Breath), else at the end.
 */
function put(list, row) {
    const replaces = str(row.replaces);
    delete row.replaces;
    const i = list.findIndex(r => lc(r?.name) === lc(replaces || row.name));
    if (i < 0) { list.push(row); return; }
    list[i] = isRaceRow(list[i]) ? { ...list[i], ...row, race: list[i].race } : row;
}

/**
 * A new, made and enabled sheet of a creature (see the top of this file). null when the races library has no such race.
 */
export function creatureSheet(build) {
    const b = build || {};
    const f = raceSheet(str(b.race));
    if (!f) return null;
    if (Number.isFinite(Number(b.level)) && str(b.level) !== '') f.level = Math.max(0, Math.floor(Number(b.level)));
    for (const [k, v] of Object.entries(b.attrs || {})) if (k in f.attrs && Number.isFinite(Number(v))) f.attrs[k] = Number(v);
    for (const [k, v] of Object.entries(b.sec || {})) if (Number.isFinite(Number(v))) f.sec[k] = Number(v);
    for (const [kind, list] of Object.entries(LISTS)) {
        for (const x of Array.isArray(b[kind]) ? b[kind] : []) {
            const row = rowOf(kind, x);
            if (!str(row.name)) continue;
            put(f[list], row);
        }
    }
    // skills: { name: level } (a skill of the race takes the level; a new one is the library's skill)
    const attrVal = compute(f).attrVal;
    for (const [name, level] of Object.entries(b.skills || {})) {
        const had = f.skills.find(s => lc(s.name) === lc(name));
        const row = had || rowOf('skills', name);
        row.level = Number.isFinite(Number(level)) ? Number(level) : skillBaseLevel(row.attr, attrVal) ?? '';
        row.points = '';
        if (!had) f.skills.push(row);
    }
    linkAttackSkills(f);
    if (b.held) setHeld(f, { primary: str(b.held.primary), off: str(b.held.off) });
    return f;
}
