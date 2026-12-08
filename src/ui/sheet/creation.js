// The New character window: your own sheet is made here, within the rules' starting budget (rules.creation: pools,
// exchanges, locked secondary stats), with the sheet's own editor on a draft. Create character puts the draft on the
// sheet (switched on); after that the sheet is edited freely (level-ups take it past the budget). The race is picked
// here only (engine/race.js): its rows are free, and it is locked once the character is made.
import { normalizeSheet, captureLevel1Snapshot, checkCreation, creationRules, setRace, isRaceRow, isPlayable } from '../../engine/index.js';
import { library } from '../../library/store.js';
import { esc } from '../../utils/html.js';
import { renderSheet } from './index.js';
import { setOwner } from '../../integrations/npcBook/owner.js';
import { creationDrafts, tell, nonEarnable, unpickable, dropUnmet, tellDropped } from './guard.js';
import { shieldPopup } from '../popupShield.js';
import { ctx } from '../../core/context.js';
import { sheetFromLLM } from '../../engine/llm.js';
import { assistPrompt, assistAnswer } from '../../integrations/npcBook/prompt.js';
import { characterInfo } from '../../integrations/npcBook/register.js';

/**
 * Open the window for `data` (the sheet being edited). Resolves true when a character was made (the sheet is now the
 * draft, switched on), false when cancelled. Rules without a starting budget: the sheet is just switched on.
 */
/**
 * The races a new character can be: your own (key 'user'), only playable ones; an NPC, every race (creatures too).
 * [{ name, playable }] from the races library, playable first.
 */
export function racesFor(who) {
    const all = library('races').filter(r => String(r?.name ?? '').trim());
    const list = who?.key === 'user' ? all.filter(isPlayable) : all;
    return [...list.filter(isPlayable), ...list.filter(r => !isPlayable(r))].map(r => ({ name: r.name, playable: isPlayable(r) }));
}

/** The race picker (only when the races library has any for this character). */
const racePicker = (races, current) => (!races.length ? '' : `
        <label class="gs-racepick"><b>Race</b> <small class="gs-dim">(what the character is born with: its stats, traits, skills and abilities are free and locked)</small>
          <select class="text_pole gs-race-sel">
            ${races.filter(r => r.playable).map(r => `<option${r.name === current ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}
            ${races.some(r => !r.playable) ? `<optgroup label="Creatures (not playable)">${races.filter(r => !r.playable).map(r => `<option${r.name === current ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>` : ''}
          </select></label>`);

export async function openCreation(data, who = { prefix: '', key: 'user' }) {
    const races = racesFor(who);
    if (!creationRules()) {
        // no budget: the sheet is just switched on (with the first race when the library has any)
        if (races.length && !data.race) setRace(data, races[0].name);
        data.enabled = true; data.created = true; return true;
    }
    const c = ctx();
    const draft = normalizeSheet({ enabled: true });
    let byLLM = false;
    creationDrafts.add(draft);
    setOwner(draft, who?.key);
    if (races.length) setRace(draft, races[0].name);
    const html = `
      <div class="gs-create">
        <h3>New character</h3>
        <div class="gs-assist">
          <input type="text" class="text_pole gs-assist-idea" placeholder="Your idea for the character (optional): the LLM also reads their card">
          <button type="button" class="menu_button gs-assist-go" title="LLM-Assist: the LLM fills out the whole sheet (any race, creatures too). Look it over, then Create character"><i class="fa-solid fa-wand-magic-sparkles"></i></button>
        </div>
        <small class="gs-dim">Spend the starting points below; <b>Exchange…</b> trades points between pools as the rules allow. Prerequisites are checked. Everything must fit before the character is made.</small>
        ${racePicker(races, draft.race)}
        <div class="gs-createhost"></div>
      </div>`;
    const popup = new c.Popup(html, c.POPUP_TYPE.CONFIRM, '', {
        okButton: 'Create character', cancelButton: 'Cancel', wide: true, large: true, allowVerticalScrolling: true,
        // Create character stays open until the draft fits the budget and has no non-earnable trait
        onClosing: (p) => {
            if (p.result !== c.POPUP_RESULT.AFFIRMATIVE) return true;
            // made by the LLM: no starting budget (as a new NPC's sheet from the chat)
            if (byLLM) return true;
            const r = checkCreation(draft);
            if (!r.fits) { tell(`Character creation: ${r.reason}`); return false; }
            const unearned = draft.traits.filter(t => !isRaceRow(t) && nonEarnable(t)).map(t => t.name);
            if (unearned.length) { tell(`Character creation: ${unearned.join(', ')} can't be taken by a new character (non-earnable). Add it on the sheet afterwards for a unique character.`); return false; }
            const earned = draft.abilities.filter(a => unpickable(a, true)).map(a => a.name || 'an unnamed ability');
            if (earned.length) { tell(`Character creation: ${earned.join(', ')} can't be taken by a new character: only spells can be picked (the rest are earned). Add it on the sheet afterwards.`); return false; }
            return true;
        },
    });
    shieldPopup(popup.dlg);
    const showing = popup.show();
    const host = $(popup.dlg.querySelector('.gs-createhost'));
    renderSheet(host, draft, who, { creation: true });
    // another race: its rows replace the old race's (what was bought stays)
    $(popup.dlg).find('.gs-race-sel').on('change', (e) => { setRace(draft, e.target.value); tellDropped(dropUnmet(draft)); renderSheet(host, draft, who, { creation: true }); });
    // LLM-Assist (the wand): the LLM writes the whole sheet, any race (creatures too); it replaces the draft
    $(popup.dlg).find('.gs-assist-go').on('click', async (e) => {
        e.preventDefault();
        const btn = $(e.currentTarget).prop('disabled', true).find('i').addClass('fa-spin').end();
        try {
            const all = library('races').filter(r => String(r?.name ?? '').trim()).map(r => ({ name: r.name, playable: isPlayable(r) }));
            const info = { ...characterInfo(who.key), idea: String($(popup.dlg).find('.gs-assist-idea').val() || '').trim() };
            const answer = await c.generateRaw(assistPrompt(info, all));
            const g = assistAnswer(answer);
            if (!g) { tell('LLM-Assist: the answer had no sheet in it. Try again.'); return; }
            const made = sheetFromLLM(g);
            for (const k of Object.keys(draft)) delete draft[k];
            Object.assign(draft, made, { enabled: true });
            byLLM = true;
            const sel = $(popup.dlg).find('.gs-race-sel');
            if (draft.race && sel.length && !sel.find('option').filter((_, o) => o.value === draft.race).length) sel.append(`<option>${esc(draft.race)}</option>`);
            sel.val(draft.race || '');
            renderSheet(host, draft, who, { creation: true });
            globalThis.toastr?.success('The LLM filled out the sheet: look it over, then Create character (the starting budget does not apply).', 'LLM-Assist');
        } catch (err) {
            console.error('[Character Sheet] LLM-Assist failed', err);
            tell(`LLM-Assist failed: ${err?.message || err}`);
        } finally { btn.prop('disabled', false).find('i').removeClass('fa-spin'); }
    });
    if (await showing !== c.POPUP_RESULT.AFFIRMATIVE) return false;
    const made = normalizeSheet(draft);
    delete made.creationTrades;
    made.level1Snapshot = captureLevel1Snapshot(made);
    for (const k of Object.keys(data)) delete data[k];
    Object.assign(data, made, { enabled: true, created: true });
    return true;
}
