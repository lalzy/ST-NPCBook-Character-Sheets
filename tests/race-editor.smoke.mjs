// The races library's editor: a race's traits, skills and abilities are cards like a sheet's (name, lore and
// description; a click opens one), not every row open. node tests/race-editor.smoke.mjs (needs jsdom and jquery)
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="host"></div></body>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, Event: dom.window.Event, CustomEvent: dom.window.CustomEvent, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver });
const jq = (await import('jquery')).default; const $ = jq.fn ? jq : jq(dom.window); globalThis.$ = $; globalThis.jQuery = $;
globalThis.toastr = { info() {}, warning() {}, error() {}, success() {} };
const context = { extensionSettings: {}, saveSettingsDebounced() {}, POPUP_TYPE: {}, POPUP_RESULT: {} };
globalThis.SillyTavern = { getContext: () => context };
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { setRules, normalizeSheet } = await import(`${S}/src/engine/index.js`);
const { CORE_RULES } = await import(`${S}/src/core/core.js`);
const { seedCoreLibraries, libraryEntry } = await import(`${S}/src/library/store.js`);
setRules(CORE_RULES); seedCoreLibraries();
const { raceSection } = await import(`${S}/src/ui/sheet/raceEditor.js`);
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok -', m); };
const tick = () => new Promise(r => setTimeout(r, 20));

const draft = normalizeSheet({ enabled: true, races: [structuredClone(libraryEntry('races', 'Russian Doll'))] });
raceSection($('#host'), draft);
const cards = [...document.querySelectorAll('#host .gs-trait')];
ok(cards.length === 2 && cards.every(c => c.classList.contains('gs-closed')), 'its traits are closed cards');
ok(cards.map(c => c.querySelector('.gs-cardname')?.textContent).join() === 'Doll-body,Matryoshka', 'each shows its name');
ok(/silicone shell splits open/.test(cards[1].querySelector('.gs-tdesc')?.textContent || ''), 'and its description');
ok(!document.querySelector('#host .gs-libsave'), 'no save-to-library button on a race\'s rows');
cards[1].querySelector('.gs-cardline').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await tick();
ok(document.querySelector('#host .gs-trait[data-i="1"]:not(.gs-closed) input.gs-tname')?.value === 'Matryoshka', 'a click opens one to edit');
ok(document.querySelectorAll('#host .gs-trait.gs-closed').length === 1, 'the other stays closed');

// an ability a trait brings (Matryoshka: Shed Shell) opens too, to read what it does
const shed = document.querySelector('#host .gs-ability.gs-granted');
ok(shed && /Shed Shell/.test(shed.querySelector('.gs-cardname').textContent), 'a trait\'s ability shows (Shed Shell)');
shed.querySelector('.gs-cardline').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await tick();
const open = document.querySelector('#host .gs-ability.gs-granted:not(.gs-closed)');
ok(open && /shed-shell/.test(open.querySelector('.gs-granteddetails')?.textContent || ''), 'a click opens it: what it does');
open.querySelector('.gs-cardline').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await tick();
ok(!document.querySelector('#host .gs-ability.gs-granted:not(.gs-closed)'), 'and closes it again');

const celestial = normalizeSheet({ enabled: true, races: [structuredClone(libraryEntry('races', 'Celestial'))] });
raceSection($('#host'), celestial);
const song = [...document.querySelectorAll('#host .gs-ability.gs-granted')].find(x => /Maiden Song/.test(x.textContent));
song.querySelector('.gs-cardline').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await tick();
ok(/raise-fallen/.test(document.querySelector('#host .gs-ability.gs-granted:not(.gs-closed) .gs-granteddetails')?.textContent || ''), 'the Celestial\'s Maiden Song opens');

const golem = normalizeSheet({ enabled: true, races: [structuredClone(libraryEntry('races', 'Golem'))] });
raceSection($('#host'), golem);
ok([...document.querySelectorAll('#host .gs-ability.gs-closed .gs-cardname')].map(x => x.textContent).includes('Slam (Golem)'), 'its abilities are closed cards with their names');
const lich = normalizeSheet({ enabled: true, races: [structuredClone(libraryEntry('races', 'Lich'))] });
raceSection($('#host'), lich);
const lv = [...document.querySelectorAll('#host .gs-skillrow')].map(r => r.querySelector('input[data-field="level"]')?.value);
ok(lv.length === 3 && lv.every(v => v === '99'), `the Lich's skills show their level 99 (${lv})`);
console.log('race-editor smoke: all ok');
