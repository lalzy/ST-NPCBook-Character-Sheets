// Registers the character sheet as an NPC Book extension (card tab, persona sheet, scene XML, tracker hooks).
import { EXT_ID, TITLE } from '../../core/constants.js';
import { settings, ctx } from '../../core/context.js';
import { defaultSheet, normalizeSheet, toXml, sheetFromLLM, setRace, raceNamed } from '../../engine/index.js';
import { generateInChat } from '../../chat/generation.js';
import { renderSheet } from '../../ui/sheet/index.js';
import { newNpcRule, addSheetToExample } from './prompt.js';
import { sceneButton } from './sceneButton.js';
import { renderInventoryTab } from '../../ui/sheet/inventoryTab.js';
import { renderOverview } from '../../ui/sheet/overview.js';

let npcBook = null;

/** The sheet to send: this chat's copy when it is switched on, else the NPC's library card when that one is on. null = none. */
function sheetFor({ kind, data, instance, id }) {
    const own = data ? normalizeSheet(data) : null;
    if (own?.enabled || kind !== 'char') return own?.enabled ? own : null;
    const tid = instance?.instanceOf ?? id;
    const card = npcBook?.getExtData(tid, EXT_ID, { scope: 'template' });
    const c = card ? normalizeSheet(card) : null;
    return c?.enabled ? c : null;
}

function sceneXml(subject) {
    const s = settings();
    const sheet = sheetFor(subject);
    // A sheet that is on is always sent, also when it still holds only defaults.
    if (!s.enabled || !s.sendXml || !sheet) return '';
    const xml = toXml(sheet);
    if (!xml) return '<sheet></sheet>';
    // Extends NPC Book's own block for this character: everything from the sheet goes inside one <sheet> element.
    return ['<sheet>', ...xml.split('\n').map(l => `  ${l}`), '</sheet>'].join('\n');
}

function instructions({ autoCreate }) {
    const s = settings();
    return s.enabled && autoCreate && generateInChat() ? newNpcRule() : '';
}

/** Put a "sheet" into each new character of NPC Book's example (same switch as the instruction line). */
function transformInstructions(text, { autoCreate } = {}) {
    const s = settings();
    return s.enabled && autoCreate && generateInChat() ? addSheetToExample(text) : undefined;
}

function fromTracker(entry, template) {
    const s = settings();
    const g = entry?.sheet;
    if (!s.enabled || !generateInChat() || !g) return null;
    const sh = sheetFromLLM(g);
    // its race: the sheet's own "race", else the new card's race (NPC Book's Identity); only a race of the races library
    const race = Object.entries(template?.traits || {}).find(([k]) => k.toLowerCase() === 'race')?.[1];
    if (!sh.race && race) setRace(sh, raceNamed(race));
    return sh;
}

/**
 * The card's race is the sheet's while the sheet is on (NPC Book API 20): read-only there. A chat NPC without a sheet
 * of its own that is on uses its card's (as the prompt does).
 */
function lockedTraits({ scope, card, data }) {
    let sh = data ? normalizeSheet(data) : null;
    if (!sh?.enabled && scope === 'instance' && card) {
        const own = npcBook?.getExtData(card.instanceOf ?? card.id, EXT_ID, { scope: 'template' });
        sh = own ? normalizeSheet(own) : null;
    }
    return sh?.enabled && sh.race ? { race: sh.race } : null;
}

/** The sheet's enabled switch or race changed: NPC Book's open card editor shows the race lock as it is now. */
export const traitLocksChanged = () => npcBook?.refreshTraitLocks?.();

const definition = () => ({
    id: EXT_ID,
    label: 'Sheet',
    sheetLabel: 'Character Sheet',
    defaultData: () => defaultSheet(),
    // a scene character's (instance) sheet has no Inventory section: its inventory is on the Inventory scene tab.
    // The NPC's card (template) keeps it.
    cardTab: { label: 'Sheet', icon: 'fa-users-viewfinder', render: (host, { data, template, scope }) => renderSheet(host, data, { prefix: template?.name ? `${template.name}'s` : '', key: template?.id }, { inventory: scope !== 'instance' }), onSave: onSaved },
    personaSheet: { label: 'Character Sheet', icon: 'fa-users-viewfinder', render: (host, { data }) => renderSheet(host, data, { prefix: '', key: 'user' }), onSave: onSaved },
    sceneXml,
    sceneXmlAlways: true, // also asked for NPCs whose chat copy has no sheet, so the card's sheet can be used
    instructions,
    transformInstructions,
    fromTracker,
    lockedTraits,
    sceneButton,
    // the race is shown on the Overview tab, not again on the scene card's State tab (NPC Book API 21)
    lockedTraitsInState: false,
    // The scene card tabs (NPC Book API 14): Overview (API 21 first: the card opens on it; the race, the sections other
    // extensions add through the Sheet API, or New character sheet), then Inventory: Worn & held (the paperdoll) | the items
    sceneTabs: [
        { id: 'overview', label: 'Overview', icon: 'fa-house', iconOnly: true, first: true, kinds: ['char', 'user'], render: renderOverviewFor },
        { id: 'inventory', label: 'Inventory', icon: 'fa-box-open', kinds: ['char', 'user'], wide: true, render: renderInventoryTabFor },
    ],
});

/**
 * An NPC whose chat copy has no sheet of its own uses its card's sheet (as the prompt does): the tab starts from a copy
 * of it, and Save makes it this chat's own copy.
 */
function renderInventoryTabFor(host, ctx) {
    if (ctx.kind === 'char' && !normalizeSheet(ctx.data).enabled) {
        const tid = ctx.instance?.instanceOf ?? ctx.id;
        const card = npcBook?.getExtData(tid, EXT_ID, { scope: 'template' });
        if (card && normalizeSheet(card).enabled) Object.assign(ctx.data, JSON.parse(JSON.stringify(card)));
    }
    const name = ctx.kind === 'user' ? '' : (ctx.instance?.name || ctx.template?.name || '');
    renderInventoryTab(host, ctx.data, { prefix: name ? `${name}'s` : '', key: ctx.kind === 'user' ? 'user' : ctx.id });
}

/**
 * The Overview of a scene character: its sheet as the prompt uses it. A new character (or the Enable switch) is stored
 * at once, where the card stores it (ctx.scope), so the sections (a level-up) read it before the card is saved.
 */
function renderOverviewFor(host, ctx) {
    const key = ctx.kind === 'user' ? 'user' : ctx.id;
    renderOverview(host, ctx, {
        cardSheet: () => (ctx.kind === 'char' ? npcBook?.getExtData(ctx.instance?.instanceOf ?? ctx.id, EXT_ID, { scope: 'template' }) : null),
        storedSheet: () => sheetOfKey(key)?.data || null,
        store: (data) => { if (npcBook?.setExtData(key, EXT_ID, data, { scope: ctx.scope })) sheetChanged(key, ctx.scope, 'ui'); },
        changed: traitLocksChanged,
    });
}

/**
 * What is known of a character for the LLM-Assist of the New character window: { name, about }. You: your persona's
 * name and description. An NPC: its card (name, identity and profile), without other extensions' data.
 */
export function characterInfo(key) {
    const c = ctx();
    if (key === 'user') return { name: String(c.name1 || ''), about: String(c.powerUserSettings?.persona_description || '').trim() };
    const card = npcBook?.getInstance(key) || npcBook?.getTemplate?.(key) || null;
    if (!card) return { name: '', about: '' };
    const { ext, id, instanceOf, ...rest } = card;
    return { name: String(card.name || ''), about: JSON.stringify(rest) };
}

/**
 * A character's NPC Book card fields, for "card: …" requirements (Blessed Virgin: gender, sexual experience):
 * { [field squashed: gender, sexualexperience…]: value }. You: this chat's user (persona); an NPC: its chat copy, else
 * its card. null without NPC Book or without such a character. NPC Book owns these: the sheet only reads them.
 */
export function cardFieldsOf(key) {
    if (!npcBook || !key) return null;
    const card = key === 'user' ? npcBook.getUser?.() : (npcBook.getInstance?.(key) || npcBook.getTemplate?.(key) || null);
    if (!card) return null;
    const sq = (k) => String(k).toLowerCase().replace(/[^a-z0-9]+/g, '');
    const out = {};
    for (const [k, v] of Object.entries(card.traits || {})) if (typeof v === 'string' || typeof v === 'number') out[sq(k)] = String(v);
    for (const k of ['sexualExperience', 'sexuality', 'pronouns', 'height']) if (typeof card[k] === 'string') out[sq(k)] = card[k];
    return out;
}

/** This chat's own copy of your sheet (written by Sheet API v2, e.g. a level-up), or null when the chat uses the persona's. */
export function chatUserSheet() {
    if (!npcBook?.getExtData) return null;
    const own = npcBook.getExtData('user', EXT_ID, { scope: 'user' });
    const persona = npcBook.getPersonaData(EXT_ID);
    return own && JSON.stringify(own) !== JSON.stringify(persona ?? null) ? own : null;
}

/** Your sheet as this chat uses it: the chat's own copy, else the persona's. Raw data or null. */
export function userSheetData() {
    return chatUserSheet() ?? npcBook?.getPersonaData(EXT_ID) ?? null;
}

/**
 * The sheet a scene character uses now (key: 'user' or an NPC id) and where it is stored, or null.
 * `chat`: store your sheet in this chat's copy (so a swipe / delete rolls it back), cloned from the persona's. Every
 * write of the Sheet API passes it: a change made in a chat (a fight's ammo, charges, what you hold or wear) lives in
 * that chat's scene snapshots, never in the persona, which would keep it across swipes, deletes and other chats.
 */
export function sheetOfKey(key, { chat = false } = {}) {
    if (!npcBook) return null;
    if (key === 'user') {
        const own = chatUserSheet();
        const d = own ?? npcBook.getPersonaData(EXT_ID);
        return d ? { data: normalizeSheet(JSON.parse(JSON.stringify(d))), ref: 'user', scope: own || chat ? 'user' : 'persona' } : null;
    }
    const inst = npcBook.getInstance(key);
    if (!inst) return null;
    const own = inst.ext?.[EXT_ID];
    if (own && normalizeSheet(own).enabled) return { data: normalizeSheet(JSON.parse(JSON.stringify(own))), ref: inst.id, scope: 'instance' };
    const card = npcBook.getExtData(inst.instanceOf ?? inst.id, EXT_ID, { scope: 'template' });
    return card && normalizeSheet(card).enabled ? { data: normalizeSheet(card), ref: inst.id, scope: 'instance' } : null;
}

/** Store a scene character's sheet (as found by sheetOfKey) and tell other extensions (npcbooksheet:changed). */
export function storeSheetOfKey(found, data) {
    const ok = !!npcBook?.setExtData(found.ref, EXT_ID, data, { scope: found.scope });
    if (ok) sheetChanged(found.scope === 'persona' || found.scope === 'user' ? 'user' : found.ref, found.scope, 'api');
    return ok;
}

/** npcbooksheet:changed on document: { key ('user' | NPC id | card id), scope, source: 'api' | 'ui' }. */
export function sheetChanged(key, scope, source = 'ui') {
    try { document.dispatchEvent(new CustomEvent('npcbooksheet:changed', { detail: { key, scope, source } })); } catch { /* no DOM */ }
}

/** A sheet saved in NPC Book's editors (NPC Book stored it in the scope it names: the chat's copy or the persona). */
function onSaved({ id, scope } = {}) {
    sheetChanged(scope === 'persona' || scope === 'user' ? 'user' : id, scope, 'ui');
}

export function register(api) {
    npcBook = api;
    api.registerExtension(definition());
    // Run the example hook after other extensions' (e.g. Combat Mode adds an enemy to the example):
    // registering again later moves this extension to the end of NPC Book's list.
    setTimeout(() => { api.unregisterExtension(EXT_ID); api.registerExtension(definition()); }, 3000);
}

/** Register now if NPC Book is loaded, otherwise when it announces itself; warn if it never shows up. */
export function initNpcBook() {
    if (window.NPCBook?.registerExtension) register(window.NPCBook);
    else document.addEventListener('npcbook:ready', (e) => register(e.detail), { once: true });
    setTimeout(() => { if (!window.NPCBook) toastr.warning(`${TITLE} needs the NPC Book extension.`, TITLE); }, 15000);
}
