// lib/browseHistory.js — the phone's Back button closes an open category
// instead of leaving Wayfind (owner, 2026-09-28: "the navigation of it is kind
// of weird"; reproduced on production: Home → Food → Back landed on the
// previous website, because opening a category pushed no history entry).
//
// Same contract as the detail sheet's entry, with the three rules that make it
// safe alongside everything else on the history stack:
//   1. Push ONE {wf:"browse"} entry on open — never a second one when we are
//      already standing on a browse entry (a Back/Forward restore).
//   2. Every popstate listener fires on every Back, and a detail sheet can sit
//      ON TOP of a category. So Back closes the category only when the entry it
//      lands on is no longer a browse entry. The close is deferred one tick so
//      the app's own position restore can settle first.
//   3. When the category closes from an in-app control (‹ Back, Home tab)
//      while our entry is on top, step back over it so the next Back press is
//      never a dead one.
// Pure over an injected window, so scripts/test-browse-back.mjs drives it
// against a simulated history stack.
export const BROWSE_STATE = "browse";
export const CHAT_STATE = "chat";

// The chat uses the same contract with its own state, so Back closes the chat and keeps the page under it (2026-12-31).
export function openBrowseHistory(win, { isOpen, close, defer, state = BROWSE_STATE } = {}) {
  const h = win.history;
  const later = defer || ((fn) => win.setTimeout(fn, 0));
  const onBrowseEntry = () => !!(h.state && h.state.wf === state);
  // The page under the chat never went away, so stepping back to it must not restore an older saved view of it (it put the
  // previous city back). The home page reads this key once.
  // Reopened on its own entry (Back from a link the chat gave), the page under it is the entry before.
  if (state === CHAT_STATE) {
    win.__wfChatReturnKey = (h.state && h.state[onBrowseEntry() ? "__wfPreviousPositionKey" : "__wfPositionKey"]) || null;
    win.__wfChatOpen = true;
  }
  try { if (!onBrowseEntry()) h.pushState({ wf: state }, ""); } catch (e) {}
  let closedByBack = false;
  const onPop = () => {
    if (onBrowseEntry()) return;
    later(() => {
      if (!isOpen()) return;
      closedByBack = true;
      close();
    });
  };
  win.addEventListener("popstate", onPop);
  return function release() {
    win.removeEventListener("popstate", onPop);
    if (state === CHAT_STATE) win.__wfChatOpen = false;
    const stepBack = () => { try { if (!closedByBack && onBrowseEntry()) h.back(); } catch (e) {} };
    // Saving a plan closes the chat and opens Itinerary in the same moment, so the chat waits a tick: if a new screen is on
    // top by then, stepping back would undo it.
    if (state === CHAT_STATE) later(stepBack); else stepBack();
  };
}

// True once, when Back or the X has just closed the chat over the page we are standing on.
export function backFromChat(win) {
  const key = win.__wfChatReturnKey;
  if (!key || win.history.state?.__wfPositionKey !== key) return false;
  win.__wfChatReturnKey = null;
  return true;
}

/** True when Back has landed on a chat entry whose chat is closed (after a link it gave, or a saved plan): show it again. */
export const chatEntryIsBare = (win) => !win.__wfChatOpen && win.history.state?.wf === CHAT_STATE;
