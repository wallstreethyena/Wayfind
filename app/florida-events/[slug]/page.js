import { cache } from "react";
import { unstable_noStore as noStore } from "next/cache";
import { floridaPulseCruiseWindow } from "../../../lib/floridaPulse20261228.js";
import { compareLinksForEventSeries } from "../../../lib/comparePages.js";
import CommerceClickBeacon from "../../components/CommerceClickBeacon";
import { creatorCoversFor, posterCoverForPosts } from "../../../lib/creatorCovers.js";
import { eventCostSummary, eventRestrictions } from "../../../lib/eventVisitFacts.js";
import { eventImageIsVenue } from "../../../lib/fallEventImage.js";
import { experienceDiscoveryHref, experienceDiscoveryNear } from "../../../lib/experienceDiscoveryHref.js";
import { christmasLiveEventPageRow, christmasEndedResearchPageRow, retiredChristmasEventTarget } from "../../../lib/christmasEventPage.js";
import { eventOverviewCopy, usesVerifiedEventFactsOnly, withVerifiedEventFacts } from "../../../lib/eventOverviewCopy.js";
import { readWhyGo } from "../../../lib/eventWhyGo.js";
import { loadEventNearbyPicks, loadEndedEventStillOn, endedEventPoint, endedStillOnIntro, eventMoreIntro, EVENT_ENDED_HEADING, EVENT_ENDED_SURFACE, EVENT_MORE_HEADING, EVENT_MORE_SURFACE, EVENT_MORE_MAX, EVENT_SHELF_MIN } from "../../../lib/eventNearbyPicks.js";
import EventNearbyPicks from "../../components/EventNearbyPicks.js";
import EventTonightNearby from "../../components/EventTonightNearby.js";
import { loadEventTonightNearby } from "../../../lib/eventTonightNearby.js";
import EventRelatedPicks from "../../components/EventRelatedPicks.js";
import { eventRelatedPicks } from "../../../lib/eventRelatedPicks.js";
import { eventPlaceholder } from "../../../lib/eventPlaceholder.js";
import { visitorScheduleNote } from "../../../lib/visitorScheduleNote.js";
import { isUnservablePhotoSrc } from "../../../lib/cardPhotoRequest.js";
// v7.45 — The individual event page. Google is explicit that Event structured
// data belongs on a single-event page with its own URL, not on a roundup, and
// this is that page.
//
// Lives under /florida-events/ rather than /events/ because /events/[city]
// already exists and belongs to the live aggregator. Different job, different
// namespace.
//
// The answer box comes FIRST. Nobody wants 500 words before the date.
import EventPlacePhoto from "../../components/EventPlacePhoto.js";
import { EventHeroCredit } from "../../components/EventHeroPhotoContext.js";
import { loadEventHeroPhoto } from "../../../lib/eventHeroPhotoServer.js";
import EventDetailShell from "../../components/EventDetailShell.js";
import { easternEndMs } from "../../../lib/feedbackQueue.js";
import { FeedbackSlot } from "../../components/FeedbackSlot.js";
import EditorialStandard from "../../components/EditorialStandard.js";
import { notFound, permanentRedirect } from "next/navigation";
import { safeUrl } from "../../../lib/links.js";
import { SITE_URL } from "../../../lib/site";
import { fetchCuratedEvents, fetchCuratedEventBySlug, fetchEndedEventBySlug, fetchCalledOffEventBySlug, fetchNextEditionSlug, eventJsonLd, dateRangeLabel, eventWebsiteUrl, eventDetailTicketAction } from "../../../lib/curatedEvents";
import EndedEvent, { endedEventDescription, endedStatusWord } from "./EndedEvent.js";
import { endedEventStay } from "../../../lib/endedEventStay.js";
import { christmasTopicForEvent, christmasTopicPath, christmasRegionPageFor } from "../../../lib/christmasTopicPages.js";
import { christmasRegionFor } from "../../../lib/christmasBrowse.js";
import { NYE_HUB_PATH, isNyeCuratedRow, nyeNextLinkFor, nyeRegionLinkFor } from "../../../lib/newYearsEve.js";
import { nyePageModel } from "../../../lib/newYearsEveData.js";
import { januaryNextLinkFor } from "../../../lib/floridaMonthEvents.js";
import { januaryPageModel } from "../../../lib/floridaMonthEventsData.js";
import { eventPhotos } from "../../../lib/eventPhotos";
import { eventVenueImageSrc, withTampaPassFacts } from "../../../lib/eventPageImage.js";
import { eventDatesLabel, occurrenceDatesFor } from "../../../lib/eventOccurrences.js";
import { eventStaySchedule, upcomingListedDays } from "../../../lib/eventStaySchedule.js";
import { reminderFactsFor } from "../../../lib/eventReminderFacts.js";
import RemindMe from "../../components/RemindMe.js";
import { addressLine, appleDirectionsUrl } from "../../../lib/placeWhere";
import { eventTitleWithYear } from "../../../lib/eventTitle.js";
import { eventSeoTitle, eventDocumentTitle, eventIsFree, eventOneDaySentence, eventSeoDescription, fitSnippet } from "../../../lib/eventSeoTitle.js";
import { eventTitleContext } from "../../../lib/eventTitleContext.js";
import { fitSeoTitle } from "../../../lib/seoTitleFit.js";
import { partnerAvailabilityNote } from "../../../lib/eventTicketDeals.js";
import { eventCalledOff, ticketsUnavailable, noSaleKind } from "../../../lib/ticketAvailability.js";
import { availableAlternatives, alternativeLabel, unavailableNote } from "../../../lib/eventAlternatives.js";
import { GULFPORT_PARADE, GULFPORT_ALIAS, matchesGulfportParade } from "../../../lib/gulfportParade.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import { ticketDecisionLine } from "../../../lib/ticketDecisionLine.js";
import EventOfferExposure from "../../components/EventOfferExposure.js";
import { ticketPrice as christmasTicketPrice, jollywoodDetailSellerDecision } from "../../../lib/christmasTickets.js";
import { secondaryEventTicketAction } from "../../../lib/secondaryEventTickets.js";
import { loadPartnerRates } from "../../../lib/partnerRatesServer.js";
import { eventPageCatalogRows, EVENT_PAGE_NEARBY_DEPS } from "../../../lib/eventPageCatalog.js";
import { eventMapPoint, isApproximateLocation } from "../../../lib/eventLocation";
import ShareButton from "../../components/ShareButton";
import SaveEventButton from "./SaveEventButton.js";
import EventLogVisit from "../../components/EventLogVisit.js";
import EventWhere from "../../components/EventWhere";
import StayNearbyStrip from "../../components/StayNearbyStrip.js";
import { stayOptions, homesSurfaceFor } from "../../../lib/stayNearby.js";
import CrownOutbound from "../../components/CrownOutbound.js";
import { CROWN_EVENT_SLUGS } from "../../../lib/crownCampaign.js";
import ReturnToWayfind from "../../components/ReturnToWayfind.js";
import EventSignIn from "../../components/EventSignIn.js";
import { seafoodFestivalStop } from "../../../lib/sarasotaFestivals2027.js";
import { selbyOutingCopy } from "../../../lib/selbyOutingCopy.js";
import { timeEventPairings } from "../../../lib/eventOutingTiming.js";
import { pairingHref } from "../../../lib/eventPairings";
import { seriesHubFor } from "../../../lib/eventSeriesHubs.js";
import { weekendForSeries, weekendPath } from "../../../lib/weekendItineraries.js";
import { cachedEventPairings } from "../../../lib/eventPairingsCache";
import { clockLabel } from "../../../lib/fallPool.js";
import { eventSocialPosts } from "../../../lib/eventSocial.js";
import CreatorVideoAction from "../../components/CreatorVideoAction";
import VideoFacade from "../../components/VideoFacade.js";
import CreatorPlaybackDetails from "../../components/CreatorPlaybackDetails.js";
import CreatorVideoRail from "../../components/CreatorVideoRail.js";
import { isEmbeddable } from "../../../lib/videoEmbed";
import { loadEventDetailPhotos } from "../../../lib/placeDetailGallery.js";
import { eventRailPhotoCredit } from "../../../lib/christmasPlacePhotos.js";
import PhotoCreditLink from "../../components/PhotoCreditLink.js";
import { EventFieldArticle } from "../../components/FloridaFieldArticle";
import { STRAWBERRY_FESTIVAL_ARTICLE } from "../../../lib/floridaFieldArticles.js";
import SnowcatTicketExplainer from "../../components/SnowcatTicketExplainer.js";
import { isSnowcatTicketPage, SNOWCAT_PLACE_ID } from "../../../lib/snowcatTickets.js";
import NewsletterSignup, { weekendPicksHeading } from "../../components/NewsletterSignup";
import { regionForEvent } from "../../../lib/newsletter.js";
import EventFaq from "../../components/EventFaq.js";
import SaveToCalendar from "../../components/SaveToCalendar.js";
import { buildEventFaq, eventFaqKind } from "../../../lib/eventFaq.js";
import { readEventFaq } from "../../../lib/eventFaqRead.js";
import EventAlertSignup from "../../components/EventAlertSignup.js";
import PlanWithFriends from "../../components/PlanWithFriends.js";
import EventNextSteps from "../../components/EventNextSteps.js";
import { curatedSnapshot } from "../../../lib/eventAlerts.js";
import { isTampaRnbTour, tampaRnbTicketNights, tampaRnbPageRow, TAMPA_RNB_TIMING } from "../../../lib/tampaRnbTourTickets.js";
import { eventTicketmasterExactNights } from "../../../lib/eventTicketmasterExact.js";
import { verifiedCheckDate } from "../../../lib/eventFreshness.js";

// A hook stored without an end stop ran into the next sentence of the search
// snippet ("... Blue Christmas Wayfind's verdict"). Empty stays empty.
function asSentence(text) {
  const t = String(text || "").trim();
  return t && !/[.!?]$/.test(t) ? t + "." : t;
}

export const revalidate = 3600;
const readEventClock = () => new Date();
const eventRequestNow = typeof cache === "function" ? cache(readEventClock) : readEventClock;

// A page with a timed sailing must render its live booking window per request.
// The shared catalog reads remain cached and other pages keep hourly ISR.
function keepTimedCruisesFresh(cards) {
  if (cards.some((card) => floridaPulseCruiseWindow(card?.slug || card?.id || card?.event_id))) noStore();
}

export async function generateStaticParams() {
  const all = await fetchCuratedEvents();
  return all.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }) {
  const now = eventRequestNow();
  // Throws on a failed read. Do not catch — an outage is not "this event
  // has no metadata", and catching would hide the same soft-fail the hub
  // used to cache as a successful empty page.
  const e = await fetchCuratedEventBySlug(params.slug, { now }).then((row) => christmasLiveEventPageRow(row, params.slug)).then(withTampaPassFacts).then(withVerifiedEventFacts);
  if (!e) {
    // A finished event keeps its page (owner, 2026-11-25): see EndedEvent.js.
    // A called off event (cancelled or postponed) keeps its page too (SEO engine 2026-12-05).
    // A research-only Christmas listing past its last day gets the same page (2026-12-12).
    const ended = (await fetchEndedEventBySlug(params.slug, { now })) || (await fetchCalledOffEventBySlug(params.slug)) || christmasEndedResearchPageRow(params.slug);
    if (!ended) return {};
    const word = endedStatusWord(ended);
    const shareTitle = word === "Ended" ? `${eventTitleWithYear(ended.event_name, ended.year)} (Ended): Next Dates & Nearby Events` : `${eventTitleWithYear(ended.event_name, ended.year)} (${word}): Update & Nearby Events`;
    const endedDesc = endedEventDescription(ended);
    const endedOg = `${SITE_URL}/api/og/hero?kind=event&id=${encodeURIComponent(ended.event_id)}`
      + `&t=${encodeURIComponent(eventTitleWithYear(ended.event_name, ended.year))}&cat=Event&loc=${encodeURIComponent(ended.city || "")}`;
    // 2026-12-04: the <title> fits a phone (lib/seoTitleFit.js); "(Ended)" always stays.
    const baseName = `${eventTitleWithYear(ended.event_name, ended.year)} (${word})`;
    const local = eventTitleContext(ended, baseName, word);
    const endedTitle = local || shareTitle;
    const endedName = local || baseName;
    return {
      title: fitSeoTitle([endedTitle, endedName]),
      description: endedDesc,
      openGraph: { type: "article", title: shareTitle, description: endedDesc, url: `${SITE_URL}/florida-events/${ended.slug}`, siteName: "Wayfind", images: [{ url: endedOg, width: 1200, height: 630, type: "image/jpeg", alt: shareTitle }] },
      twitter: { card: "summary_large_image", title: shareTitle, images: [endedOg] },
      alternates: { canonical: `${SITE_URL}/florida-events/${ended.slug}` },
    };
  }
  // Search title leads with the date and "Free" when entry is free (SEO engine
  // 2026-11-20, lib/eventSeoTitle.js). Facts from the row only.
  const article = e.slug === STRAWBERRY_FESTIVAL_ARTICLE.slug ? STRAWBERRY_FESTIVAL_ARTICLE : null;
  const title = eventSeoTitle(e);
  const publishedTitle = article && !ticketsUnavailable(e) ? article.seoTitle : title;
  // 2026-12-04 (sitemap crawl): the <title> keeps the name and year first and
  // only the extras that fit a phone; the share cards keep the full title.
  const ordinary = eventDocumentTitle(e);
  const local = eventTitleContext(e, ordinary);
  const documentTitle = article && !ticketsUnavailable(e) ? fitSeoTitle([article.seoTitle])
    : local ? fitSeoTitle([local]) : ordinary;
  // 2026-11-27 (owner): an event with no card hook leads its search snippet with
  // the stored why-go blurb (lib/eventWhyGo.js, cache read only, never a model call).
  const aiWhyGo = e.card_hook ? null : await readWhyGo(e);
  // 2026-12-07 (Search Console): a one day event opens with the answer to
  // "when is ...": weekday, date and start time from the row (lib/eventSeoTitle.js).
  // 2026-12-09: "runs Select nights, Nov 27 ..." read as a typo in Google's
  // snippet; inside the sentence the schedule word is lower case. Weekday and
  // month names keep their capitals.
  const runsLabel = (label) => String(label || "").replace(/^(Select|Every|Daily|Nightly|Most)\b/, (w) => w.toLowerCase());
  const datedFacts = `${eventOneDaySentence(e) || `${e.event_name} runs ${runsLabel(eventDatesLabel(e, dateRangeLabel(e)))} in ${e.city}.`}${eventIsFree(e) ? " Free entry." : ""}`;
  // A watchlist twin (2026 not confirmed) never "runs" on any date.
  const desc = article?.description || (e.christmas_watchlist
    ? `${e.event_name} in ${e.city}: ${e.when_label}. ${asSentence(e.card_hook)} Wayfind checks the official page and updates this listing.`
    : usesVerifiedEventFactsOnly(e) ? datedFacts
      : eventSeoDescription(e, { datedFacts, hook: e.card_hook || aiWhyGo })).trim();
  // THE SHARE CARD (v9, owner 2026-09-23: "everything on wayfind that is
  // sharable looks premium"). An event that has owned, consent-cleared
  // photography (lib/eventPhotos.js) now previews through the HERO ROUTE
  // rather than pointing metadata straight at the static file: the route
  // fetches those exact same bytes, converts and sniffs them BEFORE any
  // response is built (the same safety contract lib/railShareCard.js already
  // proved for the rail poster — see docs/share-card-standard.md rule 9 and
  // scripts/check-hero-card.mjs), and lays the Wayfind mark, a kicker and
  // this event's real name over it instead of shipping the bare photo with
  // no brand or crop around it. Everything else falls back to the
  // typographic card, carrying this exact event's own name — never a photo
  // Wayfind has no consent to reuse. Built on SITE_URL because a scraper
  // does not resolve a relative path (scripts/check-og-absolute.mjs).
  const ogTitle = `${e.event_name}, ${eventDatesLabel(e, dateRangeLabel(e))}`;
  const og = `${SITE_URL}/api/og/hero?kind=event&id=${encodeURIComponent(e.event_id)}`
    + `&t=${encodeURIComponent(ogTitle)}&cat=Event&loc=${encodeURIComponent(e.city || "")}`;
  return {
    title: documentTitle,
    description: fitSnippet(desc),
    openGraph: { type: "article", title: publishedTitle, description: fitSnippet(desc), url: `${SITE_URL}/florida-events/${e.slug}`, siteName: "Wayfind", images: [{ url: og, width: 1200, height: 630, type: "image/jpeg", alt: publishedTitle }] },
    twitter: { card: "summary_large_image", title: publishedTitle, images: [og] },
    alternates: { canonical: `${SITE_URL}/florida-events/${e.slug}` },
  };
}

const S = {
  page: { maxWidth: 720, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.65 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#FF8A3D" },
  // v9.00 — THE CONCISE REASON TO GO, right under the title. card_hook is a
  // line every curated row already carries (isTrusted requires one) and it
  // used to surface nowhere on this page until "Why it's worth going" much
  // further down — so a reader deciding whether to keep scrolling never saw
  // the one sentence written specifically to make that decision for them.
  hook: { fontSize: 16.5, lineHeight: 1.5, color: "#C9D1D9", margin: "0 0 18px", fontWeight: 600 },
  box: { background: "#161B22", border: "1px solid #21262D", borderRadius: 14, padding: "14px 16px", margin: "0 0 22px" },
  row: { display: "flex", gap: 10, fontSize: 14.5, margin: "2px 0" },
  k: { color: "#8B949E", minWidth: 100, fontWeight: 700 },
  v: { color: "#E6EDF3" },
  h2: { fontSize: 19, fontWeight: 800, color: "#FFFFFF", margin: "26px 0 6px" },
  p: { fontSize: 15.5, color: "#C9D1D9", margin: "0 0 12px" },
  note: { fontSize: 14.5, color: "#C9D1D9", background: "#161B22", borderLeft: "3px solid #FF8A3D", borderRadius: 8, padding: "10px 14px", margin: "0 0 14px" },
  link: { color: "#FF8A3D", textDecoration: "none", fontWeight: 700 },
  foot: { fontSize: 13.5, color: "#8B949E", marginTop: 30, borderTop: "1px solid #21262D", paddingTop: 14 },
  heroFallbackRing: {
    width: 84, height: 84, borderRadius: 22, display: "flex", alignItems: "center", justifyContent: "center",
    border: "1px solid rgba(255,142,61,.34)", background: "rgba(255,255,255,.02)",
    boxShadow: "0 18px 40px rgba(0,0,0,.35), inset 0 1px rgba(255,255,255,.06)",
  },
  heroFallbackMark: { fontSize: 28, fontWeight: 900, letterSpacing: ".06em", color: "#FFC08F" },
  credit: { fontSize: 12.5, color: "#8B949E", margin: "0 0 22px" },
  social: { margin: "22px 0", padding: "16px", border: "1px solid #26303B", borderRadius: 14, background: "#111821" },
  socialPost: { flex: "0 0 min(78vw, 300px)", maxWidth: 300, scrollSnapAlign: "start", borderRadius: 20, overflow: "hidden", border: "1px solid #65443d", background: "linear-gradient(180deg,#302021,#191415)" },
  socialLink: { display: "block", color: "#efd0a6", fontSize: 14, fontWeight: 800, textDecoration: "none", padding: "0 16px 18px" },
  // v8.88 — the way back. Byte-identical to the pill on /guides and
  // /guides/[slug] (check-guides pins that anchor) because a reader who has
  // seen it once should not have to learn a second control: this page simply
  // never got one, so every route into it — the paid rail card, the augtober
  // drop, a shared link — was a terminal page.
  back: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px",
    borderRadius: 999, background: "#161B22", border: "1px solid #21262D",
    color: "#FF8A3D", fontSize: 13.5, fontWeight: 800, textDecoration: "none",
  },
  // The bottom space lives on the row, not on each pill, so the header Sign in
  // (EventSignIn) lines up with the two back links instead of sitting 9px low.
  backRow: { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 18 },
  addr: { color: "#C9D1D9", fontSize: 14, marginTop: 2 },
  // v9.00 (owner, 2026-09-07: "not a premium Wayfind event page … directions
  // are duplicated"). Directions now lives in EXACTLY ONE place — the shared
  // <EventWhere> block below — so this page no longer defines its own pill
  // for it (the old S.dirs is gone). The TICKET control is what stays here,
  // because it is the PRIMARY action on an event you have to buy your way
  // into: full width, the strongest weight on the page, so a reader's thumb
  // finds it before anything else. Directions is deliberately the SECONDARY
  // action, one level down inside EventWhere — the hierarchy the owner asked
  // for. scripts/check-event-hero-and-directions.mjs proves the count of one.
  ticketWrap: { margin: "16px 0 24px" },
  decision: { margin: "0 0 10px", textAlign: "center", fontSize: 15, fontWeight: 800, color: "#F1F5F9", lineHeight: 1.35 },
  tix: {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    width: "100%", boxSizing: "border-box", maxWidth: "100%", textAlign: "center", overflowWrap: "anywhere", padding: "16px 20px", borderRadius: 14,
    background: "linear-gradient(180deg,#FFA35C,#F97316)", border: "1px solid #F97316", color: "#111827",
    fontSize: 16, fontWeight: 850, textDecoration: "none", lineHeight: 1.4,
    boxShadow: "0 0 22px rgba(249,115,22,.30), 0 12px 36px rgba(249,115,22,.38), inset 0 1px 0 rgba(255,255,255,.3)",
  },
  disclosure: { margin: "10px 0 0", fontSize: 11.5, color: "#8B949E", textAlign: "center" },
  availability: { margin: "0 0 20px", padding: "12px 14px", border: "1px solid #30363D", borderRadius: 12, background: "#161B22" },
  availabilityNote: { margin: "0 0 8px", fontSize: 14, lineHeight: 1.5, color: "#E6EDF3" },
  availabilityList: { margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14, lineHeight: 1.45 },
  actionsRow: { display: "flex", gap: 10, flexWrap: "wrap" },
  shareEnd: { margin: "28px 0 4px", padding: "18px 20px", borderRadius: 16, background: "#0E1520", border: "1px solid #1F2A3A" },
  shareAsk: { margin: "0 0 12px", fontSize: 15.5, lineHeight: 1.5, color: "#C9D1D9" },
  // "Nearby & worth it" — compact place cards (thumbnail + text), the same
  // visual language as the hub, linking into the app shell at /p/[id].
  pgrid: { display: "grid", gridTemplateColumns: "1fr", gap: 10, margin: "6px 0 6px" },
  pcard: { display: "flex", gap: 12, alignItems: "stretch", background: "#161B22", border: "1px solid #21262D", borderRadius: 12, overflow: "hidden", textDecoration: "none" },
  pthumb: { width: 76, minWidth: 76, background: "linear-gradient(145deg,#1B2433,#0E1520)", objectFit: "cover", display: "block", alignSelf: "stretch" },
  pbody: { flex: 1, minWidth: 0, padding: "10px 12px 10px 2px" },
  pname: { fontSize: 15, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.25, marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  pmetarow: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  pscore: { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12.5, fontWeight: 800, color: "#0D1117", background: "#8ED6C4", borderRadius: 999, padding: "2px 8px" },
  pmeta: { fontSize: 12.5, color: "#8B949E", fontWeight: 600 },
};

// Throws on a failed read like the page itself: an outage never becomes a
// redirect or a 404. Returns normally when there is nowhere valid to go.
async function redirectRetiredChristmasEvent(slug) {
  const moved = retiredChristmasEventTarget(slug);
  if (!moved) return;
  const landing = await fetchCuratedEventBySlug(moved).then((row) => christmasLiveEventPageRow(row, moved));
  if (landing) permanentRedirect("/florida-events/" + moved);
  // The listing it became has finished. That URL keeps its ended page
  // (owner, 2026-11-25), so the retired id follows it there instead of a
  // 404 (SEO engine 2026-12-04: boca-tree-lighting-2026 had 734 Search
  // Console impressions in 28 days and answered 404).
  const endedLanding = (await fetchEndedEventBySlug(moved)) || christmasEndedResearchPageRow(moved);
  if (endedLanding) permanentRedirect("/florida-events/" + moved);
}

// A finished event (event_status "completed") keeps its page instead of a
// 404 (owner, 2026-11-25; 447 such URLs in Search Console). When the same
// series has a newer scheduled edition, the old URL redirects to it.
async function endedEventPage(slug, now) {
  const ended = (await fetchEndedEventBySlug(slug, { now })) || (await fetchCalledOffEventBySlug(slug)) || christmasEndedResearchPageRow(slug);
  if (!ended) return null;
  const next = await fetchNextEditionSlug(ended);
  if (next) permanentRedirect("/florida-events/" + next);
  let upcoming = [];
  let rows = null;
  const today = siteTodayStr();
  try {
    rows = await eventPageCatalogRows();
    const city = String(ended.city || "").toLowerCase();
    upcoming = city ? rows.filter((u) => u && u.slug && !eventCalledOff(u) && String(u.city || "").toLowerCase() === city && (u.end_date || u.start_date || "") >= today)
      .sort((a, b) => String(a.start_date || "").localeCompare(String(b.start_date || ""))).slice(0, 6) : [];
  } catch { upcoming = []; }
  // Still happening near you (owner rule 2026-12-16, global): live options
  // near the finished, called off or sold out event, at the top of its page.
  // ISR safe reads only; a failed read means no section, never a broken page.
  const stillOn = await loadEndedEventStillOn({
    city: ended.city, state: ended.state,
    id: ended.event_id, event_id: ended.event_id, slug: ended.slug || slug, christmas_research_id: ended.christmas_research_id,
  }, endedEventPoint(ended), today, { rows, ...EVENT_PAGE_NEARBY_DEPS });
  // 2026-12-11 (owner, free traffic plan): a finished event's page keeps
  // drawing searches for days after the night itself. Its reader missed it,
  // so the page offers next weekend's picks, preset to the event's area.
  const signup = <NewsletterSignup source="event_ended" region={regionForEvent(ended)} back={`/florida-events/${ended.slug}`} heading={endedStatusWord(ended) === "Ended" ? "Missed it? Get next weekend's picks" : "Get next weekend's picks instead"} style={{ padding: 0, margin: "0 0 26px", maxWidth: "none" }} />;
  // SEO engine 2026-12-22: after Dec 20 most free search visits land on
  // FINISHED Christmas pages, which never got the December NYE pointer the
  // live page carries (#3422). Same shared model and no 404 rule
  // (lib/newYearsEve.nyeNextLinkFor): only a region with its own NYE page,
  // nothing after Dec 31, a failed read just drops the link.
  let nyeNextLink = null;
  const nyeToday = String(today || "");
  if (nyeToday.slice(5, 7) === "12") {
    try { nyeNextLink = nyeNextLinkFor(ended, await nyePageModel(), nyeToday); } catch { nyeNextLink = null; }
  }
  // SEO engine 2026-12-24 (New Year bridge): the NYE pointer turns off after
  // Dec 31; from Jan 1 to Jan 31 the same slot points to the January page at
  // the reader's own area (lib/floridaMonthEvents.januaryNextLinkFor). Same
  // hourly cached curated read; a thin month or a failed read drops the link.
  let januaryNextLink = null;
  if (nyeToday.slice(5, 7) === "01") {
    try { januaryNextLink = januaryNextLinkFor(ended, await januaryPageModel({ today: nyeToday }), nyeToday); } catch { januaryNextLink = null; }
  }
  const related = eventRelatedPicks({ event: ended, rows: rows || [], pairings: [], today, exclude: (Array.isArray(stillOn) ? stillOn : []).map((p) => p && p.name).filter(Boolean) });
  keepTimedCruisesFresh([...upcoming, ...(stillOn || []), ...(related?.cards || [])]);
  // Hotels + Vrbo homes for the reader still in the area (2026-12-25,
  // lib/endedEventStay.js). Pure, no network; null means no box.
  let stay = null;
  try { stay = endedEventStay(ended); } catch { stay = null; }
  return <EndedEvent e={ended} upcoming={upcoming} signup={signup} stillOn={stillOn} related={related} nyeNext={nyeNextLink} januaryNext={januaryNextLink} stay={stay} />;
}

// A stored hero_image no photo lane can serve (a proxy URL naming no Google
// place, lib/cardPhotoRequest.js) painted a "Photo not available" tile as the
// page's first photo (SEO crawl 2026-12-04, Snowcat Ridge). Treated as absent,
// so the next real rung of the hero ladder paints instead. No new photo.
function withServableHero(row) {
  return row && isUnservablePhotoSrc(row.hero_image) ? { ...row, hero_image: null } : row;
}

export default async function CuratedEventPage({ params }) {
  const now = eventRequestNow();
  if (floridaPulseCruiseWindow(params.slug)) noStore();
  // Throws on a failed read. notFound() is only the honest miss (row
  // absent or not displayable). An outage must not 404 a live event.
  const e = await fetchCuratedEventBySlug(params.slug, { now }).then((row) => christmasLiveEventPageRow(row, params.slug)).then(withTampaPassFacts).then(withVerifiedEventFacts).then(tampaRnbPageRow).then(withServableHero);
  // A merged research id keeps a valid destination (lib/christmasEventPage.js):
  // redirect after a successful miss, and only to a listing that resolves.
  if (!e) await redirectRetiredChristmasEvent(params.slug);
  if (!e) { const ended = await endedEventPage(params.slug, now); if (ended) return ended; }
  if (!e) notFound();
  // A normal retired-page redirect only runs on a missing record. Both IDs still exist.
  if (params.slug === GULFPORT_ALIAS && matchesGulfportParade(e)) {
    const original = await fetchCuratedEventBySlug(GULFPORT_PARADE);
    if (matchesGulfportParade(original)) permanentRedirect("/florida-events/" + GULFPORT_PARADE);
  }
  const similarHref = e.event_id && !e.christmas_watchlist ? experienceDiscoveryHref({
    title: e.event_name,
    similar: `event:${e.event_id}`,
    near: experienceDiscoveryNear(e),
  }) : null;
  // Stored why-go blurb for a listing with no hand-written why_go (cache read only).
  // Independent, ISR-safe reads. No extra requests or change to cache policy.
  const [overview, gallery, storedFaq] = await Promise.all([
    (async () => eventOverviewCopy(e, await readWhyGo(e)))(),
    loadEventDetailPhotos("/florida-events/" + params.slug, { name: e.event_name, placeId: e.place_id || "" }),
    readEventFaq(e.slug),
  ]);

  const shots = eventPhotos(e.event_id);
  // Same photos as the Halloween card for this event (cover first, event tag
  // kept, the other SeaWorld event left out). Other events keep their own hero.
  const detailPhotos = (gallery || [])
    .filter((photo) => photo && !isUnservablePhotoSrc(photo.src));
  // The photo this event's rail card already shows (lib/eventPageImage.js):
  // the venue's own photo by exact place_id when the row has no stored
  // hero_image. Without this rung the card showed the farm and the page it
  // opened showed only initials (owner, 2026-10-01).
  // Snowcat Ridge's row holds an internal place id (wfadd_...) with no photo;
  // the page already names the park's Google place (SNOWCAT_PLACE_ID) for its
  // map, so its venue rung asks for that same place's photo.
  const venueRow = isSnowcatTicketPage({ event_id: e.event_id, slug: params.slug }) && !/^ChIJ/.test(String(e.place_id || "")) ? { ...e, place_id: SNOWCAT_PLACE_ID } : e;
  const venueCandidate = shots && shots.hero ? "" : (e.hero_image ? "" : eventVenueImageSrc(venueRow));
  const venueImage = isUnservablePhotoSrc(venueCandidate) ? "" : venueCandidate;
  const heroSrc = (detailPhotos[0] && detailPhotos[0].src) || (shots && shots.hero ? shots.hero.src : (e.hero_image || venueImage || null));
  // A Google place hero is read here, free and bounded, so the phone gets the
  // picture in the first HTML instead of a loading tile (PostHog web_vitals
  // 2026-12-29; lib/eventHeroPhotoServer.js). null keeps the browser lookup.
  const heroPhoto = await loadEventHeroPhoto(heroSrc);
  // SERVER-resolved, never window.location — on a preview deploy that is a host
  // the recipient cannot open (lib/site.js canonicalShareUrl).
  const shareUrl = SITE_URL + "/florida-events/" + params.slug;
  const datesLabel = eventDatesLabel(e, dateRangeLabel(e));
  // The verifier's own bookkeeping ("start_time left null ...") never reaches
  // the reader (SEO crawl 2026-12-04, lib/visitorScheduleNote.js).
  const tampaRnb = isTampaRnbTour(e);
  const tampaNights = tampaRnbTicketNights(e, siteTodayStr());
  const scheduleNote = visitorScheduleNote(e.schedule_note);
  const occDays = occurrenceDatesFor(e);
  const singleOccYear = Array.isArray(occDays) && occDays.length && occDays.every((d) => d.slice(0, 4) === occDays[0].slice(0, 4))
    ? occDays[0].slice(0, 4)
    : null;
  const datesYear = singleOccYear
    || (/^\d{4}-\d{2}-\d{2}$/.test(String(e.start_date || "")) && (!e.end_date || String(e.end_date).slice(0, 4) === String(e.start_date).slice(0, 4))
      ? e.start_date.slice(0, 4)
      : e.year);
  const dateYearSuffix = e.when_label || /\b\d{4}\b/.test(datesLabel) || !datesYear ? "" : `, ${datesYear}`;
  const shareText = `${e.event_name}, ${datesLabel}${e.is_free ? ", free" : ""}. Found this on Wayfind.`;
  // v8.88 — WHERE IT IS, AND HOW TO GET THERE (owner, 2026-08-29, on this very
  // page): "how are people gonna be able to find it?"
  //
  // The answer box printed `{venue}, {city}, {state}` — "Möbius Sarasota,
  // Sarasota, FL" — for a row that has held
  // "2211 Whitfield Park Loop, Ste 101, Sarasota, FL 34243" since it was
  // created. `address` is in EVENT_COLUMNS and is SELECTed on every read; the
  // page just never printed it.
  //
  // AND THE SHARPEST PART: eventJsonLd() below has always emitted that street
  // address as PostalAddress.streetAddress, plus GeoCoordinates. So Google has
  // had the address on this page all along and the reader has not. Structured
  // data was better informed than the human it was describing.
  //
  // Both values come from lib/placeWhere.js, the ONE rule, so this page and
  // /events/[city]/[slug] cannot drift into two answers about where something
  // is. directionsUrl returns null when the row cannot honestly send anyone
  // anywhere (7 of 89 rows), and the button is simply not rendered — a dead
  // "Directions" that drops you in the middle of a city is worse than none.
  const where = addressLine(e);
  // Reuse the complete map line once when the viewing label ends in that same street.
  const repeatedStreet = e.address && where?.startsWith(e.address) && e.viewing_label?.endsWith(", " + e.address);
  const placeHeading = repeatedStreet ? e.viewing_label.slice(0, -(e.address.length + 2)) : (e.viewing_label || e.venue);
  // 2026-09-08 — Apple, permanently (owner): the same ladder addressed to
  // Apple Maps, matching the in-page MapKit map and its Apple driving route.
  const dirs = appleDirectionsUrl(e);
  // Approximate rows (city-level pin only) get no map point and say so.
  const mapPoint = eventMapPoint(e);
  // v8.99 — the venue's own site, gated exactly like every other outbound
  // link on the row (link_ok, quarantine, safeUrl). Rendered as a BUTTON
  // beside directions, not a text link at the foot of the page — owner,
  // 2026-09-06: "does not have the address nor the website for the place".
  const site = eventWebsiteUrl(e) || null;
  const christmasTopic = siteTodayStr() <= "2027-01-06" ? christmasTopicForEvent(e) : null;
  // Its region's Christmas page too (SEO audit 2026-12-04): hub, topic, region, event, all linked.
  const christmasRegion = christmasTopic ? christmasRegionPageFor(christmasRegionFor({ city: e.city, lat: e.lat ?? e.latitude, lng: e.lng ?? e.longitude })) : null;
  // A Dec 31 event links up to its New Year's Eve region page and the hub (SEO
  // engine 2026-12-06, lib/newYearsEve.nyeRegionLinkFor). Same hourly cached
  // list the NYE pages read; a failed read just drops the link.
  let nyeRegionLink = null;
  if (isNyeCuratedRow(e)) {
    try { nyeRegionLink = nyeRegionLinkFor(e, await nyePageModel()); } catch { nyeRegionLink = null; }
  }
  // Every other event page in a region with its own NYE page points to it
  // through Dec 31 (SEO engine 2026-12-10, lib/newYearsEve.nyeNextLinkFor):
  // December's Christmas pages carry the free search visits, the NYE region
  // pages are the next plan in the same area. A failed read drops the link.
  let nyeNextLink = null;
  const nyeToday = String(siteTodayStr() || "");
  if (!nyeRegionLink && nyeToday.slice(5, 7) === "12") {
    try { nyeNextLink = nyeNextLinkFor(e, await nyePageModel(), nyeToday); } catch { nyeNextLink = null; }
  }
  // ONE ticket button: the affiliate deal when the registry has one, else the
  // organiser's own verified ticket link (rel nofollow, not sponsored). Same
  // gates the card uses (lib/curatedEvents.eventDetailTicketAction).
  const primaryTicket = eventDetailTicketAction(e, { surface: "florida_event_page", rates: await loadPartnerRates(), now });
  const sellerDate = jollywoodDetailSellerDecision(e, primaryTicket, siteTodayStr());
  const ticket = sellerDate?.action || primaryTicket;
  // One button per night when the seller is Ticketmaster and the row has two or more
  // exact performances still ahead (lib/eventTicketmasterExact.eventTicketmasterExactNights).
  const ticketNights = !tampaNights.length && !sellerDate && ticket && ticket.provider === "ticketmaster"
    ? eventTicketmasterExactNights(e.event_id, siteTodayStr()) : [];
  // Price, date and honest urgency right above the ticket button (owner
  // 2026-11-25, lib/ticketDecisionLine.js). A Christmas row prints the same
  // figure its card does (lib/christmasTickets.ticketPrice); an unknown price
  // prints nothing here, and a sold out page gets no line at all.
  // ONE day list for "when can I go": the ticket line's "Today" / "Next Sat,
  // Dec 26" and both hotel boxes' check-in night read the same answer, computed
  // once in US Eastern (lib/eventStaySchedule.js, 2026-12-24 Busch Gardens).
  const pageToday = siteTodayStr();
  const listedDays = upcomingListedDays(e, pageToday);
  const staySchedule = eventStaySchedule(e, pageToday);
  const decisionLine = (() => {
    if (sellerDate) return sellerDate.text;
    if (!ticket || ticketsUnavailable(e)) return null;
    if (!e.christmas_research_id) return ticketDecisionLine(e, pageToday, { days: listedDays });
    const xp = christmasTicketPrice(e);
    if (xp.soldOut) return null;
    const price = xp.kind === "from" ? `From ${xp.text}${xp.unit ? " " + xp.unit : ""}` : xp.kind === "free" ? (/^free$/i.test(xp.text) ? "Free admission" : xp.text) : null;
    return ticketDecisionLine(e, pageToday, { price, days: listedDays });
  })();
  const resaleTicket = sellerDate || tampaRnb ? null : secondaryEventTicketAction(e, { surface: "florida_event_page", primaryAction: ticket });
  // Partner tickets gone (NO_EXACT_AFFILIATE_PRODUCT visitorNote): say so plainly
  // and offer the bookable alternatives, instead of a silent organizer fallback.
  // SOLD OUT (owner rule 2026-11-04; 2026-11-19): no ticket button (above), and
  // the page says so plainly with up to three events open nearby instead of
  // reading like a booking page (lib/eventAlternatives.js, relevance order only).
  const soldOut = ticketsUnavailable(e);
  // Hotels + Vrbo homes right under the ticket button (owner 2026-12-16). Same
  // gates and inputs as the <EventWhere> stay box below.
  const stayTopInput = soldOut || e.venue_pending ? null : {
    slug: params.slug,
    surface: "florida_event_stay_top", homesSurface: homesSurfaceFor("florida_event_stay_top"),
    content: e.event_id || params.slug, ...staySchedule,
    lat: mapPoint ? mapPoint.lat : null, lng: mapPoint ? mapPoint.lng : null,
    address: [e.venue || e.event_name, where].filter(Boolean).join(", "),
    approximate: isApproximateLocation(e), city: e.city,
  };
  const stayTop = stayTopInput && stayOptions(stayTopInput);
  let availability = partnerAvailabilityNote(e.event_id);
  if (soldOut) {
    const today = siteTodayStr();
    let alts = [];
    try { alts = availableAlternatives(e, await eventPageCatalogRows(), today); } catch { alts = []; }
    availability = {
      note: unavailableNote(e, alts.length > 0),
      alternatives: alts.map((a) => ({ href: "/florida-events/" + encodeURIComponent(a.slug), label: alternativeLabel(a, today) })),
      soldOut: true,
    };
  }
  const publicCost = sellerDate?.text || e.christmas_price_line || eventCostSummary(e);
  const concourseGateAdmission = e.christmas_research_id === "celebration-of-lights-concourse-2026";
  const visitAction = ticket ? null : soldOut
    ? { href: "#event-availability", label: "See availability and nearby options", note: availability?.note }
    : (e.is_free === true || concourseGateAdmission) && dirs
      ? { href: dirs, label: concourseGateAdmission ? "Directions to the gate ↗" : "Get directions ↗", note: publicCost }
      : site
        ? { href: site, label: e.is_free === true ? "See official event details ↗" : "Check official details ↗", note: publicCost }
        : null;
  const crownTracked = CROWN_EVENT_SLUGS.has(params.slug);
  // "Remind me" (owner, 2026-10-14): only for an event with a real date. An
  // undated season, a watchlist twin and a past event get no button.
  const remind = reminderFactsFor(e, { occurrences: occurrenceDatesFor(e) });
  // Owner 2026-11-20: creator posts play inside Wayfind. A post Instagram will
  // not play here (its embed only links out) never reaches the rail.
  const socialPosts = (eventSocialPosts(e.event_id) || []).filter((post) => isEmbeddable(post.platform, post.url));
  // The card's creator mark promises that the post is one tap away. Reuse the
  // event's already-cleared hero as the click-to-load cover so that promise is
  // visible before Instagram's third-party iframe is requested.
  // A Google venue photo (/api/photo) cannot be a bare <img> cover (credited lane only), so it is not the creator-post cover.
  // Owner 2026-11-18: no creator tile without a picture. When the hero is a
  // Google photo (not allowed as a bare cover), use our own credited photo of
  // the venue instead (lib/creatorCovers.js).
  const heroCover = heroSrc && !heroSrc.startsWith("/api/photo") ? heroSrc : null;
  const venueCover = !heroCover && socialPosts.length
    ? ((e.place_id ? (await creatorCoversFor([e.place_id]))[e.place_id] : null) || (await posterCoverForPosts(socialPosts.map((p) => p.url))) || null)
    : null;
  const socialPoster = heroCover || venueCover?.src || null;
  // Live check 2026-11-19: tiles covered by the event hero printed no credit. The hero's own
  // credit (rail photo, registry shot or the event row's attribution) rides on the tile too.
  const heroCoverCredit = heroCover ? (
    (detailPhotos[0] && detailPhotos[0].src === heroCover && eventRailPhotoCredit(detailPhotos[0])?.text)
    || (shots && shots.hero && shots.hero.src === heroCover && shots.credit ? "Photo: " + String(shots.credit).replace(/^photos?\s*(?:by|from|:)\s*/i, "") : null)
    || (e.photoAttr && heroCover === e.hero_image ? "Photo: " + String(e.photoAttr).replace(/^photos?\s*(?:by|from|:)\s*/i, "") : null)
    || null) : null;
  const socialPosterCredit = heroCover ? heroCoverCredit : venueCover?.credit || null;
  const socialPosterFallback = shots && shots.hero ? (e.hero_image || null) : null;
  const socialDetails = (post) => <>
    <div style={{ padding: "18px 16px 14px" }}>
      <h3 style={{ margin: "0 0 6px", color: "#fff", fontFamily: "Georgia,serif", fontSize: 22, lineHeight: 1.25 }}>{e.event_name}</h3>
      <p style={{ margin: "0 0 10px", color: "#aaa3a0", fontSize: 13 }}>{[e.venue, e.city].filter(Boolean).join(" · ")}</p>
      <p style={{ margin: 0, color: "#cbbab2", fontSize: 13, lineHeight: 1.5 }}>Seen by @{post.creator}. {socialPoster ? "Event cover shown." : "Open the post here to see more."}</p>
    </div>
    <CreatorVideoAction platform={post.platform} url={post.url} style={S.socialLink}
      label={`Open @${post.creator}'s post about ${e.event_name} in Wayfind`} />
  </>;
  // Real nearby places worth an outing, ranked by Wayfind — [] (and no section)
  // where there is nothing honestly nearby, so a page never shows a thin shelf.
  // They render inside <EventWhere> (numbered cards + the same numbers as pins).
  // Nearby inventory does not tell us which park gates an event ticket opens
  // or whether a ride is available after the party. Use the verified entry note.
  const pairingResult = e.christmas_park_admission_note
    ? { places: [], unavailable: false }
    : await cachedEventPairings(e);
  const pairings = selbyOutingCopy(e, timeEventPairings(e, pairingResult.places).map((p) => {
    const pick = seafoodFestivalStop(e, { ...p, href: pairingHref(p) });
    // The café closes at 2 p.m. Saturday, before the Manatee parade.
    const coffee = params.slug === "manatee-river-boat-parade-2026" && pick.id === "ChIJPfVM-xIXw4gRiT1_XuUakks";
    // The Madeira Beach shop has no verified hours after midnight fireworks.
    const sweets = params.slug === "nye-fireworks-on-treasure-island-2026"
      && pick.id === "ChIJB2kDVVT8wogRpYSdhNdtzN0" && pick.outing?.timing === "after";
    if (!coffee && !sweets) return pick;
    const slotLabel = coffee ? "Coffee before the parade · Closes at 2 p.m. Saturday" : "Nearby · Check holiday hours";
    const note = pick.rankingNote || "";
    const suffix = note.indexOf(" · ");
    return {
      ...pick,
      rankingNote: slotLabel + (suffix < 0 ? "" : note.slice(suffix)),
      outing: { ...pick.outing, slotKey: "nearby", slotLabel, timing: null },
    };
  }));
  // Things to book nearby (owner 2026-12-11): up to three picks from the
  // approved ticket partners, from the same rows as the Christmas page's
  // ticket cards (lib/eventNearbyPicks.js). An event without its own buy
  // button shows them near the top; an event with one keeps its own button
  // first and shows them after Where. A failed read shows nothing.
  // A sold out page (owner rule 2026-12-16) gets the same "Still happening near
  // you" options as an ended page: partner or official ticket pages, database
  // events and the two week window. Live 2026-12-16: the Barker Project page
  // was sold out with no partner seller near Sarasota, so the partner only
  // shelf drew nothing and the page had no option cards at all.
  const nearbyPicks = mapPoint && soldOut
    ? await loadEndedEventStillOn({
      city: e.city, id: e.event_id, event_id: e.event_id, slug: e.slug || params.slug, christmas_research_id: e.christmas_research_id,
    }, mapPoint, siteTodayStr(), { rows: await eventPageCatalogRows(), ...EVENT_PAGE_NEARBY_DEPS })
    : mapPoint
    ? await loadEventNearbyPicks({
      city: e.city,
      id: e.event_id, event_id: e.event_id, slug: e.slug || params.slug, christmas_research_id: e.christmas_research_id,
      start_date: e.season_undated ? null : e.start_date, end_date: e.season_undated ? null : e.end_date,
      occurrence_dates: e.occurrence_dates,
    }, mapPoint, siteTodayStr(), EVENT_PAGE_NEARBY_DEPS)
    : [];
  // More to do near here (owner 2026-12-18, drop-off study): a live page whose
  // partner shelf holds fewer than EVENT_SHELF_MIN picks shows the ended page's options instead (Christmas
  // ticket rows partner first, else the official ticket page, then database
  // events), next two weeks, same distance, its own heading and click surface
  // (lib/eventNearbyPicks.js; locked by scripts/test-site-quick-nav.mjs).
  const morePicks = mapPoint && !soldOut && nearbyPicks.length < EVENT_SHELF_MIN
    ? await loadEndedEventStillOn({
      city: e.city, id: e.event_id, event_id: e.event_id, slug: e.slug || params.slug, christmas_research_id: e.christmas_research_id,
      start_date: e.season_undated ? null : e.start_date, end_date: e.season_undated ? null : e.end_date,
    }, mapPoint, siteTodayStr(), { surface: EVENT_MORE_SURFACE, max: EVENT_MORE_MAX, rows: await eventPageCatalogRows(), ...EVENT_PAGE_NEARBY_DEPS })
    : [];
  const showMore = morePicks.length > nearbyPicks.length;
  const shelfPicks = showMore ? morePicks : nearbyPicks;
  const nearbyPicksTop = !ticket && !tampaRnb;
  const hasPlanningTips = !!(e.skip_if || e.insider_tip || e.parking_tip || e.fun_fact || e.pairing);
  // More near here tonight (owner, voice 2026-12-23): up to three real next
  // steps for the event's next night, right under When and Where: events that
  // night nearby first, then the outing places above (lib/eventTonightNearby.js).
  // Not on a sold out page (it leads with Still happening near you instead).
  // Nothing already in the ticket shelf repeats here. A failed read shows nothing.
  let relatedRows = [];
  // Same shared hourly catalog as the lists above, never a database read per render.
  relatedRows = (await eventPageCatalogRows()) || [];
  const tonightRow = soldOut ? null : await loadEventTonightNearby({
    event: {
      city: e.city, name: e.event_name,
      id: e.event_id, event_id: e.event_id, slug: e.slug || params.slug, christmas_research_id: e.christmas_research_id,
      start_date: e.season_undated ? null : e.start_date, end_date: e.season_undated ? null : e.end_date,
      occurrence_dates: e.occurrence_dates, start_time: e.start_time, end_time: e.end_time,
    },
    at: mapPoint, today: siteTodayStr(), pairings, rates: await loadPartnerRates(),
    exclude: (Array.isArray(shelfPicks) ? shelfPicks : []).map((p) => p && p.name).filter(Boolean),
  }, EVENT_PAGE_NEARBY_DEPS);
  // Coming up near <city> (owner 2026-12-24): event cards in the shared rail,
  // never a name the ticket shelf or the tonight row already shows. Places are
  // not repeated there: they sit in Where and in the tonight row.
  const relatedPicks = eventRelatedPicks({
    event: e, rows: relatedRows, pairings, today: siteTodayStr(),
    exclude: [
      ...(Array.isArray(shelfPicks) ? shelfPicks : []).map((p) => p && p.name),
      ...(tonightRow && Array.isArray(tonightRow.picks) ? tonightRow.picks : []).map((p) => p && p.name),
    ].filter(Boolean),
  });
  keepTimedCruisesFresh([...shelfPicks, ...(tonightRow?.picks || []), ...(relatedPicks?.cards || [])]);
  // Each place once per page (owner 2026-12-24): a place the tonight row shows
  // as a card is not listed again in Where's outing picks, unless that would
  // leave Where with none.
  const tonightPlaceIds = new Set((tonightRow && Array.isArray(tonightRow.picks) ? tonightRow.picks : [])
    .filter((p) => p && p.kind === "place").map((p) => String(p.id)));
  const wherePicks = tonightPlaceIds.size && pairings.some((p) => !tonightPlaceIds.has(String(p.id)))
    ? pairings.filter((p) => !tonightPlaceIds.has(String(p.id)))
    : pairings;
  const nearbyPicksSection = (placement) => (
    <EventNearbyPicks picks={shelfPicks} eventName={e.short_title || e.event_name} isFree={eventIsFree(e)} placement={placement}
      {...(soldOut ? { heading: EVENT_ENDED_HEADING, surface: EVENT_ENDED_SURFACE, intro: endedStillOnIntro({ name: e.short_title || e.event_name, city: e.city, word: "Sold out" }) } : {})}
      {...(showMore ? { heading: EVENT_MORE_HEADING, surface: EVENT_MORE_SURFACE, intro: eventMoreIntro({ name: e.short_title || e.event_name, city: e.city, isFree: eventIsFree(e) }) } : {})} />
  );
  // Event JSON-LD only with a real date: a confirmed season with no dates yet
  // gets none (it would publish a fake startDate).
  const ld = e.season_undated || !e.start_date ? null : eventJsonLd(e, { siteUrl: SITE_URL, now });
  // when_line: an organizer-checked line for nights that start at different times
  // (lib/verifiedEventCorrections2026.js), so one start_time is never shown for both.
  const whenLine = e.visitAnswer?.when || e.when_line || (tampaRnb ? "Fri, Dec 11 and Sat, Dec 12, 2026" : `${datesLabel}${dateYearSuffix}${clockLabel(e.start_time) ? ` · ${clockLabel(e.start_time)}${clockLabel(e.end_time) ? (e.christmas_research_id ? " to " : "–") + clockLabel(e.end_time) : ""}` : ""}`);
  // Event page standards (owner 2026-12-04): a FAQ on every event page, the
  // questions people search answered only from verified data (researched
  // items in wf_event_faqs first, then this row's own fields), and Save to
  // calendar beside Remind me. lib/eventFaq.js, lib/eventCalendar.js; locked
  // by scripts/test-event-page-standards.mjs.
  const faqWhere = [placeHeading, where].filter(Boolean)
    .filter((v, i, all) => all.indexOf(v) === i).join(", ") || [e.city, e.state].filter(Boolean).join(", ");
  const faq = buildEventFaq({
    name: e.short_title || e.event_name,
    kind: eventFaqKind(e),
    verifiedDay: e.start_time ? String(e.last_checked || e.last_verified_at || "").slice(0, 10) : "",
    multiDay: !!(e.end_date && e.start_date && e.end_date > e.start_date),
    when: e.christmas_watchlist || e.season_undated || !e.start_date ? null : whenLine,
    scheduleNote,
    reviewed: e.visitAnswer?.faq,
    where: e.faq_where || faqWhere || null,
    isFree: e.is_free === true,
    cost: e.christmas_price_line || eventCostSummary(e),
    parking: tampaRnb ? "Stadium lots open at 3 p.m. ET both nights. Use the parking link for the same date as your ticket." : e.parking_tip,
    audience: e.audience,
    audienceLabel: e.audience_label,
    rules: eventRestrictions(e),
    duration: e.duration_recommendation,
    crowds: e.crowd_level,
    insiderTip: e.insider_tip,
    verdict: e.wayfind_verdict,
    skipIf: e.skip_if,
    soldOut,
  // These stored questions include a different production in Orange Park.
  // Use the verified UNF fields for both the visible answers and their schema.
  }, e.visitAnswer && e.slug === "florida-ballet-nutcracker-2026"
    ? storedFaq.filter(({ q, a }) => !/Thrasher|Orange Park|December 12|Dec 12/i.test(q + " " + a))
    : storedFaq);
  const crumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Florida Events", item: SITE_URL + "/florida-events" },
      { "@type": "ListItem", position: 3, name: e.event_name },
    ],
  };

  return (
    <EditorialStandard
      heroSrc={heroSrc}
      heroPhoto={heroPhoto}
      beacon={crownTracked ? <CrownOutbound slug={params.slug} /> : <CommerceClickBeacon surface="florida_event_page" />}
      homeLink={<ReturnToWayfind style={S.back} />}
      brandLink={false}
      headerRowStyle={S.backRow}
      headerAction={<EventSignIn returnPath={"/florida-events/" + e.slug} />}
      /* One back link per header (owner 2026-12-24): the parent list stays
         linked from the breadcrumb markup and the "More in Florida Events"
         line at the end of the page. */
      leading={<>
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      </>}
      overview={<EventDetailShell
        soldOut={soldOut}
        afterTitle={<FeedbackSlot itemId={e.event_id || params.slug} name={e.event_name} kind="event" eventEnd={e.end_date ? easternEndMs(e.end_date, e.end_time || null) : null} aliases={[params.slug, e.slug, e.event_id, e.place_id].filter(Boolean)} />}
        title={eventTitleWithYear(e.event_name, e.year)}
        similarHref={similarHref}
        facts={[
          { label: "When", value: whenLine },
          { label: "Where", value: <>{placeHeading ? <div>{placeHeading}</div> : null}{where && (e.venue ? where !== `${e.city}, ${e.state}` : true) ? <div style={S.addr}>{where}</div> : (!e.venue ? <div style={S.addr}>{e.city}, {e.state}</div> : null)}</> },
          { label: "Cost", value: publicCost },
          { label: "Last checked", value: <span style={{ fontSize: 14 }}>
            {verifiedCheckDate(e.last_verified_at, siteTodayStr()) || "Date unknown"}
            {safeUrl(e.source_url) ? <> · <a href={safeUrl(e.source_url)} style={S.link} target="_blank" rel="nofollow noopener">View source</a></> : null}
            <br /><a style={S.link} href={"mailto:hello@gowayfind.com?subject=" + encodeURIComponent("Event correction: " + params.slug) + "&body=" + encodeURIComponent(SITE_URL + "/florida-events/" + params.slug + "\n\nWhat needs correcting? ")}>Report a mistake</a>
          </span> },
          { label: "Who it is for", value: e.audience_label || null },
          { label: "Entry rules", value: eventRestrictions(e).join(" · ") || null },
          { label: "Time needed", value: e.duration_recommendation },
          { label: "Crowds", value: e.crowd_level },
          // A verdict can say "book a November date"; never on a sold out page.
          { label: "Verdict", value: soldOut ? null : e.wayfind_verdict },
        ]}
        scheduleNote={scheduleNote ? <p style={S.note}>{scheduleNote}</p> : null}
        afterFacts={tonightRow ? <EventTonightNearby row={tonightRow} pageType="florida_event" slug={e.slug || params.slug} /> : null}
        story={<>
          {e.visit_cost?.note ? <p style={S.note}>{e.visit_cost.note}</p> : null}
          {e.christmas_park_admission_note ? <p style={S.note}>{e.christmas_park_admission_note}</p> : null}
          {overview.hook ? <p style={S.hook} data-editorial-summary="">{overview.hook}</p> : null}
          {overview.summary ? <p style={S.p} data-editorial-summary="">{overview.summary}</p> : null}
          {overview.reason ? <><h2 style={S.h2}>Why it&rsquo;s worth going</h2><p style={S.p} data-ai-why-go={overview.aiReason ? "" : undefined}>{overview.reason}</p></> : null}
        </>}
        quickAction={tampaNights.length ? (
          <section data-tampa-rnb-nights="" aria-label="Choose your show date">
            <h2 style={{ fontSize: 15, fontWeight: 800, color: "#F1F5F9", margin: "0 0 8px" }}>Choose your show date</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(105px, 1fr))", gap: 8 }}>
              {tampaNights.map((show) => (
                <div key={show.date} data-tampa-rnb-date={show.date} style={{ minWidth: 0 }}>
                  <a data-tampa-rnb-ticket="" style={{ ...S.tix, padding: "7px 6px", minHeight: 48, fontSize: 13, display: "grid", alignContent: "center", gap: 0 }}
                    href={show.ticketHref} target="_blank" rel="sponsored nofollow noopener"
                    aria-label={show.label + " tickets on Ticketmaster"}>
                    <span>{show.label}</span><span>Tickets ↗</span>
                  </a>
                  <a data-tampa-rnb-parking="" style={{ ...S.link, display: "flex", minHeight: 44, alignItems: "center", justifyContent: "center", fontSize: 13 }}
                    href={show.parkingUrl} target="_blank" rel="nofollow noopener" aria-label={show.label + " parking on ParkWhiz"}>
                    Parking ↗
                  </a>
                </div>
              ))}
            </div>
            <p style={{ ...S.p, fontSize: 13, margin: 0 }} data-tampa-rnb-timing="">{TAMPA_RNB_TIMING}</p>
            <p style={S.disclosure}>We may earn a commission when you book through partner links. It never changes our rankings.</p>
          </section>
        ) : ticketNights.length ? (
          <section style={S.ticketWrap} data-event-ticket-nights="" aria-label="Choose your show date">
            <h2 style={{ fontSize: 15, fontWeight: 800, color: "#F1F5F9", margin: "0 0 8px" }}>Choose your show date</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
              {ticketNights.map((night) => (
                <a key={night.date + (night.time || "")} data-event-night-ticket={night.date} style={{ ...S.tix, padding: "7px 6px", minHeight: 48, fontSize: 13, display: "grid", alignContent: "center", gap: 0 }}
                  href={night.ticketHref} target="_blank" rel="sponsored nofollow noopener"
                  aria-label={night.label + " tickets for " + e.event_name}
                  {...(crownTracked ? { "data-wf-ticket": "1", "data-wf-ticket-kind": "affiliate" } : {})}>
                  <span>{night.label}</span><span>Tickets ↗</span>
                </a>
              ))}
            </div>
            <p style={S.disclosure}>We may earn a commission when you book through partner links. It never changes our rankings.</p>
          </section>
        ) : ticket ? (
        <div style={S.ticketWrap}>
          {decisionLine ? <p style={S.decision} data-ticket-decision="">{decisionLine}</p> : null}
          <a style={S.tix} href={ticket.href} target="_blank" rel={ticket.kind === "affiliate" ? "sponsored nofollow noopener" : ticket.rel} data-event-primary-ticket={ticket.kind === "affiliate" ? "partner" : "organizer"}
            aria-label={ticket.label.replace(" ↗", "") + " for " + e.event_name}
            {...(crownTracked && !sellerDate ? { "data-wf-ticket": "1", ...(ticket.kind === "affiliate" ? { "data-wf-ticket-kind": "affiliate" } : {}) } : {})}
            {...(!crownTracked && ticket.kind === "organizer" ? { "data-wf-outbound-ticket": "organizer", "data-wf-content-id": params.slug } : {})}>
            {sellerDate ? ticket.label : "🎟️ " + ticket.label}
          </a>
          {ticket.kind === "affiliate" ? <p style={S.disclosure}>We may earn a commission when you book through partner links. It never changes our rankings.</p> : null}
          {resaleTicket ? <p style={S.disclosure} data-secondary-resale="">
            <a href={resaleTicket.href} target="_blank" rel="sponsored nofollow noopener" style={S.link}>
              {resaleTicket.label} at TicketSmarter
            </a>
            {" · "}{resaleTicket.via}
          </p> : null}
        </div>
        ) : visitAction ? (
          <div style={S.ticketWrap}>
            {visitAction.note ? <p style={S.decision} data-event-visit-status="">{visitAction.note}</p> : null}
            <a style={{ ...S.tix }} href={visitAction.href}
              {...(visitAction.href.startsWith("#") ? {} : { target: "_blank", rel: "nofollow noopener" })}>
              {visitAction.label}
            </a>
          </div>
        ) : null}
        actions={<>
      <EventOfferExposure key={params.slug} admission={eventIsFree(e) || e.admission_offer === "free_admission_paid_activities" ? "free" : e.is_free === false ? "paid" : "unknown"} />
      {stayTop ? <StayNearbyStrip stayInput={stayTopInput.eligibleDates?.length ? stayTopInput : null} hotelsHref={stayTop.hotels.href} homesHref={stayTop.homes?.href || null} surface="florida_event_stay_top" homesSurface={homesSurfaceFor("florida_event_stay_top")} contentId={e.event_id || params.slug} place={e.venue || e.city || ""} /> : null}
      {nearbyPicksTop ? nearbyPicksSection("top") : null}
      {availability ? (
        <div id="event-availability" style={S.availability} data-partner-availability="" {...(availability.soldOut ? { "data-sold-out": "" } : {})}>
          <p style={S.availabilityNote}>{availability.note}</p>
          {availability.alternatives.length ? (
            <ul style={S.availabilityList}>
              {availability.alternatives.map((alt) => (
                <li key={alt.href}><a style={S.link} href={alt.href}>{alt.label}</a></li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {isSnowcatTicketPage({ event_id: e.event_id, slug: params.slug }) ? <SnowcatTicketExplainer /> : null}

      {/* Save + share, together, near the top — the owner's premium-event
          list (2026-09-07). Save runs through the SAME lib/contentCardActions
          store RailCard, IconicPlaceCard and the aggregator event page's
          EventActions all use, so a save made here shows up as saved
          everywhere else — no second save mechanism invented for this page.
          Two share controls is the guide rule applied to an event
          (scripts/check-guide-share.mjs): this one catches the reader who knew
          they wanted to send it the moment they saw the date, and the one at
          the foot catches the far larger group who only know after reading. An
          event is the strongest share case on the site — the whole point of
          "Friday, free, 7pm" is the person you are going with. */}
      <div className="wf-event-secondary-actions">
        <div style={S.actionsRow}>
          <SaveEventButton
            id={`wfc:${e.event_id}`}
            name={e.event_name}
            image={heroSrc}
            url={shareUrl}
          />
          <RemindMe facts={remind} variant="page" ticketHref={ticket && ticket.kind === "affiliate" ? ticket.href : null} surface="event_page" />
          <SaveToCalendar facts={remind} slug={e.slug} surface="event_page" eventId={e.event_id || null} />
          <ShareButton
            url={shareUrl}
            title={eventTitleWithYear(e.event_name, e.year)}
            text={shareText}
            label="Share"
            tone="dark"
            event="event_share"
            meta={{ slug: params.slug, event_id: e.event_id || null, city: e.city || null, placement: "hero" }}
          />
        </div>
      </div>

        </>}
        note={e.is_free ? "Confirm dates and availability on the official listing." : "Confirm availability and booking terms with the ticket provider before paying."}
        media={<>
      {detailPhotos.length ? detailPhotos.map((photo, i) => {
        const credit = eventRailPhotoCredit(photo);
        return <div key={photo.src} className="wf-event-photo" data-detail-photo="">
          <EventPlacePhoto hero={i === 0} priority={i === 0} src={photo.src} name={photo.alt || e.event_name} />
          {credit ? <span className="wf-event-photo-credit" data-event-photo-credit="">{credit.href ? <PhotoCreditLink href={credit.href} rel="nofollow noopener noreferrer">{credit.text}</PhotoCreditLink> : credit.text}</span> : null}
        </div>;
      }) : shots && shots.hero ? (
        <div className="wf-event-photo"><EventPlacePhoto hero priority src={shots.hero.src} name={shots.hero.alt || e.event_name} /></div>
      ) : e.hero_image ? (
        <div className="wf-event-photo"><EventPlacePhoto hero priority src={e.hero_image} name={e.image_alt || `${e.event_name} at ${e.venue || e.city}`} /></div>
      ) : venueImage ? (
        <div className="wf-event-photo"><EventPlacePhoto hero priority src={venueImage} name={`${e.venue || e.event_name}, venue photo`} /></div>
      ) : (
        // No verified photo: the designed category tile, never monogram letters
        // or "Photo unavailable" copy that Google can pick up as the snippet.
        (() => { const tile = eventPlaceholder("community", { name: e.event_name, tags: e.tags, christmasRail: e.christmas_rail });
          return <div className="wf-event-photo wf-event-photo-fallback" role="img" aria-label={`${tile.label} illustration`} data-artwork="illustration" style={{ background: tile.tint, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <span aria-hidden="true" style={{ fontSize: 46 }}>{tile.icon}</span>
          </div>; })()
      )}

      {!detailPhotos.length && shots && shots.photos.filter((p) => p.src !== shots.hero?.src).map((p) => (
        <div key={p.src} className="wf-event-photo">
          <EventPlacePhoto src={p.src} name={p.alt || e.event_name} />
        </div>
      ))}
        </>}
        credit={eventRailPhotoCredit(detailPhotos[0]) ? null : <EventHeroCredit
          eventName={e.event_name}
          isVenue={eventImageIsVenue(e, heroSrc)}
          registryCredit={shots && shots.credit ? shots.credit : null}
          registryCreditHref={shots && shots.credit && shots.creditUrl ? shots.creditUrl : null}
          attr={e.photoAttr && heroSrc === e.hero_image ? e.photoAttr : null}
          attrHref={e.photoAttrHref && heroSrc === e.hero_image ? e.photoAttrHref : null}
          style={S.credit}
          linkStyle={S.link}
        />}
      />}
      between={<>
      {["childrens-gasparilla-2027", "gasparilla-pirate-fest-2027"].includes(e.slug) && <p>
        <a style={S.link} href="/guides/tampa-gasparilla-parades-2027">Compare the Gasparilla parade routes, viewing spots and return trips</a>
      </p>}
      {/* Head-to-head pages that cover this event's series (lib/comparePages.js). */}
      {compareLinksForEventSeries(e.event_series_id).map((c) => <p key={c.href} data-event-compare-link="">
        <a style={S.link} href={c.href}>Compare: {c.label}</a>
      </p>)}
      {e.slug === STRAWBERRY_FESTIVAL_ARTICLE.slug ? <EventFieldArticle article={STRAWBERRY_FESTIVAL_ARTICLE} /> : null}
      {/* A Fall card that names a creator must pay that promise off before the
          map and nearby recommendations. The map can be more than a viewport
          tall on mobile; placing the post after it made the card marker look
          unrelated to the detail page. */}
      {socialPosts.length ? (
        <section id="event-creators" data-event-section="Creator posts" tabIndex={-1} style={{ ...S.social, maxWidth: 820, margin: "0 auto 40px" }} aria-label="Creator posts about this event">
          <h2 style={{ ...S.h2, marginTop: 0 }}>Seen from local creators</h2>
          <CreatorVideoRail label={`creator posts about ${e.event_name}`} hint="Swipe to see every creator post">
            {socialPosts.map((post) => (
              <article key={post.url} style={S.socialPost}>
                {/* The facade paints only Wayfind UI until the reader taps it;
                    Instagram's official iframe and third-party request are
                    created after that click. The attributed action below opens
                    the shared Wayfind player without navigating away. */}
                {isEmbeddable(post.platform, post.url) ? <CreatorPlaybackDetails buttonStyle={{ color: "#efd0a6" }} details={socialDetails(post)}>
                  <VideoFacade
                    platform={post.platform}
                    url={post.url}
                    label={`@${post.creator}'s post about ${e.event_name}`}
                    poster={socialPoster}
                    posterCredit={socialPosterCredit}
                    fallbackPoster={socialPosterFallback}
                    placeId={socialPosterFallback ? null : e.place_id}
                    coverTitle={e.event_name}
                    coverCity={e.city}
                    coverEyebrow={`THE @${post.creator} EDIT`}
                    fallbackLabel="Event cover shown"
                  />
                </CreatorPlaybackDetails> : socialDetails(post)}
              </article>
            ))}
          </CreatorVideoRail>
        </section>
      ) : null}
      {/* Reading order (owner 2026-12-23, lib/eventPageFlow.js): the event's own
          tips, then more to do nearby, then the map. Every ask waits for
          <EventNextSteps> at the end of the page. */}
      {hasPlanningTips ? (
        <section id="event-planning" className="wf-event-content" data-event-section="Planning tips" tabIndex={-1} aria-label="Planning tips" style={{ margin: "0 auto 34px" }}>
          {e.skip_if ? (<><h2 style={S.h2}>Who should skip it</h2><p style={S.p}>{e.skip_if}</p></>) : null}
          {e.insider_tip ? (<><h2 style={S.h2}>The move</h2><p style={S.p}>{e.insider_tip}</p></>) : null}
          {e.parking_tip ? (<>
            <h2 style={S.h2}>Getting there</h2>
            <p style={S.p}>{e.parking_tip}</p>
            {e.parking_links?.map(({ label, url }) => {
              const href = safeUrl(url);
              return href ? <p key={href} style={S.p}><a style={S.link} href={href} target="_blank" rel="noopener noreferrer">{label}</a></p> : null;
            })}
          </>) : null}
          {e.fun_fact ? (<><h2 style={S.h2}>One thing worth knowing</h2><p style={S.p}>{e.fun_fact}</p></>) : null}
          {/* v8.99 — the ranked nearby cards moved INTO <EventWhere> above (numbered
              to match the map pins). The editorial pairing sentence stays here as
              the outing note it always was. */}
          {e.pairing ? (<>
            <h2 style={S.h2}>Make it an outing</h2>
            <p style={S.p}>
              {e.pairing}
              {e.pairing_event ? <>{" "}<a style={S.link} href={"/florida-events/" + encodeURIComponent(e.pairing_event.slug)}>{e.pairing_event.label}</a></> : null}
            </p>
          </>) : null}
        </section>
      ) : null}
      {!nearbyPicksTop && shelfPicks.length ? <div id="event-more-nearby" data-event-section="More to do" tabIndex={-1} style={{ maxWidth: 820, margin: "0 auto 30px" }}>{nearbyPicksSection("before_where")}</div> : null}
      </>}
      where={(
      <EventWhere
        venue={e.venue || e.event_name}
        address={where}
        drivingDestination={e.driving_destination}
        directionsHref={dirs}
        website={site}
        lat={mapPoint ? mapPoint.lat : NaN}
        lng={mapPoint ? mapPoint.lng : NaN}
        approximate={isApproximateLocation(e)}
        picks={wherePicks}
        ticketLink={crownTracked}
        location={{ trust: "verified" }}
        placeId={isSnowcatTicketPage({ event_id: e.event_id, slug: params.slug }) ? SNOWCAT_PLACE_ID : ""}
        stay={soldOut || e.venue_pending ? null : {
          surface: "florida_event_stay", content: e.event_id || params.slug, slug: params.slug,
          ...staySchedule,
        }}
      />
      )}
      afterWhere={<>
      {pairingResult.unavailable ? (
        <p role="status" style={{ ...S.p, maxWidth: 820, margin: "12px auto 24px", color: "#aab4c2" }}>
          Nearby picks are temporarily unavailable.
        </p>
      ) : null}
      </>}
      >

      {/* 2026-12-04: an event a weekend itinerary is built around links to it
          (lib/weekendItineraries.js), and the itinerary links back here. */}
      {weekendForSeries(e.event_series_id) ? (
        <p style={S.p} data-wf-weekend-itinerary={weekendForSeries(e.event_series_id).slug}>
          <a style={S.link} href={weekendPath(weekendForSeries(e.event_series_id).slug)}>Plan the whole weekend: {weekendForSeries(e.event_series_id).title} &rsaquo;</a>
        </p>
      ) : null}

      {seriesHubFor(e) ? (
        <p style={S.p}>
          <a style={S.link} href={seriesHubFor(e).href} data-wf-series-hub="1">{seriesHubFor(e).label} &rsaquo;</a>
        </p>
      ) : null}

      {/* 2026-11-25 (owner): every Christmas parade, light show, zoo lights and
          Nutcracker page links up to its statewide overview and the hub, so
          Google reads them as one topic (lib/christmasTopicPages.js). */}
      {christmasTopic ? (
        <p style={S.p} data-wf-christmas-topic={christmasTopic.slug}>
          <a style={S.link} href={christmasTopicPath(christmasTopic.slug)}>See every listing: {christmasTopic.h1} &rsaquo;</a>
          {christmasRegion ? <>{" · "}<a style={S.link} href={christmasTopicPath(christmasRegion.slug)} data-wf-christmas-region={christmasRegion.slug}>{christmasRegion.h1} &rsaquo;</a></> : null}
          {" · "}
          <a style={S.link} href="/christmas-in-florida">Christmas events in Florida 2026 &rsaquo;</a>
        </p>
      ) : null}

      {nyeRegionLink ? (
        <p style={S.p} data-wf-nye-region={nyeRegionLink.id}>
          <a style={S.link} href={nyeRegionLink.href}>{nyeRegionLink.label} &rsaquo;</a>
          {" · "}
          <a style={S.link} href={NYE_HUB_PATH}>New Year&rsquo;s Eve across Florida &rsaquo;</a>
        </p>
      ) : null}

      {nyeNextLink ? (
        <p style={S.p} data-wf-nye-next={nyeNextLink.id}>
          <a style={S.link} href={nyeNextLink.href}>{nyeNextLink.label} &rsaquo;</a>
        </p>
      ) : null}

      {site ? (
        <p style={S.p}>
          <a style={S.link} href={site} rel="nofollow noopener" target="_blank" {...(crownTracked ? { "data-wf-ticket": "1" } : {})}>
            {e.is_free && e.ticket_status === "free" ? "Check the official event schedule" : "Official site: confirm dates and tickets before you travel"}
          </a>
        </p>
      ) : null}

      <EventFaq items={faq} name={e.short_title || e.event_name} pageUrl={shareUrl} />

      <EventRelatedPicks picks={relatedPicks} city={e.city} />

      <EventNextSteps>
      <section style={S.shareEnd}>
        <p style={S.shareAsk}>
          Going? Send it to whoever you&rsquo;d go with. They&rsquo;ll get the dates, the hours and where to park.
        </p>
        <div style={S.actionsRow}>
        <ShareButton
          url={shareUrl}
          title={eventTitleWithYear(e.event_name, e.year)}
          text={shareText}
          label="Share this event"
          tone="solid"
          event="event_share"
          meta={{ slug: params.slug, event_id: e.event_id || null, city: e.city || null, placement: "page_end" }}
          invite={{
            name: e.event_name,
            city: e.city || "",
            placeId: e.place_id || "",
            category: e.category || "",
            when: (e.season_undated || e.christmas_watchlist)
              ? ""
              : (Array.isArray(occurrenceDatesFor(e)) && occurrenceDatesFor(e).length
                  ? occurrenceDatesFor(e)[0]
                  : (e.start_date ? String(e.start_date).slice(0, 10) : "")),
            eventDate: (e.season_undated || e.christmas_watchlist)
              ? ""
              : (Array.isArray(occurrenceDatesFor(e)) && occurrenceDatesFor(e).length
                  ? occurrenceDatesFor(e).join(",")
                  : (e.start_date ? (e.end_date && e.end_date !== e.start_date ? `${String(e.start_date).slice(0, 10)}..${String(e.end_date).slice(0, 10)}` : String(e.start_date).slice(0, 10)) : "")),
            geo: mapPoint && Number.isFinite(mapPoint.lat) && Number.isFinite(mapPoint.lng) ? `${mapPoint.lat},${mapPoint.lng}` : "",
            surface: "event",
            label: "Ask someone",
          }}
        />
        </div>
      </section>

      {/* Plan this with friends (owner 2026-12-11): Group Vote on the venue
          when Wayfind owns it, else the picker already searching the venue. */}
      <PlanWithFriends surface="florida_event_page" placeId={/^(ChIJ|wfadd_)/.test(String(e.place_id || "")) ? e.place_id : ""} name={e.venue || ""} searchName={e.venue || ""} />

      {/* Get alerts (owner 2026-12-04, the event page standard): an email only
          when tickets, dates or availability really change. */}
      <EventAlertSignup slug={e.slug || params.slug} path={"/florida-events/" + (e.slug || params.slug)} snapshot={curatedSnapshot(e, { noSale: noSaleKind(e), ticket })} region={regionForEvent(e)} name={e.event_name} hasAdmissionDetails={e.hasAdmissionDetails} />

      {/* Weekly email signup, preset to this event's area. 2026-12-23 (owner):
          moved from above the map to the end of the page; source "event_end"
          so sign-ups from this spot are counted apart from "event_top". */}
      <div style={{ maxWidth: 820, margin: "18px auto 0" }} data-weekend-picks-slot="event">
        <NewsletterSignup source="event_end" region={regionForEvent(e)} back={`/florida-events/${params.slug}`} heading={weekendPicksHeading(regionForEvent(e))} style={{ padding: 0 }} />
      </div>

      {/* Log your visit (2026-11-25): members log an event they went to, for points and badges.
          Low on the page, after the facts, so a card that appears after hydration moves nothing a reader is looking at. */}
      <EventLogVisit eventId={e.event_id || ""} eventName={e.event_name || ""} />
      </EventNextSteps>

      <aside
        aria-label="Event organizer updates"
        data-event-organizer-door=""
        style={{ margin: "22px 0 0", padding: "14px 16px", borderRadius: 12, background: "#111821", border: "1px solid #21262D" }}
      >
        <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 750, color: "#F1F5F9" }}>
          Organizing this event?
        </p>
        <p style={{ margin: "0 0 6px", fontSize: 13, color: "#94A3B8", lineHeight: 1.55 }}>
          Listing and updating Florida community events on Wayfind is free. Send confirmed dates, times, routes, or ticket changes for verification.
        </p>
        <a
          href="/press#submit-event"
          style={{ ...S.link, display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 13.5 }}
        >
          Submit updates or request verification →
        </a>
      </aside>

      {(() => {
        const verifiedDay = verifiedCheckDate(e.last_verified_at, siteTodayStr());
        return (
          <p style={S.foot}>
            {verifiedDay
              ? `Last verified ${verifiedDay} against the listed source.`
              : "Confirm current dates, prices, and availability on the organiser\u2019s own listing before you go."}
            {safeUrl(e.source_url) ? <>{" "}<a style={S.link} href={safeUrl(e.source_url)} rel="nofollow noopener" target="_blank">Verification source</a>.</> : null}
            {" "}More in <a style={S.link} href="/florida-events">Florida Events</a>.
          </p>
        );
      })()}
    </EditorialStandard>
  );
}
