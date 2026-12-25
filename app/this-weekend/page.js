// app/this-weekend/page.js: the "This weekend" button's page (owner
// 2026-12-18). The same selling homepage a first-time visitor arriving at
// gowayfind.com sees (app/start: this weekend's bookable picks with prices,
// Christmas tickets, insider tips, the weekly email), at an address any page
// can link to. "/" itself can't be linked for this: a tap from inside the site
// carries a same-origin Referer, so lib/homeRouting.js sends it to the app.
// Canonical "/" so search engines treat it as the homepage, not a copy.
// Locked by scripts/test-site-quick-nav.mjs.
import InsiderTipsClient from "../preview/insider-tips/InsiderTipsClient";
import NewsletterSignup from "../components/NewsletterSignup";
import { loadInsiderTips, plainAnswerFrom, quickPicks } from "../../lib/insiderTipsPreview";
import { loadSellModel } from "../../lib/insiderSellPreview";
import { VISITOR_HOME_TICKET_SURFACE } from "../../lib/christmasWeekendTile.js";
import SnowmanVisitLoader from "../components/SnowmanVisitLoader";

// Same reasoning as app/start/page.js: regenerated every ten minutes.
export const revalidate = 600;
export const dynamic = "force-static";

export const metadata = {
  title: { absolute: "Things to Do in Florida This Weekend | Wayfind" },
  description: "This weekend's best things to do in Florida with prices and ticket buttons, Christmas events worth the ticket and local insider tips.",
  alternates: { canonical: "/" },
};

export default async function ThisWeekendPage() {
  const [rows, sell] = await Promise.all([loadInsiderTips().catch(() => []), loadSellModel()]);
  const initial = plainAnswerFrom(rows, "", { reason: "first_paint" });
  const signup = <NewsletterSignup source="this-weekend" back="/this-weekend" heading="Get each weekend's picks, free" />;
  return <>
    <InsiderTipsClient initial={initial} quickPicks={quickPicks()} tipCount={rows.length} sell={sell} signup={signup} appLink="/" ticketSurface={VISITOR_HOME_TICKET_SURFACE} />
    {/* The snowman (owner 2026-12-22), same as the homepage this page mirrors. */}
    <SnowmanVisitLoader />
  </>;
}
