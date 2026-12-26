import ReturnToWayfind from "../components/ReturnToWayfind";
import { policyPageLd } from "../../lib/brandEntity.js";

export const metadata = {
  title: "Support | Wayfind",
  description: "How to reach WAYFIND LLC about Wayfind, the public connector, privacy requests, and corrections.",
  alternates: { canonical: "https://www.gowayfind.com/support" },
};

const S = {
  page: { maxWidth: 720, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.65 },
  back: { display: "inline-block", fontSize: 13, fontWeight: 700, color: "#8b93a1", textDecoration: "none", marginBottom: 18 },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 14px", fontWeight: 800, color: "#FFFFFF" },
  p: { fontSize: 15, color: "#C9D1D9", margin: "0 0 12px" },
  a: { color: "#F0883E", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 2 },
};

const PAGE_LD = policyPageLd({
  path: "/support",
  name: "Wayfind support",
  description: metadata.description,
});

export default function SupportPage() {
  return (
    <article style={S.page} className="wf-page-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_LD) }} />
      <ReturnToWayfind style={S.back} />
      <h1 style={S.h1}>Support</h1>
      <p style={S.p}>Wayfind is operated by WAYFIND LLC. For product help, a correction, or a question about the public connector, email <a style={S.a} href="mailto:hello@gowayfind.com">hello@gowayfind.com</a>.</p>
      <p style={S.p}>For privacy requests, including access or deletion, email <a style={S.a} href="mailto:privacy@gowayfind.com">privacy@gowayfind.com</a> or read the <a style={S.a} href="/privacy">privacy page</a>.</p>
      <p style={S.p}>The public read-only connector for Claude, ChatGPT and Grok is documented at <a style={S.a} href="/connect">gowayfind.com/connect</a>. Terms are at <a style={S.a} href="/terms">/terms</a>.</p>
    </article>
  );
}
