// app/badge/[id]/page.js — where a business gets its free "Top rated on
// Wayfind" badge code. Reached from the "Own this place?" link at the foot of
// an eligible /places/{id} page (lib/placePage.js).
//
// noindex: this is a tool page for owners, not content for searchers, so it
// stays out of the sitemap and out of search results. The badge itself is what
// earns the link (lib/topRatedBadge.js).
//
// Eligibility (merit score + indexable place page) is checked before any code
// is handed out, and again by the image route. Never spends Google: loadPlaceNoSpend reads our own
// tables and the existing details cache only.
import { placeIdForSegment, placePath } from "../../../lib/placePaths.js";
import { notFound } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import { loadPlaceNoSpend, isIndexable } from "../../../lib/placeData";
import { badgeEligible, badgeEmbedHtml, validBadgeId } from "../../../lib/topRatedBadge";
import { EMBED_HUB_PATH } from "../../../lib/trustEmbed";
import { buildVenueEditorialKit } from "../../../lib/venueOutreachKit";
import BadgeCopyBox from "../../components/BadgeCopyBox";
import BadgeOutreachKit from "../../components/BadgeOutreachKit";

export const revalidate = 86400;

const S = {
  wrap: { maxWidth: 680, margin: "0 auto", padding: "28px 18px 68px", color: "#F1F5F9", fontFamily: "var(--wf-sans), system-ui, sans-serif", lineHeight: 1.6 },
  crumbRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 16px", marginBottom: 16 },
  crumbLink: { display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 13, fontWeight: 700, color: "#9aa6b3", textDecoration: "none" },
  eyebrow: { margin: "0 0 8px", fontSize: 11.5, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "#f6a36c" },
  h1: { fontSize: "clamp(26px, 5vw, 34px)", fontWeight: 850, lineHeight: 1.16, letterSpacing: "-0.02em", margin: "0 0 12px", color: "#FFFFFF" },
  p: { fontSize: 15, color: "#CBD5E1", lineHeight: 1.62, margin: "0 0 14px" },
  verifyCard: { background: "#0b121b", border: "1px solid #26313b", borderRadius: 14, padding: "14px 16px", margin: "16px 0 22px" },
  verifyTitle: { margin: "0 0 4px", fontSize: 13, fontWeight: 800, color: "#86EFAC", letterSpacing: "0.04em", textTransform: "uppercase" },
  verifyText: { margin: 0, fontSize: 13.5, color: "#CBD5E1", lineHeight: 1.55, overflowWrap: "anywhere" },
  hh: { fontSize: 12.5, fontWeight: 800, color: "#9aa6b3", textTransform: "uppercase", letterSpacing: "0.08em", margin: "26px 0 10px" },
  ol: { fontSize: 14.5, color: "#E2E8F0", lineHeight: 1.7, margin: "0 0 20px", paddingLeft: 20 },
  platformGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, margin: "10px 0 22px" },
  platformCard: { background: "#0b121b", border: "1px solid #26313b", borderRadius: 12, padding: "12px 14px" },
  platformName: { margin: "0 0 4px", fontSize: 13.5, fontWeight: 800, color: "#FFFFFF" },
  platformDesc: { margin: 0, fontSize: 13, color: "#9aa6b3", lineHeight: 1.48 },
  link: { color: "#fde68a", fontWeight: 700, textDecoration: "underline", textDecorationColor: "rgba(253, 230, 138, 0.45)", textUnderlineOffset: 4 },
  linksRow: { display: "flex", flexWrap: "wrap", gap: "8px 18px", marginTop: 18 },
  tapLink: { display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 14, fontWeight: 700, color: "#fde68a", textDecoration: "underline", textDecorationColor: "rgba(253, 230, 138, 0.45)", textUnderlineOffset: 4 },
  small: { fontSize: 13, color: "#9aa6b3", lineHeight: 1.6, marginTop: 22 },
};

const PLATFORMS = [
  { name: "WordPress", desc: "Add a Custom HTML block in your footer, sidebar, or About page and paste the code." },
  { name: "Squarespace", desc: "Insert a Code block (HTML mode) where you want the badge to appear and paste." },
  { name: "Wix & Webflow", desc: "Add an Embed HTML element, paste the snippet, and save." },
  { name: "Shopify", desc: "Paste inside a Custom Liquid section in your theme editor with zero scripts required." },
];

async function load(rawId) {
  const id = placeIdForSegment(rawId);
  if (!validBadgeId(id)) return null;
  try {
    const place = await loadPlaceNoSpend(id);
    return place ? { id, place } : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const loaded = await load(id);
  const p = loaded && loaded.place;
  const title = p && p.name ? `Get the Top Rated badge for ${p.name} | Wayfind` : "Top Rated badge | Wayfind";
  return { title, robots: { index: false, follow: true } };
}

export default async function Page({ params }) {
  const { id: rawId } = await params;
  const loaded = await load(rawId);
  const p = loaded && loaded.place;
  if (!p || !p.name) notFound();
  const id = loaded.id;
  const placeHref = placePath(id);
  const canonicalPlaceUrl = `${SITE_URL}${placeHref}`;
  const eligible = badgeEligible({ indexable: isIndexable(p), rating: p.rating, reviews: p.reviews });

  if (!eligible) {
    return (
      <div style={S.wrap}>
        <div style={S.crumbRow}>
          <a href={placeHref} style={S.crumbLink}>‹ {p.name}</a>
          <a href="/badge" style={S.crumbLink}>Check another venue</a>
        </div>
        <p style={S.eyebrow}>Top Rated on Wayfind badge</p>
        <h1 style={S.h1}>The Top Rated badge isn&apos;t available for {p.name} yet</h1>
        <p style={S.p}>The badge goes strictly to indexable Florida venues whose merit based Wayfind Score clears the top tier on verified visitor reviews. Scores update as new reviews arrive, and no business can pay to qualify.</p>
        <div style={S.linksRow}>
          <a href={placeHref} style={S.tapLink}>See {p.name} on Wayfind ›</a>
          <a href="/badge" style={S.tapLink}>Check another Florida venue</a>
          <a href="/how-wayfind-ranks" style={S.tapLink}>How Wayfind ranks</a>
        </div>
      </div>
    );
  }

  const alt = `Wayfind badge for ${p.name}`;
  const editorialKit = buildVenueEditorialKit({
    siteUrl: SITE_URL,
    id,
    name: p.name,
    city: p.city || "",
  });
  const styles = [
    { theme: "dark", title: "Dark style (for dark websites)" },
    { theme: "light", title: "Light style (for white or light websites)" },
  ];
  return (
    <div style={S.wrap}>
      <div style={S.crumbRow}>
        <a href={placeHref} style={S.crumbLink}>‹ {p.name}</a>
        <a href="/badge" style={S.crumbLink}>Find another venue badge</a>
      </div>
      <p style={S.eyebrow}>Verified Top Rated Venue Badge</p>
      <h1 style={S.h1}>{p.name} is top rated on Wayfind</h1>
      <p style={S.p}>Show visitors you earned a top Wayfind ranking with a free, lightweight HTML badge on your website. Zero JavaScript runs on your site, and the badge links straight to your verified Wayfind page.</p>

      <div style={S.verifyCard}>
        <p style={S.verifyTitle}>Merit verified &middot; Zero JavaScript</p>
        <p style={S.verifyText}>
          Destination page:{" "}
          <a href={placeHref} style={S.link}>{canonicalPlaceUrl}</a>
        </p>
      </div>

      <div style={S.hh}>How to add it in 3 steps</div>
      <ol style={S.ol}>
        <li>Pick the dark or light badge that fits your website background.</li>
        <li>Tap <strong>Copy code</strong> below.</li>
        <li>Paste the HTML snippet into your footer, About page, or press section.</li>
      </ol>

      {styles.map((s) => (
        <BadgeCopyBox
          key={s.theme}
          title={s.title}
          theme={s.theme}
          imgSrc={`/api/badge/${encodeURIComponent(id)}?theme=${s.theme}`}
          alt={alt}
          code={badgeEmbedHtml({ siteUrl: SITE_URL, id, name: p.name, theme: s.theme })}
        />
      ))}

      <BadgeOutreachKit
        venueName={p.name}
        htmlMention={editorialKit.htmlMention}
        plainMention={editorialKit.plainMention}
        outreachBody={editorialKit.outreachBody}
        mailtoHref={editorialKit.mailtoHref}
        gmailHref={editorialKit.gmailHref}
      />

      <div style={S.hh}>Quick paste guide by website builder</div>
      <div style={S.platformGrid}>
        {PLATFORMS.map((pl) => (
          <div key={pl.name} style={S.platformCard}>
            <p style={S.platformName}>{pl.name}</p>
            <p style={S.platformDesc}>{pl.desc}</p>
          </div>
        ))}
      </div>

      <p style={S.small}>Free, no sign up. Adding the badge is optional and does not affect your listing or Wayfind Score. The hosted SVG rechecks merit eligibility automatically and displays &quot;Badge unavailable&quot; if eligibility cannot be confirmed. Wayfind ranks places on real reviews, and nobody can pay to be listed or to rank higher.</p>
      <div style={S.linksRow}>
        <a href="/badge" style={S.tapLink}>Check another venue</a>
        <a href={EMBED_HUB_PATH} style={S.tapLink}>Florida data &amp; event embeds</a>
        <a href="/how-wayfind-ranks" style={S.tapLink}>How Wayfind ranks</a>
        <a href="/editorial-policy" style={S.tapLink}>Editorial policy</a>
        <a href="/press" style={S.tapLink}>Press &amp; organizers</a>
      </div>
    </div>
  );
}
