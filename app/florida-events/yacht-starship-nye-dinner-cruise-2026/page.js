import { SITE_URL } from "../../../lib/site";
import CuratedEventPage, { generateMetadata as eventMetadata } from "../[slug]/page.js";

// This sailing's ticket cutoff must be evaluated on each request.
export const dynamic = "force-dynamic";
const params = { slug: "yacht-starship-nye-dinner-cruise-2026" };

export async function generateMetadata() {
  const metadata = await eventMetadata({ params });
  return {
    ...metadata,
    alternates: { ...metadata.alternates, canonical: `${SITE_URL}/florida-events/${params.slug}` },
  };
}

export default function CruisePage() {
  return CuratedEventPage({ params });
}
