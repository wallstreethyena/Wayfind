// The homepage's search title and description.
//
// The category line "AI Local Decision Engine" is the default title suffix in
// app/layout.js (every route without its own title), the Open Graph and Twitter
// share title, and the second half of this homepage title. The FRONT of the
// homepage <title> stays the words people type ("Things to Do in Florida").
// The description names Sarasota, Tampa Bay and the Gulf beaches. No "Best".
// "Rankings are never for sale" stays word for word.
//
// app/page.js puts these on the app homepage. app/home.js restores HOME_TITLE
// (inlined there to keep the client bundle flat) when the app returns to the
// feed. scripts/check-seo.mjs keeps the title, description and H1 in step.
export const HOME_TITLE = "Things to Do in Florida | AI Local Decision Engine";
export const HOME_DESCRIPTION = "Things to do in Sarasota, Siesta Key, Clearwater, Anna Maria Island and Tampa Bay. An AI Local Decision Engine. Rankings are never for sale.";
export const HOME_H1 = "AI Local Decision Engine";
export const HOME_SUBHEAD = "Picks the right thing to do near you in Sarasota and Tampa Bay.";
