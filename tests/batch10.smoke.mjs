// Batch 10: lore (flavor text, never sent to the AI), a trait's description and Playmode. node tests/batch10.smoke.mjs (needs jsdom and jquery)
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
const { playmode } = await import(`${S}/src/ui/sheet/viewOnly.js`);
const tick = () => new Promise(r => setTimeout(r, 20));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok -', m); };
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const settingsOf = () => context.extensionSettings.NPC_Book_character_sheet;

// ── lore (flavor text, never sent to the AI) and a trait's description (what it does, never its story note) ──
const flavor = 'Hair stands on end when it walks by.';
putLibraryEntry('traits', { ...library('traits').find(t => t.name === 'Tough'), lore: flavor });
const data = { enabled: true, attrs: { Body: 8, Mind: 5, Personality: 5 }, traits: [{ name: 'Tough', effect: 'hard to hurt', effects: 'tough', lore: flavor, description: '+3 Health and +1 Limb Health.' }],
  skills: [{ name: 'Blades', attr: 'Body', level: 30 }], abilities: [], equipment: [] };
const xml = toXml(normalizeSheet(data));
ok(!xml.includes('Hair stands') && !xml.includes('+3 Health and'), 'neither lore nor description is in the XML sent to the AI');
ok(xml.includes('hard to hurt'), 'the story note is');
const host = $('#host');
renderSheet(host, data, { prefix: '', key: 'user' });
const card = () => host.find('.gs-trait').first();
ok(/Tough\s*\|\s*Hair stands/.test(card().find('.gs-cardline').text()), 'a closed trait: Name | Lore');
ok(card().find('.gs-tdesc').text() === '+3 Health and +1 Limb Health.', 'then its description');
ok(!card().text().includes('hard to hurt'), 'never its story note');
ok(host.find('.gs-loretoggle').length === 1 && /off/.test(host.find('.gs-loretoggle').text()), 'the Lore toggle (off by default)');
click(host.find('.gs-loretoggle')[0]); await tick();
ok(settingsOf().showLore === true && /on/.test(host.find('.gs-loretoggle').text()), 'the toggle turns it on (a setting)');
click(host.find('.gs-loretoggle')[0]); await tick();
// an open trait: Lore, Description and Story note fields; no [+] Lore block
click(host.find('.gs-trait .gs-cardline')[0]); await tick();
ok(host.find('.gs-trait .gs-tlore').val() === flavor && host.find('.gs-trait .gs-tdescf').val() === '+3 Health and +1 Limb Health.' && host.find('.gs-trait .gs-effect').val() === 'hard to hurt', 'an open trait: Lore, Description, Story note');
ok(!host.find('.gs-trait .gs-loreadd').length, 'no [+] Lore on a trait (its own field)');
// the + Trait picker: Name | Lore, then the description; never the story note
click(host.find('.gs-libadd[data-kind="traits"]')[0]); await tick();
const tp = popups.at(-1);
const tough = [...tp.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === 'Tough');
ok(tough.querySelector('.gs-lorename')?.textContent === flavor, 'the picker shows the lore after the name');
ok(tough.querySelector('.gs-libtdesc')?.textContent === '+3 Health and +1 Limb Health.', 'and the description under it');
const iw = [...tp.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === 'Iron Will');
ok(!iw.textContent.includes('Unshakeable will'), 'never a story note');
tp.answer(1); await tick();

// abilities and items have [+] Lore
const aHost = $('<div>').appendTo(document.body);
const aData = { enabled: true, attrs: { Body: 6, Mind: 6, Personality: 5 }, skills: [], traits: [], abilities: [{ name: 'Spark', kind: '', effects: '', lore: 'A blue crackle.' }], equipment: [{ name: 'Old ring', qty: 1, blocks: [] }] };
renderSheet(aHost, aData, { prefix: '', key: 'user' }, { inventory: true });
click(aHost.find('.gs-loretoggle')[0]); await tick();
ok(aHost.find('.gs-ability .gs-cardsum').text().includes('A blue crackle.'), 'an ability: its lore on the closed card (toggle on)');
click(aHost.find('.gs-loretoggle')[0]); await tick();
click(aHost.find('.gs-ability .gs-cardline')[0]); await tick();
ok(aHost.find('.gs-ability .gs-loref').val() === 'A blue crackle.', 'an open ability: its Lore block');
click(aHost.find('.gs-ability .gs-loredel')[0]); await tick();
ok(aData.abilities[0].lore === undefined && aHost.find('.gs-ability .gs-loreadd').length === 1, '✕ removes it; [+] Lore is back');
click(aHost.find('.gs-card[data-i="0"] .gs-toggle')[0]); await tick();
const addLore = [...aHost.find('.gs-optadd')].find(b => b.dataset.opt === 'lore');
ok(addLore, 'an open item: [+] Lore');
click(addLore); await tick();
ok(aHost.find('textarea.gs-loref[data-list="equipment"]').length === 1, 'the item\'s Lore field');

// ── Playmode (with Progression on) ──
window.NPCBookProgression = { isEnabled: () => true };
ok(playmode(), 'Playmode is on by default with Progression on');
const pHost = $('<div>').appendTo(document.body);
const pData = { enabled: true, attrs: { Body: 6, Mind: 5, Personality: 5 }, skills: [], traits: [], abilities: [], equipment: [] };
renderSheet(pHost, pData, { prefix: '', key: 'user' }, { inventory: true });
ok(pHost.find('.gs-add[data-list="traits"]')[0].disabled && pHost.find('.gs-libadd[data-kind="traits"]')[0].disabled, 'no new or library traits by hand');
ok(pHost.find('.gs-add[data-list="traits"]').hasClass('gs-pm-hide') && pHost.find('.gs-libadd[data-kind="traits"]').hasClass('gs-pm-hide'), 'batch 11: hidden, not greyed out');
ok(pHost.find('.gs-additem')[0].disabled, 'no new items (presets) by hand');
const itemAdd = pHost.find('.gs-libadd[data-kind="items"]')[0];
ok(itemAdd && !itemAdd.disabled, '+ Item (from the library) still works');
click(itemAdd); await tick();
const ip = popups.at(-1);
click(ip.dlg.querySelector('.gs-libpick-add')); ip.answer(1); await tick();
ok(pData.equipment.length === 1, 'an item from the library goes into the inventory');
ok(!pHost.find('.gs-loretoggle')[0].disabled, 'the Lore toggle still works');
msgs.length = 0;
ok(await createLibraryEntry('traits', () => {}) === null && /Playmode/.test(msgs.at(-1)), 'no new library entry by hand (Sheet API openCreator, the library window\'s New)');
settingsOf().playmode = false;
ok(!playmode(), 'Playmode off: allowed again');
console.log('all ok');
