// /plan-my-trip — the name the owner uses for the planner ("Plan my Florida
// trip", 2026-12-16). The planner itself lives at /plan-my-day (one day or a
// trip of up to four days), so this address sends people there for good.
import { permanentRedirect } from "next/navigation";
import { SITE_URL } from "../../lib/site";

export const dynamic = "force-static";

export const metadata = {
  alternates: { canonical: SITE_URL + "/plan-my-day" },
  robots: { index: false, follow: true },
};

export default function Page() {
  permanentRedirect("/plan-my-day");
}
