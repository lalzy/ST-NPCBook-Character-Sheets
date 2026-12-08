// Markup for the Extensions settings drawer.


export const settingsHtml = () => `
    <div class="npcb-sheet-settings">
      <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
          <b><i class="fa-solid fa-users-viewfinder"></i> NPC Book - Character Sheet</b>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
          <small>A character sheet for NPC Book, for any game system.</small>
          <label class="checkbox_label"><input type="checkbox" id="gs_enabled"> Enabled</label>
          <label class="checkbox_label"><input type="checkbox" id="gs_send"> Send sheet XML (stats, traits, skills, equipment, reaction modifiers) inside each &lt;char&gt; / &lt;user&gt;</label>
          <label class="checkbox_label"><input type="checkbox" id="gs_gen"> Generate sheets for new NPCs by default</label>
          <small>Chats follow this until you click the <i class="fa-solid fa-users-viewfinder"></i> button in NPC Book's scene bar, which turns it on or off for that chat only. Off: the LLM is not asked for a sheet, and any sheet it writes anyway is ignored.</small>
          <div id="gs_alloweditrow" hidden>
            <label class="checkbox_label"><input type="checkbox" id="gs_allowedit"> Playmode</label>
            <small>Shown while NPC Book - Progression is on. On: character sheets are view only (rolls still work) and change by level-ups; nothing new is made by hand: no new traits, abilities, skills or items (items from the library can still go in the inventory), no new library entries, no new NPCs (NPCs already made can still be added to the scene). Your own character is still made with <b>New character sheet</b>. Off: sheets can be changed by hand.</small>
          </div>
          <label class="checkbox_label"><input type="checkbox" id="gs_show_abilities"> Show Spells &amp; Abilities inline on the Character Sheet (optional)</label>
          <small>In Core rules, Spells &amp; Abilities are accessed via the Spellbook (<i class="fa-solid fa-book"></i>) and Abilities (<i class="fa-solid fa-khanda"></i>) icons on Overview. Turn this on to also show them inline on the Sheet tab.</small>
          <div class="gs-chatrow"><span id="gs_chatstate" class="gs-dim"></span> <button class="menu_button" id="gs_chatreset">Use default in this chat</button></div>
          <small>Open an NPC card (NPC Book top-bar button) → <b>Sheet</b> tab. Your own sheet: click your card in the scene bar → <b>Character sheet</b>. Each NPC's sheet has its own <b>Enable sheet</b> switch (off by default); your own starts with <b>New character sheet</b>, which builds it within the rules' starting budget. Only enabled sheets are sent. Untouched sheets are never sent.</small>

          <hr>
          <small>Rules templates and the items, abilities, traits, skills, reaction modifiers and races libraries: Extensions → <b>TTRPG Rules</b> → Character Sheet.</small>
        </div>
      </div>
    </div>`;
