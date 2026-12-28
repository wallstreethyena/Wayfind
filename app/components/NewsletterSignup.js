// NewsletterSignup — the weekly email signup (owner order 2026-11-27,
// redesigned 2026-12-04: "as long as you were adding that in a really nice
// design way, where it's not looking really ugly").
//
// A SERVER component and a plain HTML form: no "use client", no JavaScript,
// so the homepage, Christmas, event, city and guide pages that show it add
// zero bytes of client bundle (the homepage sits close to its size cap). The
// look lives in NewsletterSignup.module.css (CSS only). The form posts to
// /api/newsletter/subscribe, which answers with the /newsletter/thanks page.
//
// Honest promise: every line below describes what the Thursday email really
// holds (lib/newsletter.js buildIssue: this weekend's events with ticket links
// through our own redirects, then places to eat, drink and explore ranked by
// the Wayfind Score). Options, not orders: no "best", no prices. The consent
// words under the button are CONSENT_TEXT, stored with every signup.
//
// theme: "wayfind" (site night look), "christmas" (the Christmas card skin),
// "nye" (New Year's navy and gold). The holiday pages pass theirs so the card
// looks like part of the page.
import { CONSENT_TEXT, NEWSLETTER_REGIONS, normalizeRegion, safeReturnPath, weekendPicksHeading } from "../../lib/newsletter.js";

export { weekendPicksHeading };
import s from "./NewsletterSignup.module.css";

const areaOptions = [...NEWSLETTER_REGIONS].sort((a, b) => a.name.localeCompare(b.name, "en"));

// The "see a real issue" link. With a known area it opens that area's issue
// (/email/weekly/<area>, the same page as "View in your browser" in every
// email); elsewhere it opens one real issue, labelled with its area.
export const SAMPLE_REGION = "tampa";

export const NEWSLETTER_THEMES = Object.freeze({
  wayfind: {
    className: "",
    lede: "One free email every Thursday morning with this weekend's picks near you.",
    points: [
      "This weekend's events near you, with dates and times",
      "Places to eat, drink and explore, ranked by the Wayfind Score",
      "Ticket links when an event sells tickets",
    ],
  },
  christmas: {
    className: "christmas",
    lede: "One free email every Thursday morning with this weekend's Christmas plans near you.",
    points: [
      "Lights, parades and shows open near you this weekend",
      "Dates and times checked, so you know when to go",
      "Ticket links when an event sells tickets",
    ],
  },
  // The other holiday pages (app/components/HolidayPage.js): their own palette.
  holiday: {
    className: "holiday",
    lede: "One free email every Thursday morning with this weekend's picks near you, holidays included.",
    points: [
      "This weekend's events near you, with dates and times",
      "Places to eat, drink and explore, ranked by the Wayfind Score",
      "Ticket links when an event sells tickets",
    ],
  },
  nye: {
    className: "nye",
    lede: "One free email every Thursday morning with this weekend's picks near you, holidays included.",
    points: [
      "This weekend's events near you, with dates and times",
      "Places to eat, drink and explore, ranked by the Wayfind Score",
      "Ticket links when an event sells tickets",
    ],
  },
});

function Check() {
  return (
    <svg className={s.check} width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="9" fill="currentColor" opacity=".18" />
      <path d="M6 10.4l2.6 2.6L14.2 7.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Envelope() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3" y="5.5" width="18" height="13" rx="2.6" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M4 7.5l8 5.6 8-5.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function NewsletterSignup({ source = "site", region = null, back = "/", heading = "Your weekend, sorted", theme = "wayfind", style = null }) {
  const themeKey = Object.hasOwn(NEWSLETTER_THEMES, theme) ? theme : "wayfind";
  const t = NEWSLETTER_THEMES[themeKey];
  // Preselect only when the page knows the area (an event, city or guide
  // page). Elsewhere the reader picks; a wrong default would send the wrong city.
  const picked = normalizeRegion(region) || "";
  const previewArea = NEWSLETTER_REGIONS.find((r) => r.key === (picked || SAMPLE_REGION));
  const id = `wf-nl-${String(source).replace(/[^a-z0-9-]/gi, "")}`;
  return (
    <section aria-labelledby={`${id}-h`} className={s.wrap} style={style || undefined} data-newsletter-signup={source} data-newsletter-theme={themeKey}>
      <div className={t.className ? `${s.card} ${s[t.className]}` : s.card}>
        <div className={s.grid}>
          <div>
            <div className={s.top}>
              <span className={s.icon}><Envelope /></span>
              <p className={s.kicker}>Free weekly email · Thursdays</p>
            </div>
            <h2 id={`${id}-h`} className={s.title}>{heading}</h2>
            <p className={s.lede}>{t.lede}</p>
            <ul className={s.points}>
              {t.points.map((p) => <li key={p}><Check /><span>{p}</span></li>)}
            </ul>
          </div>
          <div>
            <form method="post" action="/api/newsletter/subscribe" className={s.form}>
              <input type="hidden" name="source" value={source} />
              <input type="hidden" name="back" value={safeReturnPath(back)} />
              <div className={s.hp} aria-hidden="true">
                <label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>
              <label htmlFor={`${id}-email`} className={s.hp}>Email address</label>
              <input id={`${id}-email`} type="email" name="email" required autoComplete="email" inputMode="email" enterKeyHint="send" placeholder="Your email address" className={s.field} />
              {(() => {
                const select = (
                  <div className={s.selectWrap}>
                    <select id={`${id}-region`} name="region" defaultValue={picked} required className={`${s.field} ${s.select}`}>
                      {picked ? null : <option value="" disabled>Pick your area</option>}
                      {areaOptions.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                    </select>
                    <svg className={s.chev} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </div>
                );
                // 2026-12-16 (owner): one field on a phone. When the page already
                // knows the area, the email is the only thing to fill in; the
                // area stays picked and sits behind "Change area" (a closed
                // <details> still sends its select's value, no JavaScript).
                return picked ? (
                  <details className={s.area} data-newsletter-area="">
                    <summary className={s.areaSummary}>For {previewArea.name} <span className={s.areaChange}>Change area</span></summary>
                    <label htmlFor={`${id}-region`} className={s.hp}>Your area</label>
                    {select}
                  </details>
                ) : (
                  <>
                    <label htmlFor={`${id}-region`} className={s.hp}>Your area</label>
                    {select}
                  </>
                );
              })()}
              <button type="submit" className={s.btn}>Send me the weekend picks</button>
              <p className={s.fine}>{CONSENT_TEXT} <a href="/privacy">Privacy</a></p>
            </form>
            {previewArea ? (
              <a className={s.preview} href={`/email/weekly/${previewArea.key}`} target="_blank" rel="noopener" data-newsletter-preview="">
                {picked ? `See this week's ${previewArea.name} email` : `See a real issue (${previewArea.name})`} <span aria-hidden="true">→</span>
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
