// Town centres for plans that name a town but no exact spot (a ghost tour's
// meeting point, a dinner pick). The map draws ONE pin per town and says so:
// a town centre is never shown as a plan's own address.
const TOWNS = {
  Tampa: [27.9506, -82.4572], "St. Petersburg": [27.7709, -82.6362], Clearwater: [27.9659, -82.8001], "Safety Harbor": [27.9909, -82.6932],
  "Tarpon Springs": [28.1461, -82.7568], Dunedin: [28.0197, -82.7718], "St. Pete Beach": [27.7253, -82.7412], "Apollo Beach": [27.7731, -82.4076],
  Sarasota: [27.3364, -82.5307], Bradenton: [27.4989, -82.5748], "Siesta Key": [27.2676, -82.5465], "Longboat Key": [27.4125, -82.659], "Anna Maria": [27.5311, -82.7334],
  Orlando: [28.5384, -81.3789], "Lake Buena Vista": [28.3936, -81.5386], "Winter Park": [28.5999, -81.3392], "Winter Garden": [28.5653, -81.5862],
  "Mount Dora": [28.8025, -81.6445], Sanford: [28.8029, -81.2695], Kissimmee: [28.292, -81.4076], Apopka: [28.6934, -81.5322],
  Miami: [25.7617, -80.1918], "Miami Beach": [25.7907, -80.13], "Coral Gables": [25.7215, -80.2684], "Fort Lauderdale": [26.1224, -80.1373],
  "Boca Raton": [26.3683, -80.1289], "West Palm Beach": [26.7153, -80.0534], "Palm Beach": [26.7056, -80.0364], "Lake Worth Beach": [26.6168, -80.0684],
  Naples: [26.142, -81.7948], "Bonita Springs": [26.3398, -81.7787], "Fort Myers": [26.6406, -81.8723],
  Jacksonville: [30.3322, -81.6557], "St. Augustine": [29.8921, -81.311], "Daytona Beach": [29.2108, -81.0228], "Cocoa Beach": [28.32, -80.6076],
  "Merritt Island": [28.3581, -80.6823], Titusville: [28.6122, -80.8076], "Orange City": [28.9489, -81.2987], "Crystal River": [28.9025, -82.5926], "Weeki Wachee": [28.5158, -82.573],
  "Panama City Beach": [30.1766, -85.8055], Destin: [30.3935, -86.4958], Pensacola: [30.4213, -87.2169], "Key West": [24.5551, -81.78], "Big Pine Key": [24.6699, -81.3539],
};

/** "Ybor City, Tampa" and "Downtown Tampa" are Tampa. Unknown towns are null, never a guess. */
export function floridaTown(city) {
  const text = String(city || "").replace(/,?\s*(?:FL|Florida)\b.*$/i, "").trim();
  for (const part of [text, text.replace(/^Downtown\s+/i, ""), ...text.split(",").map((s) => s.trim())]) {
    if (Object.hasOwn(TOWNS, part)) return { name: part, lat: TOWNS[part][0], lng: TOWNS[part][1] };
  }
  return null;
}

/** One pin per town for the rows given, each naming its plans in the page's order. */
export function townPins(rows) {
  const pins = new Map();
  for (const row of rows) {
    const town = floridaTown(row.city);
    if (!town) continue;
    if (!pins.has(town.name)) pins.set(town.name, { id: "town-" + town.name, town: true, city: town.name, lat: town.lat, lng: town.lng, plans: [] });
    pins.get(town.name).plans.push({ id: row.id, name: row.name });
  }
  return [...pins.values()].map((pin) => ({ ...pin, name: pin.plans.length === 1 ? pin.plans[0].name : `${pin.plans.length} plans in ${pin.city}` }));
}
