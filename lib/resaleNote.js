// The ticket resale note shared by the statewide holiday pages
// (/christmas-in-florida, /new-years-in-florida). One text, one look.
//
// Owner 2026-12-04, after Google approved the event ticket certification
// (the plan agreed 2026-12-01): every visitor reads the note as a footnote at
// the bottom of the page; a visitor who arrives from a Google ad also reads it
// at the top, under the title, where Google's event ticket policy wants it.
export const RESALE_NOTE = "Wayfind is a guide, not the ticket seller. Some partners resell tickets, and resale prices can be higher than face value.";

// <html> carries this while a Google ad visit is on screen.
export const GOOGLE_AD_ATTR = "data-wf-google-ad";
const CLICK_IDS = ["gclid", "gbraid", "wbraid"];
const PAID_MEDIUMS = ["cpc", "ppc", "paid", "paidsearch", "paid_search"];
const first = (v) => (Array.isArray(v) ? v[0] : v);
const text = (v) => (typeof first(v) === "string" ? first(v).trim() : "");

// True for a Google ad landing: a Google click id, or utm tags naming a paid
// Google click, or Google's own ad review crawler (it must see what an ad
// visitor sees).
export function isGoogleAdLanding(params, userAgent = "") {
  if (/AdsBot-Google/i.test(String(userAgent || ""))) return true;
  if (!params || typeof params !== "object") return false;
  if (CLICK_IDS.some((key) => text(params[key]))) return true;
  return text(params.utm_source).toLowerCase() === "google" && PAID_MEDIUMS.includes(text(params.utm_medium).toLowerCase());
}

// The same check as an inline script the page runs before first paint, so the
// top note is drawn in place and nothing jumps. It remembers the ad visit for
// the tab (sessionStorage), so a reload without the click id keeps the note.
export const GOOGLE_AD_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search),g=function(k){return(q.get(k)||'').trim()},ad=!!(${CLICK_IDS.map((k) => `g('${k}')`).join("||")})||(g('utm_source').toLowerCase()==='google'&&${JSON.stringify(PAID_MEDIUMS)}.indexOf(g('utm_medium').toLowerCase())>-1)||/AdsBot-Google/i.test(navigator.userAgent||'');try{if(ad)sessionStorage.setItem('wf_google_ad','1');else ad=sessionStorage.getItem('wf_google_ad')==='1'}catch(e){}if(ad)document.documentElement.setAttribute('${GOOGLE_AD_ATTR}','')}catch(e){}})();`;

// Top note: plain text at body size, no box, no close button, only for a
// Google ad visit. Footnote: small plain line for everyone.
export const RESALE_NOTE_CSS = `
.xm-resale{display:none;margin:6px 0 4px;font-size:15px;line-height:1.45;color:var(--cream)}
html[${GOOGLE_AD_ATTR}] .xm-resale{display:block}
.xm-resale-foot{margin:8px 0 0;font-size:13px;line-height:1.5;color:var(--soft)}
`;
