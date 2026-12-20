// lib/christmasCards.js: SERVER ONLY. One merged Christmas event row -> the
// card the rails, the statewide browse and the API send. Shared so every
// surface shows the same facts, photo and honesty labels.
import { eventOutboundUrl, ticketsUnavailable } from "./curatedEvents.js";
import { fallWhenLabel, fallScheduleChip } from "./fallPool.js";
import { nextFallOccurrence } from "./fallIntentRails.js";
import { fallEventCardImageSrc, eventImageIsVenue } from "./fallEventImage.js";
import { eventPlaceholder } from "./eventPlaceholder.js";
import { eventSocialPosts } from "./eventSocial.js";
import { isCreatorVideoPost } from "./videoEmbed.js";
import { christmasEventRail } from "./christmasIntentRails.js";
import { christmasEventTicket } from "./christmasPool.js";
import { christmasWhenBadge, christmasPriceLabel, christmasCopy } from "./christmasCardCopy.js";
import { CHRISTMAS_DB_RESEARCH_IDS, isDbClaimedResearchId } from "./christmasResearch.js";
import { christmasStaticPhotos, christmasTaggedPhotos, christmasCardRail } from "./christmasPlacePhotos.js";
import { christmasBackfillVenuePhotoSrc } from "./googlePhotoBackfill.js";
import { isProxyPhotoSrc, venueShelfPhotos } from "./holidayShelfPhoto.js";

// A research-only listing has its own event page through the fallback in
// app/florida-events/[slug]/page.js; a wf_events row has its page when its slug is live.
// These parade pages were verified on December 1. The initial directory build
// has their research rows, but no database slugs until its first refresh.
const VERIFIED_PARADE_PAGES = new Map([
  "a-very-gnv-holiday-parade-2026",
  "kissimmee-festival-of-lights-parade-2026",
].map((slug) => [CHRISTMAS_DB_RESEARCH_IDS[slug], slug]));

export function christmasDetailHref(e, pageSlugs = new Set()) {
  if (!e?.slug) return null;
  if (pageSlugs.has(e.slug)) return "/florida-events/" + e.slug;
  if (!pageSlugs.size && e.christmas_research_id === e.event_id && VERIFIED_PARADE_PAGES.has(e.event_id)) {
    return "/florida-events/" + VERIFIED_PARADE_PAGES.get(e.event_id);
  }
  return e.christmas_research_id && e.christmas_research_id === e.event_id && !isDbClaimedResearchId(e.event_id) ? "/florida-events/" + e.slug : null;
}

export function christmasEventCard(e, { today, inventory = null, pageSlugs = new Set(), byDealId = new Map() } = {}) {
  const owned = fallEventCardImageSrc(e, 640, inventory);
  // A licensed /events/christmas photo keeps the card image and its credit.
  // It is not the whole rail: static galleries ride on `photos`, and the page
  // fills the same list the event page uses. LEGOLAND's licensed file is the
  // daytime entrance sign; christmasCardRail puts the LEGO arch first instead.
  const licensed = String(owned || "").startsWith("/events/christmas/");
  const staticById = licensed ? [] : christmasStaticPhotos(e.event_id, e.venue || e.event_name);
  const staticShots = staticById.length ? staticById : (licensed ? [] : christmasStaticPhotos(e.slug, e.venue || e.event_name));
  // The Christmas page reads signals.christmas_photo_gallery on the venue row,
  // photos tagged with this event's own id or slug. The card reads the same
  // gallery before it ever falls back to the venue's year round Google photo.
  // Exact id / slug tags only (christmasTaggedPhotos), never name similarity.
  let taggedShots = [];
  if (!licensed && !staticShots.length) {
    const gallery = inventory?.signals?.christmas_photo_gallery;
    const seen = new Set();
    for (const id of [e.event_id, e.slug]) {
      for (const photo of christmasTaggedPhotos(id, gallery, e.venue || e.event_name)) {
        if (!seen.has(photo.src)) { seen.add(photo.src); taggedShots.push(photo); }
      }
    }
    taggedShots = christmasCardRail(taggedShots);
  }
  const railShots = staticShots.length ? staticShots : taggedShots;
  const staticCover = railShots[0] || null;
  // A /api/photo hero is not a picture yet. The browser used to wait on a
  // client JSON lookup (the diagonal shimmer) and then download the full
  // original. A direct file we already host paints immediately. The proxy
  // stays only when the venue has no hosted photo (Google fallback intact).
  const directOwned = owned && !isProxyPhotoSrc(owned) ? owned : "";
  const venueShots = !staticCover && !directOwned ? venueShelfPhotos(inventory, e.venue || e.event_name) : [];
  const venueCover = venueShots[0] || null;
  // GOOGLE COVER BACKFILL (owner, 2026-11-23): an event card with no photo of its
  // own, at one of the 38 backfill venues, asks for that venue's cover photo while
  // WAYFIND_PHOTOS_BACKFILL is on (lib/googlePhotoBackfill.js). This also covers
  // the batch 11x held events at those venues. The designed tile stays as the
  // fallback below. Switched off, backfillSrc is "" and nothing changes.
  const backfillSrc = !staticCover && !directOwned && !venueCover && !owned ? christmasBackfillVenuePhotoSrc(e.place_id || null) : "";
  const image = staticCover ? staticCover.src : (directOwned || (venueCover && venueCover.src) || owned || backfillSrc);
  const coverShot = staticCover || venueCover;
  const detailHref = christmasDetailHref(e, pageSlugs);
  // Owner rule 2026-11-04 (availability gating), applied to the partner
  // button too (2026-11-19): a sold out or off sale row never carries a buy
  // button. Mickey's Very Merry Christmas Party sold out every 2026 night and
  // still showed "Tickets at Viator" on the theme park rail.
  const ticket = ticketsUnavailable(e) ? null : christmasEventTicket(e.event_id, byDealId);
  const creatorReels = detailHref ? eventSocialPosts(e.event_id)
    .filter((post) => post.platform === "instagram" && /instagram\.com\/reels?\/[\w-]+\/?(?:[?#].*)?$/.test(post.url))
    .map((post) => ({ platform: post.platform, creator: post.creator, playable: isCreatorVideoPost(post.platform, post.url) })) : [];
  const next = e.occurrence_dates?.length ? nextFallOccurrence(e, today) : null;
  const rail = christmasEventRail(e);
  return {
    ...e,
    kind: "event",
    id: e.event_id,
    title: e.short_title || e.event_name,
    name: e.event_name,
    city: e.city, state: e.state || "FL",
    // A corrected listing names its viewing spot and street ("Public viewing:
    // Cove Park, 540 McNabb Pkwy"), the same words its page and directions use.
    venue: christmasCopy(e.viewing_label || e.venue) || null,
    lat: e.lat, lng: e.lng, place_id: e.place_id || null,
    start_date: e.start_date || null, end_date: e.end_date || null,
    // An undated season never borrows a date: "2026 season / Dates TBA".
    when: christmasWhenBadge(e) || (next ? fallWhenLabel({ ...e, start_date: next, end_date: next }, today) : fallWhenLabel(e, today)),
    select_nights: e.select_nights,
    schedule: e.season_undated ? null : fallScheduleChip(e),
    schedule_note: christmasCopy(e.schedule_note) || null,
    start_time: e.start_time || null, end_time: e.end_time || null,
    slug: e.slug || null,
    detailHref,
    hook: christmasCopy(e.card_hook),
    take: christmasCopy(e.editorial_summary) || null,
    image: image || null,
    ...(coverShot && coverShot.width ? { imageWidth: coverShot.width, imageHeight: coverShot.height } : {}),
    ...(railShots.length ? { photos: railShots } : venueShots.length ? { photos: venueShots } : {}),
    ...(Array.isArray(inventory?.signals?.photos) && inventory.signals.photos.length ? { venuePhotos: inventory.signals.photos } : {}),
    // No verified photo of the event or its venue: the owner approved
    // designed tile (lib/eventPlaceholder.js), never stock, never dropped.
    placeholder: image ? null : eventPlaceholder("community", { name: e.event_name, title: e.short_title, tags: e.tags, christmasRail: rail }),
    // A backfill venue cover keeps the designed tile underneath: RailCard paints it
    // if the photo cannot be served (cap reached, quota, no Google photo).
    ...(backfillSrc ? { placeholder: eventPlaceholder("community", { name: e.event_name, title: e.short_title, tags: e.tags, christmasRail: rail }) } : {}),
    imageIsVenue: venueCover ? true : (staticCover ? staticCover.context === "venue" : eventImageIsVenue(e, image)),
    photoAttr: coverShot && coverShot.credit ? coverShot.credit.replace(/^Photo by /i, "") : (coverShot ? null : (e.photoAttr || null)),
    photoAttrHref: coverShot && coverShot.creditHref ? coverShot.creditHref : (coverShot ? null : (e.photoAttrHref || null)),
    url: eventOutboundUrl(e) || null,
    is_free: e.is_free === true ? true : (e.is_free === false ? false : null),
    price_band: e.is_free === true ? (e.price_band || "free") : (e.price_band === "free" ? null : e.price_band || null),
    price_label: christmasPriceLabel(e),
    christmasRail: rail,
    tags: e.tags || [],
    creatorReels,
    ticket,
  };
}
