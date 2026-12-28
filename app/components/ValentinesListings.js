// Two pieces of the Valentine's pages: the weekend stay box on each area page
// and the plain FAQ list (also used by /florida-events/january). The listings
// themselves are the shared holiday page (app/components/HolidayPage.js).
import StayNearbyBox from "./StayNearbyBox";
import styles from "./ValentinesListings.module.css";

/** Hotels and Vrbo homes for Valentine's Saturday night in one area. */
export function ValentinesStayBox({ stay }) {
  if (!stay) return null;
  return <StayNearbyBox href={stay.hotels.href} venue={stay.city} nights={stay.nights} surface={stay.surface}
    contentId={stay.content} homes={stay.homes} homesSurface={stay.homesSurface}
    kicker="Make it a weekend" title={`Where to stay in ${stay.city} for Valentine’s weekend`} />;
}

export function ValentinesFaq({ faq }) {
  return <div className={styles.faq}>
    {faq.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
  </div>;
}
