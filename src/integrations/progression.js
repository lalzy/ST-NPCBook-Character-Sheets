// NPC Book - Progression, read through its public API (window.NPCBookProgression): is it loaded and switched on?
// Nothing else of it is used here.

/** Progression is loaded and switched on. */
export const progressionActive = () => {
    const p = globalThis.window?.NPCBookProgression;
    return !!p && (typeof p.isEnabled === 'function' ? !!p.isEnabled() : true);
};

/** Call `fn` when progression is switched on or off (and once it has loaded). */
export function onProgressionChange(fn) {
    document.addEventListener('npcb-prog:enabled-changed', () => fn());
    // it may load after this extension
    setTimeout(fn, 3000);
}
