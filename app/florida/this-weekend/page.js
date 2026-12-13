// app/florida/this-weekend/page.js — gowayfind.com/florida/this-weekend, the
// one permanent "This Weekend in Florida" page (owner, 2026-12-04). Same
// address every week; the weekend it shows, the picks, the free list and the
// FAQ are rebuilt from verified wf_events rows (lib/floridaWeekend.js rules,
// lib/floridaWeekendServer.js data). The Thursday cron
// (/api/cron/florida-weekend) rebuilds it the morning the lineup is final.
//
// NO PARTNER URL IN THIS FILE. Ticket buttons come from
// eventDetailTicketAction() through regionEventPicks (approved partners only,
// our own /api/*/go routes), hotel buttons from EventStayCards (verified
// properties only, /api/hotels/go).
//
// Rendered per request from a cached model (15 minutes, tag florida-weekend),
// so a deploy can never bake an empty weekend into a static file.
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import CommerceClickBeacon from "../../components/CommerceClickBeacon";
import GuidePhoto from "../../components/GuidePhoto";
import PhotoCreditLink from "../../components/PhotoCreditLink";
import SoldOutStamp, { SOLD_OUT_STAMP_CSS } from "../../components/SoldOutStamp";
import EventStayCards from "../../components/EventStayCards";
import NewsletterSignup from "../../components/NewsletterSignup";
import ShareButton from "../../components/ShareButton";
import PlanWithFriends from "../../components/PlanWithFriends";
import { WF_PLACE_CARD_CSS } from "../../components/css";
import { styleHtml } from "../../../lib/styleHtml.js";
import { SITE_URL } from "../../../lib/site";
import { pageShareUrl } from "../../../lib/pageShareUrl.js";
import { siteTodayStr } from "../../../lib/siteTime";
import { floridaWeekendData } from "../../../lib/floridaWeekendServer.js";
import {
  FLORIDA_WEEKEND_PATH, FLORIDA_WEEKEND_SURFACE, floridaWeekendDescription, floridaWeekendFaq,
  floridaWeekendJsonLd, floridaWeekendTitle, longDay, shortDay,
} from "../../../lib/floridaWeekend.js";
import { nyeRegionCrossLinkFor } from "../../../lib/newYearsEve.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readModel() {
  try { return await floridaWeekendData(new Date()); } catch (e) {
    console.error("[florida-weekend] weekend read failed", e && e.message);
    return null;
  }
}

export async function generateMetadata() {
  const model = await readModel();
  const title = `${floridaWeekendTitle(model)} | Wayfind`;
  const description = floridaWeekendDescription(model);
  const url = `${SITE_URL}${FLORIDA_WEEKEND_PATH}`;
  const og = `${SITE_URL}/api/og?t=${encodeURIComponent("This Weekend in Florida")}&loc=${encodeURIComponent(model?.rangeLabel ? model.rangeLabel + ", " + model.year : "Florida")}`;
  return {
    metadataBase: new URL(SITE_URL),
    title, description,
    alternates: { canonical: FLORIDA_WEEKEND_PATH },
    openGraph: { title, description, url, type: "website", images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
    robots: { index: true, follow: true },
  };
}

const CSS = `
.fw{position:relative;color:#F3EDE8;font-family:var(--wf-sans,system-ui,-apple-system,sans-serif);min-height:100dvh}
.fw-wrap{max-width:760px;margin:0 auto;padding:18px 16px 56px;box-sizing:border-box}
.fw-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}
.fw-logo{height:26px;width:auto;display:block}
.fw-kicker{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#FFB070;margin:0 0 6px}
.fw h1{font-size:30px;line-height:1.1;font-weight:900;margin:0 0 6px;color:#fff;letter-spacing:-.01em}
.fw-dates{font-size:17px;font-weight:800;color:#FFD9AE;margin:0 0 10px}
.fw-intro{font-size:15.5px;line-height:1.55;color:#E8DCD5;margin:0 0 12px}
.fw-updated{font-size:12.5px;color:#C9B8B0;margin:0 0 14px}
.fw-jump{display:flex;gap:8px;overflow-x:auto;padding:2px 0 8px;margin:0 0 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.fw-jump::-webkit-scrollbar{display:none}
.fw-jump a{flex:0 0 auto;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(232,180,138,.55);background:rgba(30,6,12,.62);color:#FFE9DC;font-size:13.5px;font-weight:700;text-decoration:none;white-space:nowrap}
.fw-city{margin:30px 0 8px;scroll-margin-top:calc(var(--wf-fixed-top,0px) + 12px)}
.fw-city h2{font-size:22px;line-height:1.2;font-weight:900;color:#fff;margin:0 0 2px}
.fw-city-sub{font-size:13.5px;color:#D8C7BE;margin:0 0 12px}
.fw-rail{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 2px 10px;margin:0 -2px;list-style:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
.fw-card{flex:0 0 min(300px,84%);scroll-snap-align:start;display:flex;flex-direction:column;min-width:0;background:linear-gradient(180deg,rgba(38,8,15,.94),rgba(22,5,10,.96));border:1px solid rgba(232,180,138,.6);border-radius:16px;overflow:hidden;box-shadow:0 10px 24px rgba(20,2,6,.45)}
.fw-photo{position:relative;width:100%;aspect-ratio:16/10;background:#2A0710;overflow:hidden}
.fw-photo img{display:block;width:100%;height:100%;object-fit:cover}
.fw-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#E8B48A;font-size:12px}
.fw-body{display:flex;flex-direction:column;gap:6px;flex:1;padding:12px 14px 14px;min-width:0}
.fw-credit{margin:0;font:var(--wf-photo-credit-font);color:#BFAEA6;overflow-wrap:anywhere}
.fw-credit a{color:inherit}
.fw-label{align-self:flex-start;padding:2px 9px;border-radius:999px;background:#FFD24A;color:#3A0508;font-size:11px;font-weight:800;letter-spacing:.02em}
.fw-name{font-size:17px;line-height:1.25;font-weight:800;margin:0;color:#fff;overflow-wrap:anywhere}
.fw-name a{color:inherit;text-decoration:none}
.fw-meta{font-size:13.5px;line-height:1.45;color:#E8DCD5;margin:0}
.fw-meta strong{color:#FFD9AE}
.fw-hook{font-size:13.5px;line-height:1.45;color:#D8C7BE;margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.fw-actions{margin-top:auto;padding-top:8px;display:grid;gap:8px}
.fw-buy{display:flex;align-items:center;justify-content:center;min-height:48px;padding:6px 10px;border-radius:12px;background:linear-gradient(180deg,#FFE9B8,#F5C451);border:2px solid #E8B48A;color:#3A0508;font-size:15.5px;font-weight:800;text-decoration:none;text-align:center;box-shadow:0 4px 14px rgba(245,196,81,.28)}
.fw-more{display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:12px;border:1px solid rgba(232,180,138,.5);color:#FFE9DC;font-size:14px;font-weight:700;text-decoration:none}
.fw-link{display:inline-flex;align-items:center;min-height:44px;color:#FFD9AE;font-weight:800;font-size:14.5px;text-decoration:underline;text-underline-offset:3px}
.fw-stays{margin:14px 0 0}
.fw-section{margin:38px 0 10px}
.fw-section h2{font-size:22px;font-weight:900;color:#fff;margin:0 0 6px}
.fw-section p.fw-lead{font-size:14px;color:#D8C7BE;margin:0 0 10px;line-height:1.5}
.fw-free{list-style:none;margin:0;padding:0;border-top:1px solid rgba(232,180,138,.3)}
.fw-free li{padding:12px 2px;border-bottom:1px solid rgba(232,180,138,.3)}
.fw-free a{color:#fff;font-weight:800;font-size:15.5px;text-decoration:none;display:inline-flex;min-height:28px;align-items:center}
.fw-free span{display:block;font-size:13px;color:#D8C7BE;margin-top:2px}
.fw-faq details{border-bottom:1px solid rgba(232,180,138,.3);padding:4px 0}
.fw-faq summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:800;font-size:15.5px;color:#fff;list-style:none}
.fw-faq summary::-webkit-details-marker{display:none}
.fw-faq summary::after{content:"+";margin-left:auto;padding-left:12px;color:#FFD9AE;font-size:20px}
.fw-faq details[open] summary::after{content:"\\2212"}
.fw-faq p{margin:0 0 12px;font-size:14.5px;line-height:1.55;color:#E8DCD5}
.fw-keep{display:grid;gap:10px;margin-top:10px}
.fw-empty{padding:28px 16px;border:1px solid rgba(232,180,138,.45);border-radius:16px;background:rgba(30,6,12,.7);text-align:center;margin:18px 0}
.fw a:focus-visible,.fw summary:focus-visible{outline:2px solid #FFD9AE;outline-offset:2px}
@media (min-width:720px){.fw h1{font-size:38px}.fw-card{flex-basis:280px}}
${SOLD_OUT_STAMP_CSS}
`;

function PickCard({ pick, index }) {
  const when = [shortDay(pick.day), pick.hours].filter(Boolean).join(" · ");
  const where = [pick.venue, pick.city].filter(Boolean).join(", ");
  const soldOut = pick.noSale === "sold_out";
  return (
    <li className="fw-card" data-fw-pick={pick.slug}>
      <div className="fw-photo">
        <GuidePhoto src={pick.photo.src} alt={pick.photo.alt || pick.name} width={600} height={375} loading={index < 2 ? "eager" : "lazy"} fallbackClassName="fw-ph" fallbackText={pick.name} />
        {soldOut ? <SoldOutStamp id={`fw-soldout-${pick.slug}`} /> : null}
      </div>
      <div className="fw-body">
        <span className="fw-label">{pick.label}</span>
        <h3 className="fw-name"><Link href={pick.detailsHref}>{pick.name}</Link></h3>
        {pick.photo.credit ? (
          <p className="fw-credit" data-fw-photo-credit="">
            {pick.photo.creditHref
              ? <PhotoCreditLink href={pick.photo.creditHref} rel="nofollow">Photo: {pick.photo.credit}</PhotoCreditLink>
              : <>Photo: {pick.photo.credit}</>}
          </p>
        ) : null}
        {when ? <p className="fw-meta"><strong>{when}</strong></p> : null}
        {where ? <p className="fw-meta">{where}</p> : null}
        {pick.costSummary ? <p className="fw-meta">{pick.costSummary}</p> : null}
        {pick.hook ? <p className="fw-hook">{pick.hook}</p> : null}
        <div className="fw-actions">
          {!soldOut && pick.ticket ? (
            <a className="fw-buy" href={pick.ticket.href} target="_blank" rel="sponsored nofollow noopener" data-wf-florida-weekend-ticket="" aria-label={`Get tickets for ${pick.name}`}>
              🎟️ {pick.ticket.partnerLabel || pick.ticket.label}
            </a>
          ) : null}
          <Link className="fw-more" href={pick.detailsHref} aria-label={`${pick.name}: dates, hours and parking`}>
            {soldOut ? "Sold out: see details" : "Dates, hours and parking"}
          </Link>
        </div>
      </div>
    </li>
  );
}

export default async function FloridaThisWeekendPage() {
  noStore();
  const model = await readModel();
  const today = siteTodayStr();
  const faq = model ? floridaWeekendFaq(model) : [];
  const updatedDay = model ? siteTodayStr(new Date(model.builtAt)) : today;
  const ld = model ? floridaWeekendJsonLd(model, { siteUrl: SITE_URL, faq, modified: model.builtAt }) : [];
  const title = floridaWeekendTitle(model);
  // Seasonal hubs, by calendar day (no year baked in).
  const md = today.slice(5);
  const showChristmas = md >= "11-01" && md <= "12-25";
  const showNewYear = (md >= "11-15" && md <= "12-31") || md === "01-01";
  return (
    <main className="fw wf-page-canvas" data-florida-weekend="">
      <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS + CSS)} />
      <CommerceClickBeacon surface={FLORIDA_WEEKEND_SURFACE} />
      {ld.map((block, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(block).replace(/</g, "\\u003c") }} />)}
      <div className="fw-wrap">
        <div className="fw-top">
          <Link href="/" aria-label="Wayfind home">
            <img className="fw-logo" src="/brand/wayfind/logo/wayfind-logo-white-orange-transparent-a.png" alt="Wayfind" width={104} height={26} />
          </Link>
          <ShareButton url={pageShareUrl("/florida/this-weekend")} title={title} text={title} label="Share" tone="dark" event="page_share" meta={{ surface: FLORIDA_WEEKEND_SURFACE, placement: "header" }} />
        </div>
        <p className="fw-kicker">Florida weekend picks</p>
        <h1>This Weekend in Florida</h1>
        {model ? <p className="fw-dates">{longDay(model.range.start)} to {longDay(model.range.end)}, {model.year}</p> : null}
        {model && model.cities.length ? (
          <p className="fw-intro">
            The best things to do in Florida this weekend, picked city by city from events we checked against each organizer&rsquo;s own site.
            Compare a few options in {model.cities.slice(0, 3).map((c) => c.name).join(", ")} and {model.cities.length > 3 ? `${model.cities.length - 3} more areas` : "nearby"}, then grab tickets where a partner sells them.
          </p>
        ) : null}
        <p className="fw-updated" data-fw-updated={updatedDay}>Updated {longDay(updatedDay)}. New picks every Thursday.</p>

        {!model ? (
          <div className="fw-empty" role="status">
            <p className="fw-intro" style={{ margin: 0 }}>This weekend&rsquo;s picks are loading slowly right now. Try again in a minute, or browse <Link className="fw-link" href="/florida-events">every Florida event</Link>.</p>
          </div>
        ) : !model.cities.length ? (
          <div className="fw-empty" role="status">
            <p className="fw-intro" style={{ margin: 0 }}>We are still verifying this weekend&rsquo;s events. Browse <Link className="fw-link" href="/florida-events">every Florida event</Link> in the meantime.</p>
          </div>
        ) : (
          <>
            <nav className="fw-jump" aria-label="Jump to a city">
              {model.cities.map((c) => <a key={c.key} href={`#${c.key}`}>{c.name}</a>)}
              {model.free.length ? <a href="#free">Free this weekend</a> : null}
            </nav>
            <PlanWithFriends surface={FLORIDA_WEEKEND_SURFACE} title="Plan this weekend with friends" sub="Pick a few spots from this weekend, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account." />
            {model.cities.map((c) => (
              <section key={c.key} id={c.key} className="fw-city" aria-labelledby={`fw-h-${c.key}`} data-fw-city={c.key}>
                <h2 id={`fw-h-${c.key}`}>{c.name} this weekend</h2>
                <p className="fw-city-sub">{c.cities}</p>
                <ul className="fw-rail" aria-label={`Top picks in ${c.name} this weekend`}>
                  {c.picks.map((p, i) => <PickCard key={p.detailsHref} pick={p} index={i} />)}
                </ul>
                {c.eventsHref
                  ? <Link className="fw-link" href={c.eventsHref}>Every {c.name} event this weekend ›</Link>
                  : c.guide ? <Link className="fw-link" href={c.guide}>More things to do in {c.name} ›</Link> : null}
                {(() => {
                  const nyeLink = showNewYear ? nyeRegionCrossLinkFor(c.key, today) : null;
                  return nyeLink ? (
                    <div>
                      <Link className="fw-link" href={nyeLink.href} data-fw-nye-region={nyeLink.id}>{nyeLink.label}: fireworks &amp; countdowns ›</Link>
                    </div>
                  ) : null;
                })()}
                {c.stays && c.stays.length ? (
                  <div className="fw-stays" data-fw-stays={c.key}>
                    <EventStayCards places={c.stays} surface={`${FLORIDA_WEEKEND_SURFACE}_stays`} title={`Stay nearby in ${c.name}`} description={`Top rated hotels near ${c.name} for the weekend.`} label={`Hotels in ${c.name}`} />
                  </div>
                ) : null}
              </section>
            ))}
          </>
        )}

        {model && model.free.length ? (
          <section id="free" className="fw-section" aria-labelledby="fw-free-h" data-fw-free="">
            <h2 id="fw-free-h">Free things to do in Florida this weekend</h2>
            <p className="fw-lead">Free admission, statewide. Parking or activities can still cost extra, so check the event page.</p>
            <ul className="fw-free">
              {model.free.map((f) => (
                <li key={f.href}>
                  <Link href={f.href}>{f.name}</Link>
                  <span>{[f.city, shortDay(f.day), f.hours].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {faq.length ? (
          <section className="fw-section fw-faq" aria-labelledby="fw-faq-h">
            <h2 id="fw-faq-h">Questions about this weekend</h2>
            {faq.map(({ q, a }, i) => (
              <details key={q} open={i === 0}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        ) : null}

        <section className="fw-section" aria-label="Get the weekend picks by email">
          <NewsletterSignup source={FLORIDA_WEEKEND_SURFACE} back={FLORIDA_WEEKEND_PATH} heading="Get these picks every Thursday" style={{ padding: 0 }} />
        </section>

        <nav className="fw-section fw-keep" aria-label="Keep planning" data-fw-keep-links="">
          <h2 style={{ fontSize: 18 }}>Keep planning</h2>
          {showChristmas ? <Link className="fw-more" href="/christmas-in-florida">Christmas in Florida</Link> : null}
          {showNewYear ? <Link className="fw-more" href="/new-years-in-florida">New Year&rsquo;s Eve in Florida</Link> : null}
          <Link className="fw-more" href="/florida/weekend">Florida weekend itineraries</Link>
          <Link className="fw-more" href="/grand-openings">Florida grand openings</Link>
          <Link className="fw-more" href="/why-locals-go">Why locals go in Florida</Link>
          <Link className="fw-more" href="/plan-my-day">Plan my day itinerary builder</Link>
          <Link className="fw-more" href="/compare">Florida theme park &amp; beach showdowns</Link>
          <Link className="fw-more" href="/florida-events">Every upcoming Florida event</Link>
          <Link className="fw-more" href="/things-to-do">Things to do by city</Link>
          <Link className="fw-more" href="/places">Florida places directory</Link>
        </nav>
      </div>
    </main>
  );
}
