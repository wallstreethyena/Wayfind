// The buzzing page reads the cache. It does not call xAI.
import { notFound } from "next/navigation";
import { grokBuzzEnabled } from "../../lib/grokBuzz.js";
import { readBuzzForPage } from "../../lib/grokBuzzRead.js";
import BuzzingNowRail from "../components/BuzzingNowRail";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";

export const dynamic = "force-dynamic";

const on = grokBuzzEnabled();
export const metadata = {
  title: "Buzzing now in Florida | Wayfind",
  description: "Florida places people are talking about on X. Nothing here is a paid ranking.",
  alternates: { canonical: "https://www.gowayfind.com/buzzing" },
  robots: { index: on, follow: on },
};

export default async function BuzzingPage() {
  if (!grokBuzzEnabled()) notFound();
  const rail = await readBuzzForPage();
  const jsonLd = rail.visible ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buzzing now in Florida",
    itemListElement: rail.items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: item.citations[0],
    })),
  } : null;
  return (
    <main style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 20px" }}>
      <h1>Buzzing now in Florida</h1>
      <p>Grok looks for Florida places people are talking about on X. Wayfind matches them to places you can visit.</p>
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /> : null}
      <ShareButton url={pageShareUrl("/buzzing")} title="Buzzing now in Florida" text="Florida places people are talking about on X." label="Share" />
      {rail.visible ? <BuzzingNowRail items={rail.items} /> : <p>
        There aren’t enough verified places for a Florida list yet. <a href="/?rail=trending">Explore Trending Now</a>
      </p>}
    </main>
  );
}
