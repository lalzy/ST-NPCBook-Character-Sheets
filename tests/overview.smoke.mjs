// The Overview scene tab (the sheet's; NPC Book API 21) and LLM-Assist in the New character window.
// node tests/overview.smoke.mjs (needs jsdom and jquery)
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="host"></div></body>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, Event: dom.window.Event, CustomEvent: dom.window.CustomEvent, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver });
const jq = (await import('jquery')).default; const $ = jq.fn ? jq : jq(dom.window); globalThis.$ = $; globalThis.jQuery = $;
const msgs = [];
globalThis.toastr = { info() {}, warning: (t) => msgs.push(t), error: (t) => msgs.push(t), success: (t) => msgs.push(t) };
const popups = [];
class Popup {
  constructor(html, type, _, o = {}) { this.o = o; this.dlg = document.createElement('dialog'); this.dlg.innerHTML = html; document.body.appendChild(this.dlg); popups.push(this); }
  show() { return new Promise(res => { this.answer = (r) => { this.result = r; if (this.o.onClosing && this.o.onClosing(this) === false) return false; this.dlg.remove(); res(r); return true; }; }); }
  static show = { text: (t, h) => msgs.push(h) };
}
let asked = null;
const llmSheet = { race: 'Dragon', Vigor: 9, skills: [['Brawling', 'Vigor', 60]], traits: [['Proud', 'never bows']] };
const context = { name1: 'Ash', powerUserSettings: { persona_description: 'A wandering knight.' }, extensionSettings: {}, saveSettingsDebounced() {}, Popup, POPUP_TYPE: { TEXT: 1, CONFIRM: 2 }, POPUP_RESULT: { AFFIRMATIVE: 1, NEGATIVE: 0 },
  generateRaw: async (o) => { asked = o; return `Here: ${JSON.stringify({ sheet: llmSheet })}`; } };
globalThis.SillyTavern = { getContext: () => context };
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { setRules, normalizeSheet } = await import(`${S}/src/engine/index.js`);
const { CORE_RULES } = await import(`${S}/src/core/core.js`);
const { seedCoreLibraries } = await import(`${S}/src/library/store.js`);
setRules(CORE_RULES); seedCoreLibraries();
const { renderOverview, registerOverview, unregisterOverview } = await import(`${S}/src/ui/sheet/overview.js`);
const tick = () => new Promise(r => setTimeout(r, 20));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok -', m); };
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

const seen = [];
registerOverview({ id: 'prog', label: 'Progression', order: 10, render: (host, ctx) => { seen.push(ctx); host.html('<span class="prog-mark">level 1</span>'); } });
registerOverview({ id: 'early', label: 'First', order: 1, render: (host) => host.html('<span class="early-mark">x</span>') });

const stored = [];
const ctx = { kind: 'user', id: 'user', name: 'Ash', scope: 'persona', data: {} };
const opts = { store: (d) => stored.push(JSON.parse(JSON.stringify(d))), changed() {}, storedSheet: () => null };
const host = $('#host');
renderOverview(host, ctx, opts);
ok(host.find('.gs-ov-new').length === 1, 'no sheet: New character sheet');
ok(!host.find('.gs-ov-sec').length && !host.find('.gs-ov-race').length, 'no sheet: nothing else (no sections, no race)');

// New character sheet → the wand → the LLM's sheet (a creature race) → Create
click(host.find('.gs-ov-new')[0]); await tick();
const p = popups.at(-1);
ok(p.dlg.querySelector('.gs-assist-go'), 'the New character window has the wand');
p.dlg.querySelector('.gs-assist-idea').value = 'a dragon in disguise';
click(p.dlg.querySelector('.gs-assist-go')); await tick(); await tick();
ok(asked && /Ash/.test(asked.prompt) && /wandering knight/.test(asked.prompt) && /dragon in disguise/.test(asked.prompt), 'the LLM is told the name, the persona and the idea');
ok(/"Dragon" \(creature\)/.test(asked.prompt), 'creature races are offered to the LLM too');
ok(p.dlg.querySelector('.gs-race-sel').value === 'Dragon', 'the race picker shows the LLM\'s creature race');
p.answer(1); await tick();
ok(ctx.data.enabled && ctx.data.created && ctx.data.race === 'Dragon', 'Create character takes the LLM\'s sheet (no starting budget)');
ok(stored.length === 1 && stored[0].race === 'Dragon', 'the new sheet is stored at once');

// the sheet is on: race, then the sections in order
ok(host.find('.gs-ov-race').text().includes('Dragon'), 'Overview shows the race');
ok(host.find('.gs-ov-lvl').val() === '1', 'Overview shows the level (the sheet owns it; Core starts at 1)');
{ const n = stored.length; host.find('.gs-ov-lvl').val('3').trigger('change'); ok(ctx.data.level === 3 && stored.length === n + 1, 'the level can be set by hand, and is stored'); }
const order = host.find('.gs-ov-sec').map((_, e) => e.dataset.ov).get();
ok(order.join(',') === 'early,prog', 'sections in their order: ' + order);
ok(host.find('.prog-mark').length === 1 && seen.at(-1).key === 'user' && seen.at(-1).kind === 'user', 'a section gets the character (kind, key)');
unregisterOverview('early');

// a level-up through the Sheet API: the card's draft takes the stored sheet
const lvl = { ...normalizeSheet(ctx.data), attrs: { ...normalizeSheet(ctx.data).attrs, Vigor: 15 } };
opts.storedSheet = () => lvl;
document.dispatchEvent(new CustomEvent('npcbooksheet:changed', { detail: { key: 'user', scope: 'user', source: 'api' } }));
ok(ctx.data.attrs.Vigor === 15, 'a Sheet API change reaches the card\'s draft (Save keeps the level-up)');

// switched off after it was made: the Enable switch
ctx.data.enabled = false;
renderOverview(host, ctx, opts);
ok(host.find('.gs-ov-enable').length === 1 && !host.find('.gs-ov-new').length, 'a made sheet that is off: the Enable switch');
console.log('overview smoke: all ok');
