// Extensions settings drawer: binds inputs to settings, edits the rules config and shows this chat's sheet state.
import { DEFAULTS } from '../../core/constants.js';
import { ctx, settings, applyRules } from '../../core/context.js';
import { num } from '../../utils/number.js';
import { chatChoice, generateInChat, setChatChoice } from '../../chat/generation.js';
import { BLANK_TEMPLATE, normalizeRules, formulaError } from '../../engine/index.js';
import { settingsHtml } from './template.js';
import { BUILT_INS } from '../../core/builtins.js';
import { mountRulesTemplates } from '../rulesTemplates.js';
import { libraryBlockHtml, bindLibraryBlock } from '../library.js';
import { librarySection } from '../sheet/library.js';
import { autoAddItems, setAutoAddItems } from '../../library/store.js';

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
    for (const k of ['basicLift', 'dodge', 'parry', 'block', 'armorClass', 'unskilled']) check(k, r[k]);
    return out;
}

/** The rules templates in the shared shape (settings() makes them; built-ins are never stored). */
const templateStore = () => settings().rulesTemplates;

function mountRules(html) {
    const host = html.find('#gs_rules_tpl')[0];
    mountRulesTemplates(host, {
        prefix: 'gs',
        intro: 'The extension ships only <b>None</b> (no rules). Make a new template, or import one, and fill in costs, tables and formulas from your own copy of the rules. New templates start with every key, empty. See RULES.md for a step-by-step guide.',
        builtIns: BUILT_INS,
        newRules: () => JSON.parse(JSON.stringify(BLANK_TEMPLATE)),
        store: templateStore,
        save: () => ctx().saveSettingsDebounced(),
        validate: (obj) => formulaProblems(normalizeRules(obj)),
        apply: () => {
            // the store already has the active id: the engine reads the rules by it
            ctx().saveSettingsDebounced();
            const r = applyRules();
            $('#gs_libraries .gs-libblock').trigger('gs:libscope'); // each template has its own libraries
            window.NPCBook?.refreshScene();
            return r.macros.length ? `These rules still define ${r.macros.length} effect(s): Combat Mode moves them into its effects library, where effects are defined now.` : '';
        },
        exportName: 'character-sheet-rules',
    });
}

function mountLibraries(html) {
    const box = html.find('#gs_libraries');
    for (const kind of ['items', 'abilities', 'traits', 'skills']) {
        const el = $(libraryBlockHtml(kind));
        box.append(el);
        bindLibraryBlock(el, kind, librarySection(kind));
    }
    const auto = html.find('#gs_lib_auto');
    auto.prop('checked', autoAddItems());
    auto.on('change', () => setAutoAddItems(auto.prop('checked')));
}

export function mountSettings() {
    const html = $(settingsHtml());
    $('#extensions_settings2').append(html);
    bind(html, '#gs_enabled', 'enabled', 'checkbox');
    bind(html, '#gs_send', 'sendXml', 'checkbox');
    bind(html, '#gs_gen', 'generateForNew', 'checkbox');
    bind(html, '#gs_newgame', 'newGameMode', 'checkbox');
    html.find('#gs_newgame').on('change', () => window.NPCBook?.refreshScene());
    html.find('#gs_gen').on('change', () => { window.NPCBook?.refreshScene(); renderChatState(); });
    html.find('#gs_chatreset').on('click', () => { setChatChoice(undefined); renderChatState(); });
    mountLibraries(html);
    mountRules(html);
    renderChatState();
}
