import { skillAttrs, skillsUsePoints, rules } from '../../../engine/index.js';
import { esc } from '../../../utils/html.js';
import { emptyRow, skillRollCell, skillStepper } from '../widgets.js';
import { reqBlocks } from '../requirements.js';
import { effectNamesDatalist } from '../effectBlocks.js';
import { isLibraryDraft } from '../../library.js';
import { rowBlocks } from '../rowBlocks.js';
import { isOpen, cardToggle, libSaveBtn, outline, delBtn } from '../cards.js';
import { skillBaseOn } from '../mutations.js';
import { descLine, showDescriptions } from '../description.js';

/** A race's skill can't be lowered below its baseline: the level field's min. */
const raceMin = (data, row) => { const b = row?.race ? skillBaseOn(data, row) : null; return b !== null ? ` min="${b}"` : ''; };

const options = (list, selected) => list.map(x => `<option ${x === selected ? 'selected' : ''}>${esc(x)}</option>`).join('');

// With a skillCosts table in the rules: points (and a difficulty, when the rules list them) set the level.
const pointsCells = (s, raw, i) => {
    if (!skillsUsePoints()) return '';
    const diffs = rules().skillDifficulties.map(d => d.name);
    return `
                ${skillStepper(i, 'points', raw?.points ?? '', ' min="0" title="Points spent (empty: type the level)"')}
                ${diffs.length ? `<select class="text_pole gs-f" data-list="skills" data-field="diff">${options(diffs, raw?.diff || diffs[0])}</select>` : ''}`;
};

// A skill: name, attribute, (points), level, notes; then any number of Effect / Stat increase / Stat decrease blocks
const skillRow = (data, raw, lib) => (s, i) => {
              const open = lib || isOpen(raw[i]);
              const extra = [raw[i]?.effect, raw[i]?.effects, raw[i]?.stats, raw[i]?.requires].map(x => String(x || '').trim()).filter(Boolean).join(' · ');
              return `
              <div class="gs-skillrow gs-card${open ? '' : ' gs-closed'}${outline(raw[i]).cls}" data-i="${i}"${outline(raw[i]).style}>
              <div class="gs-row gs-skill${skillsUsePoints() ? ` gs-skill-pts${rules().skillDifficulties.length ? ' gs-skill-diff' : ''}` : ''}">
                <span class="gs-skname">${lib ? '' : cardToggle(open)}<input class="text_pole gs-f" data-list="skills" data-field="name" value="${esc(s.name)}" placeholder="Skill"${!open && extra ? ` title="${esc(extra)}"` : ''}${raw[i]?.race ? ' disabled' : ''}></span>
                <select class="text_pole gs-f" data-list="skills" data-field="attr">${options(skillAttrs(), s.attr)}</select>${pointsCells(s, raw[i], i)}
                ${s.fromPoints || skillsUsePoints() || lib
                    ? `<input class="text_pole gs-f gs-num" type="number" data-list="skills" data-field="level" value="${esc(s.fromPoints ? (s.level ?? '') : (raw[i]?.level ?? s.level ?? ''))}" title="${s.fromPoints ? 'Level from the points' : 'Level'}"${raceMin(data, raw[i])}${s.fromPoints ? ' disabled' : ''}>`
                    : skillStepper(i, 'level', raw[i]?.level ?? s.level ?? '', ` title="Level"${raceMin(data, raw[i])}`)}
                <span class="gs-level" data-calc="skill-${i}">${skillRollCell(s)}</span>
                <span class="gs-itembtns">${lib ? '' : libSaveBtn('skills', raw[i])}${delBtn('skills', raw[i])}</span>
              </div>
              ${!open && showDescriptions() ? descLine(raw[i]) : ''}
              ${open ? `<div class="gs-row"><input class="text_pole gs-f gs-effect" data-list="skills" data-field="effect" value="${esc(raw[i]?.effect || '')}" placeholder="Notes (sent to the AI)"></div>
              ${raw[i] ? rowBlocks(data, 'skills', raw[i]) : ''}
              ${raw[i] ? reqBlocks(data, 'skills', raw[i]) : ''}` : ''}
              </div>`;
};

export const skills = (data, c) => `
          <section>
            <h5>Skills</h5>
            <div class="gs-row gs-skill${skillsUsePoints() ? ` gs-skill-pts${rules().skillDifficulties.length ? ' gs-skill-diff' : ''}` : ''} gs-hdr"><span class="gs-hdrname">Name</span><span>Attr</span>${skillsUsePoints() ? `<span>Pts</span>${rules().skillDifficulties.length ? '<span>Diff</span>' : ''}` : ''}<span>Level</span><span></span><span></span></div>
            ${c.skills.map(skillRow(data, data.skills || [], isLibraryDraft(data))).join('') || emptyRow('No skills.')}
            ${effectNamesDatalist()}
            <button class="menu_button gs-add" data-list="skills" title="A new skill, made here">+ Create skill</button>
            ${isLibraryDraft(data) ? '' : '<button class="menu_button gs-libadd" data-kind="skills" title="Pick from the skills library">+ Skill</button>'}
          </section>`;
