// Update computed values in place without re-rendering inputs (keeps focus while typing).
import { secondaryList, rules, compute } from '../../engine/index.js';
import { fmt } from '../../utils/number.js';
import { abilityLevelLabel, inventoryLabel, encumbranceLine } from './labels.js';
import { rollBtn, skillRollCell } from './widgets.js';
import { hpRollLine } from './sections/secondary.js';
import { attrReactionLine } from './sections/reactions.js';
import { budgetLine, applyBudgetState } from './guard.js';
import { applyViewOnly } from './viewOnly.js';

const dash = (v) => (v === null || v === undefined ? '—' : v);

export function refreshComputed(host, data) {
    const c = compute(data);
    const set = (k, html) => host.find(`[data-calc="${k}"]`).html(html);
    for (const x of secondaryList()) {
        set(`base-${x.key}`, fmt(c.bases[x.key]));
        const inp = host.find(`.gs-sec[data-key="${x.key}"]`);
        if (!inp.is(':focus')) inp.val(fmt(c.values[x.key]));
    }
    set('bl', c.lift === null ? '—' : `${fmt(c.lift)} ${rules().liftUnit}`); set('thr', dash(c.thrust)); set('sw', dash(c.swing));
    for (const d of c.defenses) set(`def-${d.key}`, dash(d.value));
    set('move', dash(c.move)); set('enc', c.encumbrance);
    c.skills.forEach((s, i) => set(`skill-${i}`, skillRollCell(s)));
    c.abilities.forEach((a, i) => set(`ability-${i}`, abilityLevelLabel(a)));
    set('hprolls', hpRollLine(c));
    set('attr-reactions', attrReactionLine(c));
    set('inv', inventoryLabel(c));
    set('encline', encumbranceLine(c));
    host.find('.gs-budget').replaceWith(budgetLine(data));
    applyBudgetState(host, data);
    applyViewOnly(host, data);
}
