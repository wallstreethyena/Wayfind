// The body of /halloween-in-florida: the shared holiday page
// (app/components/HolidayPage.js) in the Halloween theme. Owner 2026-12-24: the
// menu here was different from the Christmas menu; the Christmas page is the
// standard. In October the haunts lead and the chat button is Boo. After the
// last haunt closes the year round ghost tours carry the page.
import HolidayPage, { HolidayBlock, HolidayLinks } from "./HolidayPage.js";
import HalloweenLights from "./HalloweenLights.js";
import NewsletterSignup from "./NewsletterSignup.js";
import { HALLOWEEN_COPY, halloweenHoliday } from "../../lib/halloweenHoliday.js";
import { HALLOWEEN_HAUNT_SURFACE } from "../../lib/halloweenHauntVault.js";

export default function BoHalloweenHaunt({ model, share, showHolidayNow = false }) {
  const { chrome } = model;
  const holiday = halloweenHoliday(model);
  const summary = holiday.seasonOpen
    ? `Prices, dates and hours for ${holiday.count} Florida ${holiday.count === 1 ? "Halloween event" : "haunts and Halloween events"}, plus ghost tours all year.`
    : "Halloween nights have ended for the season. Ghost tours and haunted pub crawls run across Florida all year.";
  return (
    <HolidayPage theme="halloween" path="/halloween-in-florida" surface={HALLOWEEN_HAUNT_SURFACE}
      title={chrome.title} summary={summary} share={share} ask={{ boo: holiday.seasonOpen }}
      decoration={<HalloweenLights />} picks={holiday.picks} picksFallback="Halloween"
      group={{ title: "Going with friends? Let the group pick.", sub: "Pick a few haunts or ghost tours, send one link to your group text, and everyone votes on the place and the night. Friends vote without an account." }}
      browse={{ rows: holiday.rows, types: holiday.types, tabs: holiday.tabs, areas: holiday.areas, copy: HALLOWEEN_COPY, hashPrefixes: ["haunt-", "tour-"] }}
    >
      {showHolidayNow && !holiday.seasonOpen ? <HolidayLinks id="hw-now" title="On in Florida now" data-holiday-now="" links={[
        { href: "/christmas-in-florida", label: "Christmas in Florida" },
        { href: "/guides/things-to-do-orlando-not-theme-parks", label: "Orlando beyond the parks" },
        { href: "/guides/things-to-do-sarasota", label: "Things to do in Sarasota" },
      ]} /> : null}
      <NewsletterSignup source="halloween" theme="holiday" back="/halloween-in-florida" heading="Never miss a holiday weekend" style={{ padding: 0, margin: "26px 0 24px", maxWidth: "none" }} />
      {holiday.ended.length ? <HolidayBlock id="hw-past" title="Past Halloween events" data-halloween-past=""><ul>{holiday.ended.map((t) => <li key={t.id}>{t.name}, {t.place}. Season ended.</li>)}</ul></HolidayBlock> : null}
      <HolidayBlock id="hw-how" title="How this list works"><p>{chrome.merit} {chrome.disclosure}</p></HolidayBlock>
    </HolidayPage>
  );
}
