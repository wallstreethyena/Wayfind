import { eventStays } from "../../lib/eventStays.js";
import { guideStaysPlaces as selectGuideStays, acceptVerifiedHotel, guideStayAreaLink, guideStayRailOptions, GUIDE_STAY_NEARBY_SURFACE, GUIDE_STAY_HOMES_SURFACE } from "../../lib/guideStays.js";
import { GUIDES } from "../../lib/guides.js";
import { unstable_cache } from "next/cache";
import EventStayCards from "./EventStayCards";
import StayNearbyBox from "./StayNearbyBox";
import StayNearbyStrip from "./StayNearbyStrip";
import { styleHtml } from "../../lib/styleHtml.js";

// Same selection as event pages (eventStays) narrowed to verified hotels; own
// cache key so the two surfaces can be invalidated independently. Inventory
// reads stay inside a Data Cache boundary so the guide page keeps its ISR behaviour.
const cachedGuideStays = unstable_cache(
  async (lat, lng) => eventStays({ lat, lng }, { accept: acceptVerifiedHotel }),
  ["guide-stays-v1"],
  { revalidate: 3600 },
);

// Verified-hotel rail for opted-in Manatee-Sarasota guides (GUIDE_STAYS), and
// Stay22 area box (StayNearbyBox) for destination Florida guides outside the
// verified-property rail. Mounted only inside app/guides/[slug]/page.js, which
// already injects WF_PLACE_CARD_CSS once above this section — do not duplicate
// that ~70KB block.
export default async function GuideStays({ slug }) {
  const found = await selectGuideStays(slug, cachedGuideStays);
  if (found) {
    const { cfg, places } = found;
    // Vrbo homes under the verified-hotel rail (owner 2026-12-22, more places).
    const more = guideStayRailOptions(slug);
    return <section id="guide-stays" data-guide-section="Stays" className="wf-guide-stays" aria-label={`Where to stay in ${cfg.label}`}>
      <style dangerouslySetInnerHTML={styleHtml(`
        .wf-guide-stays{margin:28px 0 20px;min-width:0}
        .wf-guide-stays-note{font-size:12.5px;line-height:1.5;color:#94A3B8;margin:8px 2px 0}
      `)} />
      <EventStayCards places={places} surface="guide_stays" title={`Where to stay in ${cfg.label}`} description={`Top-rated stays near ${cfg.label}.`} label={`Hotels in ${cfg.label}`} />
      {more ? <StayNearbyStrip hotelsHref={more.hotels.href} homesHref={more.homes.href} surface={GUIDE_STAY_NEARBY_SURFACE} homesSurface={GUIDE_STAY_HOMES_SURFACE} contentId={slug} place={more.label} /> : null}
      <p className="wf-guide-stays-note">We may earn a commission when you book through partner links. It never changes our rankings.</p>
    </section>;
  }
  const guide = Object.hasOwn(GUIDES, slug) ? GUIDES[slug] : null;
  const area = guideStayAreaLink(slug, guide);
  if (!area) return null;
  return <section id="guide-stays" data-guide-section="Stays" className="wf-guide-stays" aria-label={`Where to stay near ${area.label}`}>
    <StayNearbyBox href={area.href} venue={area.label} surface={area.surface} contentId={slug} homes={area.homes} homesSurface={GUIDE_STAY_HOMES_SURFACE} />
  </section>;
}
