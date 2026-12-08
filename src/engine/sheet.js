// Sheet data model: defaults, blank detection, normalization.
import { attrKeys, attrBase, rules } from '../rules/ruleset.js';

const startLevel = () => rules().levels?.start ?? 1;

export function defaultSheet() {
    const base = attrBase();
    return {
        version: 1,
        enabled: false, // per character: only enabled sheets are sent / used
        race: '',       // the race's name (the races library), set in the New character window and locked after (see race.js)
        level: startLevel(), // the character's level (rules.levels.start; the sheet owns it: Progression raises it)
        created: false, // made (the New character window, or by the AI): switched off it shows Enable sheet, not New character sheet
        attrs: Object.fromEntries(attrKeys().map(k => [k, base])),
        sec: {},        // { [secondary key]: steps above / below its base }
        traits: [],     // { name, kind: positive|negative|'', stats: "Vigor +3; Dodge -1", effect (notes), effects } (see traits.js)
        skills: [],     // { name, attr, level }
        equipment: [],  // { name, qty, weight (each), value (each), category (label only), equipped, effect, blocks: [...] } (see items.js)
        abilities: [],  // { name, kind, use: ranged|melee, skill, damage, dmgType, range, cost, resource, dc, save, defendWith, castTime, hits: roll|direct|auto, effect }
        hpRolls: [],    // HP dice rolled so far (rules hpRoll), one per level
        reactions: [],  // { name, effect, groups: [{ who, mod }] } (effect: notes for the AI)
        notes: '',
        held: { primary: '', off: '' }, // what it holds now (item names; the Equipment tab). See held.js
        // worn: { [armor slot key]: item name }: what it wears (the Equipment tab's paperdoll; see worn.js). Left out
        // until the paperdoll is first used: then it starts from the equipped armor
        handedness: '', // one of rules.hands.handedness (names its hands); '' = the first
    };
}

export function normalizeSheet(s) {
    const d = defaultSheet();
    const o = { ...d, ...(s || {}) };
    o.attrs = { ...d.attrs, ...(s?.attrs || {}) };
    o.sec = { ...(s?.sec || {}) };
    for (const k of ['traits', 'skills', 'equipment', 'abilities', 'reactions', 'hpRolls']) o[k] = Array.isArray(s?.[k]) ? s[k] : [];
    o.held = { primary: String(s?.held?.primary ?? '').trim(), off: String(s?.held?.off ?? '').trim() };
    o.handedness = String(s?.handedness ?? '').trim();
    o.race = String(s?.race ?? '').trim();
    o.level = Number.isFinite(Number(s?.level)) && s?.level !== '' && s?.level !== null ? Math.max(0, Math.floor(Number(s.level))) : d.level;
    if (s?.worn && typeof s.worn === 'object' && !Array.isArray(s.worn)) o.worn = Object.fromEntries(Object.entries(s.worn).map(([k, v]) => [String(k).toLowerCase(), String(v ?? '').trim()]));
    else delete o.worn;
    // what is left after a fight (current.js): { [stat or resource name]: value }
    if (s?.current && typeof s.current === 'object' && !Array.isArray(s.current)) o.current = { ...s.current }; else delete o.current;
    if (s?.earnedAttrs && typeof s.earnedAttrs === 'object' && !Array.isArray(s.earnedAttrs)) o.earnedAttrs = { ...s.earnedAttrs }; else delete o.earnedAttrs;
    if (s?.level1Snapshot && typeof s.level1Snapshot === 'object' && !Array.isArray(s.level1Snapshot)) o.level1Snapshot = JSON.parse(JSON.stringify(s.level1Snapshot)); else delete o.level1Snapshot;
    return o;
}

/** Snapshot of the character's initial Level 1 creation state (set in stone for respecs). */
export function captureLevel1Snapshot(sh) {
    const n = normalizeSheet(sh);
    return JSON.parse(JSON.stringify({
        level: Math.max(1, startLevel()),
        attrs: n.attrs,
        sec: n.sec,
        skills: n.skills,
        traits: n.traits,
        abilities: n.abilities,
        reactions: n.reactions,
        hpRolls: n.hpRolls,
    }));
}
