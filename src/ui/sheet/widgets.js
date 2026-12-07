// Small reusable pieces of sheet markup.
import { esc } from '../../utils/html.js';
import { rollDice } from '../../integrations/rollDice/index.js';

export const stepper = (cls, key, val, step = 1) => `
        <div class="gs-stepper" data-cls="${cls}" data-key="${key}">
            <button class="menu_button gs-dec" title="-${step}">−</button>
            <input type="number" class="text_pole gs-${cls}" data-key="${key}" value="${esc(val)}" step="${step}">
            <button class="menu_button gs-inc" title="+${step}">+</button>
        </div>`;

/**
 * A skill's level (or, with a skillCosts table, its points) with − / + like an attribute's: the field is the row's own
 * `.gs-f` input, so typing in it works as before. The buttons are turned off where they can't be used (applyBudgetState).
 */
export const skillStepper = (i, field, val, extra = '') => `
        <div class="gs-stepper gs-skstep" data-cls="skill" data-i="${i}" data-field="${field}">
            <button class="menu_button gs-dec" title="-1">−</button>
            <input class="text_pole gs-f gs-num" type="number" data-list="skills" data-field="${field}" value="${esc(val)}"${extra}>
            <button class="menu_button gs-inc" title="+1">+</button>
        </div>`;

/** Dice button for a roll against a target; empty when Roll Dice isn't installed. */
export const rollBtn = (name, target) => (rollDice() && target !== null && target !== undefined
    ? `<button class="menu_button gs-roll" data-name="${esc(name)}" data-target="${esc(target)}" title="Roll ${esc(name)} (vs ${esc(target)})"><i class="fa-solid fa-dice"></i></button>` : '');

export const emptyRow = (text) => `<div class="gs-empty">${text}</div>`;

/** A skill's roll: the dice button and, when its attribute changes the roll, "rolls 35 (Acuity +15)". */
export const skillRollCell = (s) => {
    if (s.level === null || !String(s.name || '').trim()) return '';
    const b = Number(s.bonus) || 0;
    return `${rollBtn(s.name, s.roll ?? s.level)}${b ? ` <small class="gs-dim" title="The skill's attribute changes its rolls, not its level">rolls ${esc(s.roll)} (${esc(s.attr)} ${b > 0 ? '+' : ''}${b})</small>` : ''}`;
};
