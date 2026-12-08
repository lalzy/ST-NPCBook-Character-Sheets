// Floating Square-Card Spellbook & Abilities modal, opened from the Overview card icons.
// Respects Playmode lock, with the BOOOM! exception allowing 1-for-1 spell switching outside of combat.
import {
    compute,
    normalizeSheet,
    rules,
    isSpell,
    canSwitchSpells,
    isRaceRow,
    combatActions,
} from '../../engine/index.js';
import { SCHOOL_COLOR } from '../../core/constants/skills.js';
import { TITLE } from '../../core/constants.js';
import { esc } from '../../utils/html.js';
import { rollDice, rollFromSheet } from '../../integrations/rollDice/index.js';
import { inCombat } from '../../integrations/combat.js';
import { viewOnly } from './viewOnly.js';
import { swapSpellFromLibrary, pickFromLibrary } from '../library.js';
import { USE_LABEL, HITS_LABEL, AIM_LABEL } from './abilityEditor.js';

const MODAL_ID = 'gs_spellbook_modal';

const lc = (s) => String(s ?? '').trim().toLowerCase();

/** Extract clean school name from a spell's category or skill (e.g. "Fire Magic" -> "Fire"). */
export function spellSchoolOf(a) {
    const raw = String(a?.category || a?.skill || '').trim();
    if (!raw) return 'Other';
    const cleaned = raw.replace(/\s+magic$/i, '').trim();
    return cleaned || 'Other';
}

/** Determine the accent hex color for a spell or ability square card. */
export function cardColorOf(a, mode) {
    const own = String(a?.color || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(own)) return own;
    if (mode === 'spells') {
        const sch = spellSchoolOf(a);
        const match = Object.entries(SCHOOL_COLOR).find(([k]) => lc(k) === lc(sch));
        if (match) return match[1];
        return '#5c8df6';
    }
    return lc(a?.kind) === 'innate' ? '#e3a94b' : '#7e57c2';
}

/** Classify a non-spell ability for the Abilities modal tabs: 'innate' or 'spell-like'. */
export function abilityTabOf(a) {
    return lc(a?.kind) === 'innate' ? 'innate' : 'spell-like';
}

export function closeSpellbookModal() {
    document.getElementById(MODAL_ID)?.remove();
}

/**
 * Open the Spellbook (`mode = 'spells'`) or Abilities (`mode = 'abilities'`) square-card modal.
 * @param {'spells'|'abilities'} mode
 * @param {object} data Mutable character sheet object (ctx.data)
 * @param {{ prefix?: string, key?: string, name?: string }} who
 * @param {{ store?: Function, changed?: Function, redraw?: Function }} opts
 */
export function openSpellbookModal(mode, data, who = {}, opts = {}) {
    closeSpellbookModal();

    let activeTab = 'all';
    const overlay = document.createElement('div');
    overlay.id = MODAL_ID;
    overlay.className = 'gs-sb-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeSpellbookModal();
    });

    const isSpells = mode === 'spells';
    const charLabel = who?.name || (who?.prefix ? who.prefix.replace(/'s$/, '') : 'Character');

    function render() {
        const sh = normalizeSheet(data);
        const comp = compute(sh);
        const locked = viewOnly(data);
        const hasBooom = isSpells && canSwitchSpells(sh);
        const combatNow = inCombat();
        const canRoll = !!rollDice();

        // Preserve original sheet index for non-granted rows (so swapSpellFromLibrary & delete know exact slot)
        const entries = (comp.abilities || [])
            .map((a, idx) => ({ a, idx, raw: a.grantedBy ? null : (data.abilities?.[idx] || null) }))
            .filter(x => (isSpells ? isSpell(x.a) : !isSpell(x.a)));

        // Build tabs
        let tabs = [];
        if (isSpells) {
            const ruleSchools = (rules().abilityCategories || [])
                .filter(c => !['items', 'innate'].includes(lc(c)))
                .map(c => c.replace(/\s+magic$/i, '').trim())
                .filter(Boolean);
            const presentSchools = entries.map(x => spellSchoolOf(x.a));
            const seen = new Set();
            const schoolOrder = [];
            for (const s of [...ruleSchools, ...presentSchools]) {
                const k = lc(s);
                if (!seen.has(k)) { seen.add(k); schoolOrder.push(s); }
            }
            tabs = [
                { id: 'all', label: 'All', count: entries.length, color: '' },
                ...schoolOrder.map(s => ({
                    id: lc(s),
                    label: s,
                    count: entries.filter(x => lc(spellSchoolOf(x.a)) === lc(s)).length,
                    color: Object.entries(SCHOOL_COLOR).find(([k]) => lc(k) === lc(s))?.[1] || '',
                })),
            ];
        } else {
            tabs = [
                { id: 'all', label: 'All', count: entries.length, color: '' },
                { id: 'innate', label: 'Innate', count: entries.filter(x => abilityTabOf(x.a) === 'innate').length, color: '#e3a94b' },
                { id: 'spell-like', label: 'Spell-like', count: entries.filter(x => abilityTabOf(x.a) === 'spell-like').length, color: '#7e57c2' },
            ];
        }

        if (!tabs.some(t => t.id === activeTab)) activeTab = 'all';

        const filtered = entries.filter(x => {
            if (activeTab === 'all') return true;
            return isSpells ? lc(spellSchoolOf(x.a)) === activeTab : abilityTabOf(x.a) === activeTab;
        });

        const cardsHtml = filtered.map(({ a, idx, raw }) => {
            const color = cardColorOf(a, mode);
            const schoolOrKind = isSpells ? spellSchoolOf(a) : (abilityTabOf(a) === 'innate' ? 'Innate' : (a.kind || 'Spell-like'));
            const isAuto = lc(a.hits) === 'auto';
            const hasRollTarget = !isAuto && a.level !== null && a.level !== undefined;
            const viaText = hasRollTarget ? String(a.via || '').trim() : '';
            const costStr = Number(a.cost) ? `${a.cost} ${a.resource || ''}`.trim() : '';
            const useStr = [USE_LABEL[String(a.use || '').trim()] || a.use, Number(a.range) ? `${a.range} yd` : ''].filter(Boolean).join(' · ');
            const castStr = Number(a.castTime) > 1 ? `${a.castTime} turns` : '';
            const metaPills = [
                costStr ? `<span class="gs-sb-pill"><i class="fa-solid fa-bolt"></i> ${esc(costStr)}</span>` : '',
                useStr ? `<span class="gs-sb-pill">${esc(useStr)}</span>` : '',
                castStr ? `<span class="gs-sb-pill">${esc(castStr)}</span>` : '',
                a.aim ? `<span class="gs-sb-pill">${esc(AIM_LABEL[a.aim] || a.aim)}</span>` : '',
                a.hits && a.hits !== 'roll' ? `<span class="gs-sb-pill">${esc(HITS_LABEL[a.hits] || a.hits)}</span>` : '',
            ].filter(Boolean).join('');

            const canSwapThis = hasBooom && raw && !a.grantedBy && !isRaceRow(raw);
            const canDelThis = !locked && raw && !a.grantedBy && !isRaceRow(raw);

            const rollBtn = canRoll && hasRollTarget && String(a.name || '').trim()
                ? `<button type="button" class="menu_button gs-sb-btn" data-act="roll" data-name="${esc(a.name)}" title="Roll ${esc(a.name)}"><i class="fa-solid fa-wand-sparkles"></i> Roll</button>`
                : '';

            const swapBtn = canSwapThis
                ? `<button type="button" class="menu_button gs-sb-btn gs-sb-swap" data-act="swap" data-i="${idx}" ${combatNow ? 'disabled title="Combat Mode is active — spells can only be switched outside of combat"' : 'title="BOOOM!: switch this spell for another valid spell"'}>
                     <i class="fa-solid fa-shuffle"></i> ${combatNow ? 'In Combat' : 'Switch'}
                   </button>`
                : '';

            const delBtn = canDelThis
                ? `<button type="button" class="menu_button gs-sb-btn gs-sb-del" data-act="del" data-i="${idx}" title="Remove"><i class="fa-solid fa-trash"></i></button>`
                : '';

            const sourceTag = a.grantedBy
                ? `<span class="gs-sb-lock" title="Granted by ${esc(a.grantedBy)}"><i class="fa-solid fa-lock"></i> ${esc(a.grantedBy)}</span>`
                : (raw && isRaceRow(raw) ? '<span class="gs-sb-lock"><i class="fa-solid fa-lock"></i> Race</span>' : '');

            return `
              <article class="gs-sb-card" style="--sb-color:${color}">
                <div class="gs-sb-card-bar"></div>
                <div class="gs-sb-card-head">
                  <div class="gs-sb-card-titles">
                    <span class="gs-sb-school">${esc(schoolOrKind)}</span>
                    <h4 class="gs-sb-name">${esc(a.name || 'Unnamed')}</h4>
                    ${viaText ? `<div class="gs-sb-via">${esc(viaText)}</div>` : ''}
                  </div>
                  ${hasRollTarget ? `<span class="gs-sb-lvl" title="Roll target (${esc(viaText)})">${esc(a.level)}</span>` : ''}
                </div>
                ${metaPills ? `<div class="gs-sb-pills">${metaPills}</div>` : ''}
                <div class="gs-sb-card-body">
                  ${String(a.lore || '').trim() ? `<div class="gs-sb-lore">"${esc(a.lore)}"</div>` : ''}
                  ${String(a.effect || a.description || '').trim() ? `<div class="gs-sb-desc">${esc(a.effect || a.description)}</div>` : ''}
                  ${String(a.effects || '').trim() ? `<div class="gs-sb-fx"><small><b>Effects:</b> ${esc(a.effects)}</small></div>` : ''}
                </div>
                <div class="gs-sb-card-foot">
                  ${sourceTag}
                  <div class="gs-sb-actions">
                    ${rollBtn}
                    ${swapBtn}
                    ${delBtn}
                  </div>
                </div>
              </article>
            `;
        }).join('');

        const statusBadge = hasBooom
            ? (combatNow
                ? '<span class="gs-sb-badge gs-sb-badge-warn"><i class="fa-solid fa-shield-halved"></i> BOOOM! Locked in Combat</span>'
                : '<span class="gs-sb-badge gs-sb-badge-booom"><i class="fa-solid fa-shuffle"></i> BOOOM! Switch Spells Active</span>')
            : (locked
                ? '<span class="gs-sb-badge gs-sb-badge-lock"><i class="fa-solid fa-lock"></i> Playmode Locked</span>'
                : '');

        const footerNote = locked
            ? (hasBooom
                ? (combatNow
                    ? 'Combat Mode is currently running. Finish combat before using BOOOM! to switch spells.'
                    : 'BOOOM! lets you switch any non-race spell 1-for-1 for another valid spell (cannot add more spells).')
                : 'Playmode: view-only. Gain spells and abilities through level-ups or traits.')
            : `Showing ${filtered.length} of ${entries.length} ${isSpells ? 'spell' : 'abilit'}${isSpells ? (entries.length === 1 ? '' : 's') : (entries.length === 1 ? 'y' : 'ies')}.`;

        overlay.innerHTML = `
          <div class="gs-sb-shell">
            <div class="gs-sb-head">
              <div class="gs-sb-title">
                <h3><i class="fa-solid ${isSpells ? 'fa-book' : 'fa-khanda'}"></i> ${isSpells ? 'Spellbook' : 'Abilities'} — ${esc(charLabel)}</h3>
                ${statusBadge}
              </div>
              <button type="button" class="gs-sb-close" data-act="close" title="Close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div class="gs-sb-tabs" role="tablist">
              ${tabs.map(t => `
                <button type="button" role="tab" class="gs-sb-tab${activeTab === t.id ? ' active' : ''}" data-act="tab" data-tab="${esc(t.id)}"${t.color ? ` style="--sb-tab-color:${t.color}"` : ''}>
                  ${t.color ? '<span class="gs-sb-dot"></span>' : ''}${esc(t.label)} <span class="gs-sb-cnt">${t.count}</span>
                </button>
              `).join('')}
            </div>

            <div class="gs-sb-body">
              ${cardsHtml
                ? `<div class="gs-sb-grid">${cardsHtml}</div>`
                : `<div class="gs-sb-empty">No ${isSpells ? 'spells' : 'abilities'} in this category yet.</div>`}
            </div>

            <div class="gs-sb-foot">
              <small class="gs-dim">${esc(footerNote)}</small>
              <div class="gs-sb-foot-btns">
                ${!locked ? `<button type="button" class="menu_button" data-act="add-lib"><i class="fa-solid fa-plus"></i> Add ${isSpells ? 'Spell' : 'Ability'}</button>` : ''}
                <button type="button" class="menu_button" data-act="close">Close</button>
              </div>
            </div>
          </div>
        `;

        // Shield clicks inside the modal from closing NPC Book's scene card underneath
        overlay.querySelector('.gs-sb-shell')?.addEventListener('click', (e) => e.stopPropagation());

        overlay.querySelectorAll('[data-act="close"]').forEach(el => el.addEventListener('click', (e) => {
            e.stopPropagation();
            closeSpellbookModal();
        }));

        overlay.querySelectorAll('[data-act="tab"]').forEach(btn => {
            btn.addEventListener('click', () => {
                activeTab = btn.dataset.tab || 'all';
                render();
            });
        });

        overlay.querySelectorAll('[data-act="roll"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const name = btn.dataset.name;
                const act = combatActions(data).find(a => a.ability && a.name === name);
                if (!act || act.target === null || act.target === undefined) return;
                closeSpellbookModal();
                rollFromSheet(data, who.prefix || '', name, act.target, who.key || 'user', act.attack ? 'combat' : 'skill');
            });
        });

        overlay.querySelectorAll('[data-act="swap"]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const i = Number(btn.dataset.i);
                if (inCombat()) {
                    globalThis.toastr?.warning?.('BOOOM!: spells can only be switched outside of combat.', TITLE);
                    render();
                    return;
                }
                const ok = await swapSpellFromLibrary(() => data, i, () => {
                    opts.store?.(data);
                    opts.changed?.();
                    opts.redraw?.();
                });
                if (ok) render();
            });
        });

        overlay.querySelectorAll('[data-act="del"]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (viewOnly(data)) return;
                const i = Number(btn.dataset.i);
                if (!Array.isArray(data.abilities) || !data.abilities[i]) return;
                data.abilities.splice(i, 1);
                opts.store?.(data);
                opts.changed?.();
                opts.redraw?.();
                render();
            });
        });

        overlay.querySelector('[data-act="add-lib"]')?.addEventListener('click', async () => {
            if (viewOnly(data)) return;
            await pickFromLibrary('abilities', (entry) => {
                if (!Array.isArray(data.abilities)) data.abilities = [];
                data.abilities.push(JSON.parse(JSON.stringify(entry)));
                opts.store?.(data);
                opts.changed?.();
                opts.redraw?.();
                render();
            }, () => data);
        });
    }

    render();
}
