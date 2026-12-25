// /tonight — "Perfect for tonight" on the intent-page template.
//
// v6.58: the discovery tile used to call setScreen("events"), landing a user who
// asked for places on the events calendar. Wrong destination, not a styling
// problem. Same template as /family, /date-night, /seasonal and /hidden-gems.
//
// Dynamic + personal (lat/lng/city params) like its siblings, so noindex.
import { Suspense } from "react";
import { headers } from "next/headers";
import Client from "./client";
import BuzzingNearYou from "../components/BuzzingNearYou";
import PlanMyNightEntry from "../components/PlanMyNightEntry";
import { planMyNightEnabled, PLAN_MY_NIGHT_FLAG } from "../../lib/planMyNightFlag.js";
import { SITE_URL } from "../../lib/site";
import { grokBuzzEnabled, sameTown, railReady, citationUrl, BUZZ_MIN_ITEMS } from "../../lib/grokBuzz.js";
import { readBuzzForPage } from "../../lib/grokBuzzRead.js";
import { localBuzzShelf } from "../../lib/trendingRails.js";
import { resolveFloridaCity, tonightPageTitle, tonightPageDescription } from "../../lib/tonightLocation.js";

export async function generateMetadata({ searchParams }) {
  searchParams = await searchParams;
  const resolved = resolveFloridaCity(searchParams && searchParams.city);
  const city = resolved ? resolved.name : "";
  const ref = String((searchParams && searchParams.img) || "");
  const refOk = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(ref);
  const og = SITE_URL + "/api/og/intent?intent=tonight" + (city ? "&city=" + encodeURIComponent(city) : "") + (refOk ? "&img=" + encodeURIComponent(ref) : "");
  const title = tonightPageTitle(city);
  const description = tonightPageDescription(city);
  return {
    title, description,
    alternates: { canonical: SITE_URL + "/tonight" },
    robots: { index: false, follow: true },
    openGraph: { title, description, images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

export default async function Page({ searchParams }) {
  const params = (await searchParams) || {};
  const resolved = resolveFloridaCity(params.city);
  const city = resolved ? resolved.name : "";
  let shelf = [];
  if (grokBuzzEnabled() && city) {
    try {
      const rail = await readBuzzForPage();
      shelf = localBuzzShelf(rail.items, city, { sameTown, railReady, citationUrl, min: BUZZ_MIN_ITEMS });
    } catch {
      shelf = [];
    }
  }
  const h = await headers();
  const host = String(h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim().split(":")[0];
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") q.set(key, value);
  }
  const nightOn = planMyNightEnabled({ env: process.env, search: "?" + q.toString(), hostname: host });
  return (
    <>
      {shelf.length ? <BuzzingNearYou items={shelf} /> : null}
      <PlanMyNightEntry serverOn={nightOn} keepFlag={q.get(PLAN_MY_NIGHT_FLAG) === "1"} city={city} />
      <Suspense fallback={null}><Client /></Suspense>
    </>
  );
}
