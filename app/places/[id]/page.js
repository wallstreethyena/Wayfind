import { permanentRedirect } from "next/navigation";
import { PlacePage, placePageMetadata } from "../../../lib/placePage";
import { listPrerenderIds } from "../../../lib/placeIndex";
import { placeIdForSegment, placePath, placeSegment } from "../../../lib/placePaths.js";

// Indexable per-place page; the canonical is carried by placePageMetadata().
// Three allowlists (checked inside PlacePage -> loadPlace): wf_place_ids, a
// publish-ready Atlas card, and a GUIDES pick with a real placeId
// (lib/guidePlaceIndex.js). An id on none of the three calls notFound() BEFORE
// any Google call. Atlas-card and guide-pick ids never spend Places.
// dynamicParams=true lets allowlisted-but-not-prerendered ids render at
// runtime; unknown ids 404 cleanly.
export const dynamicParams = true;
export const revalidate = 86400; // refresh daily (details fetch is cache-first, mostly free)
export function generateStaticParams() { return listPrerenderIds().map((id) => ({ id: placeSegment(id) })); }
export function generateMetadata(props) { return placePageMetadata(props); }
export default async function Page({ params }) {
  const { id } = await params;
  const canonicalId = placeIdForSegment(id);
  // Raw Google Place IDs with a canonical clean slug permanently redirect
  // (HTTP 308) in 1 hop to their human-readable /places/{slug} URL.
  if (placeSegment(canonicalId) !== id) {
    permanentRedirect(placePath(canonicalId));
  }
  return PlacePage({ id: canonicalId });
}
