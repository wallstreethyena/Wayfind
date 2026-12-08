"use client";
import { VISITOR_DEFAULT_NOTICE } from "../../lib/visitorLocation.js";

export default function VisitorAreaNotice({ source }) {
  if (source !== "default") return null;
  return (
    <p data-visitor-area="default" role="status" style={{ margin: "0 0 12px", color: "#AEB9C8", fontSize: 13.5, lineHeight: 1.45 }}>
      {VISITOR_DEFAULT_NOTICE}
    </p>
  );
}
