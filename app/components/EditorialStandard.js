// The shared guide, blog, and Florida event frame.
// Canonical reference: /florida-events/utc-holidays-2026.
// See docs/GUIDE_BLOG_STANDARD.md.
//
// Florida event pages pass `overview` (their existing EventDetailShell tree,
// so ticket, save, and photo logic stays on that page). Guide pages pass
// title, facts, story, media, and credit, and this frame builds the same shell.
import GuidePhoto from "./GuidePhoto.js";
import { guideHeroDisplaySrc } from "../../lib/guideHeroLcp.js";
import { GUIDE_HERO_SIZES, brandMarkSrcSet, guidePhotoSrcSet } from "../../lib/guideImageUrl.js";
import { guideFigureMedia, googleCreditMissing, GuideFigureCredit } from "./GuideFigure.js";
import EventDetailShell from "./EventDetailShell.js";
import EventExperienceStyles from "./EventExperienceStyles.js";
import { styleHtml } from "../../lib/styleHtml.js";
import EventSectionNav from "./EventSectionNav.js";
import { EventHeroPhotoProvider } from "./EventHeroPhotoContext.js";
import ReturnToWayfind from "./ReturnToWayfind.js";
import { activeSeasonalMark, NORMAL_MARK } from "../../lib/seasonalBrand.js";
import { NOT_STATED, REQUIRED_FACT_LABELS, EDITORIAL_STANDARD_ID } from "../../lib/editorialStandard.js";

const GUIDE_MOBILE_STYLES = `
/* On a phone, keep the eyebrow and the title above the hero photo.
   Leave the quick action in its normal place after the photo so the
   picture stays on the first screen. Facts and the story keep their order. */
@media(max-width:800px){
  [data-editorial-guide] .wf-event-hero{display:flex;flex-direction:column;gap:0}
  [data-editorial-guide] .wf-event-booking,
  [data-editorial-guide] [data-event-quick-action]{display:contents}
  [data-editorial-guide] .wf-event-booking>*,
  [data-editorial-guide] [data-event-quick-action]>*{margin-left:22px!important;margin-right:22px!important}
  [data-editorial-guide] .wf-event-booking>.wf-event-eyebrow,
  [data-editorial-guide] .wf-event-booking>h1{order:-1}
  [data-editorial-guide] .wf-event-booking>.wf-event-eyebrow{margin-top:22px}
  [data-editorial-guide] [data-event-quick-action]>*{margin-bottom:14px!important}
}
`;

const BACK = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px",
  borderRadius: 999, background: "#161B22", border: "1px solid #21262D",
  color: "#FF8A3D", fontSize: 13.5, fontWeight: 800, textDecoration: "none",
};

function withRequiredFacts(facts) {
  const list = Array.isArray(facts) ? facts.map((fact) => ({ ...fact })) : [];
  for (const label of REQUIRED_FACT_LABELS) {
    const hit = list.find((fact) => fact && fact.label === label);
    if (!hit) list.push({ label, value: NOT_STATED });
    else if (hit.value == null || hit.value === "") hit.value = NOT_STATED;
  }
  return list;
}

// Display box, not the file's pixel size. The reviewed PNG is 2075×582
// (291KB) and was preloaded in full for a 145px logo.
function BrandMark({ mark }) {
  const src = mark.webp || mark.png;
  const displayW = 145;
  const displayH = mark.width > 0 ? Math.max(1, Math.round(displayW * mark.height / mark.width)) : (mark.height || 42);
  const srcSet = brandMarkSrcSet(src);
  // <picture> keeps the logo out of React 19's automatic <head> image preload
  // queue (so it never competes ahead of the hero LCP photo) while delivering
  // 256w (~5KB) on mobile instead of the 400w (10.5KB) file for a 145px slot.
  return (
    <picture>
      {srcSet ? <source srcSet={srcSet} sizes="145px" /> : null}
      <img src={src} alt="Wayfind" width={displayW} height={displayH} decoding="async" fetchpriority="low" />
    </picture>
  );
}

function heroRecord(image) {
  const media = guideFigureMedia(image);
  return media && !googleCreditMissing(media) ? media : null;
}

export function EditorialHeroMedia({ image }) {
  const media = heroRecord(image);
  if (!media) return null;
  const displaySrc = guideHeroDisplaySrc(media.src);
  const heroSizes = GUIDE_HERO_SIZES;
  const heroSrcSet = guidePhotoSrcSet(displaySrc, { maxWidth: media.width || 1200 });
  const isUnsplash = /^https:\/\/images\.unsplash\.com\//i.test(displaySrc);
  // data-editorial-hero-src stays the reviewed original. The <img> names the
  // smaller derivative when one exists, because that URL is what gets preloaded.
  return (
    <div className="wf-event-photo" data-editorial-hero="" data-editorial-hero-src={media.src}>
      {isUnsplash ? <link rel="preconnect" href="https://images.unsplash.com" /> : null}
      <link
        rel="preload"
        as="image"
        href={heroSrcSet ? undefined : displaySrc}
        imageSrcSet={heroSrcSet}
        imageSizes={heroSrcSet ? heroSizes : undefined}
        fetchPriority="high"
      />
      <GuidePhoto
        src={displaySrc}
        srcSet={heroSrcSet}
        sizes={heroSizes}
        alt={media.alt || ""}
        width={media.width || 1200}
        height={media.height || 800}
        loading="eager"
        fetchpriority="high"
        decoding="sync"
        style={media.position ? { objectPosition: media.position } : undefined}
      />
      <GuideFigureCredit image={media} part="credit" className="wf-event-photo-credit" data-editorial-credit="" />
    </div>
  );
}

// The credit itself sits on the photo (EditorialHeroMedia). This is only the
// guide's own caption and any change notice a licence requires.
export function EditorialHeroCredit({ image }) {
  const media = heroRecord(image);
  return media ? <GuideFigureCredit image={media} part="caption" className="wf-event-photo-caption" /> : null;
}

export default function EditorialStandard({
  beacon = null,
  leading = null,
  backHref = null,
  backLabel = "All guides",
  backExtra = null,
  headerAction = null,
  headerRowStyle = null,
  primaryAction = null,
  quickChoices = null,
  introduction = null,
  jumpHref = null,
  jumpLabel = "Explore the guide",
  homeLink = undefined,
  // Event pages pass brandLink={false} (owner 2026-12-24: the logo and "Back to
  // Wayfind" sat side by side and both went home). One way home per header:
  // docs/event-detail-page-standard.md. Guides keep the logo.
  brandLink = true,
  heroSrc = null,
  // The photo the server already read for a Google place heroSrc
  // (lib/eventHeroPhotoServer.js), so the hero is in the server HTML.
  heroPhoto = null,
  overview = null,
  title = null,
  facts = null,
  story = null,
  actions = null,
  note = null,
  media = null,
  credit = null,
  soldOut = false,
  between = null,
  where = null,
  afterWhere = null,
  contentId = null,
  contentSection = undefined,
  wideContent = false,
  children,
}) {
  if (!where) throw new Error("EditorialStandard requires the Where it is block");
  const wordmark = overview
    ? { png: "/brand/wayfind-official-white.svg", width: 145, height: 42 }
    : activeSeasonalMark() || NORMAL_MARK;
  const overviewNode = overview || (
    <EventDetailShell
      soldOut={soldOut}
      title={title}
      facts={withRequiredFacts(facts)}
      quickAction={(primaryAction || quickChoices) ? <>{primaryAction}{quickChoices}</> : null}
      story={<>{introduction ? <p>{introduction}</p> : null}{story}</>}
      actions={<>{jumpHref ? <a href={jumpHref}>{jumpLabel}</a> : null}{actions}</>}
      note={note}
      media={media}
      credit={credit}
    />
  );
  if (!overview && !title) throw new Error("EditorialStandard requires a title or an overview");
  return (
    <div className="wf-event-experience wf-page-canvas" data-editorial-standard={EDITORIAL_STANDARD_ID} data-editorial-guide={overview ? undefined : ""}>
      <EventExperienceStyles />
      {!overview ? <style dangerouslySetInnerHTML={styleHtml(GUIDE_MOBILE_STYLES)} /> : null}
      {beacon}
      <div className="wf-event-wrap">
        {leading}
        <div className="wf-event-brand" data-wf-brand-link={brandLink ? undefined : "none"}>
          {brandLink ? <a href="/" aria-label="Wayfind home"><BrandMark mark={wordmark} /></a> : null}
          <div style={headerRowStyle || { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <nav aria-label="Breadcrumb" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              {homeLink !== undefined ? homeLink : <ReturnToWayfind style={BACK} />}
              {backHref ? <a style={BACK} href={backHref}>{backLabel}</a> : null}
              {backExtra}
            </nav>
            {headerAction}
          </div>
        </div>
        <EventSectionNav />
        <EventHeroPhotoProvider src={heroSrc || ""} initialPhoto={heroPhoto}>
          {overviewNode}
        </EventHeroPhotoProvider>
        {between}
        <div data-editorial-where="">{where}</div>
        {afterWhere}
        <div
          className="wf-event-content"
          id={contentId || undefined}
          data-editorial-body=""
          data-editorial-wide={wideContent ? "" : undefined}
          data-event-section={contentSection}
          tabIndex={contentId ? -1 : undefined}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
