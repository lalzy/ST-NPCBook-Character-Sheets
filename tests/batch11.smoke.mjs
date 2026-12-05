// Batch 11: Playmode hides the buttons it turns off (not greyed out). node tests/batch11.smoke.mjs (needs jsdom and jquery)
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="host"></div></body>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, Event: dom.window.Event, CustomEvent: dom.window.CustomEvent, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver });
const jq = (await import('jquery')).default; const $ = jq.fn ? jq : jq(dom.window); globalThis.$ = $; globalThis.jQuery = $;
const msgs = [];
globalThis.toastr = { info() {}, warning: (t) => msgs.push(t), error: (t) => msgs.push(t), success() {} };
const popups = [];
class Popup {
  constructor(html, type, _, o = {}) { this.o = o; this.dlg = document.createElement('dialog'); this.dlg.innerHTML = html; document.body.appendChild(this.dlg); popups.push(this); }
  show() { return new Promise(res => { this.answer = (r) => { this.result = r; if (this.o.onClosing && this.o.onClosing(this) === false) return false; this.dlg.remove(); res(r); return true; }; }); }
  static show = { text: (t, h) => msgs.push(h) };
}
const context = { extensionSettings: {}, saveSettingsDebounced() {}, Popup, POPUP_TYPE: { TEXT: 1, CONFIRM: 2 }, POPUP_RESULT: { AFFIRMATIVE: 1, NEGATIVE: 0 } };
globalThis.SillyTavern = { getContext: () => context };
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { setRules, toXml, normalizeSheet } = await import(`${S}/src/engine/index.js`);
const { CORE_RULES } = await import(`${S}/src/core/core.js`);
const { seedCoreLibraries, library, putLibraryEntry } = await import(`${S}/src/library/store.js`);
setRules(CORE_RULES); seedCoreLibraries();
const { renderSheet } = await import(`${S}/src/ui/sheet/index.js`);
const { createLibraryEntry } = await import(`${S}/src/ui/library.js`);
const { renderInventoryTab } = await import(`${S}/src/ui/sheet/inventoryTab.js`);
const { mountLibrary } = await import(`${S}/src/ui/library.js`);
const libHost = document.createElement('div'); document.body.appendChild(libHost);
mountLibrary(libHost, 'traits', () => {});
const openLibrary = () => click(libHost.querySelector('.lbw-open'));
const tick = () => new Promise(r => setTimeout(r, 20));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok -', m); };
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const shown = (el) => !!el && !$(el).closest('.gs-pm-hide').length;

window.NPCBookProgression = { isEnabled: () => true };
const host = $('#host');
const data = { enabled: true, created: true, attrs: { Body: 6, Mind: 5, Personality: 5 }, skills: [{ name: 'Blades', attr: 'Body', level: 30 }],
  traits: [{ name: 'Tough', effects: 'tough' }], abilities: [{ name: 'Zap', kind: 'spell' }], reactions: [{ name: 'Ugly', groups: [{ who: 'all', mod: -1 }] }],
  equipment: [{ name: 'Sword', qty: 1, blocks: [{ type: 'attack', use: 'melee', damage: '1d6' }] }] };
renderSheet(host, data, { prefix: '', key: 'user' }, { inventory: true });
// open cards: their editors' buttons are hidden too
for (const sel of ['.gs-trait .gs-cardline', '.gs-ability .gs-cardline']) { click(host.find(sel)[0]); await tick(); }
click(host.find('.gs-card[data-i="0"] .gs-toggle')[0]); await tick();

for (const sel of ['.gs-add[data-list="traits"]', '.gs-libadd[data-kind="traits"]', '.gs-libadd[data-kind="skills"]', '.gs-libadd[data-kind="abilities"]',
  '.gs-additem', '.gs-stepper .gs-inc', '.gs-del', '.gs-rbadd', '.gs-abadd', '.gs-addblock', '.gs-optadd', '.gs-qty-step']) {
  const els = host.find(sel).toArray();
  ok(els.length && els.every(el => !shown(el)), `hidden in Playmode: ${sel}`);
}
ok(!host.find('button').toArray().some(b => b.disabled && shown(b)), 'no greyed-out button is left showing');
ok(!host.find('.gs-addblocks, .gs-optadds').toArray().some(el => shown(el) && !$(el).find('button').toArray().some(shown)), 'no empty button row ("Create item:", "Add block:") is left');
ok(shown(host.find('.gs-libadd[data-kind="items"]')[0]) && !host.find('.gs-libadd[data-kind="items"]')[0].disabled, '+ Item (from the library) still shows and works');
ok(['.gs-loretoggle', '.gs-cardtoggle'].every(s => shown(host.find(s)[0])) && host.find('.gs-roll').toArray().every(shown), 'the Lore toggle, card toggles and rolls still show');
ok(shown(host.find('.gs-f[data-field="name"]')[0]) && host.find('.gs-f[data-field="name"]')[0].readOnly, 'fields still show, read-only');

// the library window: no New in Playmode
openLibrary(); await tick();
const lw = popups.at(-1).dlg;
ok(lw.querySelector('.lbw-new').style.display === 'none', 'library window: no New in Playmode');
popups.at(-1).answer(1); await tick();

// the scene card's Inventory tab: no Create new item, Add item (from library) stays
const inv = $('<div>').appendTo(document.body);
renderInventoryTab(inv, data);
click(inv.find('.gs-inv-add')[0]); await tick();
ok(!inv.find('.gs-inv-create').length && inv.find('.gs-inv-lib').length === 1, 'Inventory tab: no Create new item, Add item (from library) stays');

// Playmode off: everything is back
context.extensionSettings.NPC_Book_character_sheet = { ...(context.extensionSettings.NPC_Book_character_sheet || {}), playmode: false };
renderSheet(host, data, { prefix: '', key: 'user' }, { inventory: true });
ok(!host.find('.gs-pm-hide').length && shown(host.find('.gs-add[data-list="traits"]')[0]), 'Playmode off: the buttons are back');
openLibrary(); await tick();
ok(popups.at(-1).dlg.querySelector('.lbw-new').style.display === '', 'Playmode off: the library window has New');
popups.at(-1).answer(1); await tick();
const inv2 = $('<div>').appendTo(document.body);
renderInventoryTab(inv2, data);
click(inv2.find('.gs-inv-add')[0]); await tick();
ok(inv2.find('.gs-inv-create').length === 1, 'Playmode off: Create new item is back');

// the New character window in Playmode: only what the rules define (no + Create skill: no GODSKILL)
context.extensionSettings.NPC_Book_character_sheet.playmode = true;
const { openCreation } = await import(`${S}/src/ui/sheet/creation.js`);
openCreation({ enabled: false }); await tick();
const cw = $(popups.at(-1).dlg);
const draft = cw.find('.gs-createhost').data('gsData');
draft.skills.push({ name: 'Blades', attr: 'Body', level: 10 }); draft.traits.push({ name: 'Tough' }); draft.equipment.push({ name: 'Sword', qty: 1, blocks: [] });
const ch = cw.find('.gs-createhost');
renderSheet(ch, draft, { prefix: '', key: 'user' }, { creation: true }); await tick();
click(ch.find('.gs-trait .gs-cardline')[0]); await tick();
click(ch.find('.gs-card[data-i="0"] .gs-toggle')[0]); await tick();
for (const sel of ['.gs-add[data-list="skills"]', '.gs-add[data-list="traits"]', '.gs-add[data-list="abilities"]', '.gs-additem', '.gs-rbadd', '.gs-fxnew', '.gs-reqadd', '.gs-optadd', '.gs-addblock']) {
  const els = ch.find(sel).toArray();
  ok(els.length && els.every(el => !shown(el)), `New character window, Playmode: hidden ${sel}`);
}
ok(['traits', 'skills', 'abilities', 'items'].every(k => shown(ch.find(`.gs-libadd[data-kind="${k}"]`)[0])), 'New character window, Playmode: picks from the libraries stay');
ok(ch.find('[data-list="skills"][data-field="name"]')[0].readOnly && ch.find('select[data-list="skills"][data-field="attr"]')[0].disabled, 'a picked skill can\'t be renamed or moved to another attribute');
ok(!ch.find('[data-list="skills"][data-field="level"]')[0].readOnly && !ch.find('.gs-attr')[0].readOnly && shown(ch.find('.gs-exchange')[0] || ch.find('.gs-libadd')[0]), 'skill levels, attributes and Exchange… still work');
const n0 = draft.skills.length;
ch.find('.gs-add[data-list="skills"]')[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true })); await tick();
ok(draft.skills.length === n0, '+ Create skill does nothing even if clicked');
popups.at(-1).answer(0); await tick();
console.log('all ok');
