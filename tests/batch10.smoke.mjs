// Batch 10: descriptions (flavor text, never sent to the AI) and Playmode. node tests/batch10.smoke.mjs (needs jsdom and jquery)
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

// ── descriptions ──
const flavor = 'Hair stands on end when it walks by.';
putLibraryEntry('traits', { ...library('traits').find(t => t.name === 'Tough'), description: flavor });
const data = { enabled: true, attrs: { Body: 8, Mind: 5, Personality: 5 }, traits: [{ name: 'Tough', effect: 'hard to hurt', effects: 'tough', description: flavor }],
  skills: [{ name: 'Blades', attr: 'Body', level: 30 }], abilities: [], equipment: [] };
ok(!toXml(normalizeSheet(data)).includes('Hair stands'), 'a description is never in the XML sent to the AI');
const host = $('#host');
renderSheet(host, data, { prefix: '', key: 'user' });
ok(host.find('.gs-desctoggle').length === 1 && /off/.test(host.find('.gs-desctoggle').text()), 'the Descriptions toggle (off by default)');
const sum = () => host.find('.gs-trait .gs-cardsum').first().text();
ok(/tough/.test(sum()) && !sum().includes('Hair'), 'off: a closed trait shows its effects');
click(host.find('.gs-desctoggle')[0]); await tick();
ok(settingsOf().showDescriptions === true && /on/.test(host.find('.gs-desctoggle').text()), 'the toggle turns it on (a setting)');
ok(sum().includes('Hair stands') && !/tough/.test(sum()), 'on: the closed trait shows its description, not its effects');
click(host.find('.gs-desctoggle')[0]); await tick();
// [+] Description on an open row
click(host.find('.gs-trait .gs-cardline')[0]); await tick();
ok(host.find('.gs-trait .gs-descf').val() === flavor && !host.find('.gs-trait .gs-descadd').length, 'an open trait: its Description block, no [+] Description');
click(host.find('.gs-trait .gs-descdel')[0]); await tick();
ok(data.traits[0].description === undefined && host.find('.gs-trait .gs-descadd').length === 1, '✕ removes it; [+] Description is back');
click(host.find('.gs-trait .gs-descadd')[0]); await tick();
ok(data.traits[0].description === '' && host.find('.gs-trait .gs-descf').length === 1, '[+] Description adds an empty one');
// the + Trait picker: the description under the name
click(host.find('.gs-libadd[data-kind="traits"]')[0]); await tick();
const tp = popups.at(-1);
const tough = [...tp.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === 'Tough');
ok(tough.querySelector('.gs-libdesc')?.textContent === flavor, 'the picker shows the description under the name');
tp.answer(1); await tick();

// abilities and items have it too
const aHost = $('<div>').appendTo(document.body);
const aData = { enabled: true, attrs: { Body: 6, Mind: 6, Personality: 5 }, skills: [], traits: [], abilities: [{ name: 'Spark', kind: '', effects: '', description: 'A blue crackle.' }], equipment: [{ name: 'Old ring', qty: 1, blocks: [] }] };
renderSheet(aHost, aData, { prefix: '', key: 'user' }, { inventory: true });
click(aHost.find('.gs-desctoggle')[0]); await tick();
ok(aHost.find('.gs-ability .gs-cardsum').text().includes('A blue crackle.'), 'an ability: its description on the closed card');
click(aHost.find('.gs-desctoggle')[0]); await tick();
click(aHost.find('.gs-ability .gs-cardline')[0]); await tick();
ok(aHost.find('.gs-ability .gs-descf').val() === 'A blue crackle.', 'an open ability: its Description block');
click(aHost.find('.gs-card[data-i="0"] .gs-toggle')[0]); await tick();
const addDesc = [...aHost.find('.gs-optadd')].find(b => b.dataset.opt === 'description');
ok(addDesc, 'an open item: [+] Description');
click(addDesc); await tick();
ok(aHost.find('textarea.gs-descf[data-list="equipment"]').length === 1, 'the item\'s Description field');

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
ok(!pHost.find('.gs-desctoggle')[0].disabled, 'the Descriptions toggle still works');
msgs.length = 0;
ok(await createLibraryEntry('traits', () => {}) === null && /Playmode/.test(msgs.at(-1)), 'no new library entry by hand (Sheet API openCreator, the library window\'s New)');
settingsOf().playmode = false;
ok(!playmode(), 'Playmode off: allowed again');
console.log('all ok');
