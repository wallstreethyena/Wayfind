import Home from "../../home";
import HomeShellStyles from "../../components/HomeShellStyles";
import { preload } from "react-dom";
import { placeHeroPreloadSrc } from "../../../lib/inventoryDetailGallery.js";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import { placeCanonical } from "../../../lib/locationHonesty";
import { retiredLunchLaunchTarget } from "../../../lib/lunchLaunch";
// v8.29 — the shell's server data, the SAME call app/page.js makes. Without it
// this route rendered the homepage with its entire rail band missing, and since
// every in-app destination is a state change inside the shell rather than a
// route, a reader who arrived here could not navigate back to a populated home.
// See lib/homeShellData.js for the measurement and the cost note.
import { homeShellData } from "../../../lib/homeShellData";
// v8.82 — the season has to survive the link. A fall place wears the skin in
// the feed; before this, the link it produced arrived in a text thread as the
// ordinary near-black card, so the season stopped at the app boundary. Owner,
// 2026-08-27: "when we share them, they gotta have some sort of a fall theme
// through it as well … when we share it as a text message."
//
// DECIDED HERE, FROM THE ID AND THE DATE — the same two conditions that put
// the skin on the card — and never from a query parameter, so a link copied
// today and opened in December arrives in the ordinary ink instead of wearing
// a season that is over.
import { fallCardClass } from "../../../lib/fallSkin";
import { siteTodayStr } from "../../../lib/siteTime";
import { getInventoryIdentity } from "../../../lib/inventoryIdentity.js";
import { durablePlaceUrl, editorialSharePlaceName, trimDescriptionToLimit } from "../../../lib/placeData";
import { isGooglePlaceId } from "../../../lib/placePhoto.js";
import { confirmedClosure } from "../../../lib/notPublicPlaces.js";
import { placePath } from "../../../lib/placePaths.js";

function s(v) {
  if (Array.isArray(v)) return v[0] || "";
  return v || "";
}

function shareRouteId(params) {
  const id = s(params?.id);
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]+$/.test(id) ||
      !(isGooglePlaceId(id) || /^wfadd_[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id))) notFound();
  // Old shares can contain stale titles and actions. Show the closed place
  // page before either the share preview or the interactive sheet loads.
  if (confirmedClosure(id)) redirect(placePath(id));
  return id;
}

export async function generateMetadata({ params, searchParams }) {
  params = await params;
  searchParams = (await searchParams) || {};
  const id = shareRouteId(params);
  // Bare /p links from shared card stores carry no t=. Recover the actual
  // fresh server-held identity without a paid place lookup. A verified name
  // also outranks a caller-supplied title, which is an untrusted URL field.
  const identity = await getInventoryIdentity(id, { freshOnly: true });
  const t = identity?.name || editorialSharePlaceName(id) || s(searchParams.t) || "A spot worth your time";
  const loc = s(searchParams.loc);
  const r = s(searchParams.r);
  const rev = s(searchParams.rev);
  const mi = s(searchParams.mi);
  const cat = s(searchParams.cat);
  const sc = s(searchParams.sc);
  const hk = trimDescriptionToLimit(s(searchParams.hk), 110);
  const bits = [];
  if (cat) bits.push(cat);
  if (r) bits.push(r + "\u2605");
  if (loc) bits.push("in " + loc);
  const isFall = !!fallCardClass(id, siteTodayStr());
  // The preview text under the image is the other half of what lands in the
  // thread. A fall place says so there too, in one word, before the facts.
  const facts = bits.length ? bits.join(" · ") : "A great nearby spot";
  const desc = trimDescriptionToLimit(
    [isFall && "Fall on Wayfind", hk, facts, "Tap to open on Wayfind"].filter(Boolean).join(" · "), 155
  ) || "Tap to open on Wayfind";
  // v6.72: ABSOLUTE. Relative worked only because metadataBase resolved it,
  // and several scrapers (iMessage among them) fetch the raw value instead.
  // Only the base is prefixed; the += query appends below are unaffected.
  // v9.1 (owner, 2026-09-23; audit fix): unfurls through the same photo-led
  // hero card every guide/place/event page uses (id IS this place's Google
  // Place id) — a REAL free/permanent photo when lib/heroSource.js resolves
  // one for it, falling back to placeModel's own richer ladder (this exact
  // share link's name, category, city, rating, and — the two fields the bare
  // typographic card always had that the photo layout has no room for — a
  // Wayfind score + distance or a hook line) rather than the generic
  // homepage line. See docs/share-card-standard.md rule 9.
  let og = SITE_URL + "/api/og/hero?kind=place&id=" + encodeURIComponent(id) + "&t=" + encodeURIComponent(t);
  if (loc) og += "&loc=" + encodeURIComponent(loc);
  if (r) og += "&r=" + encodeURIComponent(r);
  if (rev) og += "&rev=" + encodeURIComponent(rev);
  if (mi) og += "&mi=" + encodeURIComponent(mi);
  if (cat) og += "&cat=" + encodeURIComponent(cat);
  if (sc) og += "&sc=" + encodeURIComponent(sc);
  if (hk) og += "&hk=" + encodeURIComponent(hk);
  if (isFall) og += "&tone=fall";
  const shareUrl = placeCanonical(id, SITE_URL) || (SITE_URL + "/p/" + encodeURIComponent(id));
  return {
    robots: { index: false, follow: true }, // share/app-state URLs: infinite query space, not for the index (SEO audit July 2026)
    metadataBase: new URL(SITE_URL),
    // A share link for a place that has a durable, indexable /places/{id}
    // page hands its signals there (that page is the one built to rank);
    // otherwise it keeps its own /p canonical. Never spends Google Places.
    alternates: { canonical: (await durablePlaceUrl(id)) || shareUrl },
    title: t + " \u00b7 Wayfind",
    description: desc,
    openGraph: {
      url: shareUrl,
      title: t,
      description: desc,
      type: "website",
      siteName: "Wayfind",
      images: [{ url: og, width: 1200, height: 630, type: "image/jpeg", alt: t }],
    },
    twitter: {
      card: "summary_large_image",
      title: t,
      description: desc,
      images: [og],
    },
  };
}

export default async function PlaceSharePage({ params, searchParams }) {
  const id = shareRouteId(await params);
  searchParams = (await searchParams) || {};
  // A short-lived release accidentally made the Lunch in My City homepage
  // poster a direct Gatorland link. Safari can keep that old anchor alive in
  // a restored tab even after the corrected bundle deploys. Recover only the
  // exact same-origin homepage hop at the server boundary; shared, searched,
  // guide, and Summer Picks links to Gatorland remain real Gatorland pages.
  const recoveredLunch = retiredLunchLaunchTarget({
    placeId: id,
    referrer: (await headers()).get("referer") || "",
    siteUrl: SITE_URL,
  });
  if (recoveredLunch) redirect(recoveredLunch);
  const requestedAction = s(searchParams.action);
  const action = ["save", "like", "dislike"].includes(requestedAction) ? requestedAction : "";
  // Overlay may be the presentation; URL + canonical stay /p/{id}. What is
  // BEHIND the overlay has to be the real homepage — closing the detail is the
  // most common next move a share-link visitor makes, and landing them on an
  // empty shell is how a shared place became a dead end.
  // Desktop LCP (2026-11-18): start the detail hero with the HTML instead of
  // after details -> photo lane -> image on the client. Same gallery the panel
  // renders (lib/inventoryDetailGallery.js); bounded at 350ms, never a guess.
  const [{ railMenu, localEditGuides }, heroSrc] = await Promise.all([homeShellData(), placeHeroPreloadSrc(id, { placeParam: s(searchParams.place) })]);
  if (heroSrc) preload(heroSrc, { as: "image", fetchPriority: "high" });
  return (
    <Home initialPlaceId={id} initialPlaceAction={action || null} railMenu={railMenu} localEditGuides={localEditGuides}
      shellStyles={<HomeShellStyles />}
      groupVoteEnabled={process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED === "1" && process.env.WF_GROUP_PLANS_ENABLED === "1"} />
  );
}
