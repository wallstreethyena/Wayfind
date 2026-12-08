// The homepage's search title and description (SEO audit, 2026-12-07).
//
// The brand line "One place worth leaving home for" is the owner's tagline and
// stays: it is the default title in app/layout.js (every route without its own
// title) and the Open Graph and Twitter share title. The homepage <title> stays
// <= 58 chars so mobile SERPs never truncate the core Florida search phrase,
// and the description names the Florida places the rankings cover. No "Best"
// (rankings are on merit, never for sale), and the on-merit line stays word for
// word.
//
// app/page.js and app/start/page.js put these on "/". app/home.js restores
// HOME_TITLE (inlined there to keep the client bundle flat) when the app
// returns to the feed. scripts/check-seo.mjs keeps them in step.
export const HOME_TITLE = "Things to Do in Florida Today & This Weekend | Wayfind";
export const HOME_DESCRIPTION = "Things to do in Florida today, from Sarasota and Anna Maria Island to Tampa Bay, Orlando and Miami. Places are ranked on merit. Rankings are never for sale.";
export const HOME_H1 = "Things to do in Florida";
