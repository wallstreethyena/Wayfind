import ReturnToWayfind from "../components/ReturnToWayfind";
import EditorialTrustBlock from "../components/EditorialTrustBlock";
import { policyPageLd } from "../../lib/brandEntity.js";
// v5.29 — E-E-A-T foundation (SEO audit July 2026). This page is a promise;
// keep every sentence true of the actual process.
const _ogEditorial = "https://www.gowayfind.com/api/og?t=" + encodeURIComponent("Wayfind Editorial Policy");
export const metadata = {
  title: "Editorial policy | Wayfind",
  description: "How Wayfind verifies and corrects its guides. Rankings, list order, guide picks, and the Wayfind Score are never paid for, and commission never changes them.",
  alternates: { canonical: "https://www.gowayfind.com/editorial-policy" },
  openGraph: {
    title: "Editorial policy | Wayfind",
    description: "How Wayfind verifies and corrects its guides. Rankings, list order, guide picks, and the Wayfind Score are never paid for, and commission never changes them.",
    url: "https://www.gowayfind.com/editorial-policy",
    siteName: "Wayfind",
    images: [{ url: _ogEditorial, width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: "Editorial policy | Wayfind", images: [_ogEditorial] },
};

const S = {
  page: { maxWidth: 720, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.65 },
  back: { display: "inline-block", fontSize: 13, fontWeight: 700, color: "#8b93a1", textDecoration: "none", marginBottom: 18 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#CBD5E1" },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 14px", fontWeight: 800, color: "#FFFFFF" },
  h2: { fontSize: 20, fontWeight: 800, color: "#FFFFFF", margin: "26px 0 8px" },
  p: { fontSize: 15, color: "#C9D1D9", margin: "0 0 12px" },
  a: { color: "#CBD5E1", fontWeight: 700, textDecoration: "none" },
};

const PAGE_LD = policyPageLd({
  path: "/editorial-policy",
  name: "Wayfind editorial policy",
  description: metadata.description,
});

export default function Page() {
  return (
    <article style={S.page} className="wf-page-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_LD) }} />
      <ReturnToWayfind style={S.back} />
      <div style={S.kicker}>Wayfind editorial policy</div>
      <h1 style={S.h1}>How our recommendations are made — and corrected</h1>
      <h2 style={S.h2}>Research</h2>
      <p id="policy-summary" style={S.p}>Guides are researched from local sources, official venue information (websites, posted hours, park and county pages), and verified visitor data — ratings and review volumes from major review platforms. Where a page reflects first-hand experience, it says so explicitly; we do not imply personal visits that didn&apos;t happen.</p>
      <h2 style={S.h2}>Verification</h2>
      <p style={S.p}>Every guide carries an updated date, which is when its facts — hours, prices, status — were last checked against official listings. Inside the app, hours and open-now status are computed live from current venue data rather than copied from articles.</p>
      <h2 style={S.h2}>Rankings</h2>
      <p style={S.p}>List order, guide picks, and the Wayfind Score are our editorial opinion, produced by the same method everywhere in the app. Rankings, list order, guide picks, and the Wayfind Score are never paid for, and affiliate commission never changes them. Wayfind may show a clearly labeled sponsorship. The label is &ldquo;Sponsored · Paid partner.&rdquo; It can appear as a card near the business, outside ranked lists, and on its partner page. It does not sit inside a ranked list and it has no effect on a Wayfind Score. Anything we earn a commission on is a separate, clearly-labeled layer that never changes the Score. Read <a style={S.a} href="/how-wayfind-ranks">how Wayfind ranks</a>.</p>
      <h2 style={S.h2}>Affiliate links</h2>
      <p style={S.p}>Some links go to booking partners (for example Viator or hotel sites) and may earn Wayfind a commission. Affiliate potential never changes what we recommend or where it ranks, and pages with partner links say so. If something isn&apos;t worth your money, we say that too.</p>
      <h2 id="corrections" style={S.h2}>Corrections</h2>
      <p style={S.p}>Errors get fixed, not defended. Email <a style={S.a} href="mailto:hello@gowayfind.com">hello@gowayfind.com</a> with anything wrong — hours, closures, a pick that disappointed — and we&apos;ll verify and correct it promptly.</p>
      <h2 style={S.h2}>Who is responsible</h2>
      <p style={S.p}>Wayfind is operated by WAYFIND LLC, and its content is produced by the Wayfind team and reviewed under the direction of founder <b>Gabriel Pereira</b>, a Sarasota–Bradenton-area resident. More on <a style={S.a} href="/about">the about page</a>.</p>
      <EditorialTrustBlock current="/editorial-policy" />
    </article>
  );
}
