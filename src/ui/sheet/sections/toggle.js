export const enableToggle = (data) => `
          <label class="gs-enable checkbox_label ${data.enabled ? 'on' : ''}">
            <input type="checkbox" class="gs-enable-cb" ${data.enabled ? 'checked' : ''}>
            <b>Enable sheet</b> <span class="gs-dim">for this character — when off, the sheet is not sent and is ignored</span>
          </label>`;

/** A sheet switched off that has no character yet: New character sheet (the creation window: budget and exchanges). */
const newCharacter = () => `
          <div class="gs-newchar-row">
            <button type="button" class="menu_button gs-newchar" title="Build the character within the rules' starting budget (points, traits, abilities, exchanges)"><i class="fa-solid fa-user-plus"></i> New character sheet</button>
          </div>`;

/**
 * Whole sheet when the sheet is switched off for this character. A character already made (`created`): the Enable
 * switch, its data kept. None yet (yours, and an NPC's: an ally without a sheet is made the same way): New character sheet.
 */
export const disabledSheet = (data) => (data.created
    ? `<div class="gs-sheet">${enableToggle(data)}<div class="gs-disabled">The sheet is off for this character. Its data is kept and comes back when you enable it.</div></div>`
    : `<div class="gs-sheet">${newCharacter()}<div class="gs-disabled">No character sheet yet.</div></div>`);
