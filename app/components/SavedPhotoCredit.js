"use client";
// The credit of a saved place photo, for any card that draws the file itself.
// This shell ships with every page; the line it draws (SavedPhotoCreditLine)
// loads once, the first time a saved photo is on the page, so the first load
// of the homepage does not carry it. If it cannot load, the photo stays.
import { useEffect, useState } from "react";
import { creditPlaceFor } from "../../lib/savedPhotoKey.js";

let Line = null;
export const loadCreditLine = () => import("./SavedPhotoCreditLine.js").then((m) => { Line = m.default; });

export default function SavedPhotoCredit(props) {
  const wanted = !!creditPlaceFor(props.src, props.placeId);
  const [, ready] = useState(!!Line);
  useEffect(() => { if (wanted && !Line) loadCreditLine().then(() => ready(true), () => {}); }, [wanted]);
  return wanted && Line ? <Line {...props} /> : null;
}
