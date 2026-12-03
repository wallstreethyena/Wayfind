"use client";

import useSavedPlaceCopy from "./useSavedPlaceCopy.js";

export default function PlacePageTake({ id, name, knownFor, description, address, titleStyle, textStyle }) {
  const saved = useSavedPlaceCopy({ id, name });
  const line = saved?.line || knownFor || saved?.summary?.card_line_1;
  if (line) {
    if (description?.includes(line)) return null;
    return (
      <>
        <div style={titleStyle}>What they&apos;re known for</div>
        <p style={textStyle}>{line}</p>
      </>
    );
  }
  const fact = saved?.fact;
  if (description || !fact || (address && fact === "Address · " + address)) return null;
  return <p style={textStyle} data-place-fact>{fact}</p>;
}
