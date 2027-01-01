import { SITE_URL } from "../../lib/site";
import { seasonalSearchMetadata } from "../components/SeasonalSearchHub";
import { pageShareUrl } from "../../lib/pageShareUrl";
import ShareButton from "../components/ShareButton";
import BoHalloweenHaunt from "../components/BoHalloweenHaunt";
import { christmasBackdropActive } from "../../lib/christmasBackdrop";
import { halloweenHauntModel, halloweenHauntProductSchema, halloweenHauntSchema } from "../../lib/halloweenHauntVault";
import { withHauntPhotos } from "../../lib/halloweenHauntPhotos";
import { halloweenToursSchema, withHalloweenTours } from "../../lib/halloweenTours";

// The haunt cut is computed at render time from the current instant
// (hauntIsLive), so a card disappears when its final night closes plus at most
// one regeneration. 600s keeps that under 15 minutes (3600 allowed a card to
// outlive its close by up to an hour). The page only reads free stored data.
export const revalidate = 600;

const seasonal = seasonalSearchMetadata("halloween-in-florida");
const title = "Florida Haunted Houses and Scream Park Tickets | Wayfind";
const description = "Book Florida haunted houses and scream parks with prices, dates, and nightly hours. Wayfind may earn a commission when you book through partner links.";

export const metadata = {
  ...seasonal,
  title,
  description,
  alternates: { canonical: SITE_URL + "/halloween-in-florida" },
  openGraph: {
    title,
    description,
    url: SITE_URL + "/halloween-in-florida",
    siteName: "Wayfind",
    images: [{ url: SITE_URL + "/api/og?t=" + encodeURIComponent("Halloween in Florida: Haunts, Food and Family Fun"), width: 1200, height: 630 }],
  },
  twitter: { ...seasonal.twitter, title, description, images: seasonal.twitter.images },
};

export default async function Page() {
  const model = await withHalloweenTours(await withHauntPhotos(halloweenHauntModel()));
  const productSchema = halloweenHauntProductSchema(model);
  // The campaign's $27 product price comes from Sir Henry's Haunted Trail.
  // Publish stock and price metadata only while that exact offer is live.
  const hasCampaignOffer = model.haunts.some((row) => row.id === "sirHenry" && row.bookable !== false
    && row.cta?.href && row.price?.amount === Number(productSchema.offers.price));
  const schema = halloweenHauntSchema(model);
  const toursSchema = halloweenToursSchema(model.tours, SITE_URL + "/halloween-in-florida");
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Halloween in Florida", item: SITE_URL + "/halloween-in-florida" },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c") }} />
      {hasCampaignOffer ? <>
        <meta property="og:type" content="product" />
        <meta property="product:price:amount" content={productSchema.offers.price} />
        <meta property="product:price:currency" content={productSchema.offers.priceCurrency} />
        <meta property="product:availability" content="in stock" />
        <meta property="product:condition" content="new" />
        <meta property="product:retailer_item_id" content={productSchema.sku} />
        <meta property="product:brand" content={productSchema.brand.name} />
        <meta property="og:price:amount" content={productSchema.offers.price} />
        <meta property="og:price:currency" content={productSchema.offers.priceCurrency} />
        <meta property="og:availability" content="instock" />
        <meta name="twitter:label1" content="Price" />
        <meta name="twitter:data1" content={"$" + productSchema.offers.price} />
        <meta name="twitter:label2" content="Availability" />
        <meta name="twitter:data2" content="In stock" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, "\\u003c") }} />
      </> : null}
      {model.haunts.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} /> : null}
      {model.tours.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(toursSchema).replace(/</g, "\\u003c") }} /> : null}
      <BoHalloweenHaunt
        model={model}
        showHolidayNow={christmasBackdropActive()}
        share={<ShareButton url={pageShareUrl("/halloween-in-florida")} title={title} text={description} tone="dark" label="Share" event="page_share" meta={{ surface: "halloween_haunts" }} />}
      />
    </>
  );
}
