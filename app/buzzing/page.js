// The buzzing page reads the cache. It does not call xAI.
import { notFound } from "next/navigation";
import { grokBuzzEnabled } from "../../lib/grokBuzz.js";
import { readBuzzForPage } from "../../lib/grokBuzzRead.js";
import BuzzingNowRail from "../components/BuzzingNowRail";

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
    <main>
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /> : null}
      <BuzzingNowRail items={rail.items} />
    </main>
  );
}
