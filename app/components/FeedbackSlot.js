"use client";

import { useEffect, useState } from "react";
import { feedbackCardOn } from "../../lib/feedbackFlag.js";

// The card chunk loads after open, and only when feedback_card_v1 is on.
// Flag off renders nothing and does not fetch FeedbackCard.js.
export function FeedbackSlot(props) {
  const [Beside, setBeside] = useState(null);
  useEffect(() => {
    let dead = false;
    try {
      if (!feedbackCardOn()) return undefined;
    } catch (e) {
      return undefined;
    }
    import("./FeedbackCard.js").then((mod) => {
      if (!dead && mod && mod.FeedbackBeside) setBeside(() => mod.FeedbackBeside);
    }, () => {});
    return () => { dead = true; };
  }, []);
  if (!Beside) return null;
  return <Beside {...props} />;
}
