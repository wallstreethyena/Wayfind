// THE HOLIDAY PAGE. Owner 2026-12-24: the Christmas in Florida page "is the
// default standard. We will simply change the theme and recommendation, but
// appearance and function ... should leverage" it.
//
// Christmas draws itself (app/components/ChristmasTickets.js) and New Year's
// Eve has its own night (app/new-years-in-florida). Every other holiday page,
// and every area page under one, is this component: the same header, opening,
// Tickets / Filters / Ask / Share row, top picks, Group Vote, menu, map and
// cards, in the same order. A page passes its theme (lib/holidayThemes.js), its
// words and its picks. Rules: lib/holidayPageStandard.js.
import StatewideHolidayHeader, { StatewideHolidayIntro, STATEWIDE_HOLIDAY_HEADER_CSS } from "./StatewideHolidayHeader.js";
import StatewideHolidayQuickLinks from "./StatewideHolidayQuickLinks.js";
import { TopPicks } from "./ChristmasTickets.js";
import { TicketCardStyles } from "./ChristmasTicketCard.js";
import CommerceClickBeacon from "./CommerceClickBeacon.js";
import FieldVitals from "./FieldVitals.js";
import PlanWithFriends from "./PlanWithFriends.js";
import HolidayAsk from "./HolidayAsk.js";
import HolidayBrowse from "./HolidayBrowse.js";
import ValentinesHearts from "./ValentinesHearts.js";
import { HOLIDAY_TOP_PICKS_CSS } from "../../lib/holidayTopPicks.js";
import { HOLIDAY_CONTROLS_CSS } from "../../lib/holidayBrowseCss.js";
import { STAY_NEARBY_CSS } from "../../lib/stayNearbyCss.js";
import { holidayTheme, holidayThemeCss } from "../../lib/holidayThemes.js";
import { styleHtml } from "../../lib/styleHtml.js";

const PAGE_CSS = STATEWIDE_HOLIDAY_HEADER_CSS + HOLIDAY_TOP_PICKS_CSS + HOLIDAY_CONTROLS_CSS + STAY_NEARBY_CSS + `
.wf-hp{position:relative;isolation:isolate;min-height:100dvh;overflow-x:clip;box-sizing:border-box;padding-bottom:56px;font-family:var(--wf-sans),sans-serif}
.wf-hp *,.wf-hp *::before,.wf-hp *::after{box-sizing:border-box}
.wf-hp button,.wf-hp a,.wf-hp select{font-family:inherit}
.wf-hp-ask-short{display:none}@media(max-width:520px){.wf-hp-ask-full{display:none}.wf-hp-ask-short{display:inline}}@media(max-width:350px){.wf-hp-ask-verb{display:none}}
.wf-hp-doodles{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.13;background-size:420px 460px}
.wf-hp-garland{height:44px;background-repeat:repeat-x;background-size:400px 44px;background-position:50% 0}
.wf-hp-more{margin-top:8px}
.wf-hp-block{margin-top:26px;padding-top:18px;border-top:1px solid var(--line)}
.wf-hp-block h2{margin:0 0 8px;color:var(--cream);font-size:18px;font-weight:750;line-height:1.25}
.wf-hp-block h3{margin:14px 0 4px;color:var(--cream);font-size:15.5px;font-weight:700;line-height:1.35}
.wf-hp-block p{margin:0;color:var(--muted);font-size:14px;line-height:1.55}
.wf-hp-block ul{margin:8px 0 0;padding:0;list-style:none}
.wf-hp-block li{padding:7px 0;color:var(--muted);font-size:14px;line-height:1.45}
.wf-hp-block a{color:var(--hp-accent);font-weight:700;text-underline-offset:3px}
.wf-hp-pills ul{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding-bottom:4px}
.wf-hp-pills ul::-webkit-scrollbar{display:none}
.wf-hp-pills li{flex:0 0 auto;padding:0}
.wf-hp-pills a{display:inline-flex;align-items:center;min-height:44px;padding:0 13px;border:1px solid var(--line);border-radius:999px;background:var(--hp-deep);color:var(--cream);font-size:14px;text-decoration:none;white-space:nowrap}
.wf-hp-tablewrap{overflow-x:auto;overscroll-behavior-x:contain;margin-top:10px}
.wf-hp-tablewrap table{width:100%;border-collapse:collapse;color:var(--muted);font-size:13.5px}
.wf-hp-tablewrap caption{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.wf-hp-tablewrap :is(th,td){padding:9px 8px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
.wf-hp-tablewrap thead th{border-top:0;color:var(--hp-accent);font-weight:750;white-space:nowrap}
.wf-hp-tablewrap tbody th{min-width:128px;color:var(--cream);font-weight:700}
.wf-hp-mapbox{position:relative;height:clamp(300px,55vw,440px);margin-top:12px;overflow:hidden;border:1px solid var(--hp-line);border-radius:16px;background:var(--hp-deep)}
.wf-hp-mappick{margin:8px 0 0;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:var(--hp-deep);color:var(--muted);font-size:13px;line-height:1.5}
.wf-hp-mappick a{color:var(--hp-accent);font-weight:750}
.wf-hp :is(a,button):focus-visible{outline:2px solid var(--hp-accent);outline-offset:3px}
`;

export function HolidayBlock({ id, title, pills = false, children, ...rest }) {
  return <section className={"wf-hp-block" + (pills ? " wf-hp-pills" : "")} aria-labelledby={id} {...rest}><h2 id={id}>{title}</h2>{children}</section>;
}

/** Links as one swipeable row, like the Christmas guides row. */
export function HolidayLinks({ id, title, links, ...rest }) {
  if (!links?.length) return null;
  return <HolidayBlock id={id} title={title} pills {...rest}><ul>{links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul></HolidayBlock>;
}

export function HolidayTable({ id, title, summary, caption, head, rows }) {
  if (!rows?.length) return null;
  return <HolidayBlock id={id} title={title}>
    {summary ? <p data-q1-answer-box="">{summary}</p> : null}
    <div className="wf-hp-tablewrap" data-q1-table-wrap=""><table data-q1-table="">
      <caption>{caption}</caption>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}><th scope="row">{row.href ? <a href={row.href}>{row.label}</a> : row.label}</th>{row.cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
    </table></div>
  </HolidayBlock>;
}

export function HolidayFaq({ id, title, faq }) {
  if (!faq?.length) return null;
  return <HolidayBlock id={id} title={title} data-q1-faq="">{faq.map((item) => <div key={item.q}><h3>{item.q}</h3><p>{item.a}</p></div>)}</HolidayBlock>;
}

/** One script per document: some readers expect a single @context at each script's root. */
export function HolidaySchema({ data }) {
  return data.map((block, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(block).replace(/</g, "\\u003c") }} />);
}

/**
 * theme      lib/holidayThemes.js name
 * path       the page's own path; surface, its analytics name
 * share      the page's own <ShareButton>, with its own url
 * ask        { startDate, boo }
 * picks      top picks with a photo and a button; picksFallback, a word for a photo that fails
 * group      Group Vote words: { title, sub }
 * browse     HolidayBrowse props (rows, types, tabs, areas, copy, hashPrefixes)
 * decoration the page's own header art instead of the theme's garland
 * children   everything under the list
 */
export default function HolidayPage({ theme, path, surface, title, summary, notice = null, share, ask = {}, picks = [], picksFallback, group, browse, decoration = null, children, ...rest }) {
  const art = holidayTheme(theme);
  const hasPicks = picks.some((row) => row.cta?.href && row.photos?.[0]);
  return (
    <main className="wf-hp" data-holiday-theme={theme} data-wf-own-theme="" data-analytics-page={surface} {...rest}>
      <style dangerouslySetInnerHTML={styleHtml(PAGE_CSS)} />
      <TicketCardStyles />
      <style dangerouslySetInnerHTML={styleHtml(holidayThemeCss(theme))} />
      <CommerceClickBeacon surface={surface} />
      <FieldVitals />
      {art.doodles ? <div className="wf-hp-doodles" aria-hidden="true" /> : null}
      {(art.layers || []).map((layer) => <div key={layer} className={layer} aria-hidden="true" />)}
      {art.hearts ? <ValentinesHearts /> : null}
      <StatewideHolidayHeader decoration={decoration || (art.garland ? <div className="wf-hp-garland" /> : null)} />
      <div className="xm-main">
        <StatewideHolidayIntro title={title} titleId="wf-hp-title" id="wf-hp-hero" summary={summary} notice={notice}
          quickLinks={<StatewideHolidayQuickLinks ticketsId={hasPicks ? "xm-top-picks" : "browse"} filtersId="wf-hp-filters" />}
          actions={<>
            <HolidayAsk surface={surface} pathname={path} startDate={ask.startDate} boo={ask.boo} />
            <div className="xm-share">{share}</div>
          </>}>
          <TopPicks picks={picks} surface={surface} labelId="wf-hp-picks-label" fallbackText={picksFallback} max={8} />
        </StatewideHolidayIntro>
        <div style={{ marginTop: 16 }}>
          <PlanWithFriends surface={surface} title={group.title} sub={group.sub} style={{ margin: "0 0 22px" }} />
          <HolidayBrowse {...browse} theme={theme} surface={surface} sharePath={path} />
        </div>
        <div className="wf-hp-more">{children}</div>
      </div>
    </main>
  );
}
