// Tests run without a browser: a SillyTavern context like the one the sheet gets in SillyTavern (no chat open, empty
// extension settings), and a document for its events. resetLibraries / useLibraryScope act on the context in use
// (a test may put up its own): an empty library, or the libraries of template `id`.
import { MODULE } from '../src/core/constants.js';

export function freshContext(extra = {}) {
    const c = { extensionSettings: {}, chatMetadata: {}, chat: [], saveSettingsDebounced() {}, saveMetadata() {}, ...extra };
    globalThis.SillyTavern = { getContext: () => c };
    return c;
}
const own = () => SillyTavern.getContext().extensionSettings;
export const resetLibraries = () => { own()[MODULE] = {}; };
export const useLibraryScope = (id) => { (own()[MODULE] ||= {}).rulesTemplates = { active: id, items: {} }; };

freshContext();
globalThis.document ??= new EventTarget();
