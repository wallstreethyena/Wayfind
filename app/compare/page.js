import { SITE_URL } from "../../lib/site";
import { styleHtml } from "../../lib/styleHtml.js";
import ShareButton from "../components/ShareButton";
import { COMPARE_CSS } from "./compareCss.js";
import { guidePhotoSrcSet } from "../../lib/guideImageUrl.js";
import { COMPARE_PAGES, COMPARE_GUIDE_LINKS, COMPARE_HUB_PATH, comparePath, compareHubSchema } from "../../lib/comparePages.js";

// The /compare hub (owner 2026-12-04): every Florida head-to-head in one place.
export const revalidate = 86400;

const HERO = COMPARE_PAGES[0].sides[0].photo;
const TITLE = "Florida Showdowns: Parks, Beaches & Events";
const DESCRIPTION = "Honest side by side comparisons of Florida's biggest theme parks, Gulf beaches and Christmas events: who should pick which, plus park tickets.";

export const metadata = {
  title: TITLE + " | Wayfind",
  description: DESCRIPTION,
  alternates: { canonical: SITE_URL + COMPARE_HUB_PATH },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { title: TITLE, description: DESCRIPTION, url: SITE_URL + COMPARE_HUB_PATH, siteName: "Wayfind", type: "website", images: [{ url: SITE_URL + HERO.src, alt: HERO.alt, width: HERO.width, height: HERO.height }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [{ url: SITE_URL + HERO.src, alt: HERO.alt }] },
};

export default function CompareHub() {
  const shareUrl = SITE_URL + COMPARE_HUB_PATH;
  const schema = compareHubSchema();
  return <main className="cmp" data-compare-hub="">
    <style dangerouslySetInnerHTML={styleHtml(COMPARE_CSS)} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <a className="cmp-back" href="/">← Wayfind</a>
    <p className="cmp-eyebrow">Florida showdowns</p>
    <h1>Which one should you pick?</h1>
    <p className="cmp-dek">The Florida matchups people search most, answered honestly: what each side is best for, who should pick which, and tickets for both.</p>
    <p className="cmp-meta">Facts from cited sources and Wayfind's verified event listings. No paid placements. · <ShareButton url={shareUrl} title={TITLE} text={DESCRIPTION} tone="dark" label="Share" event="page_share" meta={{ surface: "compare", slug: "hub" }} /></p>
    <div className="cmp-cards">
      {COMPARE_PAGES.map((p, idx) => <a key={p.slug} className="cmp-card" href={comparePath(p.slug)} data-compare-card={p.slug}>
        <div className="cmp-card-pics">
          {p.sides.map((s, sIdx) => {
            const cardSrcSet = guidePhotoSrcSet(s.photo.src, { maxWidth: 750 });
            const isHero = idx === 0 && sIdx === 0;
            return (
              <img
                key={s.key}
                src={s.photo.src}
                srcSet={cardSrcSet}
                sizes={cardSrcSet ? "(max-width: 720px) 50vw, 240px" : undefined}
                alt={s.photo.alt}
                width={s.photo.width}
                height={s.photo.height}
                loading={idx === 0 ? "eager" : "lazy"}
                fetchPriority={isHero ? "high" : "low"}
                decoding={isHero ? "sync" : "async"}
              />
            );
          })}
          <div className="cmp-vs" aria-hidden="true">VS</div>
        </div>
        <div className="cmp-card-body">
          {p.seasonal ? <span className="cmp-tag">Holiday</span> : null}
          <h2>{p.h1}</h2>
          <p>{p.description}</p>
          <small style={{ display: "block", marginTop: 8, fontSize: 11, color: "#94A3B8" }} data-compare-card-credit="">Photos: {p.sides.map((s) => s.photo.credit + " (" + s.photo.license + ")").join(", ")}</small>
        </div>
      </a>)}
    </div>
    <h2 className="cmp-h2">More head-to-heads in our guides</h2>
    <ul className="cmp-more">
      {COMPARE_GUIDE_LINKS.map((g) => <li key={g.href}><a href={g.href}>{g.label}</a></li>)}
    </ul>
    <nav aria-label="More Florida planning hubs" data-compare-hub-links="">
      <h2 className="cmp-h2">Explore more Florida hubs</h2>
      <ul className="cmp-more">
        <li><a href="/why-locals-go">Why locals go in Florida</a></li>
        <li><a href="/florida/this-weekend">This weekend in Florida</a></li>
        <li><a href="/florida/weekend">Florida weekend itineraries</a></li>
        <li><a href="/plan-my-day">Plan my day itinerary builder</a></li>
        <li><a href="/things-to-do">Things to do in Florida by city</a></li>
        <li><a href="/restaurants">Florida restaurants by city</a></li>
        <li><a href="/beaches">Florida beaches by city</a></li>
        <li><a href="/places">Florida places directory</a></li>
        <li><a href="/grand-openings">Florida grand openings</a></li>
      </ul>
    </nav>
    <p className="cmp-sources">Photo sources and licences are linked on each comparison page.</p>
  </main>;
}
