// lib/sponsorPage.js — SERVER-ONLY JSX for /partners and /partners/[slug].
//
// WHY A PAID CARD NEEDS A PAGE (owner, 2026-08-23: "make sure this is featured
// and easy to find"). The in-app card is hard-gated to 15 miles around the
// advertiser's own front door, which is correct and is also its limit: it can
// only ever reach someone who already has Wayfind open, standing in Gaston
// County. This page has no gate. It is a permanent, crawlable URL that answers
// "brazilian wax gastonia" for anyone, from anywhere, long after a campaign
// window closes — and it is the link the business can put in its own bio, on a
// card at the desk, or behind a QR code.
//
// THE RULE THAT KEEPS IT FROM POISONING THE DOMAIN. A thin page does not rank,
// and a site that publishes thin pages FOR MONEY stops ranking for everything
// else too. sponsorHasPage() is the floor: a lede, at least two real paragraphs
// and at least three real services, or there is no page and no sitemap entry.
// Everything this page renders is the advertiser's own published material or
// their own Google record — nothing was written to fill a section.
//
// WHAT IS DELIBERATELY ABSENT
//   • aggregateRating in the JSON-LD. /places/[id] carries it, but this page is
//     PAID, and Google's structured-data policy is that aggregate ratings
//     should be ones the site itself collected. Borrowed stars in the schema of
//     a page someone bought is the exact combination worth not defending. The
//     rating is SHOWN only while the Google snapshot is inside 30 days, and
//     attributed to Google in words. Past that window the page names the
//     Wayfind Score and says it is withheld. It never prints a number the
//     snapshot can no longer support.
//   • Opening hours. Google and the brand's own book-now page disagreed on
//     2026-08-23. The page says hours vary and sends people to the live
//     calendar, which is both honest and the higher-converting move.
//   • The "not affiliated with the places listed" line every /places page
//     carries. On a paid page that sentence would be false, so this page
//     carries its own disclosure instead, twice.
// No `notFound` import on purpose — lib/creatorPages.js does the same thing for
// the same two reasons. `dynamicParams = false` on the route already turns an
// unknown slug into a real 404 before this function is ever called, and keeping
// next/navigation out of this module is what lets the guard render the page in
// plain node instead of asserting against source text.
import { SITE_URL } from "./site";
import { pageShareUrl } from "./pageShareUrl";
import ShareButton from "../app/components/ShareButton";
import SafeImg from "../app/components/SafeImg";
import { PartnerInquiryLink, PartnerEmailFallback } from "../app/components/PartnerInquiryControls";
import { siteTodayStr } from "./siteTime.js";
import { SPONSORED_PLACES, sponsorBySlug, sponsorHasPage, sponsoredHref, sponsoredIsLive, sponsoredPublicScore, sponsoredSnapshotFresh } from "./sponsoredPlaces.js";

const FONT = "var(--wf-sans), system-ui, -apple-system, sans-serif";

const S = {
  wrap: { maxWidth: 720, margin: "0 auto", padding: "22px 18px 72px", color: "#F1F5F9", fontFamily: FONT },
  crumb: { fontSize: 12.5, color: "#94A3B8", marginBottom: 16 },
  crumbLink: { color: "#94A3B8", textDecoration: "none" },
  h1: { fontSize: 32, fontWeight: 800, lineHeight: 1.12, letterSpacing: "-0.7px", margin: "0 0 6px" },
  lede: { fontSize: 16.5, color: "#CBD5E1", lineHeight: 1.55, margin: "12px 0 0" },
  body: { fontSize: 15.5, color: "#E2E8F0", lineHeight: 1.65, margin: "0 0 14px" },
  hh: { fontSize: 11, fontWeight: 800, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.8px", margin: "34px 0 12px" },
  disc: { fontSize: 11.5, color: "#6E7681", marginTop: 34, lineHeight: 1.6, borderTop: "1px solid #26303B", paddingTop: 16 },
};

function jsonLd(obj) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(obj) }} />;
}

const photoUrl = (s, w) => s.staticPhoto || (s.photoRef ? "/api/photo?ref=" + encodeURIComponent(s.photoRef) + "&g=2&w=" + w : null);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function reviewsAsOfLabel(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "";
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${month} ${Number(m[3])}, ${m[1]}` : "";
}
const branchOf = (s) => {
  const parts = String(s.venueLine || "").split("·");
  return parts.length > 1 ? parts[parts.length - 1].trim() : "";
};

/* ── metadata ───────────────────────────────────────────────────────────── */

export function sponsorPageMetadata({ params }) {
  const s = sponsorBySlug(params && params.slug);
  if (!s) return { title: "Partner — Wayfind" };
  const url = `${SITE_URL}/partners/${s.id}`;
  const title = `${s.advertiser} ${branchOf(s)} — booking, services and reviews | Wayfind`;
  const description = s.page.lede;
  const img = photoUrl(s, 1200);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "article", images: img ? [{ url: SITE_URL + img }] : undefined },
    twitter: { card: "summary_large_image", title, description },
  };
}

export function partnersIndexMetadata() {
  const url = `${SITE_URL}/partners`;
  // NOT "<brand> partners" — lib/creatorRights.js bans that construction and
  // check-creator-rights.mjs fails the build on it. The badge is "Sponsored ·
  // Paid partner", which says money changed hands without claiming Wayfind
  // vouches for the business.
  // 2026-10-19 (owner): labeled sponsorships are real. This page names them,
  // says where the card sits, and keeps the rule that money never buys a
  // ranking, a list position, a guide pick, or a Wayfind Score.
  const title = "Partners on Wayfind: reach the people choosing where to go in Florida";
  const description =
    "Put your Florida business in front of the people Wayfind helps decide where to go. Rankings, list order, guide picks, and the Wayfind Score are never paid for, and affiliate commission never changes them. The label is Sponsored · Paid partner, and the card sits outside ranked lists.";
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

/* ── the page ───────────────────────────────────────────────────────────── */

export function SponsorPage({ slug, today }) {
  const s = sponsorBySlug(slug);
  // Unreachable in production: dynamicParams=false means Next 404s an unknown
  // slug before this runs. Returning null rather than throwing keeps the guard
  // able to prove that too.
  if (!s) return null;

  const url = `${SITE_URL}/partners/${s.id}`;
  const branch = branchOf(s);
  const day = today || siteTodayStr();
  const score = sponsoredPublicScore(s, day);
  const showReviews = sponsoredSnapshotFresh(s, day);
  const book = sponsoredHref(s, "partner_page");
  const hero = photoUrl(s, 1200);
  const mapsHref =
    "https://www.google.com/maps/search/?api=1&query=" + s.lat + "%2C" + s.lng + (s.placeId ? "&query_place_id=" + s.placeId : "");
  const accent = s.accent || "#6D2E8E";
  const accentLight = s.accentLight || "#CBD5E1";
  const live = sponsoredIsLive(s);

  // LocalBusiness, without a borrowed aggregateRating — see the header note.
  const ld = {
    "@context": "https://schema.org",
    "@type": "HealthAndBeautyBusiness",
    "@id": url,
    name: s.advertiser + " " + branch,
    url,
    description: s.page.lede,
    address: s.address || undefined,
    telephone: s.phone || undefined,
    geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lng },
    image: hero ? SITE_URL + hero : undefined,
    sameAs: s.href ? [s.href] : undefined,
  };
  const crumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Partners", item: `${SITE_URL}/partners` },
      { "@type": "ListItem", position: 3, name: s.advertiser + " " + branch, item: url },
    ],
  };

  return (
    <div style={S.wrap}>
      {jsonLd(ld)}
      {jsonLd(crumb)}
      <nav style={S.crumb}>
        <a href="/" style={S.crumbLink}>Wayfind</a> › <a href="/partners" style={S.crumbLink}>Partners</a> › {s.advertiser}
      </nav>

      {/* HERO. The advertiser's colour appears as an edge and on the CTA, and
          nowhere else — the same restraint the in-app card uses. */}
      <div style={{ borderRadius: 18, overflow: "hidden", border: "1px solid #26303B", background: "#12161F" }}>
        <div aria-hidden="true" style={{ height: 4, background: `linear-gradient(90deg, ${accent} 0%, ${accentLight} 100%)` }} />
        <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#10141d" }}>
          {hero ? (
            <SafeImg
              src={hero}
              alt={`${s.advertiser} in ${branch}`}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: s.photoPosition || "50% 50%" }}
            />
          ) : null}
          <div
            aria-hidden="true"
            style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(4,8,16,.70) 0%, rgba(4,8,16,0) 42%, rgba(4,8,16,.55) 100%)" }}
          />
          {/* DISCLOSURE #1 — before anything else on the page. */}
          <span
            style={{
              position: "absolute", top: 12, left: 12, fontSize: 10, fontWeight: 800, letterSpacing: "0.8px",
              textTransform: "uppercase", color: "#FFFFFF", background: "rgba(4,8,16,.74)",
              border: "1px solid rgba(255,255,255,.24)", borderRadius: 999, padding: "5px 11px",
            }}
          >
            {s.label}
          </span>
        </div>
      </div>

      <div style={{ marginTop: 22 }}>
        {s.person ? (
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.9px", textTransform: "uppercase", color: accentLight, marginBottom: 8 }}>
            {s.person.name}
            {s.person.full && s.person.full !== s.person.name ? ` (${s.person.full})` : ""}
            {s.person.role ? " · " + s.person.role : ""}
          </div>
        ) : null}
        <h1 style={S.h1}>
          {s.advertiser} <span style={{ color: "#94A3B8", fontWeight: 700 }}>{branch}</span>
        </h1>

        {/* The numbers, each labelled with whose number it is. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginTop: 12 }}>
          {score != null ? (
            <span
              style={{
                display: "inline-flex", alignItems: "baseline", gap: 6, background: "#12351F", border: "1px solid #1F6B3E",
                color: "#7BE8A8", borderRadius: 10, padding: "6px 11px", fontSize: 13.5, fontWeight: 800,
              }}
            >
              {(score / 10).toFixed(1)}
              <span style={{ fontSize: 10.5, fontWeight: 700, color: "#4FBF7F", letterSpacing: "0.4px" }}>WAYFIND SCORE</span>
            </span>
          ) : (
            <span style={{ fontSize: 13.5, fontWeight: 700, color: "#94A3B8" }}>Wayfind Score withheld</span>
          )}
          {showReviews && Number.isFinite(Number(s.rating)) && Number.isFinite(Number(s.reviews)) ? (
            <span style={{ fontSize: 13.5, color: "#CBD5E1" }}>
              <span style={{ color: "#FBBF24", fontWeight: 800 }}>{Number(s.rating).toFixed(1)}★</span>{" "}
              {Number(s.reviews).toLocaleString()} Google reviews
              {reviewsAsOfLabel(s.reviewsAsOf) ? `, as of ${reviewsAsOfLabel(s.reviewsAsOf)}` : ""}
            </span>
          ) : reviewsAsOfLabel(s.reviewsAsOf) ? (
            <span style={{ fontSize: 13.5, color: "#94A3B8" }}>
              Google review snapshot as of {reviewsAsOfLabel(s.reviewsAsOf)} is older than 30 days, so the stars are not shown.
            </span>
          ) : null}
        </div>

        <p style={S.lede}>{s.page.lede}</p>

        {/* THE ACTION. One filled button, the advertiser's own booking system. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
          {live ? (
            <a
              href={book}
              target="_blank"
              rel="sponsored nofollow noopener"
              style={{
                display: "inline-flex", alignItems: "center", gap: 9, minHeight: 50, padding: "13px 24px", borderRadius: 12,
                background: accent, color: "#FFFFFF", fontWeight: 800, fontSize: 15, textDecoration: "none",
                boxShadow: `0 8px 22px -10px ${accent}`,
              }}
            >
              {s.cta} <span aria-hidden="true">→</span>
            </a>
          ) : null}
          {s.phone ? (
            <a
              href={"tel:" + s.phone}
              style={{
                display: "inline-flex", alignItems: "center", minHeight: 50, padding: "13px 20px", borderRadius: 12,
                background: "#161B22", border: "1px solid #26303B", color: "#F1F5F9", fontWeight: 700, fontSize: 14.5, textDecoration: "none",
              }}
            >
              Call the studio
            </a>
          ) : null}
          <ShareButton url={pageShareUrl("/partners/" + s.id)} title={`${s.advertiser} on Wayfind`}
            text={`${s.advertiser}${branch ? " " + branch : ""}. On Wayfind.`}
            label="Share" tone="dark" event="page_share" meta={{ surface: "partner_page", partner: s.id, placement: "actions" }} />
        </div>
        <div style={{ fontSize: 12, color: "#7C8797", marginTop: 10 }}>{s.page.hoursNote}</div>
      </div>

      <div style={S.hh}>About the studio</div>
      {s.page.about.map((para, i) => (
        <p key={i} style={S.body}>{para}</p>
      ))}

      {Array.isArray(s.page.waxes) && s.page.waxes.length ? (
        <>
          <div style={S.hh}>The four Brazilian formulas</div>
          <div style={{ display: "grid", gap: 10 }}>
            {s.page.waxes.map((w) => (
              <div key={w.name} style={{ border: "1px solid #26303B", background: "#12161F", borderRadius: 12, padding: "12px 14px" }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: "#F1F5F9", marginBottom: 3 }}>{w.name}</div>
                <div style={{ fontSize: 13.5, color: "#A9B4C4", lineHeight: 1.5 }}>{w.note}</div>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11.5, color: "#6E7681", marginTop: 10, lineHeight: 1.55 }}>
            Formula descriptions are {s.advertiser}&rsquo;s own, from their published service menu.
          </p>
        </>
      ) : null}

      <div style={S.hh}>What they do</div>
      <ul style={{ margin: 0, padding: "0 0 0 18px", color: "#E2E8F0", fontSize: 15, lineHeight: 1.75 }}>
        {s.page.services.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>

      {s.page.firstTime ? (
        <>
          <div style={S.hh}>If it&rsquo;s your first time</div>
          <p style={S.body}>{s.page.firstTime}</p>
        </>
      ) : null}

      <div style={S.hh}>Finding it</div>
      <p style={{ ...S.body, marginBottom: 8 }}>
        <a href={mapsHref} target="_blank" rel="noopener" style={{ color: "#F1F5F9" }}>
          {s.address} ↗
        </a>
      </p>
      {s.phone ? (
        <p style={{ ...S.body, marginBottom: 0 }}>
          <a href={"tel:" + s.phone} style={{ color: "#F1F5F9" }}>
            {s.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3")}
          </a>
        </p>
      ) : null}

      {/* DISCLOSURE #2 — the long version, at the point a reader has decided
          they care. It names what was bought and what was not. */}
      <p style={S.disc}>
        <strong style={{ color: "#94A3B8" }}>Why you&rsquo;re seeing this.</strong> {s.advertiser} is a labeled sponsor
        on Wayfind. The label is Sponsored · Paid partner. This page and the card near the studio sit outside ranked
        lists and guides. What they did not buy: a place on a list, a guide pick, or a Wayfind Score. Rankings, list
        order, guide picks, and the Wayfind Score are never paid for, and affiliate commission never changes them.{" "}
        {score != null
          ? `The ${(score / 10).toFixed(1)} above uses the same formula as every unpaid place, from a review snapshot inside 30 days, and no advertiser can move it.`
          : "No score is shown because the review snapshot is older than 30 days. Payment cannot create one, and no advertiser can move it."}{" "}
        The service descriptions are the studio&rsquo;s own words, quoted as theirs. Booking links on this
        page go to {s.advertiser}&rsquo;s own booking system. Wayfind is operated by WAYFIND LLC —{" "}
        <a href="/editorial-policy" style={{ color: "#8B98A9" }}>editorial policy</a>
        {" · "}
        <a href="/how-wayfind-ranks" style={{ color: "#8B98A9" }}>how we rank</a>.
      </p>
    </div>
  );
}

/* ── the index ──────────────────────────────────────────────────────────── */

export const PARTNER_CONTACT_EMAIL = "hello@gowayfind.com";

export const PARTNER_PACKAGES = Object.freeze([
  Object.freeze({
    id: "weekly",
    name: "Weekly Sponsorship",
    priceUsd: 99,
    priceDisplay: "$99",
    period: "week",
    periodDisplay: "/ week",
    durationLabel: "1 week",
    promoBadge: null,
    featured: false,
    summary: "Good for a weekend event, a night market or a one week feature.",
    benefits: Object.freeze([
      "A labeled sponsored card shown to people browsing near you",
      "Your own page with unlimited photos and your menu of services",
      "A call button, Google Maps directions and a link to your booking page",
      "Seen by visitors exploring Florida near your business",
    ]),
    ctaLabel: "Inquire about Weekly ($99/wk)",
  }),
  Object.freeze({
    id: "monthly",
    name: "Monthly Sponsorship",
    priceUsd: 199,
    priceDisplay: "$199",
    period: "month",
    periodDisplay: "/ month",
    durationLabel: "1 month",
    promoBadge: null,
    featured: false,
    summary: "Good for restaurants, charters, studios and local experiences.",
    benefits: Object.freeze([
      "A labeled sponsored card shown to people browsing near you",
      "Your own page with unlimited photos and your menu of services",
      "A call button, Google Maps directions and a link to your booking page",
      "Seen by visitors exploring Florida near your business",
    ]),
    ctaLabel: "Inquire about Monthly ($199/mo)",
  }),
  Object.freeze({
    id: "quarterly",
    name: "Quarterly Sponsorship",
    priceUsd: 299,
    priceDisplay: "$299",
    period: "quarter",
    periodDisplay: "/ quarter",
    durationLabel: "1 quarter",
    promoBadge: "Holiday Promo",
    featured: true,
    summary: "Three months of steady visibility through the holiday season.",
    benefits: Object.freeze([
      "A labeled sponsored card shown to people browsing near you",
      "Your own page with unlimited photos and your menu of services",
      "A call button, Google Maps directions and a link to your booking page",
      "Seen by visitors exploring Florida near your business",
    ]),
    ctaLabel: "Inquire about Quarterly ($299/qtr)",
  }),
]);

export function partnerPackageMailto(pkg) {
  if (!pkg) {
    const subject = "Sponsored Partner Inquiry for Wayfind";
    const body = [
      "Hi Wayfind team,",
      "",
      "I would like to ask about a sponsored card on Wayfind.",
      "",
      "Package of interest ($99/week, $199/month, or $299/quarter Holiday Promo):",
      "Business name:",
      "City and address:",
      "Website or direct booking link:",
      "Preferred start date:",
      "",
      "Thanks!",
    ].join("\n");
    return `mailto:${PARTNER_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  const promoSuffix = pkg.promoBadge ? ` (${pkg.promoBadge})` : "";
  const subject = `Sponsored Partner Inquiry: ${pkg.name} (${pkg.priceDisplay}/${pkg.period})${promoSuffix}`;
  const body = [
    "Hi Wayfind team,",
    "",
    `I would like to inquire about the ${pkg.name} package (${pkg.priceDisplay} per ${pkg.period}, ${pkg.durationLabel})${promoSuffix}.`,
    "",
    "Business name:",
    "City and address:",
    "Website or direct booking link:",
    "Preferred start date:",
    "",
    "Thanks!",
  ].join("\n");
  return `mailto:${PARTNER_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const PARTNERS_INDEX_CSS = `
.wfp-page{max-width:1060px;margin:0 auto;padding:28px 20px 84px;color:#F1F5F9;font-family:var(--wf-sans),system-ui,-apple-system,sans-serif;box-sizing:border-box;overflow-wrap:break-word}
.wfp-page *,.wfp-page *::before,.wfp-page *::after{box-sizing:border-box}
.wfp-crumb{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;font-size:12.5px;color:#94A3B8;margin-bottom:20px}
.wfp-crumb a{color:#94A3B8;text-decoration:none;transition:color .16s ease}
.wfp-crumb a:hover{color:#F1F5F9}
.wfp-hero{position:relative;border-radius:24px;padding:40px 36px 36px;background:radial-gradient(120% 120% at 88% 0%,rgba(20,184,166,.16) 0%,rgba(249,115,22,.08) 42%,rgba(18,22,31,.96) 78%),linear-gradient(180deg,#111827 0%,#0B101B 100%);border:1px solid rgba(45,212,191,.24);box-shadow:0 24px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);overflow:hidden}
.wfp-eyebrow{display:inline-flex;align-items:center;gap:8px;padding:6px 13px;border-radius:999px;background:rgba(20,184,166,.12);border:1px solid rgba(45,212,191,.32);color:#5EEAD4;font-size:11px;font-weight:800;letter-spacing:1.1px;text-transform:uppercase;margin-bottom:16px;max-width:100%}
.wfp-eyebrow-dot{width:7px;height:7px;flex-shrink:0;border-radius:50%;background:#14B8A6;box-shadow:0 0 10px #14B8A6}
.wfp-h1{font-size:clamp(30px,4.5vw,46px);font-weight:850;line-height:1.08;letter-spacing:-1px;margin:0 0 10px;color:#FFFFFF}
.wfp-hero-sub{font-size:clamp(17px,2.2vw,21px);font-weight:700;line-height:1.38;color:#E2E8F0;max-width:740px;margin:0 0 14px;letter-spacing:-.2px}
.wfp-hero-lede{font-size:15.5px;color:#CBD5E1;line-height:1.62;max-width:720px;margin:0}
.wfp-hero-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:24px}
.wfp-btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:12px 22px;border-radius:999px;background:linear-gradient(180deg,#14B8A6 0%,#0D9488 100%);color:#FFFFFF;font-size:14.5px;font-weight:800;text-align:center;text-decoration:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 10px 24px -6px rgba(13,148,136,.55);transition:transform .16s ease,filter .16s ease;max-width:100%}
.wfp-btn-primary:hover{transform:translateY(-1px);filter:brightness(1.06)}
.wfp-btn-secondary{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:12px 20px;border-radius:999px;background:rgba(255,255,255,.05);border:1.5px solid #2D3748;color:#F1F5F9;font-size:14px;font-weight:800;text-align:center;text-decoration:none;transition:background .16s ease,border-color .16s ease;max-width:100%}
.wfp-btn-secondary:hover{background:rgba(255,255,255,.09);border-color:#4A5568}
.wfp-pillars-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:28px;padding-top:24px;border-top:1px solid rgba(255,255,255,.08)}
.wfp-pillar-mini{display:flex;align-items:flex-start;gap:11px;min-width:0}
.wfp-pillar-mini-icon{flex:0 0 34px;width:34px;height:34px;border-radius:10px;background:rgba(20,184,166,.12);border:1px solid rgba(45,212,191,.25);color:#2DD4BF;display:grid;place-items:center}
.wfp-pillar-mini-title{font-size:13.5px;font-weight:800;color:#F8FAFC;margin:0 0 2px}
.wfp-pillar-mini-desc{font-size:12.5px;color:#94A3B8;line-height:1.45;margin:0}

.wfp-pkg-section{margin-top:44px;border-radius:24px;padding:40px 32px;background:linear-gradient(180deg,#0E1522 0%,#0A0F19 100%);border:1px solid #1E293B;box-shadow:0 20px 50px rgba(0,0,0,.38)}
.wfp-sec-header{text-align:center;max-width:720px;margin:0 auto 36px}
.wfp-sec-kicker{font-size:11px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:#2DD4BF;margin-bottom:8px}
.wfp-sec-title{font-size:clamp(22px,3.4vw,34px);font-weight:850;line-height:1.14;letter-spacing:-.6px;color:#FFFFFF;margin:0 0 10px}
.wfp-sec-sub{font-size:15px;color:#94A3B8;line-height:1.55;margin:0}

.wfp-showcase-grid{display:grid;grid-template-columns:1fr 304px 1fr;gap:26px;align-items:center}
.wfp-feature-col{display:flex;flex-direction:column;gap:20px;min-width:0}
.wfp-feature-card{background:rgba(18,24,36,.85);border:1px solid #26303B;border-radius:18px;padding:22px 20px;transition:border-color .18s ease,transform .18s ease;min-width:0}
.wfp-feature-card:hover{border-color:rgba(45,212,191,.4);transform:translateY(-2px)}
.wfp-feature-icon{width:52px;height:52px;border-radius:14px;background:rgba(13,148,136,.14);border:1px solid rgba(45,212,191,.28);color:#2DD4BF;display:grid;place-items:center;margin-bottom:14px}
.wfp-feature-title{font-size:17.5px;font-weight:800;color:#FFFFFF;margin:0 0 7px;letter-spacing:-.2px}
.wfp-feature-desc{font-size:14px;color:#CBD5E1;line-height:1.55;margin:0}

.wfp-phone-wrap{display:flex;flex-direction:column;align-items:center;min-width:0;max-width:100%}
.wfp-phone-example-tag{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(148,163,184,.12);border:1px solid rgba(148,163,184,.28);color:#CBD5E1;font-size:10.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;margin-bottom:10px;text-align:center}
.wfp-phone{width:288px;max-width:100%;border-radius:40px;padding:10px;background:linear-gradient(145deg,#2D3748 0%,#111827 50%,#1E293B 100%);border:2px solid #334155;box-shadow:0 28px 64px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.06)}
.wfp-phone-screen{border-radius:30px;background:#F8FAFC;color:#0F172A;overflow:hidden;padding-bottom:14px}
.wfp-phone-notch{width:82px;height:20px;background:#090D16;border-radius:999px;margin:9px auto 8px}
.wfp-phone-topbar{display:flex;align-items:center;justify-content:space-between;padding:4px 14px 10px}
.wfp-phone-brand{display:inline-flex;align-items:center;gap:6px;font-size:15px;font-weight:850;color:#0F172A;letter-spacing:-.3px}
.wfp-phone-card{margin:0 10px;border-radius:16px;overflow:hidden;background:#FFFFFF;border:1px solid #E2E8F0;box-shadow:0 10px 25px rgba(15,23,42,.08)}
.wfp-phone-media{position:relative;height:180px;background:linear-gradient(180deg,#1E3A5F 0%,#C2410C 52%,#F59E0B 82%,#0F172A 100%);overflow:hidden}
.wfp-phone-badge{position:absolute;top:10px;left:10px;z-index:2;padding:4px 10px;border-radius:999px;background:#0F766E;color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:.3px}
.wfp-phone-overlay{position:absolute;inset:0;background:linear-gradient(180deg,rgba(9,13,22,.1) 0%,rgba(9,13,22,.22) 45%,rgba(9,13,22,.82) 100%);display:flex;flex-direction:column;justify-content:flex-end;padding:12px}
.wfp-phone-card-title{font-size:17px;font-weight:850;line-height:1.15;color:#FFFFFF;margin:0 0 3px;text-shadow:0 2px 8px rgba(0,0,0,.45)}
.wfp-phone-card-loc{font-size:12px;font-weight:600;color:#E2E8F0;margin:0}
.wfp-phone-body{padding:12px 12px 13px}
.wfp-phone-meta{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:750;color:#0F172A;margin-bottom:6px}
.wfp-phone-copy{font-size:12px;color:#475569;line-height:1.45;margin:0 0 11px}
.wfp-phone-cta{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:9px 12px;border-radius:999px;background:#0F766E;color:#FFFFFF;font-size:12.5px;font-weight:800;text-align:center}
.wfp-phone-caption{font-size:11.5px;color:#94A3B8;text-align:center;margin-top:11px;max-width:260px;line-height:1.45}

.wfp-pricing-divider{display:flex;align-items:center;justify-content:center;gap:14px;margin:40px 0 10px}
.wfp-pricing-line{flex:1;max-width:140px;height:1.5px;background:linear-gradient(90deg,transparent,rgba(45,212,191,.5),transparent)}
.wfp-pricing-heading{font-size:20px;font-weight:850;color:#FFFFFF;letter-spacing:-.3px;margin:0;text-align:center}
.wfp-pricing-intro{text-align:center;font-size:13.5px;color:#94A3B8;line-height:1.55;max-width:680px;margin:0 auto 24px}
.wfp-pricing-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;align-items:stretch}
.wfp-price-card{display:flex;flex-direction:column;justify-content:space-between;border-radius:20px;padding:24px 20px;background:#121824;border:1px solid #26303B;transition:transform .18s ease,border-color .18s ease;min-width:0}
.wfp-price-card:hover{transform:translateY(-2px);border-color:#3B4A5E}
.wfp-price-card.is-featured{background:linear-gradient(165deg,#0F766E 0%,#0B4F4A 55%,#092E2E 100%);border:1.5px solid #2DD4BF;box-shadow:0 20px 44px -12px rgba(20,184,166,.4),inset 0 1px 0 rgba(255,255,255,.22);position:relative}
.wfp-promo-pill{display:inline-flex;align-self:flex-start;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.16);color:#CCFBF1;font-size:10.5px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;margin-bottom:10px}
.wfp-tier-name{font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;color:#94A3B8;margin:0 0 8px}
.wfp-price-card.is-featured .wfp-tier-name{color:#99F6E4}
.wfp-price-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;margin-bottom:6px}
.wfp-price-amount{font-size:38px;font-weight:900;letter-spacing:-1.2px;color:#FFFFFF;line-height:1}
.wfp-price-period{font-size:16px;font-weight:700;color:#CBD5E1}
.wfp-price-card.is-featured .wfp-price-period{color:#E6FFFA}
.wfp-price-duration{display:inline-block;font-size:12px;font-weight:700;color:#5EEAD4;background:rgba(20,184,166,.12);border:1px solid rgba(45,212,191,.24);border-radius:8px;padding:3px 9px;margin-bottom:10px}
.wfp-price-card.is-featured .wfp-price-duration{color:#E6FFFA;background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28)}
.wfp-price-sub{font-size:13px;color:#94A3B8;line-height:1.45;margin:0 0 14px}
.wfp-price-card.is-featured .wfp-price-sub{color:#CCFBF1}
.wfp-price-list{list-style:none;padding:0;margin:0 0 18px;display:grid;gap:9px;font-size:13px;color:#E2E8F0;line-height:1.45}
.wfp-price-list li{display:flex;align-items:flex-start;gap:8px}
.wfp-price-check{color:#2DD4BF;font-weight:900;flex-shrink:0}
.wfp-price-card.is-featured .wfp-price-check{color:#A7F3D0}
.wfp-price-next{font-size:11.5px;color:#94A3B8;margin:0 0 12px;line-height:1.4}
.wfp-price-card.is-featured .wfp-price-next{color:#CCFBF1}
.wfp-price-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:46px;padding:11px 14px;border-radius:12px;background:#1E293B;border:1px solid #334155;color:#F8FAFC;font-size:13.5px;font-weight:800;text-align:center;text-decoration:none;transition:background .16s ease,border-color .16s ease}
.wfp-price-cta:hover{background:#283548;border-color:#475569}
.wfp-price-card.is-featured .wfp-price-cta{background:#FFFFFF;border-color:#FFFFFF;color:#0F4C46;box-shadow:0 8px 20px rgba(0,0,0,.25)}
.wfp-price-card.is-featured .wfp-price-cta:hover{background:#F0FDFA}

.wfp-email-fallback{margin-top:20px;padding:16px 18px;border-radius:16px;background:rgba(18,24,36,.9);border:1px solid #26303B}
.wfp-email-fallback-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px}
.wfp-email-fallback-text{font-size:13px;color:#CBD5E1;line-height:1.55;flex:1 1 280px;min-width:0}
.wfp-email-code{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12.5px;font-weight:700;color:#5EEAD4;background:rgba(20,184,166,.12);border:1px solid rgba(45,212,191,.28);border-radius:6px;padding:2px 7px;word-break:break-all}
.wfp-copy-email-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:9px 16px;border-radius:999px;background:#1E293B;border:1px solid #334155;color:#F8FAFC;font:inherit;font-size:13px;font-weight:800;cursor:pointer;transition:background .16s ease,border-color .16s ease;flex-shrink:0;max-width:100%}
.wfp-copy-email-btn:hover{background:#283548;border-color:#475569}

.wfp-steps-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:32px}
.wfp-step-card{background:#12161F;border:1px solid #26303B;border-radius:18px;padding:20px;min-width:0}
.wfp-step-num{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:rgba(249,115,22,.14);border:1px solid rgba(249,115,22,.35);color:#FB923C;font-size:12px;font-weight:800;margin-bottom:10px}
.wfp-step-title{font-size:15.5px;font-weight:800;color:#F8FAFC;margin:0 0 6px}
.wfp-step-body{font-size:13.5px;color:#94A3B8;line-height:1.55;margin:0}

.wfp-two-col{display:grid;grid-template-columns:1.05fr .95fr;gap:22px;margin-top:36px;align-items:stretch}
.wfp-panel{background:#12161F;border:1px solid #26303B;border-radius:20px;padding:26px 24px;display:flex;flex-direction:column;justify-content:space-between;min-width:0}
.wfp-panel-kicker{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#94A3B8;margin-bottom:8px}
.wfp-panel-title{font-size:21px;font-weight:850;color:#FFFFFF;margin:0 0 10px;letter-spacing:-.3px}
.wfp-partner-card{display:flex;gap:14px;align-items:stretch;border:1px solid #2D3748;background:#161C28;border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;margin-top:14px;transition:border-color .18s ease,transform .18s ease;min-width:0}
.wfp-partner-card:hover{border-color:#2DD4BF;transform:translateY(-2px)}
.wfp-partner-thumb{position:relative;width:132px;flex-shrink:0;background:#10141d}
.wfp-cta-banner{margin-top:36px;border-radius:22px;padding:30px 28px;background:linear-gradient(135deg,#131C2E 0%,#0D131F 100%);border:1px solid #26303B;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px}

@media(max-width:920px){
  .wfp-showcase-grid{grid-template-columns:1fr;gap:22px}
  .wfp-phone-wrap{order:-1;margin-bottom:6px}
  .wfp-pricing-grid{grid-template-columns:1fr}
  .wfp-pillars-strip{grid-template-columns:1fr}
  .wfp-steps-grid{grid-template-columns:1fr}
  .wfp-two-col{grid-template-columns:1fr}
}
@media(max-width:540px){
  .wfp-page{padding:18px 14px 64px}
  .wfp-hero{padding:24px 18px 22px;border-radius:20px}
  .wfp-pkg-section{padding:24px 16px;border-radius:20px;margin-top:28px}
  .wfp-partner-thumb{width:96px}
  .wfp-cta-banner{padding:22px 18px}
  .wfp-panel{padding:22px 18px}
}
@media(max-width:360px){
  .wfp-page{padding:14px 10px 56px}
  .wfp-hero{padding:20px 14px 18px}
  .wfp-pkg-section{padding:20px 12px}
  .wfp-partner-card{flex-direction:column}
  .wfp-partner-thumb{width:100%;height:140px}
}
.wfp-stats{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:18px 0 6px}
.wfp-stat{background:rgba(15,23,42,.6);border:1px solid #26303B;border-radius:16px;padding:14px 16px}
.wfp-stat-num{font-size:26px;font-weight:900;color:#2DD4BF;letter-spacing:-.4px}
.wfp-stat-label{font-size:13.5px;color:#CBD5E1;margin-top:2px}
.wfp-sample-wrap{display:flex;flex-direction:column;align-items:center;gap:10px}
.wfp-sample-card{width:100%;max-width:300px;border-radius:18px;overflow:hidden;background:#161C28;border:1px solid #2D3748}
.wfp-sample-media{height:150px;background:linear-gradient(180deg,#9A3412 0%,#F59E0B 55%,#1E293B 100%);display:flex;gap:6px;align-items:flex-start;padding:10px}
.wfp-sample-chip{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:#5EEAD4;background:rgba(9,13,22,.8);border:1px solid rgba(45,212,191,.35);border-radius:999px;padding:3px 9px}
.wfp-sample-body{padding:14px 16px 16px}
.wfp-sample-title{font-size:17px;font-weight:850;color:#FFF}
.wfp-sample-loc{font-size:13px;color:#94A3B8;margin-top:2px}
.wfp-sample-copy{font-size:13.5px;color:#CBD5E1;margin:8px 0 12px;line-height:1.45}
.wfp-sample-actions{display:flex;gap:8px}
.wfp-sample-actions span{flex:1;text-align:center;font-size:12.5px;font-weight:800;color:#E2E8F0;border:1px solid #2D3748;border-radius:10px;padding:8px 0}
.wfp-sample-actions span.is-main{background:#2DD4BF;color:#06201C;border-color:#2DD4BF}
.wfp-plans-heading{text-align:center;margin:34px 0 16px}
@media(max-width:540px){.wfp-stats{grid-template-columns:1fr}}
`;

export function PartnersIndexPage() {
  // 2026-11-04 (owner): who advertises with Wayfind is need to know only. This
  // page never names or shows a current advertiser; each sponsor keeps its own
  // /partners/<slug> page, reachable from its card and the sitemap.
  const generalMailto = partnerPackageMailto(null);
  return (
    <div className="wfp-page">
      <style dangerouslySetInnerHTML={{ __html: PARTNERS_INDEX_CSS }} />
      {jsonLd({
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Partners on Wayfind",
        url: `${SITE_URL}/partners`,
        description: "How Florida businesses reach the people Wayfind sends out the door, and what a sponsorship never buys.",
      })}
      <nav className="wfp-crumb" aria-label="Breadcrumb">
        <span><a href="/">Wayfind</a> › Partners</span>
        <PartnerInquiryLink
          href={generalMailto}
          packageId="general"
          placement="breadcrumb"
          ariaLabel={`Email partner inquiries to ${PARTNER_CONTACT_EMAIL}`}
        >
          {PARTNER_CONTACT_EMAIL}
        </PartnerInquiryLink>
      </nav>

      <section className="wfp-hero">
        <div className="wfp-eyebrow">
          <span className="wfp-eyebrow-dot" aria-hidden="true" />
          <span>For Florida businesses</span>
        </div>
        <h1 className="wfp-h1">Partners on Wayfind</h1>
        <p className="wfp-hero-sub">
          This is what you are missing if your business is not on Wayfind.
        </p>
        <p className="wfp-hero-lede">
          The future of travel and discovery is AI, and it is already here. Wayfind runs on frontier AI models, with many
          kinds of agents working as one and billions of tokens of technology behind every answer. They work around the
          clock so people in Florida find the best of what is near them. Building that on your own would take a lot of
          money, know how and code.
        </p>
        <div className="wfp-stats" aria-label="Wayfind traffic">
          <div className="wfp-stat"><div className="wfp-stat-num">About 16,000</div><div className="wfp-stat-label">unique visitors in the last 90 days</div></div>
          <div className="wfp-stat"><div className="wfp-stat-num">About 3,900</div><div className="wfp-stat-label">of them from Florida</div></div>
        </div>
        <p className="wfp-hero-lede">
          Wayfind just started, and the traffic is already so strong that we held back the App Store launch to keep up.
          The App Store launch is coming this year.
        </p>
        <div className="wfp-hero-actions">
          <a href="#partner-packages" className="wfp-btn-primary">
            See the plans <span aria-hidden="true">↓</span>
          </a>
          <ShareButton url={pageShareUrl("/partners")} title="Partners on Wayfind"
            text="How Florida businesses reach the people Wayfind sends out the door."
            label="Share" tone="dark" event="page_share" meta={{ surface: "partners_index", placement: "header" }} />
        </div>
      </section>

      <section id="partner-packages" className="wfp-pkg-section" aria-labelledby="wfp-pkg-heading">
        <div className="wfp-sec-header">
          <h2 id="wfp-pkg-heading" className="wfp-sec-title">What You Get as a Wayfind Sponsored Partner</h2>
          <p className="wfp-sec-sub">If your business is not showing up on top, someone else is getting that visit.</p>
        </div>

        <div className="wfp-showcase-grid">
          <div className="wfp-feature-col">
            <div className="wfp-feature-card">
              <h3 className="wfp-feature-title">Featured Sponsored Card</h3>
              <p className="wfp-feature-desc">A clearly labeled card shown alongside Wayfind&rsquo;s picks, outside ranked lists, to people browsing near you.</p>
            </div>
            <div className="wfp-feature-card">
              <h3 className="wfp-feature-title">Unlimited Photos</h3>
              <p className="wfp-feature-desc">Your own page with as many photos as you want and your menu of services.</p>
            </div>
          </div>

          <div className="wfp-sample-wrap" role="img" aria-label="Example of a sponsored card. Sample business, not a real advertiser.">
            <span className="wfp-phone-example-tag">Example Illustration</span>
            <div className="wfp-sample-card" aria-hidden="true">
              <div className="wfp-sample-media">
                <span className="wfp-sample-chip">Sponsored</span>
                <span className="wfp-sample-chip">Paid partner</span>
              </div>
              <div className="wfp-sample-body">
                <div className="wfp-sample-title">Sunset Sailing Charter</div>
                <div className="wfp-sample-loc">Key West, Florida</div>
                <p className="wfp-sample-copy">Relaxing sunset sail with drinks and snacks included.</p>
                <div className="wfp-sample-actions">
                  <span>Call</span><span>Directions</span><span className="is-main">Book</span>
                </div>
              </div>
            </div>
            <div className="wfp-phone-caption">Sample business. Not an active sponsor or customer result.</div>
          </div>

          <div className="wfp-feature-col">
            <div className="wfp-feature-card">
              <h3 className="wfp-feature-title">Direct Booking Link</h3>
              <p className="wfp-feature-desc">One tap takes people straight to your booking page, and you see those visits in your own numbers.</p>
            </div>
            <div className="wfp-feature-card">
              <h3 className="wfp-feature-title">Seen by Visitors Planning Their Florida Trip</h3>
              <p className="wfp-feature-desc">People exploring Florida see your business while they browse near you.</p>
            </div>
          </div>
        </div>

        <h3 className="wfp-pricing-heading wfp-plans-heading">Pick a plan</h3>
        <div className="wfp-pricing-grid">
          {PARTNER_PACKAGES.map((pkg) => {
            const href = partnerPackageMailto(pkg);
            return (
              <div key={pkg.id} className={`wfp-price-card${pkg.featured ? " is-featured" : ""}`}>
                <div>
                  {pkg.promoBadge ? <span className="wfp-promo-pill">{pkg.promoBadge}</span> : null}
                  <div className="wfp-tier-name">{pkg.name}</div>
                  <div className="wfp-price-row">
                    <span className="wfp-price-amount">{pkg.priceDisplay}</span>
                    <span className="wfp-price-period">{pkg.periodDisplay}</span>
                  </div>
                  <p className="wfp-price-sub">{pkg.summary}</p>
                  <ul className="wfp-price-list">
                    {pkg.benefits.map((b, i) => (
                      <li key={i}><span className="wfp-price-check" aria-hidden="true">✓</span><span>{b}</span></li>
                    ))}
                  </ul>
                </div>
                <div>
                  <PartnerInquiryLink
                    href={href}
                    packageId={pkg.id}
                    packageName={pkg.name}
                    priceUsd={pkg.priceUsd}
                    billingPeriod={pkg.period}
                    placement="pricing_card"
                    className="wfp-price-cta"
                    ariaLabel={`${pkg.ctaLabel}, opens an email to ${PARTNER_CONTACT_EMAIL}`}
                  >
                    {pkg.ctaLabel} <span aria-hidden="true">→</span>
                  </PartnerInquiryLink>
                </div>
              </div>
            );
          })}
        </div>

        <PartnerEmailFallback email={PARTNER_CONTACT_EMAIL} placement="pricing_section" />
      </section>

      <section aria-label="How it works">
        <div className="wfp-steps-grid">
          <div className="wfp-step-card">
            <div className="wfp-step-num">01</div>
            <h3 className="wfp-step-title">Pick a plan</h3>
            <p className="wfp-step-body">Tap a plan and email us your business name, address and booking link.</p>
          </div>
          <div className="wfp-step-card">
            <div className="wfp-step-num">02</div>
            <h3 className="wfp-step-title">We build your card and page</h3>
            <p className="wfp-step-body">We set up your card and your own page with your photos and services.</p>
          </div>
          <div className="wfp-step-card">
            <div className="wfp-step-num">03</div>
            <h3 className="wfp-step-title">You go live</h3>
            <p className="wfp-step-body">People near you start seeing your business for the length of your plan.</p>
          </div>
        </div>
      </section>

      <section className="wfp-cta-banner" aria-label="Get started">
        <div style={{ maxWidth: 620 }}>
          <h2 style={{ fontSize: 22, fontWeight: 850, color: "#FFFFFF", margin: "0 0 6px", letterSpacing: "-.3px" }}>
            What do you lose by waiting?
          </h2>
          <p style={{ fontSize: 14.5, color: "#CBD5E1", lineHeight: 1.55, margin: 0 }}>
            Every day you are not on Wayfind, people nearby are choosing somewhere else. Being here only means more people see your brand.
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <PartnerInquiryLink
            href={generalMailto}
            packageId="general"
            placement="bottom_banner"
            className="wfp-btn-primary"
            ariaLabel={`Email ${PARTNER_CONTACT_EMAIL} to get started`}
          >
            Email {PARTNER_CONTACT_EMAIL} <span aria-hidden="true">→</span>
          </PartnerInquiryLink>
        </div>
      </section>

      <p style={S.disc}>
        Wayfind does not sell placement in its lists, guides or rankings. A sponsorship does not buy a place on any Wayfind list,
        guide or ranking, and it does not buy a Wayfind Score. Rankings, list order, guide picks, and the Wayfind Score are never
        paid for, and affiliate commission never changes them. Every paid card carries the label Sponsored · Paid partner and sits
        outside ranked lists. See our <a href="/editorial-policy" style={{ color: "#5EEAD4" }}>editorial policy</a> and{" "}
        <a href="/how-wayfind-ranks" style={{ color: "#5EEAD4" }}>how we rank</a>.
      </p>
    </div>
  );
}
