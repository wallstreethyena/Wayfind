"use client";
// Tap to ask "vibe" buttons in the Messages style chat (owner 2026-12-09). Six, in a fixed grid of three across so a
// 390px phone shows two rows and never scrolls sideways. A tap hands the sentence to the chat's normal send path.
import { styleHtml } from "../../lib/styleHtml.js";
import { PLANNER_VIBES } from "../../lib/plannerPicksMap.js";

const CSS = `
.wfp-vibes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:2px 0}
.wfp-vibe{box-sizing:border-box;min-height:40px;padding:0 6px;border:1px solid #3A3A3C;border-radius:20px;background:#1C1C1E;color:#0A84FF;font:500 14.5px/1.2 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wfp-vibe:hover{background:#2C2C2E}
.wfp-vibe:disabled{opacity:.55;cursor:default}
.wfp-vibe:focus-visible{outline:2px solid #0A84FF;outline-offset:2px}
`;

// `items` lets the same buttons carry Santa's follow ups under an answer ("More like these", other vibes): the
// server builds those sentences, so a tap is always something the planner can answer. Default: the opening vibes.
export default function PlannerVibeChips({ onPick, disabled, items = PLANNER_VIBES, label = "Ask by vibe", kind = "vibes" }) {
  const list = Array.isArray(items) ? items.filter((v) => v && v.id && v.label && v.text).slice(0, 6) : [];
  if (!list.length) return null;
  return (
    <div className="wfp-vibes" role="group" aria-label={label} data-wf-vibes={list.length} data-wf-vibes-kind={kind}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      {list.map((v) => (
        <button key={v.id} type="button" className="wfp-vibe" data-wf-vibe={v.id} disabled={disabled} onClick={() => onPick(v.text)}>
          {v.label}
        </button>
      ))}
    </div>
  );
}
