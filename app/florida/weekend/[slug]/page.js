// /florida/weekend/<slug>: a ready-made Friday to Sunday plan built around the
// Florida events people search for most at that time of year. The address is
// permanent and year free; every date, price and ticket comes from the live
// wf_events row of the next edition (lib/weekendItineraryRead.js), so the same
// page serves next season with no edit. Plan and copy: lib/weekendItineraries.js.
import { notFound } from "next/navigation";
import { SITE_URL } from "../../../../lib/site";
import { socialMeta } from "../../../../lib/socialMeta";
import { siteTodayStr } from "../../../../lib/siteTime";
import { styleHtml } from "../../../../lib/styleHtml.js";
import {
  WEEKEND_DEMAND_SOURCE, WEEKEND_HUB_PATH, WEEKEND_ITINERARIES, WEEKEND_SURFACE, MONTH_LABELS,
  demandSummary, fillTokens, formatCount, tokenParts, weekendItinerary, weekendLabel, weekendPath, weekendHero,
  weekendQuickSummary, weekendQuickTableRows,
} from "../../../../lib/weekendItineraries.js";
import { readDinnerPicks, readWeekendEvents, readWeekendTours } from "../../../../lib/weekendItineraryRead.js";
import CommerceClickBeacon from "../../../components/CommerceClickBeacon";
import ShareButton from "../../../components/ShareButton";
import WeekendPhoto from "../WeekendPhoto";
import PhotoCreditLink from "../../../components/PhotoCreditLink";
import SoldOutStamp, { SOLD_OUT_STAMP_CSS } from "../../../components/SoldOutStamp.js";
import WeekendDinnerRail from "../WeekendDinnerRail";
import WeekendStays from "../WeekendStays";
import { WEEKEND_CSS } from "../weekendCss.js";

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  // Rendered on first request, never at build: the build-phase event read is a
  // deliberate skip, so a prerendered page would ship with no dates.
  return [];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const it = weekendItinerary(slug);
  if (!it) return { title: "Weekend itinerary not found | Wayfind", robots: { index: false } };
  const url = SITE_URL + weekendPath(it.slug);
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: it.metaTitle },
    description: it.description,
    alternates: { canonical: weekendPath(it.slug) },
    ...socialMeta({ title: it.h1, description: it.description, url }),
  };
}

function Linked({ text, events }) {
  return <>{tokenParts(text).map((p, i) => {
    if (p.text != null) return <span key={i}>{p.text}</span>;
    const ev = events[p.key];
    return ev ? <a key={i} href={ev.href} className="wk-inline">{ev.name}</a> : null;
  })}</>;
}

// {name:k} stays as a token for <Linked>; every other token is filled here.
function fillKeepNames(text, ctx) {
  const masked = String(text || "").replace(/\{name:([a-z]+)\}/g, (m, k) => (ctx.events[k] ? `\u0000${k}\u0000` : m));
  const filled = fillTokens(masked, ctx);
  return filled == null ? null : filled.replace(/\u0000([a-z]+)\u0000/g, "{name:$1}");
}

function Credit({ credit }) {
  if (!credit || !credit.label) return null;
  return <p className="wk-credit">Photo: {credit.href ? <PhotoCreditLink href={credit.href} rel="nofollow noopener noreferrer">{credit.label}</PhotoCreditLink> : credit.label}</p>;
}

function EventCard({ ev }) {
  return <article className="wk-card" data-weekend-event={ev.slug}>
    <a href={ev.href} className="wk-card-photo" aria-label={ev.name}>
      {ev.image ? <WeekendPhoto src={ev.image} alt={ev.name} width={640} height={360} loading="lazy" fallbackText={ev.name} /> : <span className="wk-card-ph">{ev.name}</span>}
      {ev.soldOut ? <SoldOutStamp id={`wk-so-${ev.slug}`} /> : null}
    </a>
    <div className="wk-card-body">
      <h3><a href={ev.href}>{ev.name}</a></h3>
      <Credit credit={ev.credit} />
      <p className="wk-when">{ev.datesLong}</p>
      {ev.venue ? <p className="wk-where">{ev.venue}{ev.city ? `, ${ev.city}` : ""}</p> : null}
      {ev.hook ? <p className="wk-hook">{ev.hook}</p> : null}
      <div className="wk-card-foot">
        {ev.soldOut ? <span className="wk-soldout-note">Sold out</span>
          : ev.ticket ? <a className="wk-buy" href={ev.ticket.href} rel={ev.ticket.rel}>{ev.ticket.label}</a>
          : <a className="wk-details" href={ev.href}>{ev.free ? "Free: see details" : "See details"}</a>}
        {ev.priceFrom && !ev.soldOut ? <span className="wk-price">From ${ev.priceFrom}</span> : null}
      </div>
    </div>
  </article>;
}

function TourCard({ t }) {
  return <article className="wk-card wk-tour">
    <a href={t.href} rel="sponsored nofollow noopener" className="wk-card-photo" aria-label={t.title}>
      {t.image ? <WeekendPhoto src={t.image} alt={t.title} width={640} height={360} loading="lazy" fallbackText={t.title} /> : <span className="wk-card-ph">{t.title}</span>}
    </a>
    <div className="wk-card-body">
      <h3>{t.title}</h3>
      <p className="wk-when">{[t.rating ? `★ ${t.rating} (${t.reviews.toLocaleString("en-US")} reviews)` : null, t.duration || null].filter(Boolean).join(" · ")}</p>
      <div className="wk-card-foot">
        <a className="wk-buy" href={t.href} rel="sponsored nofollow noopener">See availability ↗</a>
        <span className="wk-price">From ${t.price}</span>
      </div>
    </div>
  </article>;
}

function DemandChart({ demand, today }) {
  const sum = demandSummary(demand);
  if (!sum) return null;
  const nowMonth = Number(String(today).slice(5, 7)) - 1;
  return <section className="wk-section" aria-labelledby="wk-demand">
    <h2 id="wk-demand">When people search for this</h2>
    <p className="wk-lead">Searches for “{demand.keyword}” start climbing in {sum.riseName} and peak in {sum.peakName}, at about {formatCount(sum.max)} a month.{demand.alsoYoy ? ` Searches for “${demand.also}” are up ${demand.alsoYoy}% this year.` : demand.yoy > 20 ? ` They are up ${demand.yoy}% this year.` : ""}</p>
    <div className="wk-bars" role="img" aria-label={`Monthly searches for ${demand.keyword}: peak in ${sum.peakName}`}>
      {demand.avg.map((v, i) => <div key={i} className={"wk-bar" + (i === sum.peak ? " is-peak" : "") + (i === nowMonth ? " is-now" : "")}>
        <span style={{ height: `${Math.max(3, Math.round((v / sum.max) * 100))}%` }} />
        <b>{MONTH_LABELS[i]}</b>
      </div>)}
    </div>
    <p className="wk-source">{WEEKEND_DEMAND_SOURCE}</p>
  </section>;
}

export default async function WeekendItineraryPage({ params }) {
  const { slug } = await params;
  const it = weekendItinerary(slug);
  if (!it) notFound();
  const today = siteTodayStr();
  const [{ events, weekend }, dinner, tours] = await Promise.all([
    readWeekendEvents(it, today),
    readDinnerPicks(it),
    readWeekendTours(it),
  ]);
  const ctx = { events, weekend };
  const path = weekendPath(it.slug);
  const shareUrl = SITE_URL + path;
  const url = shareUrl;
  const hero = weekendHero(it, events);
  const picks = it.picks.map((k) => events[k]).filter(Boolean);
  const days = it.days.map((d) => ({
    label: d.label,
    items: d.items.filter((x) => !x.needs || events[x.needs]).map((x) => {
      const text = fillKeepNames(x.text, ctx);
      return { when: x.when, text: text && x.dinner && dinner.length ? text + " The dinner picks below are close by." : text };
    }).filter((x) => x.text),
  })).filter((d) => d.items.length);
  const tips = [...new Set(it.tips.map((t) => events[t.from] && events[t.from].tips[t.field]).filter(Boolean))];
  const faq = it.faq.filter((f) => !f.needs || f.needs.every((k) => events[k]))
    .map((f) => ({ q: f.q, a: fillTokens(f.a, ctx) })).filter((f) => f.a);
  const weekendText = weekendLabel(weekend);
  const quickSummary = weekendQuickSummary(it, { events, weekend });
  const quickRows = weekendQuickTableRows(it, { events, weekend });
  const others = WEEKEND_ITINERARIES.filter((x) => x.slug !== it.slug);

  const ld = [
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Florida weekend itineraries", item: SITE_URL + WEEKEND_HUB_PATH },
        { "@type": "ListItem", position: 3, name: it.title, item: url },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "TouristTrip",
      name: it.h1, description: it.description, url,
      touristType: "Weekend visitors",
      ...(hero && hero.image && /^https?:\/\//.test(hero.image) ? { image: hero.image } : {}),
      itinerary: {
        "@type": "ItemList", numberOfItems: picks.length,
        itemListElement: picks.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.fullName || e.name, url: SITE_URL + e.href })),
      },
    },
    ...(faq.length ? [{
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    }] : []),
  ];

  return (
    <main className="wf-page-canvas wk-page" data-weekend-itinerary={it.slug}>
      <style dangerouslySetInnerHTML={styleHtml(WEEKEND_CSS + SOLD_OUT_STAMP_CSS)} />
      <CommerceClickBeacon surface={WEEKEND_SURFACE} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wk-wrap">
        <nav className="wk-crumb" aria-label="Breadcrumb"><a href={WEEKEND_HUB_PATH}>‹ Florida weekend itineraries</a></nav>
        <p className="wk-kicker">Weekend itinerary · {it.area}</p>
        <h1>{it.h1}</h1>
        {quickSummary ? (
          <section className="wk-answer" data-q1-answer-box="" aria-label="Quick answer">
            <strong>Quick answer</strong>
            <p>{quickSummary}</p>
          </section>
        ) : null}
        <p className="wk-lede">{it.lede}</p>
        <div className="wk-facts">
          {weekendText ? <div className="wk-fact"><small>Next great weekend</small><b>{weekendText}</b></div> : <div className="wk-fact"><small>Next weekend</small><b>Dates for the next edition are not announced yet</b></div>}
          <div className="wk-fact"><small>Where</small><b>{it.area}</b></div>
        </div>
        {quickRows.length ? (
          <section className="wk-table-sec" aria-labelledby="wk-quick-table-h">
            <h2 id="wk-quick-table-h" className="wk-table-h">{it.title}: quick facts</h2>
            <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
              <table className="wk-table" data-q1-table="">
                <caption className="wk-sr">{it.title} quick facts</caption>
                <thead>
                  <tr>
                    <th scope="col">Detail</th>
                    <th scope="col">What to Know</th>
                  </tr>
                </thead>
                <tbody>
                  {quickRows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
        <div className="wk-actions">
          <a className="wk-jump" href="#tickets">Tickets</a>
          <a className="wk-jump" href="#plan">The plan</a>
          {dinner.length ? <a className="wk-jump" href="#dinner">Dinner</a> : null}
          <a className="wk-jump" href="#stay-nearby">Hotels</a>
          <ShareButton url={shareUrl} title={it.h1} text={`${it.h1} on Wayfind`} label="Share" event="weekend_itinerary_share" />
        </div>
        {hero && hero.image ? <figure className="wk-hero">
          <a href={hero.href}><WeekendPhoto src={hero.image} alt={hero.name} width={1200} height={675} loading="eager" fallbackText={hero.name} /></a>
          <figcaption><Credit credit={hero.credit} /></figcaption>
        </figure> : null}

        <section id="tickets" className="wk-section" aria-labelledby="wk-picks">
          <h2 id="wk-picks">{picks.length > 1 ? "Top picks with tickets" : "The main event"}</h2>
          {picks.length > 1 ? <p className="wk-lead">Pick the ones that fit your group. Each one opens its full Wayfind page.</p> : null}
          {picks.length ? <div className="wk-grid">{picks.map((ev) => <EventCard key={ev.slug} ev={ev} />)}</div>
            : <p className="wk-lead">The next edition has not announced its dates yet. Wayfind adds them as soon as the organizer does.</p>}
        </section>

        {days.length ? <section id="plan" className="wk-section" aria-labelledby="wk-plan">
          <h2 id="wk-plan">Your weekend, day by day</h2>
          {weekendText ? <p className="wk-lead">Built for {weekendText}. It works for any weekend in the season too.</p> : null}
          <ol className="wk-days">
            {days.map((d) => <li key={d.label} className="wk-day">
              <h3>{d.label}</h3>
              <ul>{d.items.map((x, i) => <li key={i}><span className="wk-slot">{x.when}</span><p><Linked text={x.text} events={events} /></p></li>)}</ul>
            </li>)}
          </ol>
        </section> : null}

        {tours.length ? <section id="tours" className="wk-section" aria-labelledby="wk-tours">
          <h2 id="wk-tours">Book a tour</h2>
          <p className="wk-lead">Top rated tours, best first. Open dates and prices show on the booking page.</p>
          <div className="wk-grid">{tours.map((t) => <TourCard key={t.code} t={t} />)}</div>
        </section> : null}

        {dinner.length ? <section id="dinner" className="wk-section wk-rails" aria-label="Dinner picks">
          {dinner.map((d) => <WeekendDinnerRail key={d.label} label={d.label} places={d.places} />)}
        </section> : null}

        <WeekendStays stay={it.stay} />

        {tips.length ? <section className="wk-section" aria-labelledby="wk-tips">
          <h2 id="wk-tips">Good to know</h2>
          <ul className="wk-tips">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </section> : null}

        <DemandChart demand={it.demand} today={today} />

        {faq.length ? <section className="wk-section" aria-labelledby="wk-faq">
          <h2 id="wk-faq">Questions people ask</h2>
          <div className="wk-faq">{faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        </section> : null}

        <section className="wk-section" aria-labelledby="wk-more">
          <h2 id="wk-more">More Florida weekends</h2>
          <ul className="wk-links">
            {it.related.map((r) => <li key={r.href}><a href={r.href}>{r.label} ›</a></li>)}
            {others.filter((o) => !it.related.some((r) => r.href === weekendPath(o.slug))).slice(0, 3).map((o) => <li key={o.slug}><a href={weekendPath(o.slug)}>{o.title} ›</a></li>)}
          </ul>
        </section>
        <p className="wk-note">Dates, prices and tickets come from each event's own listing and are checked on a schedule. Confirm times with the organizer before you go.</p>
      </div>
    </main>
  );
}
