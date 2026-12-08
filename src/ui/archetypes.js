// Level 10 Archetypes & Ascensions Skill-Tree View (Diablo 2 / Path of Exile style):
// Displays Archetypes (with evocative class titles like Paladin, Bard, Gunslinger, Mage-Slayer)
// in inverted top-down trees (Purple Archetype Title at the top -> Prerequisites -> Foundation below),
// plus a dedicated Ascension tab warning of fundamental transformation without spoiling resulting races.
import { ctx } from '../core/context.js';
import { esc } from '../utils/html.js';
import { library } from '../library/store.js';
import { compute, unmetRequires } from '../engine/index.js';
import { cardVars } from '../integrations/npcBook/owner.js';
import { shieldPopup } from './popupShield.js';

const lc = (s) => String(s ?? '').trim().toLowerCase();

/** True when an optional sister extension (e.g. NPC Book - Shops and Quests, NPC Book - Travel) is loaded. */
export function hasExtension(name) {
    if (!name) return true;
    const w = globalThis.window || globalThis;
    if (name === 'NPCBookShopsAndQuests') return Boolean(w.NPCBookShopsAndQuests || w.NPCBookShops);
    if (name === 'NPCBookTravel') return Boolean(w.NPCBookTravel);
    return Boolean(w[name]);
}

/** True when a library/sheet trait is a Level 10 defining trait (requires `Level == 10`). */
export function isLevel10Trait(t) {
    return /\bLevel\s*==\s*10\b/i.test(String(t?.requires ?? ''));
}

/** True when a trait is the special Level 10 respec / fallback trait. */
export function isRespecTrait(t) {
    const n = lc(t?.name);
    return n === 'what a horrid mess' || n === 'are you... serious?';
}

/** Ascension path traits: fundamental transformations (never spoil the resulting race!). */
export const ASCENSION_NAMES = new Set([
    'lycanthropy',
    'the ritual',
    'blessed virgin',
    "war god's trial",
    'mail order bride!',
    'the last supper',
    'peacekeeper',
]);

/** Ascended outcome traits (having any of these or any Ascension key vetoes the mortal Archetype title). */
export const ASCENDED_TRAIT_NAMES = new Set([
    'ascended',
    'incarnate',
    'living doll',
    'devoured',
    'unbroken',
    'lichdom',
    'fenrir',
    'nekomata',
]);

export const isAscensionTrait = (t) => ASCENSION_NAMES.has(lc(t?.name));

/** Evocative Archetype class titles for Level 10 defining capstones. */
export const ARCHETYPE_TITLES = {
    'by the power of my quil!': 'Bard',
    'it is glowing!': 'Paladin',
    'death to all mages!': 'Mage-Slayer',
    'wild wild west': 'Deadshot',
    'archmage': 'Archmage',
    'assassin': 'Assassin',
    'not my table!': 'Sniper',
    'it was so fluffy...': 'Juggernaut',
    'bridge-cover': 'Vanguard',
    'let me just put that back...': 'Field Surgeon',
    'thorn-hide': 'Briarheart',
    'regenerating': 'Undying',
    'signature school (fire)': 'Pyromancer',
    'signature school (cold)': 'Cryomancer',
    'signature school (shock)': 'Stormcaller',
    'signature school (primal)': 'Druid',
    'signature school (arcane)': 'Arcanist',
    'signature school (necrotic)': 'Necromancer',
    'signature school (holy)': 'Priest',
    'commander': 'The Commander',
    'keikaku': 'Tactician',
    'killing monsters...': 'Monster Hunter',
    'mad science!': 'Alchemist',
    'the ancients!': 'Studious',
    'constantine': 'Vampire Slayer',
    'booom!': 'Madness Incarnate',
};

export function archetypeTitleOf(trait) {
    return ARCHETYPE_TITLES[lc(trait?.name)] || String(trait?.name || 'Archetype');
}

/** True when the character has taken an Ascension path or Ascended trait (vetoes mortal Archetype title). */
export function isAscendedSheet(sh) {
    if (!sh) return false;
    if (Number(sh.level) > 10) return true;
    const traits = Array.isArray(sh.traits) ? sh.traits : [];
    return traits.some(t => ASCENSION_NAMES.has(lc(t?.name)) || ASCENDED_TRAIT_NAMES.has(lc(t?.name)));
}

/** The character's mortal Level 10 Archetype ({ title, traitName }), or null if none or vetoed by Ascension. */
export function archetypeForSheet(sh) {
    if (!sh || isAscendedSheet(sh)) return null;
    const traits = Array.isArray(sh.traits) ? sh.traits : [];
    for (const t of traits) {
        const title = ARCHETYPE_TITLES[lc(t?.name)];
        if (title) return { title, traitName: String(t.name) };
    }
    return null;
}

function splitClauses(reqText) {
    return String(reqText ?? '')
        .split(';')
        .map(s => s.trim())
        .filter(Boolean);
}

function sheetSkillValue(computed, name) {
    const k = lc(name);
    const row = (computed?.skills || []).find(s => lc(s.name) === k);
    return Number(row?.level ?? row?.value ?? 0) || 0;
}

function sheetAttrValue(computed, name) {
    const k = lc(name);
    for (const [ak, av] of Object.entries(computed?.attrs || {})) {
        if (lc(ak) === k) return Number(av) || 0;
    }
    return 0;
}

function sheetHasTrait(sheet, name) {
    const k = lc(name);
    return (sheet?.traits || []).some(t => lc(t?.name) === k);
}

/**
 * Parse a single requirement clause into a visual tree node with live progress against `sheet` / `computed`.
 */
function parseClauseNode(clause, allTraits, sheet, computed) {
    if (/^Level\s*==\s*10$/i.test(clause)) return null;

    const notM = /^not\s+(.+)$/i.exec(clause);
    if (notM) {
        const inner = notM[1].trim();
        const trM = /^trait:\s*(.+)$/i.exec(inner);
        const label = trM ? `Not: ${trM[1].trim()}` : `Not: ${inner}`;
        const violated = trM ? sheetHasTrait(sheet, trM[1].trim()) : unmetRequires(sheet, clause, cardVars(sheet)).length > 0;
        return {
            tier: 'exclusion',
            kind: 'exclusion',
            label,
            detail: violated ? 'Blocked (currently on sheet)' : 'Clear',
            met: !violated,
            partial: false,
            raw: clause,
        };
    }

    const nOfM = /^(\d+)\s+of:\s*(.+)$/i.exec(clause);
    if (nOfM) {
        const needN = Number(nOfM[1]);
        const alts = nOfM[2].split('|').map(s => s.trim()).filter(Boolean);
        let metCount = 0;
        const skillMatches = [];
        for (const alt of alts) {
            const sm = /^skill:\s*(.+?)\s*(>=|<=|>|<|==)\s*(\d+)$/i.exec(alt);
            if (sm) {
                const cur = sheetSkillValue(computed, sm[1]);
                const tgt = Number(sm[3]);
                const ok = cur >= tgt;
                if (ok) metCount++;
                skillMatches.push({ name: sm[1].trim(), cur, tgt, ok });
            } else if (unmetRequires(sheet, alt, cardVars(sheet)).length === 0) {
                metCount++;
            }
        }
        const allMagic = skillMatches.length >= 3 && skillMatches.every(x => /Magic$/i.test(x.name));
        const label = allMagic
            ? `${needN} Magic Schools ≥ ${skillMatches[0].tgt}`
            : `${needN} of ${alts.length} requirements`;
        const top = skillMatches.slice().sort((a, b) => b.cur - a.cur).slice(0, needN);
        const detail = top.length
            ? `${metCount}/${needN} met (${top.map(x => `${x.name.replace(/ Magic$/i, '')} ${x.cur}/${x.tgt}`).join(', ')})`
            : `${metCount}/${needN} met`;
        return {
            tier: 'prereq',
            kind: 'skill',
            label,
            detail,
            met: metCount >= needN,
            partial: metCount > 0 && metCount < needN,
            pct: Math.min(100, Math.round((metCount / Math.max(1, needN)) * 100)),
            raw: clause,
        };
    }

    if (clause.includes('|')) {
        const alts = clause.split('|').map(s => s.trim()).filter(Boolean);
        const met = alts.some(a => unmetRequires(sheet, a, cardVars(sheet)).length === 0);
        const isRace = alts.every(a => /^race:/i.test(a));
        const isSkill = alts.every(a => /^skill:/i.test(a));
        const isTrait = alts.every(a => /^trait:/i.test(a));
        const allExec = isTrait && alts.every(a => /^trait:\s*Executioner\s*\(/i.test(a));
        const shortAlts = allExec ? 'Executioner (any)' : alts.map(a => a.replace(/^(race|trait|skill):\s*/i, '')).join(' or ');
        return {
            tier: isSkill || isTrait ? 'prereq' : 'foundation',
            kind: isRace ? 'race' : isSkill ? 'skill' : isTrait ? 'trait' : 'attr',
            label: isRace ? `Race: ${shortAlts}` : shortAlts,
            detail: met ? 'Met' : 'Choose one',
            met,
            partial: false,
            raw: clause,
        };
    }

    const trM = /^trait:\s*(.+)$/i.exec(clause);
    if (trM) {
        const name = trM[1].trim();
        const has = sheetHasTrait(sheet, name);
        const libTr = allTraits.find(t => lc(t.name) === lc(name));
        const subReqs = libTr?.requires
            ? splitClauses(libTr.requires).filter(c => !/^Level\s*==\s*10$/i.test(c))
            : [];
        return {
            tier: 'prereq',
            kind: 'trait',
            label: name,
            detail: has ? 'Owned' : (libTr?.lore || libTr?.description || 'Prerequisite'),
            subReqs,
            met: has,
            partial: false,
            raw: clause,
        };
    }

    const skM = /^skill:\s*(.+?)\s*(>=|<=|>|<|==)\s*(\d+)$/i.exec(clause);
    if (skM) {
        const name = skM[1].trim();
        const op = skM[2];
        const tgt = Number(skM[3]);
        const cur = sheetSkillValue(computed, name);
        const met = op === '>=' ? cur >= tgt : op === '>' ? cur > tgt : op === '<=' ? cur <= tgt : op === '<' ? cur < tgt : cur === tgt;
        return {
            tier: 'prereq',
            kind: 'skill',
            label: `${name} ${op} ${tgt}`,
            detail: `${cur} / ${tgt}`,
            met,
            partial: !met && cur > 0,
            pct: tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : (met ? 100 : 0),
            raw: clause,
        };
    }

    const atM = /^([A-Za-z][A-Za-z\s]*?)\s*(>=|<=|>|<|==)\s*(-?\d+)$/i.exec(clause);
    if (atM) {
        const name = atM[1].trim();
        const op = atM[2];
        const tgt = Number(atM[3]);
        const cur = lc(name) === 'level' ? (Number(sheet?.level) || 1) : sheetAttrValue(computed, name);
        const met = op === '>=' ? cur >= tgt : op === '>' ? cur > tgt : op === '<=' ? cur <= tgt : op === '<' ? cur < tgt : cur === tgt;
        return {
            tier: 'foundation',
            kind: 'attr',
            label: `${name} ${op} ${tgt}`,
            detail: `Current: ${cur}`,
            met,
            partial: !met && op.includes('>') && cur > 0,
            pct: op.includes('>') && tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : (met ? 100 : 0),
            raw: clause,
        };
    }

    const met = unmetRequires(sheet, clause, cardVars(sheet)).length === 0;
    return {
        tier: 'foundation',
        kind: 'other',
        label: clause.replace(/^(race|card):\s*/i, ''),
        detail: met ? 'Met' : 'Required',
        met,
        partial: false,
        raw: clause,
    };
}

/**
 * Build the structured Archetype Skill-Tree model for a single Archetype or Ascension.
 */
export function buildArchetypeTree(trait, allTraits, sheet = {}, computed = null) {
    const comp = computed || (sheet && Object.keys(sheet).length ? compute(sheet) : { attrs: {}, skills: [] });
    const clauses = splitClauses(trait.requires);
    const nodes = clauses
        .map(c => parseClauseNode(c, allTraits, sheet, comp))
        .filter(Boolean);

    const foundation = nodes.filter(n => n.tier === 'foundation');
    const prereqs = nodes.filter(n => n.tier === 'prereq');
    const exclusions = nodes.filter(n => n.tier === 'exclusion');
    const totalReqs = nodes.length;
    const metReqs = nodes.filter(n => n.met).length;
    const owned = sheetHasTrait(sheet, trait.name);
    const level = Number(sheet?.level) || 1;
    const ready = !owned && metReqs === totalReqs;
    const grants = Array.isArray(trait.grants) ? trait.grants : [];
    const ascension = isAscensionTrait(trait);
    const category = ascension ? 'Ascension' : (String(trait.category || 'Special').trim() || 'Special');

    return {
        trait,
        ascension,
        title: ascension ? String(trait.name || '') : archetypeTitleOf(trait),
        category,
        foundation,
        prereqs,
        exclusions,
        grants,
        owned,
        ready,
        levelReady: ready && level >= 10,
        metReqs,
        totalReqs,
        pct: totalReqs > 0 ? Math.round((metReqs / totalReqs) * 100) : 100,
    };
}

/**
 * Return all Archetypes (non-hidden Lv10 defining archetypes) AND all Ascensions (for the Ascension tab).
 * Ascensions only expose their trait name + cryptic description — NEVER the resulting race.
 */
export function archetypeTrees(sheet = {}) {
    const allTraits = library('traits');
    const comp = sheet && Object.keys(sheet).length ? compute(sheet) : { attrs: {}, skills: [] };
    return allTraits
        .filter(t => hasExtension(t.requiresExtension) && !isRespecTrait(t) && (isAscensionTrait(t) || (t.noEarn !== true && isLevel10Trait(t) && (!t.hidden || sheetHasTrait(sheet, t.name)))))
        .map(t => buildArchetypeTree(t, allTraits, sheet, comp))
        .sort((a, b) => {
            if (a.owned !== b.owned) return a.owned ? -1 : 1;
            if (a.ready !== b.ready) return a.ready ? -1 : 1;
            if (b.pct !== a.pct) return b.pct - a.pct;
            return String(a.title).localeCompare(String(b.title));
        });
}

function renderNode(n) {
    const state = n.met ? 'met' : n.partial ? 'partial' : 'unmet';
    const icon = n.kind === 'attr' ? 'fa-chart-simple'
        : n.kind === 'trait' ? 'fa-dna'
        : n.kind === 'skill' ? 'fa-book-open'
        : n.kind === 'race' ? 'fa-paw'
        : n.kind === 'exclusion' ? 'fa-ban'
        : 'fa-star';
    const check = n.met ? '<i class="fa-solid fa-check gs-arch-chk"></i>' : '';
    const bar = typeof n.pct === 'number' && !n.met && n.pct > 0
        ? `<div class="gs-arch-bar"><span style="width:${n.pct}%"></span></div>` : '';
    const sub = n.subReqs?.length
        ? `<div class="gs-arch-sub">Path: ${esc(n.subReqs.join(' · '))}</div>` : '';
    return `
      <div class="gs-arch-node gs-arch-${state} gs-arch-k-${n.kind}" title="${esc(n.raw)}">
        <div class="gs-arch-nhead"><i class="fa-solid ${icon}"></i><span>${esc(n.label)}</span>${check}</div>
        <div class="gs-arch-ndet">${esc(n.detail)}</div>
        ${bar}${sub}
      </div>`;
}

/**
 * Render an inverted Archetype tree card:
 * Purple Archetype Title / Keystone at the TOP -> Prerequisites below -> Foundation below -> Exclusions at bottom.
 * For Ascensions: ONLY shows the ascension name and cryptic description (never spoils the resulting race).
 */
function renderTreeCard(tree) {
    const { trait, ascension, title, category, foundation, prereqs, exclusions, grants, owned, ready, metReqs, totalReqs } = tree;
    const statusCls = owned ? 'owned' : ready ? 'ready' : metReqs > 0 ? 'progress' : 'locked';
    const statusTxt = owned ? 'ACTIVE' : ready ? (ascension ? 'ELIGIBLE' : 'READY AT LV10') : `${metReqs}/${totalReqs} MET`;
    const fMet = foundation.length > 0 && foundation.every(n => n.met);
    const pMet = prereqs.length > 0 && prereqs.every(n => n.met);
    const showSignature = !ascension && lc(title) !== lc(trait.name);

    return `
      <div class="gs-arch-card gs-arch-card-${statusCls}${ascension ? ' gs-arch-card-asc' : ''}" data-cat="${esc(category)}">
        <div class="gs-arch-top">
          <span class="gs-arch-cat">${ascension ? '<i class="fa-solid fa-skull"></i> Ascension Path' : esc(category)}</span>
          <span class="gs-arch-badge gs-arch-badge-${statusCls}">${statusTxt}</span>
        </div>

        <div class="gs-arch-tree">
          <!-- INVERTED TREE: Purple Archetype Title / Keystone at the TOP -->
          <div class="gs-arch-keystone${owned ? ' gs-arch-ks-owned' : ready ? ' gs-arch-ks-ready' : ''}${ascension ? ' gs-arch-ks-asc' : ''}">
            <div class="gs-arch-ks-name">${esc(title)}</div>
            ${showSignature ? `<div class="gs-arch-ks-sig">${esc(trait.name)}</div>` : ''}
            ${!ascension && trait.lore ? `<div class="gs-arch-ks-lore">${esc(trait.lore)}</div>` : ''}
            <div class="gs-arch-ks-desc">${esc(trait.description || trait.effect || '')}</div>
            ${!ascension && grants.length ? `<div class="gs-arch-ks-grants"><i class="fa-solid fa-sparkles"></i> Grants: ${esc(grants.join(', '))}</div>` : ''}
          </div>

          ${prereqs.length ? `
            <div class="gs-arch-stem${pMet ? ' gs-arch-stem-lit' : ''}"></div>
            <div class="gs-arch-tier">
              <div class="gs-arch-tlabel">Prerequisites</div>
              <div class="gs-arch-row">${prereqs.map(renderNode).join('')}</div>
            </div>
          ` : ''}

          ${foundation.length ? `
            <div class="gs-arch-stem${fMet ? ' gs-arch-stem-lit' : ''}"></div>
            <div class="gs-arch-tier">
              <div class="gs-arch-tlabel">Foundation</div>
              <div class="gs-arch-row">${foundation.map(renderNode).join('')}</div>
            </div>
          ` : ''}

          ${exclusions.length ? `
            <div class="gs-arch-excl">
              ${exclusions.map(renderNode).join('')}
            </div>
          ` : ''}
        </div>
      </div>`;
}

const ASCENSION_BANNER = `
  <div class="gs-arch-asc-warn">
    <b><i class="fa-solid fa-triangle-exclamation"></i> What is Ascension?</b>
    Ascension is <b>NOT</b> a simple power-up — it is a fundamental transformation of your character.
    You will gain new strengths, new weaknesses, and become something completely different.
    <b>You will no longer be human (or who you were).</b>
    Only the omen and path are shown below — what awaits on the other side is yours to discover, or gamble on.
  </div>`;

/** Open the Diablo 2 / Path of Exile style Level 10 Archetypes & Ascensions Tree modal for `sheet`. */
export async function openArchetypesModal(sheet) {
    const live = typeof sheet === 'function' ? sheet() : (sheet || {});
    const trees = archetypeTrees(live);
    // Split by category with NO 'All' tab; place 'Ascension' as its own dedicated tab at the end
    const baseCats = [...new Set(trees.filter(t => !t.ascension).map(t => t.category))];
    const cats = [...baseCats, ...(trees.some(t => t.ascension) ? ['Ascension'] : [])];
    const lvl = Number(live?.level) || 1;
    const c = ctx();

    const html = `
      <div class="gs-arch-modal">
        <div class="gs-arch-hdr">
          <div>
            <h3><i class="fa-solid fa-sitemap"></i> Archetypes &amp; Ascensions</h3>
            <div class="gs-dim">Choose your Level 10 destiny. Current character: <b>Level ${lvl}</b></div>
          </div>
          <div class="gs-arch-legend">
            <span class="gs-arch-leg gs-arch-leg-met"><i class="fa-solid fa-check"></i> Met</span>
            <span class="gs-arch-leg gs-arch-leg-part">In Progress</span>
            <span class="gs-arch-leg gs-arch-leg-unmet">Locked</span>
          </div>
        </div>

        <div class="gs-arch-controls">
          <div class="gs-arch-tabs">
            ${cats.map((cat, i) => `<button type="button" class="menu_button gs-arch-tab${i === 0 ? ' gs-arch-tab-on' : ''}${cat === 'Ascension' ? ' gs-arch-tab-asc' : ''}" data-cat="${esc(cat)}">${cat === 'Ascension' ? '<i class="fa-solid fa-skull"></i> ' : ''}${esc(cat)}</button>`).join('')}
          </div>
          <input class="text_pole gs-arch-q" placeholder="Search in this tab…">
        </div>

        <div class="gs-arch-banner"></div>
        <div class="gs-arch-grid"></div>

        <div class="gs-arch-foot gs-dim">
          <i class="fa-solid fa-rotate-left"></i>
          Missed a requirement? <b>What a horrid mess</b> is always available once at Level 10 for a full respec (no second chances — failing a second time locks in <b>Are you... Serious?</b>).
        </div>
      </div>`;

    const popup = new c.Popup(html, c.POPUP_TYPE.TEXT, '', { okButton: 'Close', wide: true, large: true, allowVerticalScrolling: true });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    const dlg = popup.dlg;

    let activeCat = cats[0] || 'Combat';
    const render = () => {
        const q = lc(dlg.querySelector('.gs-arch-q')?.value);
        dlg.querySelector('.gs-arch-banner').innerHTML = activeCat === 'Ascension' ? ASCENSION_BANNER : '';
        const filtered = trees.filter(t => {
            if (t.category !== activeCat) return false;
            if (!q) return true;
            const hay = lc([
                t.title, t.trait.name, t.trait.lore, t.trait.description, t.trait.effect,
                ...(t.ascension ? [] : [t.trait.requires, ...t.grants]),
            ].join(' '));
            return hay.includes(q);
        });
        const grid = dlg.querySelector('.gs-arch-grid');
        grid.innerHTML = filtered.length
            ? filtered.map(renderTreeCard).join('')
            : '<div class="gs-dim" style="padding:16px">No archetypes match that filter.</div>';
        grid.scrollTop = 0;
    };

    dlg.querySelector('.gs-arch-q')?.addEventListener('input', render);
    dlg.addEventListener('click', (e) => {
        const tab = e.target.closest('.gs-arch-tab');
        if (!tab) return;
        activeCat = tab.dataset.cat || cats[0];
        dlg.querySelectorAll('.gs-arch-tab').forEach(b => b.classList.toggle('gs-arch-tab-on', b === tab));
        render();
        const grid = dlg.querySelector('.gs-arch-grid');
        if (grid) grid.scrollTop = 0;
        const body = dlg.querySelector('.popup-body');
        if (body) body.scrollTop = 0;
    });
    render();
    await showing;
}
