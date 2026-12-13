// The Wayfind brand entity for structured data (SEO audit, 2026-11-27;
// E-E-A-T trust graph expansion, 2026-12-10).
//
// One definition, referenced by @id: the site-wide graph in app/layout.js and
// the /about, /editorial-policy, /how-wayfind-ranks, /press, and /reports pages
// all link to it, so Google and AI answer engines read one authoritative
// Florida organization with explicit publishing principles, corrections policy,
// ranking ethics policy, press/support contacts, and named founder. Every value
// here is stated on /about, /editorial-policy, /how-wayfind-ranks, or /press.
// sameAs lists only profiles Wayfind owns. Plain module (no JSX) so node guards
// can import and execute every builder directly.
import { SITE_URL } from "./site.js";

export const ORG_ID = SITE_URL + "/#organization";
export const WEBSITE_ID = SITE_URL + "/#website";
export const FOUNDER_ID = SITE_URL + "/about#gabriel-pereira";

export const BRAND_SAME_AS = [
  "https://www.instagram.com/gowayfind.app/",
  "https://www.crunchbase.com/organization/wayfind-67f6",
  "https://www.f6s.com/wayfind-florida",
];

export const BRAND_KNOWS_ABOUT = [
  "Florida travel",
  "Florida local events",
  "Florida beaches",
  "Florida restaurants and dining",
  "Florida family activities",
  "Florida holiday events and light displays",
];

export const SITE_DESCRIPTION = "AI Local Decision Engine for Florida, founded in Sarasota and Tampa Bay. Picks the right thing to do near you. Rankings are never for sale.";

export function founderNode() {
  return {
    "@type": "Person",
    "@id": FOUNDER_ID,
    name: "Gabriel Pereira",
    url: SITE_URL + "/about",
    jobTitle: "Founder",
    worksFor: { "@id": ORG_ID },
    homeLocation: { "@type": "Place", name: "Sarasota and Bradenton, Florida" },
    knowsAbout: [
      "Florida local travel",
      "Sarasota and Tampa Bay dining and beaches",
      "Florida local events",
    ],
  };
}

export function organizationNode() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "Wayfind",
    legalName: "WAYFIND LLC",
    alternateName: ["GoWayfind", "gowayfind.com"],
    url: SITE_URL,
    email: "hello@gowayfind.com",
    logo: { "@type": "ImageObject", url: SITE_URL + "/icon-512.png", width: 512, height: 512 },
    description: "Wayfind is an AI Local Decision Engine for Florida, founded in Sarasota and Tampa Bay. It picks the right restaurants, beaches, attractions, and verified local events across Florida. Rankings are never for sale.",
    founder: { "@id": FOUNDER_ID },
    foundingLocation: { "@type": "Place", name: "Sarasota and Tampa Bay, Florida" },
    address: { "@type": "PostalAddress", addressRegion: "FL", addressCountry: "US" },
    areaServed: { "@type": "State", name: "Florida" },
    masthead: SITE_URL + "/about",
    publishingPrinciples: SITE_URL + "/editorial-policy",
    verificationFactCheckingPolicy: SITE_URL + "/editorial-policy",
    ownershipFundingInfo: SITE_URL + "/editorial-policy",
    correctionsPolicy: SITE_URL + "/editorial-policy#corrections",
    actionableFeedbackPolicy: SITE_URL + "/editorial-policy#corrections",
    ethicsPolicy: SITE_URL + "/how-wayfind-ranks",
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "press",
        email: "hello@gowayfind.com",
        url: SITE_URL + "/press",
        areaServed: "US-FL",
        availableLanguage: ["English"],
      },
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "hello@gowayfind.com",
        url: SITE_URL + "/about",
        areaServed: "US-FL",
        availableLanguage: ["English"],
      },
    ],
    knowsAbout: BRAND_KNOWS_ABOUT,
    sameAs: BRAND_SAME_AS,
  };
}

export function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "Wayfind",
    url: SITE_URL,
    inLanguage: "en-US",
    description: SITE_DESCRIPTION,
    publisher: { "@id": ORG_ID },
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: SITE_URL + "/?q={search_term_string}" }, "query-input": "required name=search_term_string" },
  };
}

export function siteGraph() {
  return { "@context": "https://schema.org", "@graph": [websiteNode(), organizationNode(), founderNode()] };
}

export const ABOUT_SPEAKABLE_SELECTORS = Object.freeze(["h1", "#about-mission", "#about-founder"]);
export const POLICY_SPEAKABLE_SELECTORS = Object.freeze(["h1", "#policy-summary"]);

export function aboutPageLd() {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": SITE_URL + "/about",
    url: SITE_URL + "/about",
    name: "About Wayfind",
    description: SITE_DESCRIPTION,
    inLanguage: "en-US",
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    mainEntity: { "@id": ORG_ID },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [...ABOUT_SPEAKABLE_SELECTORS],
    },
  };
}

export function policyPageLd({ path, name, description, speakableSelectors = POLICY_SPEAKABLE_SELECTORS }) {
  const url = SITE_URL + path;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url + "#webpage",
        url,
        name,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORG_ID },
        publisher: { "@id": ORG_ID },
        ...(Array.isArray(speakableSelectors) && speakableSelectors.length
          ? { speakable: { "@type": "SpeakableSpecification", cssSelector: [...speakableSelectors] } }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL + "/" },
          { "@type": "ListItem", position: 2, name, item: url },
        ],
      },
    ],
  };
}
