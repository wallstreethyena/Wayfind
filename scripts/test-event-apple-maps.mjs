#!/usr/bin/env node
import { mapPinUrl } from "../lib/mapPinStandard.js";
// Runtime contract for the event-only MapKit JS session. The fake SDK mirrors
// MapKit JS 6's promise-returning service calls, so cancellation, stale
// responses, timeout handling, and teardown are exercised rather than inferred.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { createAppleMapController } from "../lib/appleMapsRuntime.js";
import { formatDistance, formatDuration, routeSummary, validateRouteInput } from "../lib/appleEventRouting.js";
import { EVENT_MAP_FAMILY, eventMapFamily, eventMapGlyph, eventStayMapPins, mergeEventMapPlaces } from "../lib/eventMapPlaces.js";

const venue = { name: "Fixture Hall", lat: 27.3, lng: -82.5 };
const callbacks = [];
const searches = [];
const maps = [];
class FakeMap {
  constructor() { this.overlays = []; this.annotations = []; this.removed = false; this.showCalls = 0; maps.push(this); }
  addAnnotations(items) { this.annotations.push(...items); }
  addEventListener(name, fn) { this.listener = { name, fn }; }
  removeEventListener() { this.listener = null; }
  addOverlay(overlay) { this.overlays.push(overlay); }
  removeOverlay(overlay) { this.overlays = this.overlays.filter((x) => x !== overlay); }
  removeAnnotations(items) { const removing = new Set(items || []); this.annotations = this.annotations.filter((item) => !removing.has(item)); }
  showItems(items, options) { this.showCalls += 1; this.shown = items; this.showOptions = options; }
  setRegionAnimated(region, animated) { this.region = region; this.cameraAnimated = animated; }
  destroy() { this.removed = true; }
}
class FakeCoordinate { constructor(latitude, longitude) { this.latitude = latitude; this.longitude = longitude; } }
class FakeCoordinateSpan { constructor(latitudeDelta, longitudeDelta) { Object.assign(this, { latitudeDelta, longitudeDelta }); } }
class FakeCoordinateRegion { constructor(center, span) { Object.assign(this, { center, span }); } }
class FakeAnnotation { constructor(coordinate, options) { this.coordinate = coordinate; Object.assign(this, options); } }
class FakePadding { constructor(top, right, bottom, left) { Object.assign(this, { top, right, bottom, left }); } }
class FakeDirections {
  route(request) { return new Promise((resolve, reject) => callbacks.push({ request, resolve, reject, directions: this })); }
  cancel(request) { this.cancelledRequest = request; }
}
FakeDirections.Transport = { Automobile: "Automobile" };
class FakeSearch {
  search(query) { return new Promise((resolve, reject) => searches.push({ query, resolve, reject, search: this })); }
  cancel(request) { this.cancelledRequest = request; }
}
const fakeKit = { Map: FakeMap, Coordinate: FakeCoordinate, CoordinateSpan: FakeCoordinateSpan, CoordinateRegion: FakeCoordinateRegion, ImageAnnotation: FakeAnnotation, Directions: FakeDirections, Search: FakeSearch, Style: class Style { constructor(options) { Object.assign(this, options); } }, Padding: FakePadding };
let pass = 0;
const check = (condition, message) => { assert.ok(condition, message); pass += 1; };

check(validateRouteInput(" Sarasota ", venue).ok, "typed origin accepts a trimmed starting point");
check(!validateRouteInput("", venue).ok && !validateRouteInput({ lat: 0, lng: 0 }, venue).ok, "empty and zero origins are rejected");
check(formatDistance(1609.344) === "1.0 mi" && formatDuration(3900) === "1 hr 5 min", "distance and ETA formatting is stable");
check(routeSummary({ polyline: {}, distance: 1000, expectedTravelTime: 600 }).distanceLabel === "0.6 mi", "a route with geometry produces a display summary");
check(routeSummary({ distance: 1000, expectedTravelTime: 600 }) === null, "a route without geometry is rejected");

const stays = eventStayMapPins([
  { id: 7, name: "Exact stay", detailHref: "/p/7", lat: 27.4, lng: -82.4 },
  { id: "7", name: "Duplicate card", detailHref: "/p/duplicate", lat: 27.5, lng: -82.5 },
  { id: "no-coordinate", name: "Not rendered", detailHref: "/p/no-coordinate" },
]);
const merged = mergeEventMapPlaces([
  { id: "food", name: "Dinner", href: "/p/food", lat: 27.31, lng: -82.49, cat: "Restaurant" },
  { id: "food", name: "Duplicate nearby", href: "/p/duplicate", lat: 27.32, lng: -82.48, cat: "Restaurant" },
  { id: "7", name: "Nearby copy", href: "/p/nearby-7", lat: 27.4, lng: -82.4, cat: "To do" },
], stays);
check(stays.length === 1 && stays[0].id === "7" && stays[0].href === "/p/7" && stays[0].mapRank === 1, "hotel pins preserve the exact rendered card identity, href and order while deduping provider ID types");
check(merged.length === 2 && merged[0].id === "food" && merged[1].id === "7" && merged[1].href === "/p/7", "nearby and stay pins have one identity each, with the exact stay card winning an overlap");
check(eventMapFamily(merged[0]) === "food" && eventMapFamily({ cat: "Night out" }) === "drinks" && eventMapFamily({ cat: "To do" }) === "culture" && eventMapFamily(stays[0]) === "stay", "event category filters classify the same nearby and stay rows the map draws");
check(eventMapGlyph(stays[0]) === EVENT_MAP_FAMILY.stay.icon && EVENT_MAP_FAMILY.stay.color === "#058ADB" && EVENT_MAP_FAMILY.food.color === "#F97316" && EVENT_MAP_FAMILY.cafe.color === "#A66A3F", "event pin presentation matches the blue-bed, orange-food and brown-coffee reference families");

let selected = null; const errors = [];
const controller = createAppleMapController({ mapkit: fakeKit, container: { clientWidth: 390, clientHeight: 340 }, venue, picks: [{ id: "pick-1", name: "Nearby", lat: 27.31, lng: -82.49, cat: "Restaurant" }], onSelect: (id) => { selected = id; }, onError: (message) => errors.push(message) });
check(controller.map.annotations.length === 2 && controller.map.annotations[0].image[1] === mapPinUrl("food") && !controller.map.annotations[0].anchorOffset && controller.map.annotations[1].image[1] === mapPinUrl("event"), "venue star and a white-on-orange food pictogram share one native Apple map");
controller.map.listener.fn({ annotation: controller.map.annotations[0] });
check(selected === "pick-1", "nearby annotation selection reaches the UI callback");

const first = controller.routeFromCoordinate({ lat: 27.4, lng: -82.4 });
const second = controller.routeFromCoordinate({ lat: 27.5, lng: -82.3 });
callbacks[0].resolve({ routes: [{ polyline: { id: "stale" }, distance: 1, expectedTravelTime: 1 }] });
await assert.rejects(first, /cancelled/);
check(callbacks[0].directions.cancelledRequest, "a superseded route request settles as cancelled and cancels its returned MapKit promise");
callbacks[1].resolve({ routes: [{ polyline: { id: "current", boundingMapRect: {} }, distance: 3218.688, expectedTravelTime: 3900 }] });
const current = await second;
check(current.distanceLabel === "2.0 mi" && current.etaLabel === "1 hr 5 min" && controller.map.overlays[0].id === "current" && controller.map.overlays[0].style.strokeColor === "#0F9F8A" && controller.map.shown[2].id === "current" && controller.map.showOptions.animate === true && controller.map.showOptions.padding instanceof FakePadding && controller.map.showOptions.padding.top === 60, "current route geometry, distance, ETA, MapKit stroke style, and real MapKit showItems fit options are applied to the same map");

const contentAnnotations = () => controller.map.annotations.filter((a) => !a.__wayfindOrigin);
const originAnnotations = () => controller.map.annotations.filter((a) => a.__wayfindOrigin);
check(originAnnotations().length === 1 && originAnnotations()[0].image[1] === mapPinUrl("location") && decodeURIComponent(originAnnotations()[0].image[1]).includes("#F97316"), "routeFromCoordinate places a single Wayfind Orange location dot at the route origin");
controller.setUserLocation({ lat: 27.5, lng: -82.3 });
check(originAnnotations().length === 1, "calling setUserLocation at the same origin never duplicates the orange dot");
controller.setUserLocation({ lat: 27.55, lng: -82.35 });
check(originAnnotations().length === 1 && originAnnotations()[0].coordinate.latitude === 27.55, "updating user location replaces the single orange dot cleanly");
controller.map.listener.fn({ annotation: originAnnotations()[0] });
check(selected === "pick-1", "tapping the non-interactive orange origin dot never clears or hijacks place selection");

const routeOverlay = controller.map.overlays[0];
const routeFitCalls = controller.map.showCalls;
controller.setPicks([
  { id: 22, name: "Blue stay", lat: 27.33, lng: -82.47, mapKind: "stay", mapRank: 1, cat: "Hotel" },
  { id: "22", name: "Duplicate stay", lat: 27.34, lng: -82.46, mapKind: "stay", mapRank: 2, cat: "Hotel" },
  { id: "coffee", name: "Coffee", lat: 27.32, lng: -82.48, primaryType: "coffee_shop" },
]);
const streamedStay = controller.map.annotations.find((annotation) => annotation.__wayfindId === "22");
check(contentAnnotations().length === 3 && originAnnotations().length === 1 && controller.map.annotations.some((annotation) => annotation.image[1] === mapPinUrl("event")) && !controller.map.annotations.some((annotation) => annotation.__wayfindId === "pick-1"), "setPicks replaces only place annotations, dedupes streamed IDs, retains the venue and single orange origin dot");
check(streamedStay?.image[1] === mapPinUrl("stay") && decodeURIComponent(streamedStay.image[1]).includes('width="34" height="46"'), "a streamed hotel renders as the reference white-on-blue bed pin");
check(controller.map.overlays[0] === routeOverlay && controller.map.showCalls === routeFitCalls, "streamed hotel pins preserve the active route overlay and do not reset its fitted camera");
controller.map.listener.fn({ annotation: streamedStay });
check(selected === "22", "selection follows the normalized identity of a streamed pin");

const parking = [{ id: "parking:one", name: "Garage", lat: 27.3001, lng: -82.5001, distanceMeters: 15 }];
controller.setParkingMode(true, parking);
check(controller.map.region.span.latitudeDelta < 0.03 && controller.map.region.span.longitudeDelta < 0.03, "parking commits a local camera after fitting custom annotation images");
check(controller.map.cameraAnimated === false && controller.map.showOptions.animate === false, "parking cancels a previous wide camera animation instead of racing it");
check(contentAnnotations().length === 2 && originAnnotations().length === 1 && controller.map.annotations.some(a => a.image[1] === mapPinUrl("parking")), "parking mode retains the venue and orange user dot and uses the shared P pin");
check(controller.map.overlays.length === 0 && controller.map.shown.every(a => a !== routeOverlay), "parking view excludes the saved drive and unrelated places from camera bounds");
controller.selectParking("parking:one");
check(controller.map.annotations.find(a => a.__wayfindId === "parking:one").selected === true, "accessible list selection selects its actual parking pin");
controller.setPicks([{ id: "new-stay", name: "Late hotel", lat: 27.9, lng: -82.8, mapKind: "stay" }]);
check(!controller.map.annotations.some(a => a.__wayfindId === "new-stay"), "late hotel results cannot leak into parking mode");
controller.setParkingMode(false);
check(contentAnnotations().length === 2 && originAnnotations().length === 1 && controller.map.annotations.some(a => a.__wayfindId === "new-stay") && !controller.map.annotations.some(a => a.__wayfindId === "parking:one"), "leaving parking restores the latest regular picks without duplicate pins");
check(controller.map.overlays.length === 1 && controller.map.overlays[0] === routeOverlay && controller.map.shown.includes(routeOverlay), "leaving parking restores the saved drive and its bounds without another routing request");
controller.setParkingMode(false);
check(controller.map.overlays.length === 1 && contentAnnotations().length === 2 && originAnnotations().length === 1, "repeated normal-mode calls cannot duplicate restored overlays or annotations");
controller.setUserLocation(null);
check(originAnnotations().length === 0, "setUserLocation(null) removes the orange location dot cleanly");

const failing = controller.routeFromCoordinate({ lat: 27.4, lng: -82.4 });
callbacks[2].reject(new Error("quota"));
await assert.rejects(failing, /driving route/);
check(errors.length === 1, "provider route errors reach an honest visible error path");

const afterDestroy = controller.routeFromCoordinate({ lat: 27.4, lng: -82.4 });
const callbackCount = callbacks.length;
controller.destroy();
check(controller.map.removed && controller.map.listener === null && controller.map.annotations.length === 0, "destroy removes listeners, annotations, origin dot, overlays, and map resources");
await assert.rejects(afterDestroy, /cancelled/);
callbacks[callbackCount - 1].resolve({ routes: [{ polyline: {}, distance: 10, expectedTravelTime: 10 }] });
await Promise.resolve();
check(errors.length === 1, "callbacks after unmount are ignored and their promise is cancelled");

const timeoutController = createAppleMapController({ mapkit: fakeKit, container: { clientWidth: 390, clientHeight: 340 }, venue, requestTimeoutMs: 1 });
const timedRoute = timeoutController.routeFromCoordinate({ lat: 27.4, lng: -82.4 });
await assert.rejects(timedRoute, /timed out/);
check(callbacks.at(-1).directions.cancelledRequest, "a directions promise that never settles times out and is passed to MapKit cancel");
const timedSearch = timeoutController.searchAndRoute("Sarasota");
await assert.rejects(timedSearch, /timed out/);
check(searches.at(-1).search.cancelledRequest, "a search promise that never settles times out and is passed to MapKit cancel");
timeoutController.destroy();

const lateController = createAppleMapController({ mapkit: fakeKit, container: { clientWidth: 390, clientHeight: 340 }, venue, venueKind: "place" });
check(lateController.map.annotations[0].image[1] === mapPinUrl("other"), "ordinary place venues do not get an event star");
const lateRoute = lateController.routeFromCoordinate({ lat: 28, lng: -82 });
lateController.setParkingMode(true, parking);
callbacks.at(-1).resolve({ routes: [{ polyline: { id: "late-route" }, distance: 2000, expectedTravelTime: 120 }] });
await lateRoute;
check(lateController.map.overlays.length === 0 && !lateController.map.shown.some(a => a.id === "late-route"), "a drive finishing after parking opens cannot zoom the map back out");
lateController.setParkingMode(false);
check(lateController.map.overlays[0].id === "late-route", "late completed route remains available when returning from parking");
lateController.setParkingMode(true, parking);
lateController.destroy();
check(lateController.map.annotations.length === 0, "unmount removes parking pins as well as regular pins");

// Exercise the controller's real diagnostic wiring, not just a helper call.
const diagnosticLogs = [];
const savedInfo = console.info, savedWarn = console.warn;
try {
  console.info = (...args) => diagnosticLogs.push({ level: "info", args });
  console.warn = (...args) => diagnosticLogs.push({ level: "warning", args });
  for (const fails of [false, true]) {
    const recoveryKit = { ...fakeKit,
      PointOfInterestCategory: { Parking: "Parking" },
      PointOfInterestFilter: { including: (categories) => ({ including: categories }) },
      PointsOfInterestSearch: class { search() { return Promise.reject(new Error("HTTP 400 private-query")); } },
      Search: class { search() { return fails ? Promise.reject(new Error("fallback down")) : Promise.resolve({ places: [] }); } },
    };
    const diagnosticController = createAppleMapController({ mapkit: recoveryKit, container: { clientWidth: 390, clientHeight: 340 }, venue });
    if (fails) await assert.rejects(diagnosticController.searchParking(), /could not load nearby parking/);
    else await diagnosticController.searchParking();
    diagnosticController.destroy();
  }
} finally { console.info = savedInfo; console.warn = savedWarn; }
check(diagnosticLogs.length === 2 && diagnosticLogs[0].level === "info" && diagnosticLogs[1].level === "warning", "controller distinguishes completed parking recovery from terminal failure");
check(!JSON.stringify(diagnosticLogs).includes("private-query") && diagnosticLogs.every(row => row.args[1].reason === "request"), "controller emits enumerated causes without raw provider errors");

const dispatchCheck = { equal: (...args) => { assert.equal(...args); pass += 1; } };
// Execute the real reporting adapter, replacing only its Sentry import with IO.
const telemetry = [];
const breadcrumbs = [];
const consoleRows = [];
const diagnosticSource = readFileSync(new URL("../lib/mapDiagnostics.js", import.meta.url), "utf8")
  .replaceAll("export function ", "function ").replace('import("@sentry/nextjs")', "Promise.resolve(Sentry)");
const diagnosticContext = vm.createContext({ window: {}, process: { env: { NEXT_PUBLIC_SENTRY_DSN: "fixture" } },
  console: { warn: (...args) => consoleRows.push(["warning", ...args]), info: (...args) => consoleRows.push(["info", ...args]) },
  Sentry: { captureMessage: (message, options) => telemetry.push({ message, ...options }), addBreadcrumb: crumb => breadcrumbs.push(crumb) } });
vm.runInContext(diagnosticSource + ';reportMapServiceRecovery("parking-poi-fallback", "request");reportMapServiceIssue("parking-poi-fallback", "request");', diagnosticContext);
await new Promise(resolve => setTimeout(resolve, 0));
dispatchCheck.equal(telemetry.length, 1, "confirmed recovery never creates an unresolved Sentry issue");
dispatchCheck.equal(breadcrumbs.length, 1, "confirmed recovery retains one breadcrumb");
dispatchCheck.equal(breadcrumbs[0]?.message, "Wayfind map service recovered", "confirmed recovery has a distinct breadcrumb message");
dispatchCheck.equal(breadcrumbs[0]?.category, "map-service", "recovery breadcrumb has a bounded category");
dispatchCheck.equal(breadcrumbs[0]?.level, "info", "confirmed recovery is informational");
dispatchCheck.equal(telemetry[0]?.message, "Wayfind map service failure", "terminal failures retain the existing Sentry message");
dispatchCheck.equal(telemetry[0]?.level, "warning", "terminal failures retain warning severity");
dispatchCheck.equal(consoleRows.map(row => row[0]).join(","), "info,warning", "console severity also distinguishes recovered and failed operations");
dispatchCheck.equal(JSON.stringify(telemetry[0]?.tags), JSON.stringify({ service: "parking-poi-fallback", reason: "request" }), "failure diagnostics contain only enumerated service and reason tags");
dispatchCheck.equal(JSON.stringify(breadcrumbs[0]?.data), JSON.stringify({ service: "parking-poi-fallback", reason: "request" }), "recovery breadcrumbs contain only enumerated service and reason data");
// A water parade keeps its event pin while both driving inputs reach a public park on land.
{
  const viewingPark = { name: "Waterfront Park", lat: 29.5589218, lng: -81.1758554 };
  const waterway = { name: "Intracoastal Waterway", lat: 29.557924, lng: -81.176661, drivingDestination: viewingPark };
  const parade = createAppleMapController({ mapkit: fakeKit, container: { clientWidth: 390, clientHeight: 340 }, venue: waterway });
  const annotation = parade.map.annotations[0];
  check(annotation.title === waterway.name && annotation.coordinate.latitude === waterway.lat && annotation.coordinate.longitude === waterway.lng, "the boat parade keeps its waterway annotation");
  const fromGps = parade.routeFromCoordinate({ lat: 29.54, lng: -81.18 });
  const gps = callbacks.at(-1);
  check(gps.request.destination.latitude === viewingPark.lat && gps.request.destination.longitude === viewingPark.lng, "a GPS origin drives to Waterfront Park");
  gps.resolve({ routes: [{ polyline: {}, distance: 1800, expectedTravelTime: 360 }] });
  await fromGps;
  const fromAddress = parade.searchAndRoute("Palm Coast, FL");
  searches.at(-1).resolve({ places: [{ coordinate: { latitude: 29.54, longitude: -81.18 } }] });
  await Promise.resolve();
  const typed = callbacks.at(-1);
  check(typed !== gps && typed.request.destination.latitude === viewingPark.lat && typed.request.destination.longitude === viewingPark.lng, "a typed origin drives to the same spectator location");
  typed.resolve({ routes: [{ polyline: {}, distance: 1800, expectedTravelTime: 360 }] });
  await fromAddress;
  parade.destroy();
}
console.log(`test-event-apple-maps: OK — ${pass} assertions (category pins, exact/deduped card identity, streamed updates that preserve routes, MapKit JS 6 promises, cancellation, timeouts, and teardown)`);

// The place sheet and durable place page add explicit device controls to this controller.
execFileSync(process.execPath, ["--test", fileURLToPath(new URL("../tests/places/device-location.test.mjs", import.meta.url))], {
  // React selects its act() implementation when the test process imports it.
  env: { ...process.env, NODE_ENV: "test" },
  stdio: "inherit",
});
