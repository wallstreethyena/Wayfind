"use client";
// The one personal line on /stay/[area]: "near Gulf Breeze Cottage" when the QR
// link carries ?home=, else "near your stay". Read on the client so the page
// stays a single cached render per area (lib/guestStay.js explains why).
import { useSearchParams } from "next/navigation.js";
import { cleanHomeName } from "../../../lib/guestStay.js";

export default function StayGreeting() {
  const params = useSearchParams();
  const home = cleanHomeName(params && params.get("home"));
  return <span className="wf-stay-near">{home ? `Near ${home}` : "Near your stay"}</span>;
}
