// SillyTavern pop-ups opened from a sheet that sits on NPC Book's scene card: NPC Book closes that card on any click
// whose target is not inside it or inside a pop-up, and on Escape. A click in a pop-up that redraws it (its target is
// gone by the time the click reaches the document) or an Escape that closes the pop-up would then close the card too,
// and the card's unsaved edits are lost. A shielded pop-up keeps its clicks and its Escape to itself.

/** Keep clicks and Escape inside `dlg` (a pop-up's dialog element). Returns dlg. */
export function shieldPopup(dlg) {
    if (!dlg || dlg.gsShielded || typeof dlg.addEventListener !== 'function') return dlg;
    dlg.gsShielded = true;
    for (const ev of ['click', 'mousedown', 'pointerdown']) dlg.addEventListener(ev, (e) => e.stopPropagation());
    dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
    return dlg;
}

/** Shield the newest pop-up on the page (for Popup.show.confirm / text, which don't hand out their dialog). */
export function shieldNewest() {
    const all = globalThis.document?.querySelectorAll?.('dialog.popup, .popup');
    if (all?.length) shieldPopup(all[all.length - 1]);
}

/** Popup.show.confirm, shielded. */
export async function confirmShielded(P, title, text) {
    const p = P.show.confirm(title, text);
    shieldNewest();
    return p;
}
