// /itineraries/<slug> — a multi stop plan Wayfind drafts weekly from its own
// places and events (lib/itineraryTemplates.js). Events that already ended are
// dropped at read time; times show only where the event row has one. A stop
// with no photo takes Wayfind's own licensed photo of that place, if any.
import { notFound } from "next/navigation";
import CommunityTripPage from "../../components/CommunityTripPage";
import { SITE_URL } from "../../../lib/site";
import { fitSeoTitle } from "../../../lib/seoTitleFit.js";
import { socialMeta } from "../../../lib/socialMeta";
import { siteTodayStr } from "../../../lib/siteTime";
import { tripLogEnv } from "../../../lib/tripLogServer";
import { readTemplate, liveStops, withLicensedPhotos } from "../../../lib/itineraryTemplates";
import { noSaleEvents } from "../../../lib/ticketAvailability";
import { findFreePhoto } from "../../../lib/freePhoto";
import { fetchCuratedEventBySlug, eventDetailTicketAction } from "../../../lib/curatedEvents";

export const revalidate = 600;

async function load(slug) {
  try { return await readTemplate(tripLogEnv(), slug); } catch { return null; }
}

function itineraryTemplateDescription(t) {
  const intro = String(t?.intro || "").trim();
  if (intro.length >= 115 && intro.length <= 155) return intro;
  const span = t?.days > 1 ? `${t.days} day` : "one day";
  const city = t?.city || "Florida";
  const tail = `Real stops, local dining and verified events in ${city} on Wayfind.`;
  if (intro) {
    const combined = `${intro.replace(/[.!?]*$/, ".")} ${tail}`;
    if (combined.length <= 155) return combined;
    return intro.slice(0, 155).replace(/\s+\S*$/, "");
  }
  return `Ready made ${span} itinerary for ${city}: verified local stops, top rated dining and upcoming events, customizable stop by stop on Wayfind.`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const t = await load(slug);
  if (!t) return { title: "Itinerary not found | Wayfind", robots: { index: false } };
  const title = fitSeoTitle([`${t.title} Itinerary`, t.title], { budget: 50 });
  const description = itineraryTemplateDescription(t);
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: `/itineraries/${t.slug}` },
    ...socialMeta({ title: t.title, description, url: `${SITE_URL}/itineraries/${t.slug}` }),
  };
}

export default async function ItineraryTemplatePage({ params }) {
  const { slug } = await params;
  const t = await load(slug);
  if (!t) notFound();
  const today = siteTodayStr();
  const live = liveStops(t, today, await noSaleEvents());
  if (live.length < 3) notFound();
  const stops = await withLicensedPhotos(live, findFreePhoto);
  const tickets = new Map();
  for (const s of stops.filter((x) => x.kind === "event" && x.slug)) {
    try {
      const e = await fetchCuratedEventBySlug(s.slug);
      const a = e ? eventDetailTicketAction(e, { surface: "itinerary_template", today }) : null;
      if (a) tickets.set(s.ref_id, a);
    } catch {}
  }
  return <CommunityTripPage kind="template" doc={t} stops={stops} tickets={tickets} path={`/itineraries/${t.slug}`} />;
}
