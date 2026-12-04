// app/components/EventFaq.js: the "Questions people ask" section on every event
// page (owner standard, 2026-12-04). Server component: the items come from
// lib/eventFaq.js buildEventFaq() and the FAQPage markup is built from exactly
// the same list, so structured data never claims an answer the reader can't see.
//
// Each question is a native <details> (collapsible with no script, keyboard
// and screen reader friendly); the first one starts open so the section reads
// as content, not a wall of closed bars. No items, no section.
import { faqJsonLd } from "../../lib/eventFaq.js";
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-faq{max-width:820px;margin:28px auto 8px;padding:18px 16px 8px;border-radius:18px;border:1px solid #263041;background:linear-gradient(180deg,rgba(249,115,22,.07),rgba(17,24,33,.96) 120px),#111821;box-sizing:border-box}
.wf-faq h2{margin:0 0 4px;font-size:20px;font-weight:850;color:#fff;line-height:1.25}
.wf-faq-sub{margin:0 0 10px;font-size:13px;color:#8B949E;line-height:1.45}
.wf-faq details{border-top:1px solid #222C3A}
.wf-faq summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:12px 2px;cursor:pointer;font-size:15.5px;font-weight:800;color:#F1F5F9;line-height:1.35;-webkit-tap-highlight-color:transparent}
.wf-faq summary::-webkit-details-marker{display:none}
.wf-faq summary::after{content:"";flex:0 0 auto;width:9px;height:9px;margin-right:4px;border-right:2px solid #FF8A3D;border-bottom:2px solid #FF8A3D;transform:rotate(45deg) translateY(-3px);transition:transform .18s ease}
.wf-faq details[open] summary::after{transform:rotate(225deg) translateY(-1px)}
.wf-faq summary:focus-visible{outline:2px solid #FF8A3D;outline-offset:2px;border-radius:8px}
.wf-faq-a{margin:0 0 14px;padding-right:18px;font-size:15px;line-height:1.6;color:#C9D1D9;overflow-wrap:anywhere}
.wf-faq-src{display:inline-block;margin:0 0 14px;font-size:12.5px;font-weight:700;color:#FF8A3D;text-decoration:none}
@media (prefers-reduced-motion:reduce){.wf-faq summary::after{transition:none}}
`;

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}

/**
 * @param {object} p
 * @param {object[]} p.items   buildEventFaq() output
 * @param {string}   p.name    event name, for the heading's accessible label
 * @param {string|null} p.pageUrl canonical page URL for the markup
 */
export default function EventFaq({ items, name, pageUrl = null }) {
  if (!Array.isArray(items) || !items.length) return null;
  const ld = faqJsonLd(items, pageUrl);
  return (
    <section id="event-faq" className="wf-faq" data-event-faq="" data-event-section="FAQ" tabIndex={-1} aria-labelledby="event-faq-title">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /> : null}
      <h2 id="event-faq-title">Questions people ask</h2>
      <p className="wf-faq-sub">Quick answers about {name}, from the official listing and Wayfind&rsquo;s own checks.</p>
      {items.map((it, i) => (
        <details key={it.q} open={i === 0} data-faq-topic={it.topic}>
          <summary>{it.q}</summary>
          <p className="wf-faq-a">{it.a}</p>
          {it.source && host(it.source) ? (
            <a className="wf-faq-src" href={it.source} target="_blank" rel="nofollow noopener noreferrer">Source: {host(it.source)}</a>
          ) : null}
        </details>
      ))}
    </section>
  );
}
