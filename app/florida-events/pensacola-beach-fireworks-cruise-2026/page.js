import { SITE_URL } from "../../../lib/site";
import { socialMeta } from "../../../lib/socialMeta";
import { CHRISTMAS_RESEARCH_UPDATES_2026 } from "../../../lib/christmasResearchUpdates2026";
import ShareButton from "../../components/ShareButton";

// Keep inbound links useful without publishing an unconfirmed sailing as an event.
const slug = "pensacola-beach-fireworks-cruise-2026";
const notice = CHRISTMAS_RESEARCH_UPDATES_2026[slug];
const title = "Pensacola Beach Island Light Night cruise schedule";
const description = "Frisky Mermaid lists Island Light Night for November 27, 2026. The operator has not confirmed a December 4 sailing.";
const shareUrl = SITE_URL + "/florida-events/" + slug;
const social = socialMeta({ title, description, url: shareUrl });

export const metadata = {
  title: title + " | Wayfind",
  description,
  alternates: { canonical: shareUrl },
  openGraph: { ...social.openGraph, type: "article" },
  twitter: social.twitter,
};

const link = { color: "#ffd18c", textUnderlineOffset: 3 };

export default function PensacolaCruiseNotice() {
  return <main style={{ maxWidth: 720, margin: "0 auto", padding: "40px 20px", minHeight: "70vh", color: "#e6edf3", lineHeight: 1.6 }}>
    <nav aria-label="Breadcrumb"><a style={link} href="/christmas-in-florida">Christmas in Florida</a></nav>
    <h1 style={{ fontSize: "clamp(27px, 5vw, 38px)", lineHeight: 1.18 }}>{title}</h1>
    <p>{notice.why}</p>
    <p><a style={link} href={notice.official_url}>Check Frisky Mermaid’s cruise schedule</a></p>
    <p>The free <a style={link} href="/florida-events/pensacola-beach-surfin-santa-parade-2026">Surfin’ Santa Beach Parade</a> takes place on land on Sunday, December 6, at 2 p.m. Central.</p>
    <ShareButton url={shareUrl} title={title} text={description} label="Share this schedule notice" />
  </main>;
}
