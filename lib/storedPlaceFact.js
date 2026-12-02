import { cityValue } from "./placeCity.js";

const placeholder = /^(?:unknown|unavailable|not available|not provided|none|null|n\/?a|tbd|other|unspecified)$/i;
const genericTypes = new Set(["establishment", "point_of_interest", "place"]);
function recorded(value) {
  const s = typeof value === "string" ? value.trim() : "";
  return s && !placeholder.test(s) ? s : "";
}

// Use the business's own inventory row. The surrounding page's city and metro
// are discovery areas, and can be miles from this branch.
export function storedPlaceFact(row) {
  if (row?.status !== "OPERATIONAL" || row.needs_review !== false || row.excluded === true) return "";
  const address = recorded(row.official_address);
  const street = address.split(",")[0];
  if (/\d/.test(street) && /\p{L}/u.test(street)) return "Address · " + address;

  const postal = cityValue(recorded(row.postal_city));
  if (postal) return "Postal city · " + postal;
  const locality = cityValue(recorded(row.locality));
  if (locality) return "Location · " + locality;

  // The county field also contains jurisdiction names such as Greater London.
  // Use the stored name without inventing a jurisdictional suffix.
  const area = recorded(row.county);
  if (area && /^[\p{L}][\p{L}\p{M} .’'-]+$/u.test(area)) return "Area · " + area;
  const type = recorded(row.primary_type).toLowerCase();
  if (!/^[a-z]+(?:_[a-z]+)*$/.test(type) || genericTypes.has(type)) return "";
  return "Place type · " + type.replaceAll("_", " ");
}
