"use client";

// app/components/StayCityPicks.js — "Where to stay" for statewide pages
// (owner 2026-12-16). One card per trip base: hotels (Stay22) and, where a
// verified Vrbo market covers the city, whole homes. Options, not orders.
// Links are built on the server by lib/stayCities.cityStayPicks and go through
// our own /api/*/go routes. Not sticky, no overlay.
// 2026-12-24 (owner on the Valentine's box: "this looks weird"): each card leads
// with the reviewed photo of its city (lib/stayCityPhotos.js, short credit at the
// bottom of the photo) or the designed tile, never a stand in. Phones swipe one
// row of cards; wider screens show a grid. The page's holiday theme colors it.
// 2026-12-25: a Creative Commons credit links the author to the source page and
// the licence to its deed, and says "Adapted" (CC BY / BY-SA attribution).
import { useEffect, useRef } from "react";
import GuidePhoto from "./GuidePhoto.js";
import PhotoCreditLink from "./PhotoCreditLink.js";
import { emitCommerce, mintClickId } from "../../lib/commerce.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { STAY_NEARBY_CSS } from "../../lib/stayNearbyCss.js";


function tap(provider, surface, offerId, category) {
  return (e) => {
    // Our own hotel cards page is not a partner tap: nothing to attribute yet.
    if (String(e.currentTarget.getAttribute("href") || "").startsWith("/hotels-nearby")) return;
    const clickId = mintClickId();
    try {
      const a = e.currentTarget;
      const u = new URL(a.getAttribute("href"), window.location.origin);
      u.searchParams.set("click_id", clickId);
      a.setAttribute("href", u.pathname + u.search);
    } catch {}
    try { emitCommerce("commerce_cta_clicked", { surface, provider, offer_id: offerId, category, click_id: clickId }); } catch {}
  };
}

export default function StayCityPicks({ picks = [], surface, homesSurface = null, title = "Where to stay", sub = "", nights = "", cssLoaded = false }) {
  const ref = useRef(null);
  const partnerHotels = Array.isArray(picks) && picks.some((p) => !p.hotels.href.startsWith("/hotels-nearby"));
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      io.disconnect();
      if (partnerHotels) try { emitCommerce("commerce_impression", { surface, provider: "stay22", offer_id: "city-bases", category: "hotels" }); } catch {}
    }, { threshold: [0.3] });
    io.observe(el);
    return () => { try { io.disconnect(); } catch {} };
  }, [surface, partnerHotels]);
  if (!Array.isArray(picks) || !picks.length) return null;
  // Cards with a real photo lead, so the first card a phone shows is never a
  // tile; the page's own order is kept within each group.
  const ordered = [...picks.filter((p) => p.photo), ...picks.filter((p) => !p.photo)];
  return (
    <section className="wf-staycities" data-wf-stay-cities="1" aria-labelledby={`${surface}-h`} ref={ref}>
      {cssLoaded ? null : <style dangerouslySetInnerHTML={styleHtml(STAY_NEARBY_CSS)} />}
      <p className="wf-staycities-k">Make it a trip</p>
      <h2 id={`${surface}-h`}>{title}</h2>
      {sub ? <p className="wf-staycities-d">{sub}</p> : null}
      <ul className="wf-staycities-grid" data-wf-stay-row="">
        {ordered.map((p) => (
          <li key={p.id} className="wf-staycities-c" data-wf-stay-city={p.id}>
            <div className="wf-staycities-ph" data-wf-stay-photo={p.photo ? "photo" : "tile"}>
              {p.photo ? <GuidePhoto
                src={p.photo.src}
                alt={p.photo.alt}
                width={p.photo.width}
                height={p.photo.height}
                sizes="(min-width: 720px) 300px, 82vw"
                loading="lazy"
                decoding="async"
                style={{ objectPosition: p.photo.position }}
                fallbackClassName="wf-staycities-tile"
                fallbackText=""
              /> : <div className="wf-staycities-tile" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></svg></div>}
              {p.photo && p.photo.credit ? <StayPhotoCredit photo={p.photo} /> : null}
            </div>
            <div className="wf-staycities-body">
              <div>
                <p className="wf-staycities-n">{p.name}</p>
                <p className="wf-staycities-w">{p.why}</p>
              </div>
              <div className="wf-staycities-a">
                <a className="wf-staycities-b" href={p.hotels.href} rel="nofollow sponsored" data-commerce-owner="StayCityPicks" aria-label={`Hotels in ${p.name}`} onClick={tap("stay22", surface, p.id, "hotels")}>Hotels <span aria-hidden="true">{p.hotels.href.startsWith("/hotels-nearby") ? "›" : "↗"}</span></a>
                {p.homes ? <a className="wf-staycities-b wf-staycities-b2" href={p.homes.href} rel="nofollow sponsored" data-commerce-owner="StayCityPicks" aria-label={`Vrbo vacation homes around ${p.homes.market || p.name}`} onClick={tap("vrbo", homesSurface || surface, p.id, "vacation_rentals")}>Vrbo homes <span aria-hidden="true">↗</span></a> : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="wf-staycities-note">{nights ? `${nights}, 2 adults, dates filled in. ` : ""}Hotels book on Booking.com and homes on Vrbo. We may earn a commission; it never changes our rankings.</p>
    </section>
  );
}

// One short line at the bottom of the photo: author (linked to the source
// page) · licence (linked to its deed) · Adapted (the change note is its title).
function StayPhotoCredit({ photo }) {
  const author = photo.author || photo.credit;
  return (
    <p className="wf-staycities-cr" title={photo.adapted || undefined} data-wf-stay-credit={photo.license ? "cc" : "plain"}>
      {photo.authorHref ? <PhotoCreditLink href={photo.authorHref} rel="nofollow">{author}</PhotoCreditLink> : author}
      {photo.license ? <> · {photo.licenseHref ? <PhotoCreditLink href={photo.licenseHref} rel="nofollow license">{photo.license}</PhotoCreditLink> : photo.license}</> : null}
      {photo.adapted ? " · Adapted" : null}
    </p>
  );
}
