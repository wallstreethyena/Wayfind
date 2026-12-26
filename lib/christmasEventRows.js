// lib/christmasEventRows.js: the curated event rows for the static Christmas
// pages and reports, from the shared hourly catalog (lib/eventPageCatalog.js).
// Each page used to download the whole list itself with a 4 second deadline;
// after a deploy they all did it at once and timed out together (2026-12-26).
// The catalog goes through next/cache, so it is imported on demand: plain node
// guards can still load the modules that use this.
export async function readChristmasEventRows() {
  const { readEventPageCatalog } = await import("./eventPageCatalog.js");
  return readEventPageCatalog();
}
