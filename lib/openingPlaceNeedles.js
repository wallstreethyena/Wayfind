// Search needles for an opening's inventory name. Pure. The trailing town is
// dropped so "Swell Coffee Largo" looks up "Swell Coffee", and a shorter
// leading pair is added so an accented inventory name ("Alma de España")
// still meets "Alma de Espana".
export function openingSearchNeedles(entry) {
  const name = String(entry && entry.name || "").replace(/[%*_,"\\()+]/g, " ").replace(/\s+/g, " ").trim();
  const city = String(entry && entry.city || "").trim();
  let core = name;
  if (city && core.toLowerCase().endsWith(city.toLowerCase())) {
    const cut = core.slice(0, core.length - city.length).replace(/[\s,.-]+$/g, "").trim();
    if (cut.length >= 4) core = cut;
  }
  if (core.length < 4) return [];
  const needles = [`*${core}*`];
  const words = core.split(" ").filter(Boolean);
  if (words.length >= 2) {
    const short = words[0] + " " + words[1];
    if (short !== core && short.length >= 4) needles.push(`*${short}*`);
  }
  return needles;
}
