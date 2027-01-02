import CardPhoto from "../components/CardPhoto.js";
import { openingCategory, openingPath, openingShelfPhoto, openingState, openingTile, openingWhen, openSinceLine } from "../../lib/grandOpenings.js";

// One opening on the /grand-openings pages. The picture is the same ladder as
// the home overlay: a hosted file, or that place's own /api/photo (CardPhoto
// keeps the Google credit off the link). The body link opens the story.
export default function OpeningCard({ entry, today, eager = false }) {
  const state = openingState(entry, today);
  const cat = openingCategory(entry);
  const tile = openingTile(entry, state);
  const when = openingWhen(entry, today);
  const since = state === "open" ? openSinceLine(entry, today) : "";
  const src = openingShelfPhoto(entry);
  const href = openingPath(entry.slug);
  const picture = src
    ? <CardPhoto src={src} inLink={!src.startsWith("/api/photo")} alt={entry.photo && entry.photo.alt || entry.name} loading={eager ? "eager" : "lazy"} decoding="async" style={{ objectFit: "cover" }} />
    : <><span className="go-pic-icon" aria-hidden="true">{tile.icon}</span><span className="go-pic-label" data-label={tile.label} aria-hidden="true" data-nosnippet="" /></>;
  return <article className="go-card" data-opening-card={entry.slug} data-opening-state={state || ""}>
    <div className="go-pic" style={{ background: tile.tint }}>
      {src && !src.startsWith("/api/photo") ? <a href={href} className="go-pic-link">{picture}</a> : picture}
      {/* Photo badges stay out of Google snippets. The COMING SOON ribbon repeats the "Opens …" badge, so it is drawn from CSS (data-label) and hidden from screen readers; with no photo the chalkboard tile already says it, so no ribbon. */}
      {entry.photo && entry.photo.brand ? <span className="go-brand" data-brand-photo="" data-nosnippet="">Brand photo, not this place</span> : null}
      {when ? <span className="go-when" data-nosnippet="">{when.label} {when.value}</span> : null}
      {state === "soon" && src ? <span className="go-ribbon" data-label="Coming soon" aria-hidden="true" data-nosnippet="" /> : null}
    </div>
    <a className="go-card-body" href={href}>
      <p className="go-card-kicker">{cat.label} · {entry.city}{since ? " · " + since : ""}</p>
      <h3>{entry.name}</h3>
      <p>{entry.what}</p>
      <span className="go-card-more">Read the opening story →</span>
    </a>
  </article>;
}
