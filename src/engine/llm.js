// Build a sheet from the "sheet" object the LLM writes for new NPCs.
// The LLM is asked for numbers and free-text names only (no book data).
import { TRAIT_KINDS } from './traits.js';
import { ABILITY_AIMS, resistAttrs } from './rules.js';
import { attrKeys, defaultAttr, skillAttrs } from '../rules/ruleset.js';
import { defaultSheet } from './sheet.js';
import { setHeld } from './held.js';
import { itemFromText } from './items.js';
import { linkAttackSkills } from './combat.js';
import { num } from '../utils/number.js';
import { libraryEffectsOnly } from '../integrations/combat.js';
import { library, libraryRow, putLibraryEntry, autoAddItems } from '../library/store.js';
import { bestMatch } from '../library/match.js';
import { setRace, raceNamed } from './race.js';
const lc = (s) => String(s ?? '').trim().toLowerCase();

function addSkills(sh, g) {
    const attrs = skillAttrs();
    const skills = Array.isArray(g.skills) ? g.skills : Object.entries(g.skills || {}).map(([n, lvl]) => [n, null, lvl]);
    for (const row of skills) {
        // [name, attr, level] or [name, level]; with 4 items the level is the last one
        const r = Array.isArray(row) ? (row.length === 2 ? [row[0], null, row[1]] : [row[0], row[1], row[row.length - 1]]) : [row?.name, row?.attr, row?.level];
        const [name, attr0, lvl] = r;
        if (!name) continue;
        const attr = attrs.includes(String(attr0)) ? String(attr0) : defaultAttr();
        const level = Number(lvl);
        // a skill of the skills library: its attribute, difficulty, notes, stats and effects come from there (the AI's level is kept)
        const m = bestMatch(String(name), library('skills'));
        if (m) {
            const sk = libraryRow('skills', m.entry);
            delete sk.auto;
            if (Number.isFinite(level) && lvl !== null && lvl !== '') sk.level = level;
            if (attrs.includes(String(attr0))) sk.attr = String(attr0);
            sh.skills.push(sk);
            continue;
        }
        sh.skills.push({ name: String(name), attr, level: Number.isFinite(level) ? level : '' });
    }
}

function addTraits(sh, g) {
    const traits = Array.isArray(g.traits) ? g.traits : Object.entries(g.traits || {});
    for (const row of traits) {
        let name; let effect = ''; let effects = '';
        if (typeof row === 'string') name = row;
        else if (Array.isArray(row)) { name = row[0]; effect = row.slice(1).find(x => typeof x === 'string') ?? ''; }
        else { name = row?.name; effect = row?.effect ?? row?.notes ?? ''; effects = effectsText(row?.effects); }
        if (!name) continue;
        // a trait of the traits library: its kind, stats, description and story note come from there (the AI's effects are
        // added; not its note: a library trait's story note is only what matters outside a fight)
        const m = bestMatch(String(name), library('traits'));
        if (m) {
            const tr = libraryRow('traits', m.entry);
            delete tr.auto;
            if (effects) tr.effects = [tr.effects, effects].filter(Boolean).join('; ');
            sh.traits.push(tr);
            continue;
        }
        const kind = TRAIT_KINDS.includes(lc(row?.kind)) ? lc(row.kind) : '';
        const stats = typeof row === 'object' && !Array.isArray(row) && row?.stats ? String(row.stats) : '';
        // a trait the AI made up: its note is both what the player reads (description) and the story note
        sh.traits.push({ name: String(name), ...(kind ? { kind } : {}), ...(stats ? { stats } : {}), effect: effect ? String(effect) : '', ...(effect ? { description: String(effect) } : {}), ...(effects ? { effects } : {}) });
    }
}

/** An `effects` value (a list or text) as the sheet stores it: "name args; name args". */
// With Combat Mode, only effects its effects library has are kept (an unknown name would do nothing)
const effectsText = (v) => libraryEffectsOnly(Array.isArray(v) ? v.map(x => String(x ?? '').trim()).filter(Boolean).join('; ') : String(v ?? '').trim()).kept;

const digits = (v) => num(String(v ?? '').replace(/[^\d.]/g, ''));

/**
 * The item for one equipment entry: the best match in the items library (its blocks and numbers, the AI's name, qty and
 * effects), else built from what the AI wrote (and added to the items library when that is on).
 */
function equipmentItem(it) {
    const name = String(typeof it === 'string' ? it : it?.name ?? '').trim();
    const m = bestMatch(name, library('items'));
    if (m) {
        const item = libraryRow('items', m.entry);
        delete item.auto;
        item.name = name;
        if (typeof it === 'object' && Number(it.qty) > 0) item.qty = num(it.qty, 1);
        const fx = typeof it === 'object' ? effectsText(it.effects) : '';
        if (fx) item.effects = [item.effects, fx].filter(Boolean).join('; ');
        if (typeof it === 'object' && it.effect) item.effect = [item.effect, String(it.effect)].filter(Boolean).join(' ');
        return { item, fromLibrary: true };
    }
    if (typeof it === 'string') return { item: { name: it, qty: 1, weight: 0, value: 0, category: '', effect: '', blocks: [] }, fromLibrary: false };
    const armor = digits(it.armor);
    const stat = String(it.stat ?? it.damage ?? '') || (armor ? `DR ${armor}` : '');
    const item = itemFromText({
        name, qty: num(it.qty, 1) || 1, weight: digits(it.weight), value: digits(it.value),
        category: String(it.category ?? ''), stat, skill: String(it.skill ?? ''), effect: String(it.effect ?? ''),
        use: String(it.use ?? ''), range: digits(it.range), reach: digits(it.reach), ammo: String(it.ammo ?? ''),
        damageType: String(it.damage_type ?? it.damageType ?? ''),
        ...([1, 2].includes(Number(it.hands)) ? { hands: Number(it.hands) } : {}),
    });
    // only weapons are held: hands only on an item with an attack
    if (!itemBlocksOf(item).some(b => b.type === 'attack')) delete item.hands;
    const fx = effectsText(it.effects);
    if (fx) item.effects = fx;
    return { item, fromLibrary: false };
}

function addEquipment(sh, g) {
    for (const it of Array.isArray(g.equipment) ? g.equipment : []) {
        if (!(typeof it === 'string' ? it.trim() : it?.name)) continue;
        const { item, fromLibrary } = equipmentItem(it);
        sh.equipment.push(item);
        // a new item the AI made: into the items library (like a new NPC into NPC Book's library), so it can be reused
        if (!fromLibrary && autoAddItems() && (itemBlocksOf(item).length || String(item.category || '').trim())) putLibraryEntry('items', { ...item, qty: 1 }, { replace: false, auto: true });
        if (typeof it !== 'object') continue;
        // "held": "primary" / "off" (or true = the primary hand): what it has in hand when we meet it
        const h = String(it.held ?? '').trim().toLowerCase();
        if (h === 'primary' || h === 'true' || h === 'main' || h === 'yes') sh.held.primary = sh.held.primary || String(item.name);
        else if (h === 'off' || h === 'offhand' || h === 'off-hand') sh.held.off = sh.held.off || String(item.name);
    }
}

const itemBlocksOf = (e) => (Array.isArray(e?.blocks) ? e.blocks : []);

function addAbilities(sh, g) {
    for (const it of Array.isArray(g.abilities) ? g.abilities : []) {
        const row = Array.isArray(it) ? { name: it[0], kind: it[1], use: it[2], damage: it[3], range: it[4], fp: it[5] } : (typeof it === 'string' ? { name: it } : it);
        if (!row?.name) continue;
        // an ability of the abilities library: how it works comes from there (the AI's effects are added)
        const m = bestMatch(String(row.name), library('abilities'));
        if (m) {
            const ab = libraryRow('abilities', m.entry);
            delete ab.auto;
            const fx = effectsText(row.effects);
            if (fx) ab.effects = [ab.effects, fx].filter(Boolean).join('; ');
            sh.abilities.push(ab);
            continue;
        }
        const use = String(row.use ?? row.delivery ?? '').toLowerCase();
        const hitsSaid = String(row.hits ?? row.always_hits ?? '').toLowerCase();
        const aim = String(row.on ?? row.aim ?? row.target ?? '').toLowerCase();
        const resist = resistAttrs().find(r => r && r.toLowerCase() === String(row.resist ?? '').toLowerCase()) || '';
        sh.abilities.push({
            name: String(row.name), kind: String(row.kind ?? ''),
            use: use === 'melee' ? 'melee' : 'ranged',
            aim: ABILITY_AIMS.includes(aim) ? aim : '',
            skill: String(row.skill ?? ''), damage: String(row.damage ?? ''), dmgType: String(row.damage_type ?? row.damageType ?? '').trim().toLowerCase(),
            resist,
            range: digits(row.range ?? row.reach), cost: digits(row.fp ?? row.cost), effect: String(row.effect ?? row.notes ?? ''), effects: effectsText(row.effects),
            dc: row.dc === undefined || row.dc === null ? '' : String(row.dc), save: String(row.save ?? '').toLowerCase() === 'half' ? 'half' : 'none',
            resource: String(row.resource ?? ''), defendWith: String(row.defendWith ?? row.defended_by ?? ''),
            castTime: digits(row.castTime ?? row.cast_time), // hits: auto (always) · direct (rolled, no defense; or an ability with no damage and no delivery) · roll
            hits: /^(auto|yes|true|always)/.test(hitsSaid) ? 'auto' : hitsSaid === 'direct' || use === 'direct' || (!use && !row.damage) ? 'direct' : 'roll',
            ...(row.anywhere === true || /^anywhere$/i.test(String(row.can_target ?? '')) ? { anywhere: true } : {}),
            ...(String(row.charges ?? row.targets ?? '').trim() ? { targets: String(row.charges ?? row.targets).trim() } : {}),
        });
    }
}

/**
 * entry.sheet = { [attribute key]: value…, skills: [[name, attr, level], ...] | {name: level},
 *     traits: [[name, effect], ...] | [name], equipment: [name | {name, category, damage, armor, weight, value}],
 *     abilities: [{name, kind, use, on, skill, damage, damage_type, effects, resist, dc, save, resource, range, fp, anywhere, charges, effect}] }
 */
export function sheetFromLLM(g) {
    const sh = defaultSheet();
    sh.enabled = true; // the LLM made it on request
    sh.created = true;
    if (!g || typeof g !== 'object') return sh;
    for (const k of attrKeys()) if (Number.isFinite(Number(g[k]))) sh.attrs[k] = Math.max(1, Math.min(99, Math.round(Number(g[k]))));
    addSkills(sh, g);
    addTraits(sh, g);
    // a race of the races library: its rows first (free, locked); the AI's own rows of the same name become the race's
    if (typeof g.race === 'string' && g.race.trim()) setRace(sh, raceNamed(g.race));
    addEquipment(sh, g);
    linkAttackSkills(sh); // each attack names its skill (the sheet's skill for that weapon)
    addAbilities(sh, g);
    setHeld(sh, sh.held); // drops a held item the sheet doesn't carry, or an off-hand next to a two-handed one
    return sh;
}
