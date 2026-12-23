// app/components/EditorialTrustBlock.js — shared transparent editorial trust
// block rendered on /about, /how-wayfind-ranks, and /editorial-policy.
// Server-only presentation component (zero client JS, zero <img>, zero <main>).
const TRUST_LINKS = [
  { href: "/how-it-works", label: "How Wayfind works" },
  { href: "/how-wayfind-ranks", label: "How Wayfind ranks" },
  { href: "/editorial-policy", label: "Editorial policy" },
  { href: "/press", label: "Press & local organizers" },
  { href: "/reports", label: "Florida data reports" },
  { href: "/badge", label: "Top Rated venue badge" },
  { href: "/embed", label: "Embed Florida data" },
];

const S = {
  box: {
    marginTop: 34,
    padding: "20px 20px 18px",
    borderRadius: 16,
    background: "#131b27",
    border: "1px solid rgba(249, 115, 22, 0.34)",
  },
  kicker: {
    margin: "0 0 6px",
    fontSize: 11.5,
    fontWeight: 800,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: "#f6a36c",
  },
  heading: {
    margin: "0 0 10px",
    fontSize: 20,
    fontWeight: 800,
    lineHeight: 1.25,
    color: "#FFFFFF",
  },
  body: {
    margin: "0 0 14px",
    fontSize: 14.5,
    lineHeight: 1.6,
    color: "#C9D1D9",
  },
  links: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px 14px",
  },
  link: (active) => ({
    display: "inline-flex",
    alignItems: "center",
    minHeight: 40,
    padding: "0 13px",
    borderRadius: 999,
    border: active ? "1px solid #F97316" : "1px solid #2a3748",
    background: active ? "rgba(249, 115, 22, 0.14)" : "#0b121b",
    color: active ? "#fde2c9" : "#fde68a",
    fontSize: 13.5,
    fontWeight: 700,
    textDecoration: "none",
  }),
};

export default function EditorialTrustBlock({ current = "" } = {}) {
  return (
    <section style={S.box} aria-labelledby="wf-editorial-trust-h" data-editorial-trust-block="">
      <p style={S.kicker}>Editorial Independence</p>
      <h2 id="wf-editorial-trust-h" style={S.heading}>
        Verified by humans, rankings never for sale
      </h2>
      <p style={S.body}>
        Every Florida guide, dated event listing, and local dataset on Wayfind is reviewed by the Wayfind team under founder Gabriel Pereira. Organic list order, guide picks, and the Wayfind Score are never for sale, and any labeled sponsorship or affiliate link sits outside organic rankings. Send corrections or press inquiries to{" "}
        <a href="mailto:hello@gowayfind.com" style={{ color: "#fde68a", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 4 }}>
          hello@gowayfind.com
        </a>
        .
      </p>
      <nav style={S.links} aria-label="Wayfind editorial trust and press links">
        {TRUST_LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            style={S.link(current === item.href)}
            aria-current={current === item.href ? "page" : undefined}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </section>
  );
}
