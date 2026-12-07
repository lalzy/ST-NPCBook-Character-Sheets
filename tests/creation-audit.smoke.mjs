// Audited creation bugs: requirements refunded when lost, rule-defining blocks locked at creation, skill − / + steppers. node tests/creation-audit.smoke.mjs (needs jsdom and jquery)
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
const { setRules, checkCreation } = await import(`${S}/src/engine/index.js`);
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
click(host.find('.gs-newchar')[0]); await tick();
const p = popups.at(-1);
const draft = () => $(p.dlg.querySelector('.gs-createhost')).data('gsData');
const redraw = () => $(p.dlg.querySelector('.gs-createhost')).data('gsDraw')();
const step = (key, dir) => click(p.dlg.querySelector(`.gs-stepper[data-cls="attr"][data-key="${key}"] .gs-${dir}`));
// Acuity 6 (Vigor 4): Magic Capacity, then Fire Magic (needs the trait)
step('Vigor', 'dec'); step('Acuity', 'inc');
const add = async (kind, name) => {
  click(p.dlg.querySelector(`.gs-libadd[data-kind="${kind}"]`)); await tick();
  const lp = popups.at(-1);
  const row = [...lp.dlg.querySelectorAll('.gs-librow')].find(r => r.querySelector('b').textContent === name);
  if (row) click(row.querySelector('.gs-libpick-add'));
  lp.answer(1); await tick();
  return !!row;
};
ok(await add('traits', 'Magic Capacity'), 'Magic Capacity is offered at Acuity 6');
ok(await add('skills', 'Fire Magic'), 'Fire Magic is offered with Magic Capacity');
ok(draft().traits.some(t => t.name === 'Magic Capacity') && draft().skills.some(s => s.name === 'Fire Magic'), 'both on the draft');
const before = checkCreation(draft()).left;
// Acuity back to 5: Magic Capacity is no longer met, so it comes off, and Fire Magic with it; their points are back
step('Acuity', 'dec');
ok(!draft().traits.some(t => t.name === 'Magic Capacity'), 'Magic Capacity removed once Acuity is 5');
ok(!draft().skills.some(s => s.name === 'Fire Magic'), 'Fire Magic removed with it');
const after = checkCreation(draft()).left;
ok(after.traits === before.traits + 1 && after.skills > before.skills, `points back: traits ${before.traits} → ${after.traits}, skills ${before.skills} → ${after.skills}`);
ok(msgs.some(m => /Magic Capacity.*no longer/.test(m)), 'said so: ' + msgs.at(-1));
// a trait at creation: no Set as negative, no Stat increase
ok(await add('traits', 'Frail'), 'a flaw (Frail)');
redraw();
const tg = [...p.dlg.querySelectorAll('.gs-trait')].find(t => /Frail/.test(t.innerHTML))?.querySelector('.gs-cardtoggle');
if (tg) { tg.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })); await tick(); }
ok(p.dlg.querySelector('.gs-trait .gs-rbadd[data-type="noearn"]'), 'the trait is open (its blocks show)');
ok(!p.dlg.querySelector('.gs-rbadd[data-type="negative"]') && !p.dlg.querySelector('.gs-rbadd[data-type="up"]') && !p.dlg.querySelector('.gs-rbdel[data-type="negative"]') && !p.dlg.querySelector('.gs-rbdel[data-type="stat"]'), 'no Set as negative / Stat increase buttons, and the flaw\'s negative mark and stat changes can\'t be removed at creation');
// skills: − / + like attributes; − off at the baseline, + off without skill points
ok(await add('skills', 'Athletics'), 'Athletics added');
redraw();
const sk = () => [...p.dlg.querySelectorAll('.gs-stepper[data-cls="skill"]')].find(b => draft().skills[Number(b.dataset.i)]?.name === 'Athletics');
ok(sk() && sk().querySelector('.gs-dec').disabled, 'skill − is off at its starting level (5)');
click(sk().querySelector('.gs-inc'));
ok(Number(draft().skills.find(s => s.name === 'Athletics').level) === 6, 'skill + raises it to 6');
ok(!sk().querySelector('.gs-dec').disabled, 'skill − is on above its starting level');
click(sk().querySelector('.gs-dec'));
ok(Number(draft().skills.find(s => s.name === 'Athletics').level) === 5, 'skill − lowers it to 5');
const d = draft(); const ath = d.skills.find(s => s.name === 'Athletics');
ath.level = 5 + checkCreation(d).left.skills; redraw();
ok(checkCreation(draft()).left.skills === 0 && sk().querySelector('.gs-inc').disabled, 'skill + is off with no skill points left');
console.log('all ok');
