"use client";

import dynamic from "next/dynamic";

// The backdrop (styles, drawings, garland) is its own chunk, so the eleven
// months without Christmas do not carry it in every page's first load. The root
// layout renders this only while christmasBackdropActive().
const ChristmasSiteBackdrop = dynamic(() => import("./ChristmasSiteBackdrop.js"));

export default function ChristmasSiteBackdropLoader() {
  return <ChristmasSiteBackdrop />;
}
