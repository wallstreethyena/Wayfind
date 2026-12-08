import { SponsorPage, sponsorPageMetadata } from "../../../lib/sponsorPage";
import { sponsorSlugs, sponsorBySlug, isFloridaSponsor } from "../../../lib/sponsoredPlaces";

// The durable, crawlable page for one paying partner. Ungated by geography —
// that is the whole point of it next to the 15-mile in-app card.
//
// dynamicParams = false, exactly as /creators/[handle] does it: the slug space
// is a closed set of paying advertisers, so anything else is a real 404 rather
// than a soft-404 200 over an infinite URL space.
export const dynamicParams = false;
export const revalidate = 3600;
export function generateStaticParams() { return sponsorSlugs().map((slug) => ({ slug })); }
export function generateMetadata(props) {
  const meta = sponsorPageMetadata(props);
  const slug = props && props.params && props.params.slug;
  const sponsor = sponsorBySlug(slug);
  // Out-of-state sponsors stay live for paid cards and direct bio/QR links,
  // but stay out of search indexes so non-Florida venues do not dilute
  // Wayfind's Florida topical authority.
  if (sponsor && !isFloridaSponsor(sponsor)) {
    return { ...meta, robots: { index: false, follow: true } };
  }
  return meta;
}
export default function Page({ params }) { return SponsorPage({ slug: params.slug }); }
