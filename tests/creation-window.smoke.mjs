// The New character window (your own sheet): budget, exchange, library picks, refused over-budget edits, Create / Cancel. node tests/creation-window.smoke.mjs (needs jsdom and jquery)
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
const { setRules } = await import(`${S}/src/engine/index.js`);
const { CORE_RULES } = await import(`${S}/src/core/core.js`);
const { seedCoreLibraries, library } = await import(`${S}/src/library/store.js`);
setRules(CORE_RULES); seedCoreLibraries();
const { renderSheet } = await import(`${S}/src/ui/sheet/index.js`);
const tick = () => new Promise(r => setTimeout(r, 20));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok -', m); };
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const data = { enabled: false };
const host = $('#host');
renderSheet(host, data, { prefix: '', key: 'user' });
ok(host.find('.gs-newchar').length === 1, 'your own switched-off sheet shows New character sheet');
ok(!host.find('.gs-enable-cb').length, 'a blank one has no Enable switch');
click(host.find('.gs-newchar')[0]); await tick();
const p = popups.at(-1);
ok(p.dlg.querySelector('.gs-budget') && /Available/.test(p.dlg.querySelector('.gs-budget').textContent), 'the window shows the budget: ' + p.dlg.querySelector('.gs-budget').textContent.replace(/\s+/g, ' ').trim());
ok(!p.dlg.querySelector('.gs-enable-cb'), 'no Enable switch in the window');
ok(p.dlg.querySelector('.gs-exchange'), 'Exchange button');
// raise Vigor past the 0 attribute points: refused
const inc = p.dlg.querySelector('.gs-stepper[data-cls="attr"] .gs-inc');
ok(inc.disabled, 'attribute + is off with no attribute points');
// add a reaction modifier from the library: Ugly
click(p.dlg.querySelector('.gs-libadd[data-kind="reactions"]')); await tick();
const lp = popups.at(-1);
const ugly = [...lp.dlg.querySelectorAll('.gs-librow')].find(r => /Ugly/.test(r.textContent));
click(ugly.querySelector('.gs-libpick-add')); lp.answer(1); await tick();
ok(/Skill points 35\/30/.test(p.dlg.querySelector('.gs-budget').textContent), 'Ugly gives back 5 skill points · ' + p.dlg.querySelector('.gs-budget').textContent);
// everything is listed; what can't be taken yet is faded, with what it needs: no Magic Capacity, so no spells ("0 of N available")
click(p.dlg.querySelector('.gs-libadd[data-kind="abilities"]')); await tick();
const ap = popups.at(-1);
const abRows = [...ap.dlg.querySelectorAll('.gs-librow')];
ok(abRows.length > 0 && abRows.every(r => r.classList.contains('gs-libunmet') && !r.querySelector('.gs-libpick-add')) && /^0 of \d+ available/.test(ap.dlg.querySelector('.gs-libcount').textContent), 'abilities: all listed, faded, none to add · ' + ap.dlg.querySelector('.gs-libcount').textContent);
ok([...ap.dlg.querySelectorAll('.gs-libsec summary b')].map(b => b.textContent).includes('Fire Magic'), 'abilities: in sections by magic school');
ok(/Needs .*Fire Magic/.test(abRows.find(r => r.querySelector('b').textContent === 'Firebolt').querySelector('.gs-libwhy').textContent), 'a faded row says what it needs');
ap.answer(1); await tick();
click(p.dlg.querySelector('.gs-libadd[data-kind="traits"]')); await tick();
const tp0 = popups.at(-1);
const guardian = [...tp0.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === 'Guardian');
ok(guardian && guardian.classList.contains('gs-libunmet') && !guardian.querySelector('.gs-libpick-add'), 'Guardian (Vigor 8) is faded at Vigor 5, not offered');
tp0.answer(1); await tick();
// Acuity 5 → 4 gives a point back, Vigor 5 → 6
click(p.dlg.querySelector('.gs-stepper[data-cls="attr"][data-key="Acuity"] .gs-dec'));
click(p.dlg.querySelector('.gs-stepper[data-cls="attr"][data-key="Vigor"] .gs-inc'));
// a creature's nature (non-earnable) is not offered, and typed by hand it is refused
click(p.dlg.querySelector('.gs-libadd[data-kind="traits"]')); await tick();
const tpn = popups.at(-1);
const flame = [...tpn.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === 'Flame-born');
ok(!flame, 'Flame-born (non-earnable) is not listed at all');
ok(![...tpn.dlg.querySelectorAll('.gs-librow b')].some(b => library('traits').find(t => t.name === b.textContent)?.noEarn === true), 'no non-earnable trait is listed');
// what can be added comes first in each section, then the faded rest, each by name
const secRows = [...tpn.dlg.querySelectorAll('.gs-libsec')].map(sec => [...sec.querySelectorAll('.gs-librow')]);
ok(secRows.every(rs => { const f = rs.map(r => r.classList.contains('gs-libunmet')); return f.indexOf(true) < 0 || !f.slice(f.indexOf(true)).includes(false); }), 'addable rows first, then the faded ones');
ok(secRows.some(rs => rs.some(r => !r.classList.contains('gs-libunmet')) && rs.some(r => r.classList.contains('gs-libunmet'))), 'a section with both kinds (the order is tested)');
ok(secRows.every(rs => { const names = (fade) => rs.filter(r => r.classList.contains('gs-libunmet') === fade).map(r => r.querySelector('b').textContent); return [true, false].every(f => names(f).join('|') === [...names(f)].sort((a, b) => a.localeCompare(b)).join('|')); }), 'each group by name');
tpn.answer(1); await tick();
click(p.dlg.querySelector('.gs-add[data-list="traits"]')); await tick();
const nameIn = p.dlg.querySelector('.gs-f[data-list="traits"][data-field="name"]');
nameIn.dispatchEvent(new window.Event('focusin', { bubbles: true }));
nameIn.value = 'Flame-born'; nameIn.dispatchEvent(new window.Event('input', { bubbles: true })); nameIn.dispatchEvent(new window.Event('change', { bubbles: true }));
ok(/non-earnable/.test(msgs.at(-1)) && !$(p.dlg.querySelector('.gs-createhost')).data('gsData').traits.some(t => t.name === 'Flame-born'), 'Flame-born typed by hand: refused');
const d0 = $(p.dlg.querySelector('.gs-createhost')).data('gsData');
d0.traits = d0.traits.filter(t => String(t.name || '').trim());
$(p.dlg.querySelector('.gs-createhost')).data('gsDraw')();
// three traits from the library (Vigor 6 each): the third is refused (2 traits)
for (const n of ['Tireless', 'Hardy', 'Fleet-footed']) {
  click(p.dlg.querySelector('.gs-libadd[data-kind="traits"]')); await tick();
  const tp = popups.at(-1);
  const row = [...tp.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === n);
  click(row.querySelector('.gs-libpick-add')); tp.answer(1); await tick();
}
ok(msgs.some(m => /Character creation/.test(m)), 'the third trait is refused: ' + msgs.at(-1));
// create: fits → sheet replaced and on
ok(p.answer(1) === true, 'Create character closes (it fits)'); await tick(); await tick();
ok(data.enabled === true && data.traits.length === 2 && data.reactions[0].name === 'Ugly', 'the sheet is the new character, switched on');
ok(host.find('.gs-enable-cb').length === 1 && !host.find('.gs-budget:not([hidden])').length, 'the sheet itself: Enable switch, no budget line');
// over budget in the sheet itself is allowed (no new-game mode on a sheet)
click(host.find('.gs-stepper[data-cls="attr"] .gs-inc')[0]);
ok(data.attrs.Vigor === 7, 'the sheet itself is edited freely (Vigor 6 → 7)');
// a made character switched off: just the Enable switch (no New character sheet)
host.find('.gs-enable-cb').prop('checked', false)[0].dispatchEvent(new window.Event('change', { bubbles: true }));
ok(!host.find('.gs-newchar').length && host.find('.gs-enable-cb').length === 1, 'made, switched off: Enable switch only');
host.find('.gs-enable-cb').prop('checked', true)[0].dispatchEvent(new window.Event('change', { bubbles: true }));
ok(data.enabled === true && host.find('.gs-stepper').length, 'switched back on');
// a new character that doesn't fit stays open (an NPC without a sheet)
const npc0 = $('<div>').appendTo(document.body);
const npcData = { enabled: false };
renderSheet(npc0, npcData, { prefix: "Bo's", key: 'bo' });
click(npc0.find('.gs-newchar')[0]); await tick();
const p2 = popups.at(-1);
const draft2 = $(p2.dlg.querySelector('.gs-createhost')).data('gsData');
draft2.abilities.push({ name: 'Fireball' }); // forced past the budget (0 abilities)
ok(p2.answer(1) === false && msgs.at(-1).includes('Abilities'), 'Create character stays open while it does not fit');
ok(p2.answer(0) === true, 'Cancel closes'); await tick();
ok(npcData.enabled === false && !npcData.created, 'cancelled: nothing made');

// an NPC without a sheet: New character sheet too
const npcHost = $('<div>').appendTo(document.body);
renderSheet(npcHost, { enabled: false }, { prefix: "Mira's", key: 'mira' });
ok(npcHost.find('.gs-newchar').length === 1, 'an NPC without a sheet: New character sheet');

// Progression on, Allow changing character sheets off: view only (rolls still work)
window.NPCBookProgression = { isEnabled: () => true };
const vHost = $('<div>').appendTo(document.body);
const vData = { enabled: true, attrs: { Vigor: 6, Acuity: 5, Guile: 5 }, skills: [{ name: 'Blades', attr: 'Vigor', level: 30 }] };
renderSheet(vHost, vData, { prefix: '', key: 'user' });
ok(vHost.find('.gs-viewonly-note').length === 1, 'view-only note');
ok(vHost.find('.gs-stepper[data-cls="attr"] .gs-inc')[0].disabled && vHost.find('.gs-f[data-field="name"]')[0].readOnly, 'steppers off, fields read-only');
ok(vHost.find('.gs-stepper[data-cls="attr"] .gs-inc').hasClass('gs-pm-hide') && !vHost.find('.gs-f[data-field="name"]').hasClass('gs-pm-hide'), 'steppers hidden (batch 11), fields still shown');
ok(!vHost.find('.gs-roll')[0]?.disabled, 'rolls still work');
context.extensionSettings.NPC_Book_character_sheet = { ...(context.extensionSettings.NPC_Book_character_sheet || {}), playmode: false };
renderSheet(vHost, vData, { prefix: '', key: 'user' });
ok(!vHost.find('.gs-viewonly-note').length && !vHost.find('.gs-stepper[data-cls="attr"] .gs-inc')[0].disabled, 'Playmode off: editable again');

// outlines: a skill or ability with a color gets one in that color; traits green / red
const cHost = $('<div>').appendTo(document.body);
renderSheet(cHost, { enabled: true, skills: [{ name: 'Fire Magic', attr: 'Acuity', level: 30, color: '#e53935' }, { name: 'Blades', attr: 'Vigor', level: 30 }],
  traits: [{ name: 'Tough' }, { name: 'Frail', kind: 'negative' }] }, { prefix: '', key: 'user' });
const fire = cHost.find('.gs-skillrow')[0];
ok(fire.classList.contains('gs-outlined') && fire.getAttribute('style').includes('#e53935'), 'Fire Magic: outlined red');
ok(!cHost.find('.gs-skillrow')[1].classList.contains('gs-outlined'), 'Blades: no outline');
ok(cHost.find('.gs-trait-positive').length === 1 && cHost.find('.gs-trait-negative').length === 1, 'traits: positive and negative outlines');
// [+] Color on an open ability and on a skill
const { openRows } = await import(`${S}/src/ui/sheet/cards.js`);
const abData = { enabled: true, abilities: [{ name: 'Zap', kind: 'spell' }], skills: [{ name: 'Lore', attr: 'Acuity', level: 30 }] };
openRows.add(abData.abilities[0]); openRows.add(abData.skills[0]);
const aHost = $('<div>').appendTo(document.body);
renderSheet(aHost, abData, { prefix: '', key: 'user' });
click(aHost.find('.gs-abadd[data-opt="color"]')[0]);
const col = aHost.find('.gs-ability input[type="color"]')[0];
col.value = '#4dd0e1'; col.dispatchEvent(new window.Event('change', { bubbles: true }));
ok(abData.abilities[0].color === '#4dd0e1' && aHost.find('.gs-ability')[0].classList.contains('gs-outlined'), 'ability [+] Color: outlined');
click(aHost.find('.gs-rbadd[data-type="color"]')[0]);
const scol = aHost.find('.gs-rbcolor')[0];
scol.value = '#9c6ade'; scol.dispatchEvent(new window.Event('change', { bubbles: true }));
ok(abData.skills[0].color === '#9c6ade', 'skill [+] Color');
// the library pick list is outlined too: traits green / red, spells their school's color
click(aHost.find('.gs-libadd[data-kind="traits"]')[0]); await tick();
const olp = popups.at(-1);
const rowOf = (n) => [...olp.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === n);
ok(rowOf('Frail').classList.contains('gs-outlined') && rowOf('Frail').getAttribute('style').includes('#e53935'), 'pick list: a negative trait outlined red');
olp.answer(1); await tick();
// a flaw pays for a third trait in the New character window
const fHost = $('<div>').appendTo(document.body);
const fData = { enabled: false };
renderSheet(fHost, fData, { prefix: '', key: 'user' });
click(fHost.find('.gs-newchar')[0]); await tick();
const fp = popups.at(-1);
const pickTrait = async (n) => { click(fp.dlg.querySelector('.gs-libadd[data-kind="traits"]')); await tick(); const tp = popups.at(-1); const r = [...tp.dlg.querySelectorAll('.gs-librow')].find(x => x.querySelector('b').textContent === n); click(r.querySelector('.gs-libpick-add')); tp.answer(1); await tick(); };
await pickTrait('Frail');
ok(/Traits 3\/2/.test(fp.dlg.querySelector('.gs-budget').textContent), 'Frail: 3 traits available');
const before = msgs.length;
await pickTrait('Hemophiliac');
ok(/Traits 4\/2/.test(fp.dlg.querySelector('.gs-budget').textContent) && msgs.length === before, 'two flaws: 4 traits');
await pickTrait('Clumsy');
ok(/At most 2 negative traits/.test(msgs.at(-1)) && /Traits 4\/2/.test(fp.dlg.querySelector('.gs-budget').textContent), 'a third flaw is refused');
ok(fp.answer(1) === true, 'creates'); await tick();

// races: your own character picks a playable race (an NPC also a creature); its rows are free and locked
const rHost = $('<div>').appendTo(document.body);
const rData = { enabled: false };
renderSheet(rHost, rData, { prefix: '', key: 'user' });
click(rHost.find('.gs-newchar')[0]); await tick();
const rp = popups.at(-1);
const sel = rp.dlg.querySelector('.gs-race-sel');
ok([...sel.options].map(o => o.value).join() === 'Human,Elf,Dwarf,Orc,Beastkin (Wolf),Beastkin (Cat)', 'your own character: only playable races');
sel.value = 'Elf'; sel.dispatchEvent(new window.Event('change', { bubbles: true })); await tick();
ok(/Traits 2\/2/.test(rp.dlg.querySelector('.gs-budget').textContent), 'Elf: Frail is free (no trait point back)');
ok(rp.dlg.querySelectorAll('.gs-racelock').length >= 3 && !rp.dlg.querySelector('.gs-trait .gs-del'), 'the race\'s rows are locked');
ok(rp.answer(1) === true, 'creates the elf'); await tick();
ok(rData.race === 'Elf' && rData.traits.some(t => t.name === 'Frail' && t.race === 'Elf'), 'the sheet is an elf');
const nHost = $('<div>').appendTo(document.body);
renderSheet(nHost, { enabled: false }, { prefix: "Wolf's", key: 'wolf' });
click(nHost.find('.gs-newchar')[0]); await tick();
const np = popups.at(-1);
ok([...np.dlg.querySelectorAll('.gs-race-sel optgroup option')].some(o => o.value === 'Wolf'), 'an NPC: creatures too');
np.answer(0); await tick();
