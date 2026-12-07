// Checks on hand edits of a sheet:
//   prerequisites (always): a skill, trait or ability whose `requires` the character doesn't meet can't be picked
//   character creation (the New character window's draft only): an edit that takes the character over the rules'
//   starting budget is undone. A sheet itself is never checked against the budget (it can grow past it by level-ups).
import { shieldPopup, shieldNewest } from '../popupShield.js';
import { unmetRequires, pickableAbility, traitLock, creationRules, creationAllows, checkCreation, trade, tradeId, sheetTrades, secondaryList } from '../../engine/index.js';
import { num } from '../../utils/number.js';
import { ctx } from '../../core/context.js';
import { libraryEntry } from '../../library/store.js';
import { isLibraryDraft } from '../library.js';
import { esc } from '../../utils/html.js';
import { TITLE } from '../../core/constants.js';
import { stepSkill, canStepSkill } from './mutations.js';
import { cardVars } from '../../integrations/npcBook/owner.js';

const str = (v) => String(v ?? '').trim();
const lc = (v) => str(v).toLowerCase();
const KIND_WORD = { skills: 'skill', traits: 'trait', abilities: 'ability' };
const BUDGET_KEYS = ['attrs', 'sec', 'skills', 'traits', 'abilities', 'reactions', 'creationTrades'];

/** The drafts of the New character window (ui/sheet/creation.js): the only sheets checked against the budget. */
export const creationDrafts = new WeakSet();
/** The starting budget is enforced on this draft (a creation draft, and the rules have a budget). */
export const enforcing = (data) => !!data && creationDrafts.has(data) && !!creationRules();

/** Show a message in a popup (a toast when popups aren't there). */
export function tell(text) {
    const P = ctx().Popup;
    if (P?.show?.text) { P.show.text(TITLE, `<div class="gs-guardmsg">${esc(text)}</div>`); shieldNewest(); }
    else globalThis.toastr?.warning(text, TITLE);
}

const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** A trait a new character can't take: non-earnable itself or in its library entry (a creature's nature: Flame-born). */
export const nonEarnable = (row) => row?.noEarn === true || libraryEntry('traits', str(row?.name))?.noEarn === true;

/**
 * An ability a new character can't take: the rules split spells (spellKinds) and it is not one. Its own kind, else its
 * library entry's; one with no kind yet (made by hand, the kind not picked) waits for the Create character check.
 */
export const unpickable = (row, final = false) => {
    if (!row || row.grantedBy || str(row.race)) return false;
    const k = str(row.kind) ? row : libraryEntry('abilities', str(row.name));
    if (!k || (!final && !str(k.kind))) return false;
    return !pickableAbility(k);
};

/**
 * Prerequisites of `row` (a skill, trait or ability going onto `data`): its own `requires`, else its library entry's.
 * Met (or nothing to check): true. Not met: a popup ("You need the trait Magic Capacity to have this skill.") and false.
 */
export function prereqOk(data, kind, row) {
    if (!KIND_WORD[kind] || !data || isLibraryDraft(data)) return true;
    const name = str(row?.name);
    if (!name) return true;
    // a new character (the New character window) can't take a non-earnable trait
    if (kind === 'traits' && enforcing(data) && nonEarnable(row)) {
        tell(`${name} can't be taken by a new character (non-earnable). Add it on the sheet afterwards for a unique character.`);
        return false;
    }
    // a new character can't take an ability that is not a spell when the rules split spells: those are earned
    if (kind === 'abilities' && enforcing(data) && unpickable(row)) {
        tell(`${name} can't be taken by a new character: only spells can be picked (it is earned). Add it on the sheet afterwards.`);
        return false;
    }
    // another trait shuts the rest out (locksTraits: a sold soul)
    const others0 = { ...data, [kind]: (Array.isArray(data[kind]) ? data[kind] : []).filter(r => r !== row) };
    const locked = traitLock(others0, kind, row);
    if (locked) { tell(`Can't take ${name}: ${locked}.`); return false; }
    const lib = libraryEntry(kind, name);
    const req = str(row?.requires) || str(lib?.requires);
    if (!req) return true;
    // checked against the sheet without this row
    const others = (Array.isArray(data[kind]) ? data[kind] : []).filter(r => r !== row && lc(r?.name) !== lc(name));
    const miss = unmetRequires({ ...data, [kind]: others }, req, cardVars(data));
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

/** Secondary stats are locked (creation and the rules' creation.lockSecondary): a change away from the base is refused. */
const secGrew = (data, snap) => !!creationRules()?.lockSecondary
    && secondaryList().some(x => Math.abs(num(data.sec?.[x.key])) > Math.abs(num(snap.sec?.[x.key])));

/** At creation: may the draft go from `snap` (a budget snapshot) to how it is now? Not: a popup and false. */
export function budgetOk(data, snap, on = enforcing(data)) {
    if (!snap || !on) return true;
    if (secGrew(data, snap)) {
        tell('Character creation: these rules work out secondary stats from the attributes only; they can\'t be raised or lowered by hand.');
        return false;
    }
    const r = creationAllows({ ...data, ...snap }, data);
    if (r.allowed) return true;
    tell(`Character creation: ${r.reason}${creationRules()?.exchanges?.length ? ' Free up points, or use Exchange to trade points from another pool.' : ''}`);
    return false;
}

/** The requirements of a sheet row: its own `requires`, else its library entry's. */
const requiresOf = (kind, row) => str(row?.requires) || str(libraryEntry(kind, str(row?.name))?.requires);

/**
 * Character creation (a creation draft only): a skill, trait or ability whose requirements the draft no longer meets
 * (Magic Capacity once Acuity is lowered below what it needs, a spell once that trait is gone) comes off the sheet, and
 * what it cost is back in its pool. Repeated until everything left is met (one removal can take another's requirement).
 * A race's rows stay. Returns the names taken off, with what each one needed: [{ name, need }].
 */
export function dropUnmet(data) {
    const gone = [];
    if (!enforcing(data)) return gone;
    for (let again = true, guard = 0; again && guard < 50; guard++) {
        again = false;
        for (const kind of Object.keys(KIND_WORD)) {
            const list = Array.isArray(data[kind]) ? data[kind] : [];
            const i = list.findIndex(row => {
                if (!str(row?.name) || str(row?.race)) return false;
                const req = requiresOf(kind, row);
                return !!req && unmetRequires({ ...data, [kind]: list.filter(r => r !== row && lc(r?.name) !== lc(row.name)) }, req, cardVars(data)).length > 0;
            });
            if (i < 0) continue;
            const row = list[i];
            const others = list.filter(r => r !== row && lc(r?.name) !== lc(row.name));
            gone.push({ name: str(row.name), need: unmetRequires({ ...data, [kind]: others }, requiresOf(kind, row), cardVars(data)).map(m => m.need) });
            list.splice(i, 1);
            again = true;
        }
    }
    return gone;
}

/** Say what dropUnmet took off (nothing when nothing was). */
export function tellDropped(gone) {
    if (gone.length) tell(`Character creation: ${joinAnd(gone.map(g => `${g.name} (needs ${joinAnd(g.need)})`))} no longer ${gone.length === 1 ? 'meets its' : 'meet their'} requirements and ${gone.length === 1 ? 'was' : 'were'} removed; ${gone.length === 1 ? 'its' : 'their'} points are back.`);
}

/** Run `fn` (an edit of `data`); on a creation draft, undo it when it goes over the budget. Returns false when undone. */
export function guarded(data, fn) {
    if (!enforcing(data)) { fn(); return true; }
    const snap = budgetSnapshot(data);
    fn();
    const gone = dropUnmet(data);
    if (budgetOk(data, snap)) { tellDropped(gone); return true; }
    restoreSnapshot(data, snap);
    return false;
}

/** Can `row` be added to `data`'s list of `kind` (from a library)? Prerequisites, then the budget (creation draft). */
export function canAddRow(data, kind, row) {
    if (!prereqOk(data, kind, row)) return false;
    const list = kind === 'items' ? null : kind;
    if (!list || !enforcing(data)) return true;
    const snap = budgetSnapshot(data);
    return budgetOk({ ...data, [list]: [...(data[list] || []), row] }, snap, true);
}

/** The budget line under the sheet's header (creation draft only): points available / start, per pool. */
export function budgetLine(data) {
    if (!enforcing(data)) return '<div class="gs-budget" hidden></div>';
    const cr = creationRules();
    const r = checkCreation(data);
    const parts = r.pools.map(p => `<span class="${p.left < 0 ? 'gs-budget-neg' : ''}">${esc(p.label)} <b>${p.left}</b>/${p.start}</span>`).join(' · ');
    const ex = cr.exchanges.length ? ' <button type="button" class="menu_button gs-exchange" title="Re-allocate: trade points from one pool to another, as the rules allow at creation">Exchange…</button>' : '';
    return `<div class="gs-budget ${r.fits ? '' : 'gs-budget-over'}" title="Points available / points to start with, per pool.">
              Available: ${parts}${ex}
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
 * Disable the steppers that can't be used now (creation draft): an attribute's + with no attribute points available,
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
    // a skill's − at its baseline (or 0 points); its + when the step would take the draft over its skill points
    host.find('.gs-stepper[data-cls="skill"]').each((_, box) => {
        const i = Number(box.dataset.i), field = box.dataset.field;
        const dec = box.querySelector('.gs-dec'), inc = box.querySelector('.gs-inc');
        if (dec) { dec.disabled = !canStepSkill(data, i, field, -1); dec.title = dec.disabled ? (field === 'points' ? 'No points to take off' : 'At the skill\'s starting level') : '-1'; }
        if (!inc) return;
        let over = false;
        if (on && data.skills?.[i]) {
            const trial = JSON.parse(JSON.stringify(data));
            stepSkill(trial, i, field, 1);
            over = !creationAllows(data, trial).allowed;
        }
        inc.disabled = over;
        inc.title = over ? 'No skill points available (free some up, or use Exchange…)' : '+1';
    });
    const lock = on && cr?.lockSecondary;
    host.find('.gs-stepper[data-cls="sec"]').each((_, box) => {
        const v = num(data.sec?.[box.dataset.key]);
        const inc = box.querySelector('.gs-inc'), dec = box.querySelector('.gs-dec'), inp = box.querySelector('input');
        if (inc) inc.disabled = !!lock && v >= 0;
        if (dec) dec.disabled = !!lock && v <= 0;
        if (inp) inp.readOnly = !!lock;
        if (lock) box.title = 'These rules work out secondary stats from the attributes';
        else box.removeAttribute('title');
    });
}
