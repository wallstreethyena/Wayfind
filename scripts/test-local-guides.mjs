import assert from "node:assert/strict";
import { LOCAL_GUIDE_INVENTORY } from "../lib/localGuideInventory.js";
import { buildLocalGuides, findLocalGuide, listLocalGuides, localGuideSchema, localGuideSitemapRows } from "../lib/localGuides.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";

const guides = listLocalGuides();
assert.ok(guides.length > 0, "The local content engine has no published inventory");
assert.deepEqual(localGuideSitemapRows().map(({ url }) => url), guides.map(({ canonical }) => canonical));
for (const guide of guides) {
  assert.equal(findLocalGuide(guide.params), guide);
  const schema = localGuideSchema(guide);
  assert.deepEqual(jsonLdProblems(schema), []);
  const [page, breadcrumbs, stops] = schema["@graph"];
  assert.equal(page.url, guide.canonical);
  assert.equal(page.about.name, guide.neighborhoodName);
  assert.equal(breadcrumbs.itemListElement[1].item, guide.canonical);
  assert.equal(stops.numberOfItems, guide.stops.length);
  assert.deepEqual(stops.itemListElement.map(({ item }) => item.address.streetAddress), guide.stops.map(({ address }) => address));
  assert.ok(stops.itemListElement.every(({ item }) => item.address.addressLocality === guide.cityName && item.address.addressRegion === "FL"));
}
assert.equal(findLocalGuide({ ...guides[0].params, neighborhood: "unknown-neighborhood" }), undefined);
assert.equal(findLocalGuide({ ...guides[0].params, activity: "unknown-activity" }), undefined);

const fixture = structuredClone(LOCAL_GUIDE_INVENTORY);
const original = fixture.guides[0];
fixture.guides.push({ ...original, status: "draft" });
assert.equal(buildLocalGuides(fixture).size, guides.length);
fixture.guides.pop();
assert.throws(() => buildLocalGuides({ ...fixture, guides: [original, original] }), /Duplicate local guide/);
assert.throws(() => buildLocalGuides({ ...fixture, guides: [{ ...original, status: "publised" }] }), /publication status/);
assert.throws(() => buildLocalGuides({ ...fixture, guides: [{ ...original, stops: [{ ...original.stops[0], id: undefined }, original.stops[1]] }] }), /source-reviewed/);
assert.throws(() => buildLocalGuides({ ...fixture, guides: [{ ...original, neighborhood: "unverified-neighborhood" }] }), /source-reviewed/);
assert.throws(() => buildLocalGuides({ ...fixture, guides: [{ ...original, reviewedOn: "2026-02-30" }] }), /source-reviewed/);
assert.throws(() => buildLocalGuides({ ...fixture, guides: [{ ...original, stops: [original.stops[0], original.stops[0]] }] }), /source-reviewed/);
const alias = { ...original, activity: "outdoor-mural-route" };
fixture.activities[alias.activity] = { ...fixture.activities[original.activity] };
assert.throws(() => buildLocalGuides({ ...fixture, guides: [original, alias] }), /Duplicate search intent/);
fixture.activities[alias.activity].intent = "compare outdoor art routes";
assert.throws(() => buildLocalGuides({ ...fixture, guides: [original, alias] }), /Duplicate stop set/);

console.log(`Local guides: ${guides.length} canonicals, sitemap and local schema match, draft and duplicate guards passed.`);
