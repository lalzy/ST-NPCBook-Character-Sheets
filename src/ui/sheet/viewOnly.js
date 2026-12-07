// Playmode: with NPC Book - Progression on and the setting Playmode on, character sheets can't be edited by hand
// (level-ups change them) and nothing new is made by hand (no new rows or library entries: playmode()).
// NPCs are not Playmode's business: adding one by hand is the fallback when the LLM's tracker fails, so it always works.
// Rolls, opening cards, the Enable switch, New character sheet and adding library items to the inventory still work;
// the buttons that don't are hidden, not greyed out.
// Library entries being edited and the New character window are never view-only.
import { settings } from '../../core/context.js';
import { progressionActive } from '../../integrations/progression.js';
import { isLibraryDraft } from '../library.js';
import { creationDrafts } from './guard.js';

/** Is Playmode on now (the setting, with Progression on)? */
export const playmode = () => progressionActive() && settings().playmode !== false;

/** Why something new can't be made by hand now ('' = it can). */
export const playmodeBlock = (what = 'anything new') => (playmode() ? `Playmode: ${what} can't be made by hand (Extensions → NPC Book - Character Sheet → Playmode).` : '');

/**
 * The New character window in Playmode: only what the rules define. Picks from the libraries (+ Trait, + Skill…),
 * the race, the budget's steppers, Exchange… and ✕ on a picked row work; nothing is made or rewritten by hand
 * (no + Create …, no item presets, a picked row's name, stats, effects and blocks can't be changed): otherwise
 * "+ Create skill" makes any skill at all and the rules are circumvented.
 */
export const creationLocked = (data) => !!data && playmode() && creationDrafts.has(data);

/** Is `data` (a sheet being shown) view-only now? */
export const viewOnly = (data) => !!data && playmode() && !isLibraryDraft(data) && !creationDrafts.has(data);

// what still works on a view-only sheet: rolls, opening and closing cards, switching the sheet on / off, a new character,
// the lore toggle, and items from the library into the inventory
const KEEP = '.gs-roll, .gs-attack, .gs-ability-roll, .gs-swap-spell, .gs-cardtoggle, .gs-toggle, .gs-enable-cb, .gs-newchar, .gs-loretoggle, .gs-libadd[data-kind="items"]';

/** Hide an element in Playmode (CSS: .gs-pm-hide { display: none }). */
const HIDE = 'gs-pm-hide';

// the New character window in Playmode: the buttons that make or rewrite rows by hand
const MAKE = ['.gs-add', '.gs-additem', '.gs-libsave', '.gs-rbadd', '.gs-rbdel', '.gs-fxnew', '.gs-fxdel', '.gs-abadd', '.gs-abdel',
    '.gs-abmatadd', '.gs-abmatdel', '.gs-reqadd', '.gs-reqdel', '.gs-reqor', '.gs-optadd', '.gs-optdel', '.gs-addblock', '.gs-delblock',
    '.gs-addgroup', '.gs-delgroup'].join(', ');
// a picked row's own fields that still change: a skill's level (the budget's stepper) and how many of an item
const ROW_KEEP = '.gs-skstep input, .gs-qty';

/** Lock the New character window in Playmode (after every draw and refresh): see creationLocked. */
function applyCreationLock(host) {
    host.find(MAKE).each((_, el) => { el.disabled = true; el.classList.add(HIDE); });
    host.find('[data-list] input, [data-list] select, [data-list] textarea, .gs-card input, .gs-card select, .gs-card textarea')
        .not(ROW_KEEP).not('.gs-loref').each((_, el) => {
            if (el.tagName === 'SELECT' || ['checkbox', 'radio'].includes(el.type)) el.disabled = true; else el.readOnly = true;
        });
    host.find('.gs-addblocks, .gs-optadds').each((_, el) => {
        if (!$(el).find('button, input, select, textarea').not(`.${HIDE}`).length) el.classList.add(HIDE);
    });
}

/**
 * Lock a drawn sheet (after every draw and refresh): its fields read-only, its edit buttons hidden (greyed-out buttons
 * look like missing features), the button rows left empty hidden too, and a line saying why.
 */
export function applyViewOnly(host, data) {
    if (creationLocked(data)) { applyCreationLock(host); return; }
    if (!viewOnly(data)) return;
    host.find('input, select, textarea, button').not(KEEP).each((_, el) => {
        if ((el.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(el.type)) || el.tagName === 'TEXTAREA') el.readOnly = true;
        else el.disabled = true;
        if (el.tagName === 'BUTTON') el.classList.add(HIDE);
    });
    // rows that only hold buttons ("Create item:", "Add block:", [+] options): hidden once none is left
    host.find('.gs-addblocks, .gs-optadds').each((_, el) => {
        if (!$(el).find('button, input, select, textarea').not(`.${HIDE}`).length) el.classList.add(HIDE);
    });
    host.find('.gs-sheet').first().addClass('gs-viewonly');
    if (!host.find('.gs-viewonly-note').length) {
        host.find('.gs-sheet').first().prepend('<div class="gs-viewonly-note gs-dim"><i class="fa-solid fa-lock"></i> Playmode: the sheet changes by level-ups; items from the library can still go in the inventory. Extensions → NPC Book - Character Sheet → turn <b>Playmode</b> off to edit it by hand.</div>');
    }
}
