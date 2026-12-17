// /bell-estates: the private resident portal for Bell Estates Condominium
// Association (owner ask 2026-12-09). Not a Wayfind product page: it is not in
// the menu, the sitemap or the footer, it is noindex, and lib/groupPlanPrivacy
// keeps every third-party tag off it. Everything a resident sees comes from the
// be_ tables through Supabase row level security
// (supabase/migrations/20261209190000_be_resident_portal.sql).
import BellEstatesClient from "./BellEstatesClient.js";
import BellEstatesAppGate from "./BellEstatesAppGate.js";
import { BE_CSS } from "./bellEstatesCss.js";
import { styleHtml } from "../../lib/styleHtml.js";

export const metadata = {
  title: "Bell Estates Condominium Association",
  description: "Resident portal for Bell Estates Condominium Association.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function BellEstatesPage() {
  return (
    // data-wf-own-theme: this page owns its look, so the sitewide seasonal
    // backdrop (Christmas lights, snow; lib/christmasBackdrop.js SITE_GATE) stays off.
    <div className="be-root" data-wf-own-theme="bell-estates">
      <style dangerouslySetInnerHTML={styleHtml(BE_CSS)} />
      <BellEstatesAppGate>
        <BellEstatesClient />
      </BellEstatesAppGate>
    </div>
  );
}
