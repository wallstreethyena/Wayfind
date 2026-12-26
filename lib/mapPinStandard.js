// One reference-style teardrop for Apple Maps, MapLibre sprites and legends.
// Paths are monochrome vectors: no platform-dependent emoji fonts.
export const PIN_PATH = 'M17 45 C13 39 1 29 1 17 A16 16 0 1 1 33 17 C33 29 21 39 17 45Z';
export const PIN_CATEGORIES = {
  parking: { label: 'Parking', color: '#2563EB', path: 'M6 2H14C24 2 24 15 14 15H10V23H6ZM10 6V11H14C18 11 18 6 14 6Z' },
  food: { label: 'Food & dining', color: '#F97316', path: 'M3 2V9Q3 12 6 12V22H8V12Q11 12 11 9V2H9V8H8V2H6V8H5V2ZM18 2Q14 7 14 13H18V22H21V2Z' },
  cafe: { label: 'Coffee & cafés', color: '#A66A3F', path: 'M3 9H17V15Q17 20 10 20Q3 20 3 15ZM17 10H20Q24 15 17 17V14Q21 13 19 12H17ZM2 21H20V23H2ZM7 1Q4 4 8 6V8H10V6Q6 3 9 1ZM13 1Q10 4 14 6V8H16V6Q12 3 15 1Z' },
  drinks: { label: 'Nightlife & bars', color: '#D92B83', path: 'M2 5H22L13 14V21H18V23H6V21H11V14ZM16 5L21 0L23 1L19 5Z' },
  shows: { label: 'Shows & events', color: '#8B3EE8', path: 'M9 4L22 1V17C22 22 15 23 15 19C15 16 18 15 20 16V7L11 9V20C11 25 3 25 3 21C3 18 7 17 9 18Z' },
  outdoors: { label: 'Outdoors & nature', color: '#3FA34D', path: 'M12 8Q7 0 1 4L7 8Q1 7 0 14L9 10Q6 14 7 17L12 11Q13 17 10 22H8V24H19V22H15Q17 16 14 10L22 16Q24 10 17 8L24 5Q19 0 13 7L15 1Q10 0 12 8Z' },
  water: { label: 'Beaches & water', color: '#04B5D8', path: 'M11 1H13V3Q22 4 24 13Q20 10 17 13Q13 10 12 13Q7 10 5 13Q2 10 0 13Q2 4 11 3ZM11 13H13V20H11ZM1 20Q5 17 9 20T17 20T24 20V23Q20 20 17 23T9 23T1 23Z' },
  culture: { label: 'Things to do', color: '#8354D9', path: 'M0 7L12 0L24 7V9H0ZM3 11H7V21H3ZM10 11H14V21H10ZM17 11H21V21H17ZM0 22H24V24H0Z' },
  stay: { label: 'Stays & hotels', color: '#058ADB', path: 'M1 3H4V15H23V22H20V19H4V22H1ZM6 6H11V12H6ZM13 7H19Q23 7 23 12V14H5V13H13Z' },
  shop: { label: 'Shopping', color: '#E6428A', path: 'M4 8H20L22 23H2ZM7 8V5C7 -1 17 -1 17 5V8H15V5C15 1 9 1 9 5V8Z' },
  wellness: { label: 'Spas & wellness', color: '#00ADAA', path: 'M12 1Q5 8 12 19Q19 8 12 1ZM1 8Q0 20 11 23Q10 12 1 8ZM23 8Q24 20 13 23Q14 12 23 8Z' },
  fitness: { label: 'Fitness & sports', color: '#7040CE', path: 'M1 8H4V16H1ZM5 4H8V20H5ZM9 10H15V14H9ZM16 4H19V20H16ZM20 8H23V16H20Z' },
  event: { label: 'Event venue', color: '#F97316', path: 'M12 0L15 8L24 9L17 15L19 24L12 19L5 24L7 15L0 9L9 8Z' },
  location: { label: 'Your location', color: '#F97316', path: 'M12 1A11 11 0 1 1 11.99 1ZM12 6A6 6 0 1 0 12.01 6Z' },
  other: { label: 'More', color: '#6B7280', path: 'M4 9A3 3 0 1 1 3.99 9ZM12 9A3 3 0 1 1 11.99 9ZM20 9A3 3 0 1 1 19.99 9Z' },
};
export function pinCategory(family) { return PIN_CATEGORIES[family] || PIN_CATEGORIES.other; }
// The selected pin is the same teardrop, lifted: the standard white ring plus a
// larger footprint, so the pin that matches the card in view reads at a glance.
// Only the rendered size changes (same viewBox), and MapKit keeps anchoring the
// image at its bottom centre, so the tip never leaves the place.
export const SELECTED_PIN_SCALE = 1.3;
export function appleLocationDotSvg({ scale = 1 } = {}) {
  const size = +(38 * scale).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 38 38"><defs><radialGradient id="locHalo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#F97316" stop-opacity="0.34"/><stop offset="70%" stop-color="#F97316" stop-opacity="0.16"/><stop offset="100%" stop-color="#F97316" stop-opacity="0"/></radialGradient></defs><circle cx="19" cy="19" r="18" fill="url(#locHalo)"/><circle cx="19" cy="19" r="10.2" fill="#FFFFFF" stroke="rgba(15,23,42,0.18)" stroke-width="1"/><circle cx="19" cy="19" r="7.2" fill="#F97316"/></svg>`;
}
export function ensureLocationDotCss() {
  if (typeof document === 'undefined' || document.getElementById('wf-loc-dot-css')) return;
  const st = document.createElement('style');
  st.id = 'wf-loc-dot-css';
  st.textContent = '@keyframes wfLocDotPulse{0%{transform:scale(.68);opacity:.65}70%{transform:scale(1.22);opacity:0}100%{transform:scale(1.22);opacity:0}}'
    + '.wf-loc-dot{position:relative;width:38px;height:38px;pointer-events:none;display:flex;align-items:center;justify-content:center}'
    + '.wf-loc-dot-pulse{position:absolute;inset:2px;border-radius:999px;background:rgba(249,115,22,.32);animation:wfLocDotPulse 2.4s cubic-bezier(.22,1,.36,1) infinite;will-change:transform,opacity}'
    + '.wf-loc-dot-halo{position:absolute;width:28px;height:28px;border-radius:999px;background:rgba(249,115,22,.18)}'
    + '.wf-loc-dot-core{position:relative;width:15px;height:15px;border-radius:999px;background:#F97316;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(249,115,22,.48),0 1px 3px rgba(15,23,42,.3)}'
    + '@media (prefers-reduced-motion: reduce){.wf-loc-dot-pulse{animation:none;opacity:.22}}';
  document.head.appendChild(st);
}
export function createLocationDotElement({ label = 'Your location' } = {}) {
  ensureLocationDotCss();
  const el = document.createElement('div');
  el.className = 'wf-loc-dot';
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', label);
  el.setAttribute('data-wf-location-dot', '1');
  el.innerHTML = '<span class="wf-loc-dot-pulse" aria-hidden="true"></span><span class="wf-loc-dot-halo" aria-hidden="true"></span><span class="wf-loc-dot-core" aria-hidden="true"></span>';
  return el;
}
// Passively read real device GPS ONLY when geolocation permission is already
// granted — zero permission popup on pages where the user didn't ask for GPS.
export function readGrantedDeviceLocation(onFix) {
  let cancelled = false;
  const cancel = () => { cancelled = true; };
  if (typeof onFix !== 'function' || typeof navigator === 'undefined' || !navigator.geolocation || !navigator.permissions || typeof navigator.permissions.query !== 'function') {
    return cancel;
  }
  try {
    Promise.resolve(navigator.permissions.query({ name: 'geolocation' })).then((status) => {
      if (cancelled || !status || status.state !== 'granted') return;
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (cancelled) return;
            const lat = Number(pos && pos.coords && pos.coords.latitude);
            const lng = Number(pos && pos.coords && pos.coords.longitude);
            if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) {
              onFix({ lat, lng });
            }
          },
          () => {},
          { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 },
        );
      } catch {}
    }).catch(() => {});
  } catch {}
  return cancel;
}
export function mapPinSvg(family, { selected = false, scale = 1, score = null } = {}) {
  const {color, path} = pinCategory(family);
  if (family === 'location' && (score == null || String(score).trim() === '')) {
    return appleLocationDotSvg({ scale });
  }
  if (score != null && String(score).trim() !== '') {
    const sText = String(score).trim();
    const width = +(64 * scale).toFixed(2), height = +(36 * scale).toFixed(2);
    const pillFill = selected ? '#F97316' : '#0F172A';
    const rimStroke = selected ? '#FFFFFF' : 'rgba(255,255,255,0.88)';
    const badgeFill = selected ? '#0F172A' : color;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 64 36"><defs><path id="teardrop-ref" d="${PIN_PATH}"/><linearGradient id="pillBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${selected ? '#FB923C' : '#1E293B'}"/><stop offset="100%" stop-color="${pillFill}"/></linearGradient></defs><path d="M14 2 H50 A12 12 0 0 1 62 14 V16 A12 12 0 0 1 50 28 H37 L32 34 L27 28 H14 A12 12 0 0 1 2 16 V14 A12 12 0 0 1 14 2 Z" fill="url(#pillBody)" stroke="${rimStroke}" stroke-width="${selected ? '2.2' : '1.5'}"/><circle cx="15" cy="15" r="10" fill="${badgeFill}"/><path d="${path}" transform="translate(8.4 8.4) scale(.55)" fill="white" fill-rule="evenodd"/><text x="43" y="19.5" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="12.5" font-weight="800" letter-spacing="-0.3">${sText}</text></svg>`;
  }
  const width = +(34 * scale).toFixed(2), height = +(46 * scale).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 34 46"><defs><linearGradient id="rim" x2=".8" y2="1"><stop stop-color="#fff"/><stop offset=".4" stop-color="${color}"/><stop offset="1" stop-color="#fff"/></linearGradient><radialGradient id="body" cx=".32" cy=".2" r=".85"><stop stop-color="${color}"/><stop offset=".65" stop-color="${color}"/><stop offset="1" stop-color="#07121d"/></radialGradient></defs><path d="${PIN_PATH}" fill="url(#rim)" ${selected ? 'stroke="white" stroke-width="2"' : ''}/><path d="${PIN_PATH}" transform="translate(2 2) scale(.88 .9)" fill="url(#body)"/><path d="${path}" transform="translate(8 8) scale(.75)" fill="white" fill-rule="evenodd"/></svg>`;
}
export function mapPinUrl(family, options) { return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mapPinSvg(family, options))}`; }
export function applePinOptions(mapkit, family, { selected = false, score = null } = {}) {
  // MapKit JS 6 reads intrinsic SVG dimensions and anchors images at bottom center.
  // Do not offset the tip or use removed mapkit.Size/mapkit.DOMPoint constructors.
  if (score != null) {
    return { image: { 1: mapPinUrl(family, { selected, scale: selected ? SELECTED_PIN_SCALE : 1, score }) } };
  }
  return { image: { 1: mapPinUrl(family, selected ? { selected: true, scale: SELECTED_PIN_SCALE } : undefined) } };
}
const CLUSTER_STACK_PATH = 'M12 3L22 8.5L12 14L2 8.5ZM4 13L12 17.5L20 13L22 14.2L12 19.7L2 14.2ZM4 17.2L12 21.7L20 17.2L22 18.4L12 23.9L2 18.4Z';
export function appleClusterPinUrl(count, { family = null, topScore = null, eventCluster = false } = {}) {
  const n = Math.max(2, Math.round(Number(count) || 2));
  const label = n > 99 ? '99+' : String(n);
  const cat = family && family !== 'location' && PIN_CATEGORIES[family] ? PIN_CATEGORIES[family] : null;
  const badgeFill = cat ? cat.color : '#F97316';
  const iconPath = cat ? cat.path : CLUSTER_STACK_PATH;
  const scoreStr = topScore != null ? String(topScore).trim().replace(/[<>&"']/g, '') : '';
  const more = Math.min(99, Math.max(1, n - 1));
  const right = scoreStr
    ? `<text x="40" y="22.5" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="12.5" font-weight="800" letter-spacing="-0.3">${scoreStr}</text><rect x="53" y="9" width="29" height="18" rx="9" fill="#F97316"/><text x="67.5" y="21.5" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="10.5" font-weight="800">+${more}</text>`
    : `<text x="55" y="22" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11.5" font-weight="800" letter-spacing="-0.2">${label} ${eventCluster ? "events" : "spots"}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="94" height="40" viewBox="0 0 94 40"><defs><linearGradient id="clPill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E293B"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs><rect x="7" y="2" width="84" height="26" rx="13" fill="#1E293B" stroke="#F97316" stroke-width="1.5"/><path d="M15 5 H73 A13 13 0 0 1 86 18 A13 13 0 0 1 73 31 H49 L44 38 L39 31 H15 A13 13 0 0 1 2 18 A13 13 0 0 1 15 5 Z" fill="url(#clPill)" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"/><circle cx="15" cy="18" r="10" fill="${badgeFill}"/><path d="${iconPath}" transform="translate(8.5 11.5) scale(.54)" fill="white" fill-rule="evenodd"/>${right}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
export function paintMapPin(g, family, selected = false) {
  const { color, path } = pinCategory(family);
  const shape = new Path2D(PIN_PATH);
  const rim = g.createLinearGradient(0, 0, 30, 46);
  rim.addColorStop(0, '#fff'); rim.addColorStop(.4, color); rim.addColorStop(1, '#fff');
  g.fillStyle = rim; g.fill(shape);
  if (selected) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(shape); }
  g.save(); g.translate(2, 2); g.scale(.88, .9);
  const body = g.createRadialGradient(10, 7, 0, 17, 17, 30);
  body.addColorStop(0, color); body.addColorStop(.65, color); body.addColorStop(1, '#07121d');
  g.fillStyle = body; g.fill(shape); g.restore();
  g.save(); g.translate(8, 8); g.scale(.75, .75); g.fillStyle = '#fff'; g.fill(new Path2D(path), 'evenodd'); g.restore();
}
