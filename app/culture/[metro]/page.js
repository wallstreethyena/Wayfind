// v4.16 — Indexable culture pages. Same editorial content the in-app culture
// cards render, served as real HTML so search engines can read it. These are
// the trust-and-authority pages in the middleman structure: they earn links
// and pass authority to the guides and the app through internal links.
import { placePath } from "../../../lib/placePaths.js";
import { notFound } from "next/navigation";
import { TOWN_PROFILES } from "../../../lib/cultureNotes";
import { CULTURE } from "../../../lib/cultureCorpus";
import { TOWN_HUBS } from "../../../lib/cultureHubs";
import ExploreBridge from "../../components/ExploreBridgeGate";
import { LANDING_CATS, LANDING_CITIES, landingPair, rankedFor, whyLine } from "../../../lib/landing";
import { fitSeoTitle } from "../../../lib/seoTitleFit.js";
import { nyeRegionCrossLinkFor } from "../../../lib/newYearsEve.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import { SITE_URL } from "../../../lib/site";
import { pageShareUrl } from "../../../lib/pageShareUrl";
import ReturnToWayfind from "../../components/ReturnToWayfind";
import ShareButton from "../../components/ShareButton";
import { viatorProductGoUrl, experienceGoUrl } from "../../../lib/affiliates";
import { commerceHref } from "../../../lib/commerce";
import { guidePickOffers } from "../../../lib/guidePickOffers";
import HubConversion from "../../components/HubConversion";
import TrackedOfferLink from "../../components/TrackedOfferLink";

// ISR refreshes the shared nearby picks and their hours.
export const revalidate = 86400;

export function generateStaticParams() {
  return Object.keys(CULTURE).map((metro) => ({ metro }));
}

// SEO recovery (2026-09-23) — low-CTR fix (/culture/miami: 323 impr / 0
// clicks, query "what is miami known for" 248/0; /culture/boston: 358/0).
// Old title led "What <City> Is Known For"; the query is phrased "What IS
// <city> known for" — front-loading that exact word order is the whole fix.
// Length-gated per metro (the longest title, "Florida Keys", would blow the
// 60-char budget with the full descriptor) so every metro stays safe.
export function generateMetadata({ params }) {
  const c = CULTURE[params.metro];
  if (!c) return { title: "Not found" };
  const url = `${SITE_URL}/culture/${params.metro}`;
  const docTitle = fitSeoTitle([
    `What Is ${c.title} Known For? Food, Sayings & Sights`,
    `What Is ${c.title} Known For? Food & Local Guide`,
    `What Is ${c.title} Known For? Local Guide`,
    `What Is ${c.title} Known For?`,
  ], { budget: 50 });
  const title = docTitle.replace(/ \| Wayfind$/, "");
  const eat0 = c.eat && c.eat[0] && c.eat[0].name;
  const see0 = c.see && c.see[0] && c.see[0].name;
  const richDesc = eat0 && see0
    ? `What ${c.title} is known for: ${eat0}, ${see0}, how locals talk, and the one etiquette rule worth knowing before you visit.`
    : null;
  const fallbackDesc = `What ${c.title} is actually known for: what to eat, local sights, how locals talk, and the etiquette worth knowing before you visit.`;
  const description = richDesc && richDesc.length <= 155 ? richDesc : fallbackDesc;
  // THE SHARE-CARD RULE: a card unique to this page, never the homepage art.
  const ogImg = `${SITE_URL}/api/og?t=${encodeURIComponent("What " + c.title + " is known for")}&loc=${encodeURIComponent(c.title)}`;
  return { title: docTitle, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "Wayfind", type: "article", images: [{ url: ogImg, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [ogImg] } };
}

const S = {
  page: { maxWidth: 1080, margin: "0 auto", padding: "0 18px 72px", background: "#050B14", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.6 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#2EC9A6" },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 8px", fontWeight: 800, color: "#FFFFFF" },
  sub: { fontSize: 16, color: "#8B949E", marginBottom: 22 },
  h2: { fontSize: 21, fontWeight: 800, color: "#FFFFFF", margin: "26px 0 10px" },
  item: { margin: "0 0 14px", padding: "18px 20px", borderRadius: 18, background: "linear-gradient(145deg,#101C2B,#0A1421)", border: "1px solid #26384B" },
  name: { fontSize: 16.5, fontWeight: 800, color: "#FFFFFF", margin: 0 },
  story: { fontSize: 15, color: "#C9D1D9", margin: "2px 0 0" },
  book: { display: "inline-block", marginTop: 6, padding: "6px 13px", borderRadius: 999, background: "#2EC9A6", color: "#0D1117", fontWeight: 800, fontSize: 13, textDecoration: "none" },
  phrase: { fontSize: 15.5, fontWeight: 800, color: "#FFFFFF" },
  meaning: { fontSize: 15, color: "#C9D1D9" },
  disclosure: { fontSize: 12, color: "#8B949E", margin: "22px 0 0", padding: "10px 14px", background: "#161B22", borderRadius: 10 },
  footerLink: { color: "#2EC9A6", textDecoration: "none", fontWeight: 700 },
};

export default async function CulturePage({ params }) {
  const c = CULTURE[params.metro];
  // v5.75 (crash fix): the old not-found branch referenced c.title while c was
  // undefined — a guaranteed TypeError → HTTP 500 on any unknown metro slug (bad
  // for users and for how Google reads these URLs). Return a real 404.
  if (!c) notFound();
  // Culture metro slugs line up with landing city slugs (tampa, sarasota,
  // orlando, ...). rankedFor reuses the SAME 30-day cached rows as /go/[city],
  // so the bridge adds no new metered Places spend beyond first render.
  const bridgeCity = LANDING_CITIES[params.metro] || null;
  const cityHubs = Object.keys(LANDING_CATS)
    .filter((cat) => landingPair(cat, params.metro))
    .map((cat) => ({ href: `/${cat}/${params.metro}`, label: `${LANDING_CATS[cat].label} in ${c.title}` }));
  const nyeRegionLink = nyeRegionCrossLinkFor(params.metro, siteTodayStr());
  let bridgePicks = [];
  if (bridgeCity) {
    try {
      const ranked = await rankedFor("things-to-do", params.metro, { withPhotos: true });
      bridgePicks = (Array.isArray(ranked) ? ranked : []).slice(0, 3).map((p) => ({
        id: p.id, name: p.name, rating: p.rating, reviews: p.reviews,
        distMi: p.distMi, openNow: p.openNow, photoRef: p.photoRef || null,
        reason: whyLine(p, "spot"),
      }));
    } catch (e) { bridgePicks = []; }
  }
  return (
    <main style={S.page} className="wf-page-canvas">
      {/* v5.75: the Article + Breadcrumb JSON-LD used to sit ONLY in the
          not-found branch (which crashed), so the REAL culture pages shipped
          with no structured data. Moved here, onto the actual page Google reads. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: "What " + c.title + " Is Known For", description: "What to eat in " + c.title + ", must-do experiences, and how locals talk.", author: { "@type": "Organization", name: "Wayfind" }, publisher: { "@type": "Organization", name: "WAYFIND LLC", logo: { "@type": "ImageObject", url: SITE_URL + "/icon-512.png" } }, mainEntityOfPage: SITE_URL + "/culture/" + params.metro }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL }, { "@type": "ListItem", position: 2, name: c.title, item: SITE_URL + "/culture/" + params.metro }] }) }} />
      <article id="local-edit" style={{ maxWidth: 860, margin: "0 auto", paddingTop: 24 }}>
      <ReturnToWayfind style={{ ...S.footerLink, display: "inline-flex", alignItems: "center", minHeight: 44 }} />
      <h1 style={S.h1}>What is {c.title} known for?</h1>
      <ExploreBridge city={bridgeCity} picks={bridgePicks} entryPage={"/culture/" + params.metro} pageType="culture" />
      <h2 style={S.h2}>Eat like a local</h2>
      {c.eat.map((x, i) => (<div key={i} style={S.item}><p style={S.name}>{x.name}</p><p style={S.story}>{x.story}</p></div>))}
      <h2 style={S.h2}>Don&apos;t leave without</h2>
      {c.do.map((x, i) => {
        // A city match says nothing about what the product includes. Only a
        // reviewed destination gets a direct product link. Search stays search.
        const offer = x.viatorPick && guidePickOffers(x.viatorPick.guideSlug, { id: x.viatorPick.pickId })
          ?.offers.find((pick) => pick.role === "primary" && pick.provider === "viator");
        const url = offer
          ? commerceHref({ provider: offer.provider, offerId: offer.offerId, surface: "culture", contentId: params.metro, page: "culture-" + params.metro })
          : (x.viatorUrl ? viatorProductGoUrl(x.viatorUrl, c.title, "culture", "culture")
            : experienceGoUrl(x.query, c.title, "culture", null, { surface: "culture" }));
        return (
          <div key={x.name} style={S.item}>
            <p style={S.name}>{x.name}</p>
            <p style={S.story}>{x.story}</p>
            {x.info ? <a href={x.info.href} style={S.book}>{x.info.label} ↗</a> : url ? (
              <TrackedOfferLink
                href={url}
                label={x.viatorLabel || `Search Viator for ${x.query} ↗`}
                surface="culture"
                slugKey="culture_slug"
                slug={params.metro}
                city={c.title}
                category="tours"
                provider="viator"
                offerId={offer?.offerId || (x.viatorUrl ? "product:" + x.name : "search:" + x.query)}
                variant="culture_item_v1"
                position={i + 1}
                style={S.book}
              />
            ) : null}
          </div>
        );
      })}
      <h2 style={S.h2}>Worth your eyes</h2>
      {c.see.map((x, i) => (<div key={i} style={S.item}><p style={S.name}>{x.placeId ? <a href={placePath(x.placeId)} style={{ color: "inherit", textDecoration: "none" }}>{x.name}</a> : x.name}</p><p style={S.story}>{x.story}</p></div>))}
      <h2 style={S.h2}>Talk like a local</h2>
      {c.say.map((x, i) => (<p key={i} style={S.item}><span style={S.phrase}>{x.phrase}</span><span style={S.meaning}> — {x.meaning}</span></p>))}
      <h2 style={S.h2}>Good to know</h2>
      <p style={S.story}>{c.know}</p>
      {(() => {
        // v4.82 — town profiles as crawlable HTML. Zero-API-cost editorial
        // content per town; the metro's namesake city is excluded from its
        // own page (anchor: true) since the page above already covers it.
        const towns = Object.entries(TOWN_PROFILES).filter(([, t]) => t.metro === params.metro && !t.anchor);
        if (!towns.length) return null;
        const CATS = [["food", "Food"], ["night", "Night out"], ["todo", "Things to do"], ["beach", "Beaches & outdoors"], ["stays", "Stays"], ["shop", "Shopping"]];
        return (
          <>
            <h2 style={S.h2}>The towns around {c.title}</h2>
            <p style={S.story}>Honest, local profiles of the towns nearby — what each one actually is, and the one thing worth knowing.</p>
            {towns.map(([k, t]) => TOWN_HUBS[k] ? (
              /* v5.30 — towns with a dedicated /florida hub get a short card
                 here; the full profile lives on its own indexable page. */
              <div key={k} style={{ margin: "14px 0 0", padding: "13px 16px", background: "#161B22", borderRadius: 12 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: "#FFFFFF", margin: 0 }}><a href={"/florida/" + TOWN_HUBS[k]} style={{ color: "#FFFFFF", textDecoration: "none" }}>{t.title}</a></h3>
                <p style={{ fontSize: 13.5, color: "#8B949E", margin: "2px 0 6px" }}>{t.tag}</p>
                <p style={{ fontSize: 14, color: "#E6EDF3", margin: "0 0 8px" }}><b style={{ color: "#F2C14E" }}>⭐ The one thing:</b> {t.one}</p>
                <a href={"/florida/" + TOWN_HUBS[k]} style={{ fontSize: 13, fontWeight: 800, color: "#CBD5E1", textDecoration: "none" }}>Full {t.title} guide ›</a>
              </div>
            ) : (
              <div key={k} style={{ margin: "18px 0 0", padding: "14px 16px", background: "#161B22", borderRadius: 12 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: "#FFFFFF", margin: 0 }}>{t.title}</h3>
                <p style={{ fontSize: 13.5, color: "#8B949E", margin: "2px 0 8px" }}>{t.tag}</p>
                <p style={{ fontSize: 14, color: "#E6EDF3", margin: "0 0 10px" }}><b style={{ color: "#F2C14E" }}>⭐ The one thing:</b> {t.one}</p>
                {CATS.map(([ck, cl]) => t[ck] && t[ck].line ? (
                  <p key={ck} style={{ fontSize: 13.5, color: "#C9D1D9", margin: "0 0 7px" }}>
                    <b style={{ color: "#FFFFFF" }}>{cl}:</b> {t[ck].line}
                    {Array.isArray(t[ck].items) && t[ck].items.length ? <span style={{ color: "#8B949E" }}> Don&apos;t miss: {t[ck].items.map((x, xi) => (
                      <span key={xi}>{xi ? " · " : null}{x.placeId ? <a href={placePath(x.placeId)} style={{ color: "#CBD5E1", fontWeight: 700, textDecoration: "none" }}>{x.name}</a> : x.name}</span>
                    ))}.</span> : null}
                  </p>
                ) : null)}
              </div>
            ))}
          </>
        );
      })()}
      {/* The page's one primary CTA. Every /culture/[metro] page measured 81-100%
          dead sessions with ~0 engagement events before this block: the page
          ended in prose and internal links, with no single clear next step.
          The href is our own /api/viator/go, never a partner domain. */}
      <HubConversion
        surface="culture"
        slugKey="culture_slug"
        slug={params.metro}
        city={c.title}
        category="tours"
        cta={{
          label: `See tours & tickets in ${c.title}`,
          href: experienceGoUrl("things to do", c.title, "culture", null, { surface: "culture_hub", contentId: params.metro }),
          provider: "viator",
          offerId: "culture:" + params.metro,
          monetized: true,
          variant: "hub_tours_v1",
          position: 1,
        }}
        /* Only 3 of 7 culture metros have a /things-to-do/<metro> landing page
           (orlando, tampa, sarasota). miami, keys, boston and hawaii do not, and
           /culture/keys is one of the pages this work exists to fix — linking
           there unconditionally would have replaced a dead end with a 404. */
        next={LANDING_CITIES[params.metro]
          ? { label: `Browse every ${c.title} pick in Wayfind`, href: "/things-to-do/" + params.metro }
          : { label: "Open Wayfind for live picks nearby", href: "/" }}
      />
      {(cityHubs.length > 0 || nyeRegionLink) ? (
        <p style={{ fontSize: 14, color: "#C9D1D9", marginTop: 22 }} data-culture-hub-links="">
          Explore {c.title}:{" "}
          {cityHubs.map((l, i) => (
            <span key={l.href}>
              <a href={l.href} style={S.footerLink}>{l.label}</a>
              {i < cityHubs.length - 1 || nyeRegionLink ? " · " : ""}
            </span>
          ))}
          {nyeRegionLink ? <a href={nyeRegionLink.href} style={S.footerLink} data-culture-nye-region={nyeRegionLink.id}>{nyeRegionLink.label}</a> : null}
        </p>
      ) : null}
      <p style={{ fontSize: 14, color: "#C9D1D9", marginTop: 22 }}>
        More cities: {Object.keys(CULTURE).filter((k) => k !== params.metro).map((k, i, arr) => (<span key={k}><a href={"/culture/" + k} style={S.footerLink}>{CULTURE[k].title}</a>{i < arr.length - 1 ? " · " : ""}</span>))}
      </p>
      <p style={{ fontSize: 15, color: "#C9D1D9", marginTop: 26 }}>
        Visiting {c.title}? <a href="/" style={S.footerLink}>Wayfind</a> ranks every restaurant, attraction, and hotel near you with live hours and honest scores{params.metro === "orlando" ? <>, and our <a href="/guides/things-to-do-orlando-not-theme-parks" style={S.footerLink}>non-theme-park Orlando guide</a> covers the days between parks</> : null}.
      </p>
      <ShareButton
          url={pageShareUrl("/culture/" + params.metro)}
          title={`What ${c.title} is known for`}
          text={`What ${c.title} is known for: the food locals defend and what is worth crossing town for. On Wayfind.`}
          tone="dark"
          event="page_share"
          meta={{ surface: "culture", metro: params.metro, placement: "article" }}
        />
      </article>
    </main>
  );
}
