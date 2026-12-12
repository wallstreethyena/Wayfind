// Official ticket and date review, 2026-12-11. Guard each old value so a new
// ticket link or a fresh editorial correction wins. Never change link_ok.
// https://www.daytonainternationalspeedway.com/events/the-clash-at-daytona/
// https://www.citraimprovementsociety.org/orange-a-fair-2026
// https://www.zeffy.com/en-US/ticketing/citra-orange-a-fairhealth-fair (vendor fees)
// https://chilipeppersbaseball.com/schedule/ (March 18 is also listed)
const clashTickets = "https://www.daytonainternationalspeedway.com/events/the-clash-at-daytona/";
const vendorFee = "https://www.zeffy.com/en-US/ticketing/citra-orange-a-fairhealth-fair";

export function withReviewedEventTickets(row) {
  if (!row || row.state !== "FL") return row;
  const ticket = String(row.official_ticket_url || "").trim().replace(/\/$/, "");
  if (row.event_id === "clash-at-daytona-2027" && ticket === "https://www.daytonainternationalspeedway.com") {
    const sameNight = row.start_date === "2027-02-13" && (!row.end_date || row.end_date === row.start_date);
    const valid = sameNight && row.city === "Daytona Beach" && row.event_status === "scheduled" && row.link_ok !== false;
    return { ...row, official_ticket_url: valid ? clashTickets : null };
  }
  if (row.event_id === "orange-a-fair-2027") {
    const next = { ...row };
    if (ticket === vendorFee) next.official_ticket_url = null;
    // The organizer moved the fair to April but the old note and hook still
    // advertised March 20. The structured date and time are already correct.
    if (row.start_date === "2027-04-17") {
      if (row.schedule_note === "Sat Mar 20, 10 AM to 3 PM") next.schedule_note = null;
      if (row.card_hook?.includes("Wrigley Fields March 20, 2027")) next.card_hook = row.card_hook.replace("Wrigley Fields March 20, 2027", "Wrigley Fields");
    }
    return next;
  }
  if (["maroon-5-hollywood-2026", "steve-martin-martin-short-hollywood-2027"].includes(row.event_id)
      && ticket.toLowerCase() === "https://www.myhrl.com") {
    // The same venue homepage was stored against two different concerts.
    return { ...row, official_ticket_url: null };
  }
  if (row.event_id === "cosmic-baseball-jacksonville-2027-03-19" || row.event_id === "cosmic-baseball-jacksonville-2027-03-20") {
    const next = { ...row };
    if (typeof row.schedule_note === "string") next.schedule_note = row.schedule_note.replace(/, the (?:first of two Jacksonville nights|second Jacksonville night)\./, ".");
    if (row.why_go?.includes("only Florida city with two nights") || row.why_go?.includes("only two Florida cities with a Cosmic weekend")) {
      next.why_go = "The lights go out and the bats glow at VyStar Ballpark. Check the lottery before you book the trip.";
    }
    return next;
  }
  return row;
}
