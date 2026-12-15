import { openingCategory, openingPath, openingShelfPhoto, openingState, openingTile, openingWhen, openSinceLine } from "../../lib/grandOpenings.js";

// One opening on the /grand-openings pages. A plain link (no script): the
// picture or the designed tile, the COMING SOON banner when it is not open
// yet, the date in the corner, then what it is.
export default function OpeningCard({ entry, today, eager = false }) {
  const state = openingState(entry, today);
  const cat = openingCategory(entry);
  const tile = openingTile(entry, state);
  const when = openingWhen(entry, today);
  const since = state === "open" ? openSinceLine(entry, today) : "";
  return <a className="go-card" href={openingPath(entry.slug)} data-opening-card={entry.slug} data-opening-state={state || ""}>
    <div className="go-pic" style={{ background: tile.tint }}>
      {entry.photo
        ? <img src={openingShelfPhoto(entry)} alt={entry.photo.alt || ""} loading={eager ? "eager" : "lazy"} decoding="async" />
        : <><span className="go-pic-icon" aria-hidden="true">{tile.icon}</span><span className="go-pic-label" aria-hidden="true">{tile.label}</span></>}
      {when ? <span className="go-when">{when.label} {when.value}</span> : null}
      {state === "soon" ? <span className="go-ribbon">Coming soon</span> : null}
    </div>
    <div className="go-card-body">
      <p className="go-card-kicker">{cat.label} · {entry.city}{since ? " · " + since : ""}</p>
      <h3>{entry.name}</h3>
      <p>{entry.what}</p>
      <span className="go-card-more">Read the opening story →</span>
    </div>
  </a>;
}
