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
          <label class="checkbox_label"><input type="checkbox" id="gs_newgame"> New-game mode</label>
          <small>Characters must follow the rules template's character creation rules (its starting budget and exchanges): an edit on a sheet that goes over the budget is undone. Each sheet has an <b>Override mode</b> switch at its top right to build freely. Prerequisites (Fire Magic needs Magic Capacity…) are always checked, in either mode.</small>
          <div class="gs-chatrow"><span id="gs_chatstate" class="gs-dim"></span> <button class="menu_button" id="gs_chatreset">Use default in this chat</button></div>
          <small>Open an NPC card (NPC Book top-bar button) → <b>Sheet</b> tab. Your own sheet: click your card in the scene bar → <b>Character sheet</b>. Each character's sheet has its own <b>Enable sheet</b> switch (off by default); only enabled sheets are sent. Untouched sheets are never sent.</small>

          <hr>
          <div id="gs_libraries">
            <small><b>Each rules template has its own libraries</b>: picking another template above switches to its items, abilities, traits and skills (its defaults and yours). Items, abilities, traits and skills you define once and add to any sheet by search (<b>Add item</b>, <b>+ From library</b>). A trait or skill carries its stat increases and decreases (Body +3) and its effects (what it does in a fight); a trait is positive unless set as negative. New items the AI makes are matched to the items library by name (an AI's "Shortsword +1 of the north" uses your Shortsword).</small>
            <label class="checkbox_label"><input type="checkbox" id="gs_lib_auto"> Add new items the AI makes (not in the library) to the items library</label>
          </div>
          <hr>
          <div id="gs_rules_tpl"></div>
        </div>
      </div>
    </div>`;
