// app/start/page.js — the selling homepage visitors arriving at "/" see.
//
// Owner 2026-12-07 ("All 5 approved", item 3: put the insider tips homepage
// live). middleware.js rewrites a fresh arrival at "/" to this route at the
// same URL (lib/homeRouting.js); readers already inside the app keep the full
// interactive homepage (app/page.js), one tap away from here.
//
// Same page the owner reviewed at /preview/insider-tips (the client and both
// data loaders are shared), with the homepage's own title and description,
// indexable, canonical "/", and a bar into the full app.
import InsiderTipsClient from "../preview/insider-tips/InsiderTipsClient";
import NewsletterSignup from "../components/NewsletterSignup";
import { loadInsiderTips, plainAnswerFrom, quickPicks } from "../../lib/insiderTipsPreview";
import { loadSellModel } from "../../lib/insiderSellPreview";
import { VISITOR_HOME_TICKET_SURFACE } from "../../lib/christmasWeekendTile.js";
import { HOME_TITLE, HOME_DESCRIPTION } from "../../lib/homeSeo";
import SiteQuickNav from "../components/SiteQuickNav";
import { quickNavItems } from "../../lib/siteQuickNav.js";
import { siteTodayStr } from "../../lib/siteTime";
import SnowmanVisitLoader from "../components/SnowmanVisitLoader";
import HomeSeasonBackdropLoader from "../components/HomeSeasonBackdropLoader";

// Same reasoning as app/page.js: the Supabase reads behind the loaders use
// no-store fetches, which would silently make this route dynamic; it is
// regenerated every ten minutes instead of per visit.
export const revalidate = 600;
export const dynamic = "force-static";

export const metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: "/" },
};

export default async function StartPage() {
  const [rows, sell] = await Promise.all([loadInsiderTips().catch(() => []), loadSellModel()]);
  const initial = plainAnswerFrom(rows, "", { reason: "first_paint" });
  const signup = <NewsletterSignup source="home-start" back="/" heading="Get each weekend's picks, free" />;
  // The layout's quick links row draws nothing on "/", so the selling homepage
  // carries its own copy (owner 2026-12-18: holiday buttons everywhere).
  return <>
    <SiteQuickNav items={quickNavItems(siteTodayStr())} always />
    <InsiderTipsClient initial={initial} quickPicks={quickPicks()} tipCount={rows.length} sell={sell} signup={signup} appLink="/" ticketSurface={VISITOR_HOME_TICKET_SURFACE} />
    {/* The snowman (owner 2026-12-22): this is the homepage a new visitor sees at "/". */}
    <SnowmanVisitLoader />
    {/* Seasonal sky (owner 2026-12-29): New Year's fireworks through Jan 1, then
        Valentine's through Feb 14. Browser clock, loads after the page. */}
    <HomeSeasonBackdropLoader />
  </>;
}
