// Rechecked December 13, 2026. The film festival's venues and box office
// locations are its 2026 archive. Only the dates and pass page refer to 2027.
// https://www.sarasotafilmfestival.com/venues
// https://www.sarasotafilmfestival.com/box-office
const FILM_ID = "sarasota-film-festival-2027";
const SEAFOOD_ID = "sarasota-seafood-music-2027";
const FILM_BOX_OFFICE = "https://www.sarasotafilmfestival.com/box-office";

export function withSarasotaFestivalFacts(row) {
  if (row?.event_id === FILM_ID && row.start_date === "2027-04-09" && row.end_date === "2027-04-18") {
    // A newly verified venue takes precedence over this archive correction.
    if (row.venue && !/Sainer Pavilion/i.test(row.venue)) return row;
    return {
      ...row,
      venue: null, address: null, lat: null, lng: null, place_id: null,
      venue_pending: true,
      faq_where: "venues in Sarasota, Florida. The festival has yet to announce the 2027 screening locations",
      card_hook: "Sarasota’s independent film festival returns April 9 to 18. The festival has not yet announced its 2027 screening locations or schedule.",
      editorial_summary: "The festival welcomes features, documentaries and shorts. Its online box office lets you compare 2027 passes and memberships.",
      why_go: "If you like discovering new directors, look for a shorts program when the lineup comes out. You can sample several filmmakers in a single sitting.",
      insider_tip: "Choose the film you most want to see first. Check its venue and running time before adding a second screening that day.",
      parking_tip: "Wait for the 2027 schedule before planning your drive or choosing a hotel. The theaters and box office locations on the archive page are from 2026.",
      wayfind_verdict: "Save the dates now and plan around individual screenings once the festival publishes its program.",
      skip_if: null, fun_fact: null, crowd_level: null,
      duration_recommendation: "each film’s running time plus travel between screenings",
    };
  }
  // https://www.paragonfestivals.com/festival/sarasota-seafood-music-festival-2027/
  // https://www.sarasotafair.com/
  if (row?.event_id === SEAFOOD_ID && row.start_date === "2027-01-08" && row.end_date === "2027-01-10") {
    return {
      ...row,
      address: "3000 Ringling Blvd, Sarasota, FL 34237",
      is_free: true,
      ticket_status: row.ticket_status || "free",
      start_time: null, end_time: null,
      schedule_note: "Friday, Jan. 8, 4:30 to 10 p.m. Saturday, Jan. 9, 11 a.m. to 10 p.m. Sunday, Jan. 10, 11 a.m. to 6 p.m. All times Eastern.",
      card_hook: "Try seafood cooked on site, catch a live band and browse the arts and crafts stalls at Sarasota Fairgrounds.",
      editorial_summary: "Admission is free. Pay for the dishes you choose, with meat and vegetarian options alongside the seafood.",
      why_go: "For lunch and live music, arrive when the gates open at 11 a.m. Saturday. The Trey Wanvig Band is scheduled to play blues and rock at 12:30 p.m.",
      insider_tip: "Finish breakfast before you go. The festival prohibits outside food and drinks. Leashed pets are welcome.",
      parking_tip: "Head to Sarasota Fairgrounds on Ringling Boulevard. The organizer has not published a parking price.",
      wayfind_verdict: "Friday works for dinner and music. Saturday gives you the longest stretch to explore the stalls between sets.",
      skip_if: null, fun_fact: null,
      pairing: "Before the festival opens at 11 a.m. Saturday, pick up a pastry at The Bakero, 1900 Main St, Unit 104, or coffee at Cedar Fox, 1952 Main St. The Bakero normally opens at 7:30 a.m. on Saturdays and Cedar Fox at 8 a.m. Both close at 2 p.m.",
    };
  }
  return row;
}

export function isSarasotaPassLink(row, href) {
  return row.event_id === FILM_ID && href === FILM_BOX_OFFICE;
}

// The direct menus give Saturday hours of 8 to 2 and 7:30 to 2, respectively.
// https://toast.app/r/cedar-fox-coffee-1952-main-street/order
// https://thebakero.com/
const SATURDAY_STOPS = new Map([
  ["ChIJww1nz5VBw4gRl0xv985c9E4", "Saturday coffee before 11 a.m."],
  ["ChIJ7R-BEwBBw4gRPxw9nzLE4l0", "Saturday pastries before 11 a.m."],
]);

export function seafoodFestivalStop(event, pick) {
  if (event.event_id !== SEAFOOD_ID) return pick;
  const slotLabel = SATURDAY_STOPS.get(pick.id);
  // The first ranked place sets the heading for the entire rail.
  const outing = { ...pick.outing, railTitle: "Around the fairgrounds" };
  if (!slotLabel) return { ...pick, outing };
  const note = pick.rankingNote || "";
  const suffix = note.indexOf(" · ");
  return {
    ...pick,
    rankingNote: slotLabel + (suffix < 0 ? "" : note.slice(suffix)),
    outing: { ...outing, slotKey: "coffee_before", slotLabel, timing: "before" },
  };
}
