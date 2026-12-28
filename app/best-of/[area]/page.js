import { notFound } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import { fitSeoTitle } from "../../../lib/seoTitleFit.js";
import HolidayPage, { HolidayBlock, HolidayFaq, HolidayLinks, HolidaySchema } from "../../components/HolidayPage";
import ShareButton from "../../components/ShareButton";
import StayCityPicks from "../../components/StayCityPicks";
import NewsletterSignup from "../../components/NewsletterSignup";
import { BEST_OF_AREAS, BEST_OF_STAY_SURFACE, BEST_OF_SURFACE, bestOfArea, bestOfPath } from "../../../lib/bestOfAreas.js";
import { BEST_OF_COPY, bestOfHoliday } from "../../../lib/bestOfHoliday.js";
import { bestOfAreaLinks, bestOfItemListSchema, bestOfBreadcrumbSchema, bestOfFaqSchema } from "../../../lib/bestOfSeo.js";
import { landingPaths } from "../../../lib/landing";
import { regionForCity } from "../../../lib/newsletter.js";

// /best-of/<area>: the best of one Florida vacation area (owner 2026-12-26),
// built as the Christmas page with its own theme and picks
// (app/components/HolidayPage.js, lib/holidayPageStandard.js). The editors'
// picks are fixed; the "on soon" events come from the hourly event cache, so
// the page is rebuilt at most once an hour and served from the edge between.
export const revalidate = 3600;
// The photo check reads the live photo table (cache: "no-store"). Without this
// line Next refuses that read on a cached page and every hourly refresh fails,
// so the page stays frozen on its last copy (Sentry WAYFIND-29, 2026-12-26).
// Same setting as /christmas-in-florida and its topic pages.
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() { return BEST_OF_AREAS.map((a) => ({ area: a.id })); }

export function generateMetadata({ params }) {
  const area = bestOfArea(params?.area);
  if (!area) return { title: "Best of Florida | Wayfind", robots: { index: false } };
  const url = SITE_URL + bestOfPath(area.id);
  const title = fitSeoTitle([area.seoTitle, `Best of ${area.label}: Top Picks and Tickets`, `Best of ${area.label}`]);
  const image = SITE_URL + "/api/og?t=" + encodeURIComponent("The Best of " + area.label);
  return {
    title,
    description: area.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
    openGraph: { title, description: area.description, url, type: "website", siteName: "Wayfind", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description: area.description, images: [image] },
  };
}

export default async function Page({ params }) {
  const area = bestOfArea(params?.area);
  if (!area) notFound();
  const path = bestOfPath(area.id);
  const shareUrl = SITE_URL + path;
  const page = await bestOfHoliday(area);
  const byType = page.types.filter((t) => t.id !== "events").map((t) => ({ ...t, rows: page.picks.filter((row) => row.types.includes(t.id)) })).filter((t) => t.rows.length);
  const links = bestOfAreaLinks(area, { published: new Set(landingPaths()) });
  return <>
    <HolidaySchema data={[bestOfItemListSchema(area, page.picks, SITE_URL), bestOfBreadcrumbSchema(area, SITE_URL), bestOfFaqSchema(area.faq)]} />
    <HolidayPage theme="best-of" path={path} surface={BEST_OF_SURFACE} data-best-of-area={area.id}
      title={area.title} summary={area.summary}
      share={<ShareButton url={shareUrl} title={area.title} text={area.description} tone="dark" label="Share" event="page_share" meta={{ surface: BEST_OF_SURFACE, area: area.id }} />}
      picks={page.topPicks} picksFallback={area.label}
      group={{ title: "Planning with friends? Let the group pick.", sub: "Pick a few favorites, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account." }}
      browse={{ rows: page.rows, types: page.types, tabs: page.tabs, areas: page.areas, copy: BEST_OF_COPY, hashPrefixes: ["bo-"] }}
    >
      <StayCityPicks picks={page.stays} surface={BEST_OF_STAY_SURFACE} title={`Where to stay in ${area.label}`} sub="Hotels and whole homes close to the best of the area, side by side." cssLoaded />
      <HolidayBlock id="bo-why" title="Why each pick made the list">
        {byType.map((t) => <div key={t.id} data-best-of-why={t.id}>
          <h3>{t.label}</h3>
          <ul>{t.rows.map((row) => <li key={row.id}><a href={"#hp-" + row.id}>{row.name}</a>{": "}{row.why}{row.placeHref ? <>{" "}<a href={row.placeHref}>See it on Wayfind</a></> : null}</li>)}</ul>
        </div>)}
      </HolidayBlock>
      <HolidayFaq id="bo-faq" title={`${area.label}: common questions`} faq={area.faq} />
      <HolidayLinks id="bo-plan" title={`More ways to plan ${area.label}`} links={links.plan} />
      <NewsletterSignup source="best-of" region={regionForCity(area.newsletterRegion || area.landing || area.id) || null} theme="holiday" back={path} heading="Get the best of Florida every week" style={{ padding: 0, margin: "26px 0 24px", maxWidth: "none" }} />
      <HolidayLinks id="bo-areas" title="The best of more Florida vacation spots" links={links.areas} />
    </HolidayPage>
  </>;
}
