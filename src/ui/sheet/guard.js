// Checks on hand edits of a sheet:
//   prerequisites (always): a skill, trait or ability whose `requires` the character doesn't meet can't be picked
//   new-game mode (a setting): an edit that takes the character over the rules' starting budget is undone,
//   unless the sheet's Override mode is on. Library drafts (editing a library) are never checked.
import { shieldPopup, shieldNewest, confirmShielded } from '../popupShield.js';
import { unmetRequires, creationRules, creationAllows, checkCreation, trade, tradeId, sheetTrades, secondaryList } from '../../engine/index.js';
import { num } from '../../utils/number.js';
import { settings, ctx } from '../../core/context.js';
import { libraryEntry } from '../../library/store.js';
import { isLibraryDraft } from '../library.js';
import { esc } from '../../utils/html.js';
import { TITLE } from '../../core/constants.js';

const str = (v) => String(v ?? '').trim();
const lc = (v) => str(v).toLowerCase();
const KIND_WORD = { skills: 'skill', traits: 'trait', abilities: 'ability' };
const BUDGET_KEYS = ['attrs', 'sec', 'skills', 'traits', 'abilities', 'reactions', 'creationTrades'];

/** New-game mode applies to this sheet (the setting is on and the rules have a starting budget). */
export const newGameOn = (data) => !!settings().newGameMode && !!creationRules() && !!data && !isLibraryDraft(data);
/** New-game mode is enforced on this sheet now (on, and the sheet's Override mode is off). */
export const enforcing = (data) => newGameOn(data) && !data.ruleOverride;

/** Show a message in a popup (a toast when popups aren't there). */
export function tell(text) {
    const P = ctx().Popup;
    if (P?.show?.text) { P.show.text(TITLE, `<div class="gs-guardmsg">${esc(text)}</div>`); shieldNewest(); }
    else globalThis.toastr?.warning(text, TITLE);
}

const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/**
 * Prerequisites of `row` (a skill, trait or ability going onto `data`): its own `requires`, else its library entry's.
 * Met (or nothing to check): true. Not met: a popup ("You need the trait Magic Capacity to have this skill.") and false.
 */
export function prereqOk(data, kind, row) {
    if (!KIND_WORD[kind] || !data || isLibraryDraft(data)) return true;
    const name = str(row?.name);
    if (!name) return true;
    const lib = libraryEntry(kind, name);
    const req = str(row?.requires) || str(lib?.requires);
    if (!req) return true;
    // checked against the sheet without this row
    const others = (Array.isArray(data[kind]) ? data[kind] : []).filter(r => r !== row && lc(r?.name) !== lc(name));
    const miss = unmetRequires({ ...data, [kind]: others }, req);
    if (!miss.length) return true;
    const word = kind === 'abilities' ? (str(row.kind) || str(lib?.kind) || 'ability') : KIND_WORD[kind];
    tell(`You need ${joinAnd(miss.map(m => m.need))} to have this ${word} (${name}).`);
    return false;
}

/** The parts of a sheet the starting budget reads (a copy). */
export const budgetSnapshot = (data) => JSON.parse(JSON.stringify(Object.fromEntries(BUDGET_KEYS.map(k => [k, data?.[k]]))));

/** Put a snapshot back, keeping the row objects where the lists are the same length (open rows stay open). */
export function restoreSnapshot(data, snap) {
    for (const k of BUDGET_KEYS) {
        const was = snap[k];
        if (Array.isArray(was) && Array.isArray(data[k]) && data[k].length === was.length) {
            data[k].forEach((row, i) => {
                if (!row || typeof row !== 'object') { data[k][i] = was[i]; return; }
                for (const key of Object.keys(row)) if (!(key in was[i])) delete row[key];
                Object.assign(row, was[i]);
            });
        } else if (Array.isArray(was) && Array.isArray(data[k])) data[k].splice(0, data[k].length, ...was);
        else if (was === undefined) delete data[k];
        else data[k] = was;
    }
}

/** Secondary stats are locked (new-game mode and the rules' creation.lockSecondary): a change away from the base is refused. */
const secGrew = (data, snap) => !!creationRules()?.lockSecondary
    && secondaryList().some(x => Math.abs(num(data.sec?.[x.key])) > Math.abs(num(snap.sec?.[x.key])));

/** In new-game mode: may the sheet go from `snap` (a budget snapshot) to how it is now? Not: a popup and false. */
export function budgetOk(data, snap) {
    if (!snap || !enforcing(data)) return true;
    if (secGrew(data, snap)) {
        tell('New-game mode: these rules work out secondary stats from the attributes only; they can\'t be raised or lowered by hand. Use Override mode (top right of the sheet) to change them anyway.');
        return false;
    }
    const r = creationAllows({ ...data, ...snap }, data);
    if (r.allowed) return true;
    tell(`New-game mode: ${r.reason}${creationRules()?.exchanges?.length ? ' Free up points, or use Exchange to trade points from another pool.' : ''} Override mode (top right of the sheet) builds freely.`);
    return false;
}

/** Run `fn` (an edit of `data`); in new-game mode, undo it when it goes over the budget. Returns false when undone. */
export function guarded(data, fn) {
    if (!enforcing(data)) { fn(); return true; }
    const snap = budgetSnapshot(data);
    fn();
    if (budgetOk(data, snap)) return true;
    restoreSnapshot(data, snap);
    return false;
}

/** Can `row` be added to `data`'s list of `kind` (from a library)? Prerequisites, then the budget (new-game mode). */
export function canAddRow(data, kind, row) {
    if (!prereqOk(data, kind, row)) return false;
    const list = kind === 'items' ? null : kind;
    if (!list || !enforcing(data)) return true;
    const snap = budgetSnapshot(data);
    return budgetOk({ ...data, [list]: [...(data[list] || []), row] }, snap);
}

/** The budget line under the sheet's header (new-game mode, Override off): points available / start, per pool. */
export function budgetLine(data) {
    if (!enforcing(data)) return '<div class="gs-budget" hidden></div>';
    const cr = creationRules();
    const r = checkCreation(data);
    const parts = r.pools.map(p => `<span class="${p.left < 0 ? 'gs-budget-neg' : ''}">${esc(p.label)} <b>${p.left}</b>/${p.start}</span>`).join(' · ');
    const ex = cr.exchanges.length ? ' <button type="button" class="menu_button gs-exchange" title="Re-allocate: trade points from one pool to another, as the rules allow at creation">Exchange…</button>' : '';
    return `<div class="gs-budget ${r.fits ? '' : 'gs-budget-over'}" title="Points available / points to start with, per pool.">
              New-game mode: ${parts}${ex}
            </div>`;
}

/** The Exchange window: make or undo the rules' exchanges on this sheet (each changes what is available). */
export async function openExchange(data, onChange) {
    const cr = creationRules();
    const c = ctx();
    if (!cr || !c.Popup) return;
    const label = (k) => cr.pools.find(p => p.key === k)?.label || k;
    // one section per pool, by what you get: Get | Cost | − [times] +; a button that can't be used now is disabled
    const UNIT = { attributes: ['attribute point', 'attribute points'], skills: ['skill point', 'skill points'], traits: ['trait', 'traits'], abilities: ['ability', 'abilities'] };
    // reaction: counted in steps of reactionStep (a step of a negative modifier is what pays)
    const amount = (n, k, gain = false) => (k === 'reaction'
        ? `${gain ? '+' : '−'}${n * cr.reactionStep} reaction modifier`
        : `${gain ? '+' : ''}${n} ${UNIT[k] ? UNIT[k][n === 1 ? 0 : 1] : esc(label(k))}`);
    const body = () => {
        const r = checkCreation(data);
        const left = r.left;
        const t = sheetTrades(data, cr);
        const pools = r.pools.map(p => `<span class="${p.left < 0 ? 'gs-budget-neg' : ''}">${esc(p.label)} <b>${p.left}</b>/${p.start}</span>`).join(' · ');
        const sections = cr.pools.map(p => {
            const xs = cr.exchanges.filter(x => x.to === p.key);
            if (!xs.length) return '';
            const rows = xs.map(x => {
                const id = tradeId(x);
                const n = t[id] || 0;
                const canDo = left[x.from] >= x.cost;
                const canUndo = n > 0 && left[x.to] >= x.gain;
                return `<div class="gs-xrow" data-id="${esc(id)}">
                    <span class="gs-xget">${amount(x.gain, x.to, true)}</span>
                    <span class="gs-xcost">${amount(x.cost, x.from)}</span>
                    <span class="gs-xctl">
                      <button type="button" class="menu_button gs-xdo" data-dir="-1" ${canUndo ? '' : 'disabled'} title="${canUndo ? 'Undo one: get the cost back' : n ? 'Spent: free up what it gave first' : 'None made'}">−</button>
                      <b class="gs-xn">${n}</b>
                      <button type="button" class="menu_button gs-xdo" data-dir="1" ${canDo ? '' : 'disabled'} title="${canDo ? 'Make one' : `Needs ${amount(x.cost, x.from)} available`}">+</button>
                    </span>
                  </div>`;
            }).join('');
            return `<div class="gs-xsec"><div class="gs-xsechead">${esc(p.label)} <span class="gs-dim">(${left[p.key]} available)</span></div>
                <div class="gs-xrow gs-xhead"><span class="gs-xget">Get</span><span class="gs-xcost">Cost</span><span class="gs-xctl"></span></div>${rows}</div>`;
        }).join('');
        return `<div class="gs-xpools">Available: ${pools}</div><div class="gs-xlist">${sections}</div><div class="gs-dim gs-xmsg"></div>`;
    };
    const html = `<div class="gs-exchange-win"><h3>Exchange (character creation)</h3><div class="gs-xbody">${body()}</div>
      <small class="gs-dim">Each exchange trades points from one pool into another, as these rules allow at creation. Undo one to get its points back (only while they aren't spent).</small></div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.TEXT, '', { okButton: 'Done', wide: false, allowVerticalScrolling: true });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    const dlg = popup.dlg;
    dlg.addEventListener('click', (e) => {
        const b = e.target.closest('.gs-xdo');
        if (!b || b.disabled) return;
        const res = trade(data, b.closest('.gs-xrow').dataset.id, Number(b.dataset.dir), cr);
        dlg.querySelector('.gs-xbody').innerHTML = body();
        if (!res.ok) dlg.querySelector('.gs-xmsg').textContent = res.reason;
        else onChange?.();
    });
    await showing;
    onChange?.();
}

/**
 * Disable the steppers that can't be used now (new-game mode): an attribute's + with no attribute points available,
 * and a locked secondary stat's buttons away from its base. Called after each draw and refresh.
 */
export function applyBudgetState(host, data) {
    const on = enforcing(data);
    const cr = creationRules();
    const attrsLeft = on && cr.pools.some(p => p.key === 'attributes') ? checkCreation(data).left.attributes : null;
    host.find('.gs-stepper[data-cls="attr"] .gs-inc').each((_, el) => {
        const off = on && (attrsLeft === null ? !cr.pools.some(p => p.key === 'attributes') : attrsLeft < 1);
        el.disabled = !!off;
        el.title = off ? 'No attribute points available (lower another attribute, or use Exchange…)' : '+1';
    });
    const lock = on && cr?.lockSecondary;
    host.find('.gs-stepper[data-cls="sec"]').each((_, box) => {
        const v = num(data.sec?.[box.dataset.key]);
        const inc = box.querySelector('.gs-inc'), dec = box.querySelector('.gs-dec'), inp = box.querySelector('input');
        if (inc) inc.disabled = !!lock && v >= 0;
        if (dec) dec.disabled = !!lock && v <= 0;
        if (inp) inp.readOnly = !!lock;
        if (lock) box.title = 'These rules work out secondary stats from the attributes (new-game mode)';
        else box.removeAttribute('title');
    });
}
