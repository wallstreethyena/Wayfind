// Stable identity for the homepage hook fetch. The first twenty ids are
// sorted so a reshuffle of the same places does not look like a new list.

export function hookSourceSignature(ids) {
  const list = Array.isArray(ids) ? ids : [];
  return list.map((id) => (id == null ? "" : String(id).trim())).filter(Boolean).sort().join("|");
}
