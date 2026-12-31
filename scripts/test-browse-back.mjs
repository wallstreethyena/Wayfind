// scripts/test-browse-back.mjs — the phone's Back button closes an open
// category instead of leaving Wayfind (owner, 2026-09-28: "the navigation of
// it is kind of weird"; reproduced on production: Home → Food → Back landed on
// the previous website).
//
// Behaviour is asserted by CALLING the real lib/browseHistory.js against a
// simulated browser history (entries, index, async popstate), covering the
// three rules; a short static half proves app/home.js actually wires it and
// releases the pressed tab on every close. The whole flow was also verified
// in Chromium at 390px against a production build (see the PR).
import { readFileSync } from "node:fs";
import { backFromChat, chatEntryIsBare, openBrowseHistory, BROWSE_STATE, CHAT_STATE } from "../lib/browseHistory.js";

let pass = 0;
const fail = (m) => { console.error("test-browse-back: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

// A browser-shaped history: pushState truncates forward entries, back()
// moves the index and dispatches popstate asynchronously (as browsers do).
function fakeWindow(initialState = null) {
  const entries = [{ state: { wf: "external" } }, { state: initialState }];
  let index = 1;
  const listeners = new Set();
  const queue = [];
  const win = {
    history: {
      get state() { return entries[index].state; },
      get length() { return entries.length; },
      pushState(state) { entries.splice(index + 1); entries.push({ state }); index = entries.length - 1; },
      back() { if (index > 0) { index -= 1; queue.push(() => listeners.forEach((fn) => fn())); } },
    },
    addEventListener: (t, fn) => { if (t === "popstate") listeners.add(fn); },
    removeEventListener: (t, fn) => { if (t === "popstate") listeners.delete(fn); },
    setTimeout: (fn) => { queue.push(fn); },
    flush() { while (queue.length) queue.shift()(); },
    get index() { return index; },
    get entries() { return entries; },
    get listenerCount() { return listeners.size; },
  };
  return win;
}

// A tiny stand-in for the app: `open` mirrors browseCat, and releasing the
// effect is what React does when browseCat goes null.
function app(win) {
  const s = { open: false, closes: 0, release: null };
  s.openCategory = () => { s.open = true; s.release = openBrowseHistory(win, { isOpen: () => s.open, close: () => s.closeCategory() }); };
  s.closeCategory = () => { s.open = false; s.closes += 1; if (s.release) { const r = s.release; s.release = null; r(); } };
  return s;
}

// 1. Home → Food → phone Back: stays on Wayfind, category closes, one Back.
{
  const w = fakeWindow({ wf: "home" }); const a = app(w);
  a.openCategory();
  ok(w.history.state && w.history.state.wf === BROWSE_STATE && w.entries.length === 3, "opening a category pushes ONE browse entry");
  w.history.back(); w.flush();
  ok(!a.open && a.closes === 1, "Back closes the category");
  ok(w.index === 1 && w.history.state.wf === "home", "Back lands on Wayfind's own entry, not the previous website (the production bug)");
  ok(w.listenerCount === 0, "the popstate listener is released with the category");
}
// 2. Food → a place sheet on top → Back closes only the sheet; next Back closes the category.
{
  const w = fakeWindow({ wf: "home" }); const a = app(w);
  a.openCategory();
  w.history.pushState({ wf: "detail" }, "");
  w.history.back(); w.flush();
  ok(a.open && a.closes === 0, "Back from a detail sheet on top keeps the category open");
  w.history.back(); w.flush();
  ok(!a.open && w.history.state.wf === "home", "the next Back closes the category and stays on Wayfind");
}
// 3. Food → in-app ‹ Back: our entry is stepped over, so no Back press is dead.
{
  const w = fakeWindow({ wf: "home" }); const a = app(w);
  a.openCategory();
  a.closeCategory(); w.flush();
  ok(w.index === 1 && w.history.state.wf === "home", "an in-app close steps back over the browse entry");
  ok(a.closes === 1, "stepping back over our own entry does not re-close anything");
}
// 4. A Back/Forward restore onto an existing browse entry never pushes another.
{
  const w = fakeWindow({ wf: BROWSE_STATE }); const a = app(w);
  const before = w.entries.length;
  a.openCategory();
  ok(w.entries.length === before, "no second entry when already standing on a browse entry");
}
// 5. Food → Nightlife while open does not push again (the app keys the effect on open/closed).
// 6. If the app's own position restore already closed the category, Back does not close twice.
{
  const w = fakeWindow({ wf: "home" }); const a = app(w);
  a.openCategory();
  w.history.back();
  a.open = false; // position restore closed it synchronously during popstate
  w.flush();
  ok(a.closes === 0, "a category already closed by the position restore is not closed again");
}

// 7. The chat (2026-12-31): Back closes it and keeps the page under it, without putting an older saved city back.
{
  const chat = (w) => { const s = { open: true, closes: 0 }; s.close = () => { s.open = false; s.closes += 1; s.release(); }; s.release = openBrowseHistory(w, { state: CHAT_STATE, isOpen: () => s.open, close: s.close }); return s; };
  let w = fakeWindow({ wf: "home", __wfPositionKey: "home-key" }); let c = chat(w);
  ok(w.history.state.wf === CHAT_STATE && w.entries.length === 3, "opening the chat pushes one entry of its own");
  ok(!backFromChat(w), "control: while the chat is open nothing says it was closed");
  w.history.back(); w.flush();
  ok(c.closes === 1 && w.index === 1, "Back closes the chat and stays on the page under it");
  ok(backFromChat(w) && !backFromChat(w), "the page under the chat is told once, so a later Back still restores its saved view");
  w = fakeWindow({ wf: "home", __wfPositionKey: "home-key" }); c = chat(w); c.close(); w.flush();
  ok(w.index === 1 && backFromChat(w), "the X steps back over the chat entry too");
  w = fakeWindow({ wf: "home", __wfPositionKey: "home-key" }); c = chat(w); c.close(); w.history.pushState({ wf: "screen" }, ""); w.flush();
  ok(w.history.state.wf === "screen", "saving a plan closes the chat and leaves the Itinerary screen on top");
  w.history.back(); w.flush();
  ok(chatEntryIsBare(w), "Back from Itinerary lands where the chat was open, so the chat is shown again instead of a dead press");
  const again = chat(w); ok(!chatEntryIsBare(w) && w.entries.length === 4, "shown again on its own entry, never a second one"); again.close(); w.flush();
  ok(w.index === 1, "and closing it goes back to the page");
  w = fakeWindow({ wf: BROWSE_STATE, __wfPositionKey: "food" }); const food = app(w); food.openCategory(); c = chat(w); w.history.back(); w.flush();
  ok(c.closes === 1 && food.open, "Back from the chat over an open category closes only the chat");
}

// Static: home.js wires the real module, keyed on open/closed, and releases the pressed tab.
const src = readFileSync("app/home.js", "utf8").replace(/^\s*\/\/.*$/gm, "");
ok(src.length > 400000, "positive control: home.js read intact");
ok(/import \{ backFromChat, openBrowseHistory \} from "\.\.\/lib\/browseHistory";/.test(src), "home.js imports lib/browseHistory");
ok(/useEffect\(\(\) => \{\s*if \(!browseCat\) return undefined;\s*return openBrowseHistory\(window, \{ isOpen: \(\) => browseOpenRef\.current, close: \(\) => closeBrowse\(\) \}\);[\s\S]{0,120}\}, \[!!browseCat\]\);/.test(src),
  "home.js calls openBrowseHistory while a category is open, keyed on open/closed only (Food → Nightlife never pushes twice)");
ok(/useEffect\(\(\) => \{ if \(!browseCat\) setNavOpenCat\(null\); \}, \[browseCat\]\);/.test(src),
  "every close path releases the pressed tab, so the next tap on it reopens instead of deselecting");
ok(/if \(own && window\.history\.state\?\.__wfPositionKey === own\) return;\s*setDetail\(null\);/.test(src) && /!own \|\| window\.history\.state\?\.__wfPositionKey !== own\) setSocialFind\(null\)/.test(src), "closing the chat over a place sheet keeps the sheet open");
ok(/if \(backFromChat\(window\)\) \{[\s\S]{0,120}return;/.test(src), "home.js keeps the city on screen when the chat closes over it");
ok(/window\.history\.pushState\(\{ wf: "detail" \}, ""\);/.test(src), "the detail sheet still pushes its own entry");

console.log(`test-browse-back: OK — ${pass} assertions (real lib/browseHistory driven against a simulated history: Back stays in-app, detail-on-top, in-app close, restore, double-close)`);
