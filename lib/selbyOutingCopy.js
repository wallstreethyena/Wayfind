// Selby's event FAQ confirms Green Orchid dinner hours on Lights in Bloom nights.
// https://selby.org/dsc/dsc-special-events/lights-in-bloom/
const GREEN_ORCHID_ID = "ChIJ2xxM5CNBw4gR3ItwrA1ssbg";

export function selbyOutingCopy(event, places) {
  if (event?.event_id !== "selby-lights-in-bloom-2026") return places;

  return places.map((place) => {
    const slotLabel = place.id === GREEN_ORCHID_ID
      ? "Dinner 5–9 p.m. on Lights in Bloom show nights"
      : "Nearby place";
    // The outing engine appends distance and optional creator evidence after the role.
    const note = place.rankingNote || "";
    const suffix = note.indexOf(" · ");
    return {
      ...place,
      rankingNote: slotLabel + (suffix < 0 ? "" : note.slice(suffix)),
      outing: {
        ...place.outing,
        slotKey: "nearby", slotLabel, timing: null,
        railTitle: "Nearby places",
        railNote: "Check each place’s hours for your visit.",
      },
    };
  });
}
