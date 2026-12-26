#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appleMapBounds, createAppleExplorerController } from "../lib/appleExplorerMap.js";

const componentSource = readFileSync(new URL("../app/components/AppleExplorerMap.js", import.meta.url), "utf8");
assert.match(componentSource, /dataRef\.current = \{ places, center, category, deviceLoc, events, selectedId, fit, rings, showOrigin, focus \}/, "component retains the newest async SDK startup inputs");
assert.match(componentSource, /controller\.focusOn\(latest\.focus, latest\.selectedId\)/, "a focus command arriving during SDK startup is applied after controller creation");
assert.match(componentSource, /\}, \[focus && focus\.ts\]\);/, "selection rerenders cannot replay a stale focus command");
assert.match(componentSource, /\[places, center, category, deviceLoc, eventsKey, fit, rings, showOrigin\]/, "equivalent event arrays cannot rebuild every native annotation after selection");

class Coordinate { constructor(latitude, longitude) { Object.assign(this, { latitude, longitude }); } }
class CoordinateSpan { constructor(latitudeDelta, longitudeDelta) { Object.assign(this, { latitudeDelta, longitudeDelta }); } }
class CoordinateRegion { constructor(center, span) { Object.assign(this, { center, span }); } }
class Padding { constructor(top, right, bottom, left) { Object.assign(this, { top, right, bottom, left }); } }
class Style { constructor(options) { Object.assign(this, options); } }
class CircleOverlay { constructor(center, radius) { Object.assign(this, { center, radius }); } }
class MarkerAnnotation {
  constructor(coordinate, options) {
    this.coordinate = coordinate;
    this._selected = false;
    this._map = null;
    Object.assign(this, options);
  }
  get selected() { return this._selected; }
  set selected(value) {
    const next = Boolean(value);
    this._selected = next;
    if (next && this._map && this._map.listeners.has("select")) {
      this._map.listeners.get("select")({ annotation: this });
    }
  }
}
class Annotation { constructor(coordinate, factory, options) { this.coordinate = coordinate; this.factory = factory; Object.assign(this, options); } }
class FakeMap {
  constructor(container, options) {
    this.container = container;
    this.options = options;
    this.region = options.region || new CoordinateRegion(options.center, new CoordinateSpan(0.4, 0.5));
    this.annotations = [];
    this.overlays = [];
    this.listeners = new Map();
  }
  addAnnotations(values) { for (const v of values) v._map = this; this.annotations.push(...values); }
  removeAnnotations(values) { for (const v of values) v._map = null; this.annotations = this.annotations.filter((item) => !values.includes(item)); }
  addOverlays(values) { this.overlays.push(...values); }
  removeOverlays(values) { this.overlays = this.overlays.filter((item) => !values.includes(item)); }
  addEventListener(name, fn) { this.listeners.set(name, fn); }
  removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); }
  showItems(items, options) { this.shown = items; this.showOptions = options; this.showCalls = (this.showCalls || 0) + 1; }
  setCenterAnimated(center, animated) { this.focused = { center, animated }; }
  destroy() { this.destroyed = true; }
}
const mapkit = { Map: FakeMap, Coordinate, CoordinateSpan, CoordinateRegion, Padding, Style, CircleOverlay, ImageAnnotation: MarkerAnnotation, Annotation };

const places = Array.from({ length: 75 }, (_, index) => ({
  id: `p-${index}`,
  name: `Place ${index}`,
  // Numeric strings reproduce the marker-loss class: valid API coordinates
  // must not disappear merely because serialization preserved their type.
  lat: index === 0 ? "27.301" : 27.301 + index / 10000,
  lng: index === 0 ? "-82.501" : -82.501 - index / 10000,
  primaryType: index % 3 === 0 ? "pizza_restaurant" : index % 3 === 1 ? "coffee_shop" : "hotel",
  wfScore: index === 0 ? 91 : 93,
  governed_score: index === 0 ? 92 : 93,
}));
places.push({ id: "bad", name: "No coordinate", lat: "", lng: -82.5 });

let selected = null;
let selectedEvent = null;
let area = "unset";
const viewports = [];
const controller = createAppleExplorerController({
  mapkit, container: {}, center: { lat: 27.3, lng: -82.5 }, places,
  category: "food", deviceLoc: { lat: 27.3, lng: -82.5 },
  events: [{ id: "e-1", name: "Show", venue: "Hall", lat: 27.4, lng: -82.4 }],
  selectedId: "p-2", rings: true,
  onSelect: (place) => { selected = place; },
  onSelectEvent: (event) => { selectedEvent = event; },
  onAreaChange: (next) => { area = next; },
  onViewportChange: (bounds) => viewports.push(bounds),
});

assert.equal(controller.map.annotations.filter((a) => a.__wayfindId).length, 75, "the renderer keeps every valid result; it has no display cap");
assert.equal(controller.map.annotations.some((a) => a.__wayfindId === "bad"), false, "invalid coordinates are excluded");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-0").coordinate.latitude, 27.301, "numeric-string coordinates remain visible");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-2").selected, true, "selectedId reaches the native annotation");
assert.equal(selected, null, "initial programmatic selectedId does not fire user onSelect");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-0").subtitle.startsWith("Wayfind 9.2/10"), true, "the qualifying annotation shows the governed 9.2 instead of its raw 9.1 score");
assert.match(controller.map.annotations.find((a) => a.__wayfindId === "p-0").accessibilityLabel, /score 9\.2 out of 10/, "the accessible label uses the same governed score as the visible subtitle");

const placePins = controller.map.annotations.filter((a) => a.__wayfindId);

// Sentry WAYFIND-12/1B/1C/1D/R: MapKit throws "undefined is not an object
// (evaluating 'e.width')" in positionForCallout when a selected pin's Apple
// callout is sized around an SVG data-URL image it cannot measure yet. No pin
// this controller creates (place, event, origin) may ask for a callout, and
// the selectedId pin (selected BEFORE it is added to the map) is the case that
// used to throw.
const imageAnnotations = controller.map.annotations.filter((a) => a instanceof MarkerAnnotation && !(a.factory));
assert.ok(imageAnnotations.length >= 77, `probe finds the place, event and origin annotations (found ${imageAnnotations.length})`);
assert.ok(imageAnnotations.some((a) => a.__wayfindId) && imageAnnotations.some((a) => a.__wayfindEvent) && imageAnnotations.some((a) => a.title === "Your location"), "probe covers a place, an event and the origin pin");
assert.ok(imageAnnotations.every((a) => a.calloutEnabled === false), "no ImageAnnotation asks Apple Maps to position a callout it cannot measure");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-2").calloutEnabled, false, "the pin selected before it reaches the map has no callout");
assert.ok(placePins.every((a) => a.image?.[1]?.startsWith("data:image/svg+xml")), "every place pin uses the shared vector teardrop");
assert.equal(new Set(placePins.slice(0, 3).map((a) => a.image[1])).size, 3, "restaurant, cafe and stay pins retain distinct vector category designs");
assert.ok(placePins.every((a) => a.clusteringIdentifier === "wayfind-places"), "all result annotations participate in native clustering");

assert.deepEqual(controller.map.overlays.map((o) => Math.round(o.radius / 1609.344)), [5, 10, 15, 20], "the fixed 5/10/15/20-mile scale is rendered with native overlays");
assert.ok(controller.map.overlays.every((o) => o.style instanceof Style && o.style.strokeColor === "#F97316"), "rings have a visible native MapKit style");
const ringLabels = controller.map.annotations.filter((a) => /mile distance ring/.test(a.accessibilityLabel || ""));
assert.equal(ringLabels.length, 4, "every distance ring has an accessible 5/10/15/20-mile label");
assert.deepEqual(ringLabels.map((a) => a.accessibilityLabel), ["5 mile distance ring", "10 mile distance ring", "15 mile distance ring", "20 mile distance ring"], "ring labels preserve the fixed scale");
assert.deepEqual(controller.map.padding, new Padding(150, 68, 150, 12), "native MapKit content is inset clear of overlay controls and drawers");
assert.equal(controller.map.options.showsZoomControl, false, "Apple MapKit native zoom control is disabled so no +/- widget floats in the map discovery interior");
assert.equal(/NavigationControl/.test(readFileSync(new URL("../app/components/MapView.js", import.meta.url), "utf8")), false, "MapLibre 3D does not mount a floating NavigationControl zoom widget");

controller.map.listeners.get("select")({ annotation: placePins[1] });
assert.equal(selected.id, "p-1", "select returns the original place object");
const eventPin = controller.map.annotations.find((a) => a.__wayfindEvent);
controller.map.listeners.get("select")({ annotation: eventPin });
assert.equal(selectedEvent.id, "e-1", "event selection remains independently routed");
controller.map.listeners.get("select")({ annotation: { memberAnnotations: [placePins[0], placePins[1]] } });
assert.deepEqual(controller.map.shown, [placePins[0], placePins[1]], "tapping a native cluster asks MapKit to reveal all members");
controller.map.listeners.get("select")({ annotation: { memberAnnotations: [placePins[0], { ...placePins[1], coordinate: placePins[0].coordinate }] } });
assert.equal(selected.id, "p-0", "an exact-coordinate cluster opens a member whose shared list can page through co-located results");

await new Promise((resolve) => setTimeout(resolve, 1));
assert.equal(viewports.length, 1, "the initial settled viewport is reported even before a user pans");
assert.deepEqual(viewports[0], { north: 27.66, south: 26.94, east: -82.08, west: -82.92 }, "viewport bounds come from MapKit's achieved region");
assert.equal(area, null, "the initial region does not offer a redundant area search");

controller.map.region = new CoordinateRegion(new Coordinate(27.4, -82.5), new CoordinateSpan(0.2, 0.3));
controller.map.listeners.get("region-change-end")();
assert.deepEqual(area, { lat: 27.4, lng: -82.5, bounds: { north: 27.5, south: 27.299999999999997, east: -82.35, west: -82.65 } }, "a settled pan reports center and the same achieved bounds");
assert.equal(viewports.length, 2, "every settled viewport reaches the area data callback");

controller.focusOn({ lat: 27.9, lng: -82.1 }, "p-4");
assert.equal(controller.map.focused.center.latitude, 27.9, "focus moves the native camera without rebuilding annotations");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-4").selected, true, "focus selects the matching result");
assert.equal(selected.id, "p-0", "programmatic focusOn selection does not re-trigger user onSelect");
controller.selectId("p-7");
const pin7 = controller.map.annotations.find((a) => a.__wayfindId === "p-7");
assert.equal(pin7.selected, true, "selection updates in place without rebuilding the full annotation set");
assert.equal(selected.id, "p-0", "programmatic selectId (hover highlight) does not fire user onSelect even when MapKit dispatches select inside the selected setter");
assert.match(decodeURIComponent(pin7.image[1]), />9\.3<\/text>/, "in-place selection preserves the Score Pill Pin SVG text");
assert.equal(pin7.calloutEnabled, false, "native MapKit callout is disabled on SVG data-URL pins");

const clusterAnn = controller.map.annotationForCluster({
  coordinate: new Coordinate(27.3, -82.5),
  memberAnnotations: [placePins[0], placePins[1], placePins[2]],
});
assert.ok(clusterAnn, "annotationForCluster returns a custom stacked multi-spot pill for 2+ members");
assert.equal(clusterAnn.calloutEnabled, false, "cluster annotation disables native callout");
const clusterSvg = decodeURIComponent(clusterAnn.image[1]);
assert.match(clusterSvg, /<rect x="7" y="2"[^>]*stroke="#F97316"/, "cluster badge renders stacked back-pill offset layer with orange accent");
assert.match(clusterSvg, />9\.3<\/text>/, "cluster pill displays highest member Wayfind score");
assert.match(clusterSvg, />\+2<\/text>/, "cluster pill displays +N additional spot count");
assert.match(clusterAnn.accessibilityLabel, /^3 places here, top Wayfind score 9\.3$/, "cluster accessibilityLabel states count and top score");
assert.equal(controller.map.annotationForCluster({ memberAnnotations: [placePins[0]] }), null, "single member does not produce a cluster badge");

// Dominant family (>= 60%) carries that category color & icon; unscored cluster falls back to "N spots".
const foodPins = placePins.filter((a) => a.__wayfindFamily === "food");
const dominantCluster = controller.map.annotationForCluster({
  coordinate: new Coordinate(27.3, -82.5),
  memberAnnotations: [foodPins[0], foodPins[1], placePins[1]],
});
const dominantSvg = decodeURIComponent(dominantCluster.image[1]);
assert.ok(dominantSvg.includes('fill="#F97316"') && dominantSvg.includes("M3 2V9Q3 12 6 12V22H8V12"), "dominant >=60% food cluster uses food category badge & fork/knife vector");
const unscoredCluster = controller.map.annotationForCluster({
  coordinate: new Coordinate(27.3, -82.5),
  memberAnnotations: [
    { coordinate: new Coordinate(27.3, -82.5), __wayfindFamily: "culture", __wayfindScore: null },
    { coordinate: new Coordinate(27.3, -82.5), __wayfindFamily: "culture", __wayfindScore: null },
    { coordinate: new Coordinate(27.3, -82.5), __wayfindFamily: "culture", __wayfindScore: null },
  ],
});
assert.match(decodeURIComponent(unscoredCluster.image[1]), />3 spots<\/text>/, "unscored cluster pill shows '3 spots', never a bare number circle");
assert.equal(unscoredCluster.accessibilityLabel, "3 places here", "unscored cluster accessibilityLabel omits score cleanly");

// Co-located plaza cluster (<= 0.006 deg) invokes onSelectCluster sorted best-first;
// wide multi-neighborhood cluster (> 0.006 deg) zooms cleanly with map.showItems.
{
  let plazaReceived = null;
  const plazaPlaces = [
    { id: "plaza-low", name: "Plaza Low", lat: 27.581, lng: -82.421, primaryType: "restaurant", wfScore: 92, governed_score: 92 },
    { id: "plaza-top", name: "Plaza Top", lat: 27.582, lng: -82.422, primaryType: "restaurant", wfScore: 96, governed_score: 96 },
    { id: "plaza-mid", name: "Plaza Mid", lat: 27.5815, lng: -82.4215, primaryType: "restaurant", wfScore: 94, governed_score: 94 },
    { id: "far-spot", name: "Far Spot", lat: 27.62, lng: -82.42, primaryType: "restaurant", wfScore: 95, governed_score: 95 },
  ];
  const plazaCtrl = createAppleExplorerController({
    mapkit, container: {}, center: { lat: 27.58, lng: -82.42 }, places: plazaPlaces,
    category: "food", showOrigin: false,
    onSelect: () => {},
    onSelectCluster: (list) => { plazaReceived = list; },
  });
  const pAnns = plazaCtrl.map.annotations.filter((a) => a.__wayfindId);
  const byId = new Map(pAnns.map((a) => [a.__wayfindId, a]));
  plazaCtrl.map.shown = null;
  plazaCtrl.map.listeners.get("select")({ annotation: { memberAnnotations: [byId.get("plaza-low"), byId.get("plaza-top"), byId.get("plaza-mid")] } });
  assert.deepEqual(plazaReceived?.map((p) => p.id), ["plaza-top", "plaza-mid", "plaza-low"], "co-located plaza cluster (<= 0.006 deg) opens all spots sorted best-first via onSelectCluster");
  assert.equal(plazaCtrl.map.shown, null, "co-located plaza cluster does not needlessly zoom when onSelectCluster handles it");
  plazaReceived = null;
  plazaCtrl.map.listeners.get("select")({ annotation: { memberAnnotations: [byId.get("plaza-top"), byId.get("far-spot")] } });
  assert.equal(plazaReceived, null, "wide neighborhood cluster (> 0.006 deg) zooms instead of calling onSelectCluster");
  assert.equal(plazaCtrl.map.shown?.length, 2, "wide neighborhood cluster calls map.showItems to separate pins");
  plazaCtrl.destroy();
}
const mapViewClusterSrc = readFileSync(new URL("../app/components/MapView.js", import.meta.url), "utf8");
assert.match(mapViewClusterSrc, /"circle-color": "#0F172A"[\s\S]{0,160}"circle-stroke-color": "#F97316"/, "3D MapView clusters use Wayfind obsidian + orange rim");
assert.match(mapViewClusterSrc, /\["concat", \["get", "point_count_abbreviated"\], " spots"\]/, "3D MapView cluster labels say 'N spots' instead of a bare number");

// Annotation diffing verification: unchanged places keep their exact annotation instance,
// while coordinate, category, or score changes replace the annotation cleanly, and
// updated place objects with identical signatures update the selection callback payload.
const retainedPin0 = controller.map.annotations.find((a) => a.__wayfindId === "p-0");
const retainedPin1 = controller.map.annotations.find((a) => a.__wayfindId === "p-1");
const updatedPlace0 = { ...places[0], extraTag: "fresh-payload" };
const movedPlace1 = { ...places[1], lat: 27.355 };
const rescoredPlace2 = { ...places[2], governed_score: 98, wfScore: 98 };
const recategorizedPlace3 = { ...places[3], primaryType: "bar", category: "nightlife" };
const addedPlace = { id: "p-added", name: "Added Place", lat: 27.31, lng: -82.51, primaryType: "bakery", governed_score: 95, wfScore: 95 };
const unscoredPlace = { id: "p-noscore", name: "Unscored Place", lat: 27.32, lng: -82.52, primaryType: "park" };

controller.update({
  center: { lat: 27.3, lng: -82.5 },
  places: [updatedPlace0, movedPlace1, rescoredPlace2, recategorizedPlace3, addedPlace, unscoredPlace],
  category: "food",
  rings: false,
  showOrigin: false,
  fit: true,
});
assert.equal(controller.map.annotations.length, 6, "updates keep exact active count and remove omitted annotations");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-0"), retainedPin0, "unchanged place retains the exact native annotation instance without flicker");
controller.map.listeners.get("select")({ annotation: retainedPin0 });
assert.equal(selected.extraTag, "fresh-payload", "retaining an annotation updates its bound place payload so stale data is never returned");
assert.notEqual(controller.map.annotations.find((a) => a.__wayfindId === "p-1"), retainedPin1, "moved coordinate replaces the annotation");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-1").coordinate.latitude, 27.355, "moved annotation uses the new coordinate");
assert.match(decodeURIComponent(controller.map.annotations.find((a) => a.__wayfindId === "p-2").image[1]), />9\.8<\/text>/, "changed score updates the Score Pill Pin SVG");
assert.equal(controller.map.annotations.find((a) => a.__wayfindId === "p-3").__wayfindFamily, "drinks", "changed category updates the marker family");
assert.ok(controller.map.annotations.find((a) => a.__wayfindId === "p-added"), "newly added place is mounted");
const unscoredPin = controller.map.annotations.find((a) => a.__wayfindId === "p-noscore");
assert.equal(unscoredPin.__wayfindScore, null, "missing score receives null score fallback");
assert.match(decodeURIComponent(unscoredPin.image[1]), /viewBox="0 0 34 46"/, "missing score falls back cleanly to the standard teardrop pin");

controller.update({ center: { lat: 27.35, lng: -82.45 }, places: [{ ...places[3], id: "p-new" }, ...places.slice(0, 2)], category: "food", rings: false, showOrigin: true, fit: false });
assert.ok(controller.map.annotations.filter((a) => a instanceof MarkerAnnotation && !a.factory).every((a) => a.calloutEnabled === false), "annotations added by a later update (new place, new origin) also have no callout");
controller.update({ center: { lat: 27.3, lng: -82.5 }, places: places.slice(0, 2), category: "food", rings: false, showOrigin: false, fit: true });
assert.equal(controller.map.annotations.length, 2, "updates replace stale annotations instead of accumulating them");
assert.equal(controller.map.overlays.length, 0, "updates remove obsolete rings");
assert.equal(controller.map.shown.length, 2, "explicit fit frames the current annotations");

// A PROGRAMMATIC FIT IS NOT A PAN (2026-11-03, synthetic monitor red since #2079
// shipped 2026-10-31 22:44Z). showItems frames the list's pins; the settled
// center may sit miles from the search origin. That settle must NOT raise
// "Search this area" (it also hides the unpinned note), and a later real pan is
// measured from the FITTED center.
area = "unset";
controller.map.region = new CoordinateRegion(new Coordinate(27.9, -82.9), new CoordinateSpan(0.2, 0.3)); // far from the 27.3/-82.5 origin
controller.map.listeners.get("region-change-end")();
assert.equal(area, null, "the settle after a programmatic list fit never offers an area search");
controller.map.region = new CoordinateRegion(new Coordinate(27.905, -82.905), new CoordinateSpan(0.2, 0.3)); // a nudge well under the move threshold
controller.map.listeners.get("region-change-end")();
assert.equal(area, null, "a sub-threshold nudge after the fit still does not offer");
controller.map.region = new CoordinateRegion(new Coordinate(28.4, -82.9), new CoordinateSpan(0.2, 0.3)); // ~35 mi north of the fitted center
controller.map.listeners.get("region-change-end")();
assert.equal(area && area.lat, 28.4, "a real pan away from the FITTED center offers the area search");
controller.update({ center: { lat: 27.3, lng: -82.5 }, places: places.slice(0, 2), category: "food", rings: false, showOrigin: false, fit: false });
controller.map.region = new CoordinateRegion(new Coordinate(27.9, -82.9), new CoordinateSpan(0.2, 0.3));
controller.map.listeners.get("region-change-end")();
assert.equal(area && area.lat, 27.9, "leaving fit mode measures pans from the search origin again");

const selectListener = controller.map.listeners.get("select");
const selectedBeforeDestroy = selected;
controller.destroy();
assert.equal(controller.map.destroyed, true, "teardown destroys MapKit");
assert.equal(controller.map.annotations.length, 0, "teardown removes annotations");
assert.equal(controller.map.listeners.size, 0, "teardown removes selection and viewport listeners");
selectListener({ annotation: placePins[0] });
assert.equal(selected, selectedBeforeDestroy, "late native callbacks after teardown are inert");

assert.equal(appleMapBounds({ region: null }), null, "bounds fail closed until MapKit has a real region");
{
  // Compact (embedded) maps: small insets so a 340px box can still frame its
  // pins (Christmas lights map at continent zoom, 2026-11-13). Full screen
  // insets are unchanged for the map screen.
  const small = createAppleExplorerController({ mapkit, container: {}, center: { lat: 28.2, lng: -82.3 }, events: [{ id: "a", name: "A", lat: 27.3, lng: -82.5 }, { id: "b", name: "B", lat: 30.3, lng: -81.6 }], fit: true, showOrigin: false, compact: true });
  assert.deepEqual(small.map.padding, new Padding(16, 16, 28, 16), "a compact map uses small insets, not the full screen ones");
  assert.deepEqual(small.map.showOptions && small.map.showOptions.padding, new Padding(24, 20, 32, 20), "a compact map frames its pins with small padding");
  assert.ok(Array.isArray(small.map.shown) && small.map.shown.length >= 2, "a compact fit frames every pin");
  small.destroy();
  const { readFileSync } = await import("node:fs");
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  assert.ok(/<AppleExplorerMap compact /.test(strip(readFileSync(new URL("../app/components/ChristmasMap.js", import.meta.url), "utf8"))), "the Christmas lights map renders compact");
  assert.ok(/\.\.\.dataRef\.current, compact,/.test(strip(readFileSync(new URL("../app/components/AppleExplorerMap.js", import.meta.url), "utf8"))), "AppleExplorerMap passes compact to the controller");
}
{
  // Owner 2026-11-23: Your location renders the clean pulsing Wayfind Orange dot
  // (concentric #F97316 SVG fallback in headless Node, and pulsing DOM
  // mapkit.Annotation when document is available).
  const prevDoc = globalThis.document;
  const created = [];
  const head = { appendChild: (el) => created.push(el) };
  globalThis.document = {
    head,
    getElementById: () => null,
    createElement: (tag) => {
      const attrs = {};
      return { tagName: tag, className: "", id: "", textContent: "", innerHTML: "", attrs, setAttribute: (k, v) => { attrs[k] = v; } };
    },
  };
  try {
    const dotCtrl = createAppleExplorerController({
      mapkit, container: {}, center: { lat: 27.3, lng: -82.5 },
      places: [], category: "food", deviceLoc: { lat: 27.3, lng: -82.5 },
      events: [], showOrigin: true,
    });
    const dotAnn = dotCtrl.map.annotations.find((a) => a.title === "Your location");
    assert.ok(dotAnn instanceof Annotation && typeof dotAnn.factory === "function", "with document present, createAppleExplorerController uses mapkit.Annotation for Your location");
    assert.equal(dotAnn.displayPriority, 990, "Your location orange dot preserves displayPriority 990");
    assert.equal(dotAnn.calloutEnabled, false, "Your location annotation disables native MapKit callout");
    const el = dotAnn.factory();
    assert.equal(el.attrs["data-wf-location-dot"], "1", "Your location factory creates the pulsing orange dot element");
    assert.ok(el.innerHTML.includes("wf-loc-dot-pulse") && el.innerHTML.includes("wf-loc-dot-core"), "pulsing halo and orange core render inside Your location dot");
    dotCtrl.destroy();
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
  const headlessCtrl = createAppleExplorerController({
    mapkit, container: {}, center: { lat: 27.3, lng: -82.5 },
    places: [], category: "food", deviceLoc: { lat: 27.3, lng: -82.5 },
    events: [], showOrigin: true,
  });
  const svgAnn = headlessCtrl.map.annotations.find((a) => a.title === "Your location");
  const svgText = decodeURIComponent(svgAnn.image[1]);
  assert.ok(svgText.includes("#F97316") && !svgText.includes("#0A84FF") && svgText.includes("<circle") && !svgText.includes("M17 0C7.6"), "headless fallback SVG for Your location is the #F97316 concentric orange dot (no #0A84FF or teardrop PIN_PATH)");
  headlessCtrl.destroy();

  // Compact event map (ChristmasMap) with deviceLoc + showOrigin keeps fit framing strictly on the event pins.
  const xmasCtrl = createAppleExplorerController({
    mapkit, container: {}, center: { lat: 28.2, lng: -82.3 },
    events: [{ id: "e-a", name: "Lights A", lat: 28.5, lng: -81.4 }, { id: "e-b", name: "Lights B", lat: 28.6, lng: -81.3 }],
    deviceLoc: { lat: 25.76, lng: -80.19 }, showOrigin: true, fit: true, compact: true,
  });
  assert.equal(xmasCtrl.map.annotations.filter((a) => a.title === "Your location").length, 1, "ChristmasMap controller renders the orange user location dot when deviceLoc is present");
  assert.equal(xmasCtrl.map.shown.length, 2, "compact event fit frames the 2 event pins without stretching bounds to a distant user location dot");
  assert.ok(xmasCtrl.map.shown.every((a) => !!a.__wayfindEvent), "fit targets are strictly event annotations");
  xmasCtrl.destroy();
}

// Events at one venue are distinct: both are usable through the real cluster
// callback; a distant cluster still zooms rather than choosing arbitrarily.
{
  let selectedEvents = null;
  let selectedOne = null;
  const same = { venue: "Hall", lat: 27.301, lng: -82.501 };
  const events = [
    { id: "early", name: "Early show", date: "2026-12-26", ...same },
    { id: "late", name: "Late show", date: "2026-12-26", ...same },
    { id: "early", name: "Duplicate early", date: "2026-12-26", ...same },
    { id: "far", name: "Distant show", lat: 28.1, lng: -82.3 },
    { id: "wfc:fl26-amazing-grace-pumpkin-festival-2026", name: "Coarse location", ...same },
  ];
  const eventCtrl = createAppleExplorerController({
    mapkit, container: {}, center: same, events, showOrigin: false,
    onSelectEventCluster: (rows) => { selectedEvents = rows; },
    onSelectEvent: (row) => { selectedOne = row; },
  });
  const pins = eventCtrl.map.annotations.filter((a) => a.__wayfindEvent);
  assert.deepEqual(pins.map((p) => p.__wayfindEvent), ["early", "late", "far"], "distinct co-located event IDs survive; duplicate/coarse IDs do not");
  const cluster = eventCtrl.map.annotationForCluster({ coordinate: pins[0].coordinate, memberAnnotations: pins.slice(0, 2) });
  assert.equal(cluster.title, "2 events", "native event cluster title is truthful");
  assert.equal(cluster.accessibilityLabel, "2 events here", "native event cluster label is truthful");
  assert.match(decodeURIComponent(cluster.image[1]), />2 events<\/text>/, "visible cluster pill says events");
  eventCtrl.map.listeners.get("select")({ annotation: { memberAnnotations: pins.slice(0, 2) } });
  assert.deepEqual(selectedEvents?.map((event) => event.id), ["early", "late"], "tap reveals both exact-coordinate events");
  assert.equal(eventCtrl.map.shown, undefined, "co-located event cluster never pointlessly zooms");
  assert.equal(selectedOne, null, "chooser never opens an arbitrary event");
  selectedEvents = null;
  eventCtrl.map.listeners.get("select")({ annotation: { memberAnnotations: [pins[0], pins[2]] } });
  assert.equal(selectedEvents, null, "wide event cluster zooms, not chooser");
  assert.deepEqual(eventCtrl.map.shown, [pins[0], pins[2]], "wide event cluster zoom targets all members");
  eventCtrl.map.listeners.get("select")({ annotation: pins[1] });
  assert.equal(selectedOne?.id, "late", "individual event selection still works");
  eventCtrl.destroy();
  const fallbackCtrl = createAppleExplorerController({ mapkit, container: {}, center: same, events: events.slice(0, 2), showOrigin: false, onSelectEvent: (event) => { selectedOne = event; } });
  fallbackCtrl.map.listeners.get("select")({ annotation: { memberAnnotations: fallbackCtrl.map.annotations } });
  assert.equal(selectedOne?.id, "early", "legacy callers without a chooser still receive a selectable event");
  fallbackCtrl.destroy();
  assert.match(componentSource, /onSelectEventCluster:\s*\(members\) => setEventClusterKeys\(members\.map\(appleEventKey\)\)/, "all AppleExplorerMap callers, including compact ChristmasMap, get the chooser");
  assert.match(componentSource, /uniqueAppleExplorerEvents\(events\)\.filter\(\(event\) => eventClusterKeys\.includes\(appleEventKey\(event\)\)\)/, "chooser resolves against current event data only");
  assert.match(componentSource, /clusterEvents\.map\(\(event\) => <button[^\n]*onClick=\{\(\) => \{ closeEventCluster\(\); callbacksRef\.current\.onSelectEvent\?\.\(event\)/, "every event has an individual accessible native button routed to the existing selection callback");
  assert.match(componentSource, /eventClusterRef\.current\?\.focus\(\)/, "chooser receives keyboard focus after opening");
  assert.match(componentSource, /closeEventCluster = \(\) => \{ setEventClusterKeys\(\[\]\); hostRef\.current\?\.focus\(\); \}/, "dismiss and selection return focus to the map");
  assert.match(componentSource, /event\.key === "Escape"[^\n]*closeEventCluster\(\)/, "Escape dismisses the chooser without intercepting unrelated keys");
  const screenSource = readFileSync(new URL("../app/components/screens/Map.js", import.meta.url), "utf8");
  assert.match(screenSource, /if \(!map3D\) mapEvents = uniqueAppleExplorerEvents\(src\)/, "Apple main event feed no longer collapses venue coordinates before clustering");
}

// A fit key must represent the actual geometry, not the order or score. The
// second fit's settled viewport remains a programmatic change, not a pan.
{
  const center = { lat: 27.30, lng: -82.50 };
  const a = { id: "a", name: "A", ...center, wfScore: 92 };
  const b = { id: "b", name: "B", lat: 27.31, lng: -82.51, wfScore: 91 };
  let area = "unset";
  const fitCtrl = createAppleExplorerController({ mapkit, container: {}, center, places: [a, b], fit: true, showOrigin: false, onAreaChange: (value) => { area = value; } });
  assert.equal(fitCtrl.map.showCalls, 1, "initial fit happens once");
  fitCtrl.update({ center, places: [a, { ...b, wfScore: 98 }], fit: true, showOrigin: false, selectedId: "b" });
  assert.equal(fitCtrl.map.showCalls, 1, "selection and score-only change never refit");
  const moved = { ...b, lat: 28.20, lng: -82.30 };
  fitCtrl.update({ center, places: [a, moved], fit: true, showOrigin: false });
  assert.equal(fitCtrl.map.showCalls, 2, "same ID with corrected coordinate refits exactly once");
  assert.equal(fitCtrl.map.shown.find((item) => item.__wayfindId === "b").coordinate.latitude, 28.20, "fit uses new coordinate");
  fitCtrl.update({ center, places: [moved, a], fit: true, showOrigin: false });
  assert.equal(fitCtrl.map.showCalls, 2, "same geometry in different order never refits");
  fitCtrl.map.region = new CoordinateRegion(new Coordinate(27.9, -82.9), new CoordinateSpan(0.2, 0.3));
  fitCtrl.map.listeners.get("region-change-end")();
  assert.equal(area, null, "coordinate correction fit settle never raises unsolicited area search");
  fitCtrl.update({ center, places: [], fit: true, showOrigin: false });
  fitCtrl.update({ center, places: [a, moved], fit: true, showOrigin: false });
  assert.equal(fitCtrl.map.showCalls, 3, "empty then restored geometry gets a fresh fit");
  fitCtrl.destroy();
}
console.log("test-apple-explorer-map: OK — full result set, numeric coordinates, score pills, diffing, clustering, rings, selection, viewport reporting, focus, updates, orange-dot origin, and teardown");
