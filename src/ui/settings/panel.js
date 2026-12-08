// Extensions settings drawer: binds inputs to settings and shows this chat's sheet state. The rules templates and the
// libraries are in the TTRPG Rules drawer: Rules and Libraries tabs (mountRules).
import { DEFAULTS } from '../../core/constants.js';
import { ctx, settings, applyRules } from '../../core/context.js';
import { num } from '../../utils/number.js';
import { chatChoice, generateInChat, setChatChoice } from '../../chat/generation.js';
import { BLANK_TEMPLATE, normalizeRules, formulaError } from '../../engine/index.js';
import { settingsHtml } from './template.js';
import { BUILT_INS } from '../../core/builtins.js';
import { mountRulesTemplates, librariesSection } from '../rulesTemplates.js';
import { mountLibrary } from '../library.js';
import { progressionActive, onProgressionChange } from '../../integrations/progression.js';
import { librarySection } from '../sheet/library.js';
import { autoAddItems, setAutoAddItems, hasCoreDefaults, restoreCoreLibrary } from '../../library/store.js';

/** The settings panel line for the open chat: its sheet setting and where it comes from. */
export function renderChatState() {
    const el = $('#gs_chatstate');
    if (!el.length) return;
    const own = chatChoice();
    const hasChat = Array.isArray(ctx().chat) && !!ctx().getCurrentChatId?.();
    el.text(!hasChat ? 'No chat open.' : `This chat: ${generateInChat() ? 'ON' : 'OFF'} (${own === undefined ? 'default' : 'set in this chat'})`);
    $('#gs_chatreset').toggle(hasChat && own !== undefined);
}

function bind(html, sel, key, type) {
    const s = settings();
    const el = html.find(sel);
    if (type === 'checkbox') el.prop('checked', !!s[key]); else el.val(s[key]);
    el.on(type === 'checkbox' ? 'change' : 'input', () => {
        s[key] = type === 'checkbox' ? el.prop('checked') : num(el.val(), DEFAULTS[key]);
        ctx().saveSettingsDebounced();
    });
}

/** Formula problems in a rules object, as text lines. */
function formulaProblems(r) {
    const out = [];
    const check = (where, f) => { const e = formulaError(f); if (e) out.push(`${where}: ${e}`); };
    r.secondary.forEach(x => check(`secondary ${x.key}`, x.base));
    for (const k of ['basicLift', 'unskilled']) check(k, r[k]);
    r.defenses.forEach(d => check(`defense ${d.key}`, d.formula));
    return out;
}

/** The rules templates in the shared shape (settings() makes them; built-ins are never stored). */
const templateStore = () => settings().rulesTemplates;

/** Every library of the template in use back to its defaults (those it has defaults for): Reset all to default. */
const resetLibraries = () => { for (const kind of LIBRARY_KINDS_SHOWN) if (hasCoreDefaults(kind)) restoreCoreLibrary(kind); };
const LIBRARY_KINDS_SHOWN = ['items', 'abilities', 'traits', 'skills', 'reactions', 'races'];

/** The Character Sheet's sections of the TTRPG Rules drawer: its rules templates (Rules), its libraries (Libraries; each template has its own). */
function mountRules() {
    const section = { id: 'sheet', label: 'Character Sheet', icon: 'fa-id-card', order: 20 };
    mountRulesTemplates({
        section,
        prefix: 'gs',
        intro: 'The extension ships only <b>None</b> (no rules). Make a new template, or import one, and fill in costs, tables and formulas from your own copy of the rules. New templates start with every key, empty. See RULES.md for a step-by-step guide.',
        builtIns: BUILT_INS,
        newRules: () => JSON.parse(JSON.stringify(BLANK_TEMPLATE)),
        store: templateStore,
        save: () => ctx().saveSettingsDebounced(),
        validate: (obj) => formulaProblems(normalizeRules(obj)),
        apply: () => {
            // the store already has the active id: the engine reads the rules by it (and puts in its libraries' defaults)
            ctx().saveSettingsDebounced();
            applyRules();
            window.NPCBook?.refreshScene();
            return '';
        },
        exportName: 'character-sheet-rules',
    });
    const box = document.createElement('div');
    box.className = 'gs-libraries';
    box.innerHTML = `<small><b>Each rules template has its own libraries</b>: picking another template in the Rules tab switches to its items, abilities, traits and skills (its defaults and yours). Define them once and add them to any sheet by search.</small>
      <label class="checkbox_label"><input type="checkbox" id="gs_lib_auto"> Add new items the AI makes (not in the library) to the items library</label>`;
    librariesSection(section, { label: 'Character Sheet: items, abilities, traits, skills, reaction modifiers and races', reset: resetLibraries }).appendChild(box);
    for (const kind of LIBRARY_KINDS_SHOWN) mountLibrary(box, kind, librarySection(kind));
    const auto = box.querySelector('#gs_lib_auto');
    auto.checked = autoAddItems();
    auto.addEventListener('change', () => setAutoAddItems(auto.checked));
}

export function mountSettings() {
    const html = $(settingsHtml());
    $('#extensions_settings2').append(html);
    bind(html, '#gs_enabled', 'enabled', 'checkbox');
    bind(html, '#gs_send', 'sendXml', 'checkbox');
    bind(html, '#gs_gen', 'generateForNew', 'checkbox');
    bind(html, '#gs_allowedit', 'playmode', 'checkbox');
    html.find('#gs_allowedit').on('change', () => window.NPCBook?.refreshScene());
    bind(html, '#gs_show_abilities', 'showSheetAbilities', 'checkbox');
    html.find('#gs_show_abilities').on('change', () => window.NPCBook?.refreshScene());
    // the setting exists only while Progression is on
    const showAllowEdit = () => html.find('#gs_alloweditrow').prop('hidden', !progressionActive());
    showAllowEdit();
    onProgressionChange(() => { showAllowEdit(); window.NPCBook?.refreshScene(); });
    html.find('#gs_gen').on('change', () => { window.NPCBook?.refreshScene(); renderChatState(); });
    html.find('#gs_chatreset').on('click', () => { setChatChoice(undefined); renderChatState(); });
    mountRules();
    renderChatState();
}
