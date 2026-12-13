"use client";
import { newYearsPlannerDetail, NEW_YEARS_PATH } from "./companionCharacter.js";
import { openWayfindPlanner } from "../../lib/plannerCompanionBridge.js";
import { siteTodayStr } from "../../lib/siteTime.js";

// A first tap can arrive before the deferred dock attaches. The planner bridge
// keeps that request until its listener is ready.
const LABEL = "Let Wayfind help you plan";

export default function NewYearsHelp({ className }) {
  return (
    <button type="button" className={className} data-santa-ask="" aria-label={LABEL} aria-haspopup="dialog" onClick={() => {
      openWayfindPlanner(newYearsPlannerDetail(NEW_YEARS_PATH, siteTodayStr()));
    }}>
      <span className="nye-help-full">{LABEL}</span>
      <span className="nye-help-short">Help</span>
    </button>
  );
}
