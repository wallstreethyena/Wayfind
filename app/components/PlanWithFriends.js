// app/components/PlanWithFriends.js — the big "Plan this with friends" button
// (owner 2026-12-11: "a big 'Plan this with friends' button on your top pages
// so Group Vote turns every visitor into a few more").
//
// A server component with no client JavaScript: one link into the EXISTING
// Group Vote flow (/group-plans/new, lib/shareContext.js groupPlanHref). It
// never rebuilds Group Vote and never fakes an anchor:
//   - placeId given (an event's venue that Wayfind owns): the vote starts on
//     that real inventory place;
//   - otherwise searchName given (the venue's name): the picker opens already
//     searching it and starts on it only when exactly one result is that place;
//   - neither (a list page): the picker opens empty, "Where should your group go?".
// When Group Vote is switched off (NEXT_PUBLIC_GROUP_PLANS_ENABLED and
// WF_GROUP_PLANS_ENABLED, the same pair every Group Vote route checks) it
// renders nothing, so the button can never lead to a disabled page.
//
// Locked by scripts/test-plan-with-friends.mjs (wired into prebuild).
import { groupPlanHref } from "../../lib/shareContext.js";
import { styleHtml } from "../../lib/styleHtml.js";

export const PLAN_WITH_FRIENDS_LABEL = "Plan this with friends";

export function planWithFriendsEnabled(env = process.env) {
  return env.NEXT_PUBLIC_GROUP_PLANS_ENABLED === "1" && env.WF_GROUP_PLANS_ENABLED === "1";
}

export function planWithFriendsHref({ placeId = "", name = "", searchName = "" } = {}, env = process.env) {
  if (!planWithFriendsEnabled(env)) return null;
  return groupPlanHref(placeId, name, true, searchName);
}

// Scoped class names (wf-pwf-*) so the block reads the same on the dark event
// pages, the red Christmas page, the weekend page and the home feed. Colors
// only from the page's own palette family; the button is Wayfind orange so it
// never looks like the yellow ticket buy button.
export const PLAN_WITH_FRIENDS_CSS = `
.wf-pwf{box-sizing:border-box;display:flex;flex-direction:column;gap:10px;margin:18px 0;padding:16px;border-radius:18px;border:1px solid rgba(255,170,120,.5);background:linear-gradient(135deg,rgba(255,138,61,.16),rgba(20,8,12,.82) 55%);box-shadow:0 10px 26px rgba(10,2,4,.35);color:#F7EEE8;font-family:var(--wf-sans,system-ui,-apple-system,sans-serif);max-width:100%}
.wf-pwf-top{display:flex;align-items:center;gap:12px;min-width:0}
.wf-pwf-faces{flex:0 0 auto;display:flex;align-items:center}
.wf-pwf-face{width:30px;height:30px;border-radius:50%;border:2px solid #1d0b10;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;color:#1d0b10}
.wf-pwf-face+.wf-pwf-face{margin-left:-9px}
.wf-pwf-copy{min-width:0}
.wf-pwf-kicker{margin:0;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#FFB98A}
.wf-pwf-title{margin:2px 0 0;font-size:18px;line-height:1.25;font-weight:900;color:#fff;overflow-wrap:anywhere}
.wf-pwf-sub{margin:0;font-size:14px;line-height:1.5;color:#E8DCD5}
.wf-pwf-btn{display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:8px 16px;border-radius:14px;background:linear-gradient(180deg,#FFA25C,#FF7A45);border:0;color:#2B0B06;font-size:16.5px;font-weight:900;letter-spacing:.01em;text-decoration:none;text-align:center;box-shadow:0 6px 18px rgba(255,106,61,.35)}
.wf-pwf-btn svg{flex:0 0 auto}
.wf-pwf-btn:hover{filter:brightness(1.05)}
.wf-pwf-btn:focus-visible,.wf-pwf-alt:focus-visible{outline:2px solid #FFD9AE;outline-offset:3px}
.wf-pwf-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 14px;margin:0;font-size:12.5px;color:#CDBDB4}
.wf-pwf-alt{display:inline-flex;align-items:center;min-height:36px;color:#FFD9AE;font-weight:800;text-decoration:underline;text-underline-offset:3px}
@media (min-width:720px){.wf-pwf{padding:18px 20px}.wf-pwf-btn{align-self:flex-start;min-width:320px}}
`;

const FACES = [
  { letter: "A", bg: "#FFD24A" },
  { letter: "J", bg: "#FF9A8B" },
  { letter: "M", bg: "#9AD8FF" },
];

function GroupIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="2" />
      <path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17" cy="9" r="2.6" stroke="currentColor" strokeWidth="2" />
      <path d="M16.5 14c2.4.1 4 1.6 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * @param {{
 *   surface: string,             // analytics label, e.g. "florida_weekend"
 *   title?: string,              // the line above the button
 *   sub?: string,
 *   placeId?: string, name?: string, searchName?: string,
 *   alt?: { href: string, label: string } | null,  // one optional secondary link
 *   style?: object,
 * }} props
 */
export default function PlanWithFriends({
  surface,
  title = "Going with friends? Let the group decide.",
  sub = "Pick a few spots, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account.",
  placeId = "",
  name = "",
  searchName = "",
  alt = null,
  style,
}) {
  const href = planWithFriendsHref({ placeId, name, searchName });
  if (!href) return null;
  const tag = String(surface || "page").replace(/[^a-z0-9_]/gi, "_").slice(0, 40);
  return (
    <section className="wf-pwf" aria-label="Plan this with friends" data-wf-plan-friends={tag} style={style}>
      <style dangerouslySetInnerHTML={styleHtml(PLAN_WITH_FRIENDS_CSS)} />
      <div className="wf-pwf-top">
        <div className="wf-pwf-faces" aria-hidden="true">
          {FACES.map((f) => <span key={f.letter} className="wf-pwf-face" style={{ background: f.bg }}>{f.letter}</span>)}
        </div>
        <div className="wf-pwf-copy">
          <p className="wf-pwf-kicker">Group Vote</p>
          <p className="wf-pwf-title">{title}</p>
        </div>
      </div>
      <p className="wf-pwf-sub">{sub}</p>
      <a className="wf-pwf-btn" href={href} data-wf-plan-friends-button={tag}>
        <GroupIcon />
        <span>{PLAN_WITH_FRIENDS_LABEL}</span>
      </a>
      <p className="wf-pwf-foot">
        <span>Free. Takes about a minute.</span>
        {alt && alt.href ? <a className="wf-pwf-alt" href={alt.href}>{alt.label}</a> : null}
      </p>
    </section>
  );
}
