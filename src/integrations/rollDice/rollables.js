// Everything on a sheet that can be rolled against.
import { attrKeys, statLabel, compute, secondaryList, rollModsOf } from '../../engine/index.js';

export function rollablesFor(sheet) {
    const c = compute(sheet);
    const out = [];
    for (const k of attrKeys()) out.push({ group: 'Attributes', name: statLabel(k), target: c.attrs[k] });
    for (const x of secondaryList().filter(s => s.roll)) out.push({ group: 'Checks', name: x.roll, target: c.values[x.key] });
    for (const d of c.defenses.filter(x => x.from === 'self' && x.value !== null)) out.push({ group: 'Defense', name: d.label, target: d.value });
    for (const s of [...c.skills].filter(x => String(x.name || '').trim() && x.level !== null).sort((a, b) => a.name.localeCompare(b.name))) {
        out.push({ group: 'Skills', name: s.name, target: s.roll ?? s.level });
    }
    for (const a of c.abilities.filter(x => String(x.name || '').trim() && x.level !== null)) {
        out.push({ group: 'Abilities', name: a.name, target: a.level });
    }
    for (const a of (c.itemAbilities || []).filter(x => x.level !== null && !x.empty)) {
        out.push({ group: 'Abilities', name: `${a.name} (${a.item})`, target: a.level });
    }
    // skills' roll modifiers: how likely the roll succeeds, not the stat (an attribute by its label or key)
    const rm = rollModsOf(sheet);
    if (!Object.keys(rm).length) return out;
    const keyOf = Object.fromEntries(attrKeys().map(k => [statLabel(k).toLowerCase(), k.toLowerCase()]));
    return out.map(r => {
        const n = String(r.name).toLowerCase();
        const add = (rm[n] || 0) + (r.group === 'Attributes' && keyOf[n] && keyOf[n] !== n ? rm[keyOf[n]] || 0 : 0);
        return add && Number.isFinite(Number(r.target)) ? { ...r, target: Number(r.target) + add } : r;
    });
}
