// Styles for /compare and /compare/[slug]. Dark cards sit on the sitewide page
// background (the Christmas backdrop shows through in season). Phones first:
// every block stacks at 390px; the side by side table keeps two value columns.
export const COMPARE_CSS = `
.cmp{max-width:980px;margin:0 auto;padding:18px 16px 56px;color:#E6EDF3;position:relative;z-index:1}
.cmp a{color:#FDBA74}
.cmp-back{display:inline-block;font-size:13.5px;color:#cbd5df !important;text-decoration:none;margin:0 0 14px}
.cmp-eyebrow{font-size:12px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#F97316;margin:0 0 6px}
.cmp h1{font-family:var(--wf-display);font-size:clamp(30px,6.2vw,50px);line-height:1.05;margin:0 0 12px;color:#fff;font-weight:800}
.cmp-dek{font-size:17px;line-height:1.55;color:#E6EDF3;margin:0 0 6px;max-width:760px}
.cmp-meta{font-size:13px;color:#94A3B8;margin:0 0 18px}
.cmp-hero{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 6px;border-radius:18px;overflow:hidden}
.cmp-hero img{display:block;width:100%;height:clamp(170px,34vw,330px);object-fit:cover;background:#111821}
.cmp-vs{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;background:#F97316;color:#111;font-family:var(--wf-display);font-weight:900;font-size:20px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 22px rgba(0,0,0,.45);border:3px solid #fff}
.cmp-hero-label{position:absolute;bottom:0;left:0;right:0;padding:24px 12px 10px;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.72));font-weight:800;font-size:15px;color:#fff}
.cmp-hero figure{position:relative;margin:0}
.cmp-credits{font:var(--wf-photo-credit-font);color:#94A3B8;margin:6px 0 22px}
.cmp-credits a{color:#94A3B8 !important}
.cmp-answer{background:rgba(17,24,33,.92);border:1px solid #2d3743;border-left:4px solid #F97316;border-radius:14px;padding:16px 18px;margin:0 0 26px}
.cmp-answer h2{font-size:14px;letter-spacing:1.2px;text-transform:uppercase;color:#FDBA74;margin:0 0 6px}
.cmp-answer p{margin:0;font-size:16.5px;line-height:1.55;color:#fff}
.cmp-sides{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:0 0 30px}
.cmp-side{background:rgba(17,24,33,.94);border:1px solid #2d3743;border-radius:16px;overflow:hidden;display:flex;flex-direction:column}
.cmp-side img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;background:#0f151d}
.cmp-side-credit{font:var(--wf-photo-credit-font);color:#94A3B8;padding:6px 14px 0}
.cmp-side-credit a{color:#94A3B8 !important}
.cmp-side-body{padding:12px 16px 16px;display:flex;flex-direction:column;gap:10px;flex:1}
.cmp-side h2{font-family:var(--wf-display);font-size:23px;line-height:1.15;margin:0;color:#fff}
.cmp-side ul{margin:0;padding-left:18px;font-size:15px;line-height:1.5}
.cmp-side li{margin:3px 0}
.cmp-side-label{font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#94A3B8;margin:0}
.cmp-buy{margin-top:auto;background:#FACC15;border-radius:14px;padding:4px 4px 8px;text-align:center}
.cmp-buy a.cmp-buy-main{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:11px;font-size:16px;font-weight:900;text-decoration:none;color:#111 !important}
.cmp-buy-via{display:block;font-size:12px;color:#3a2f00;margin:0 8px;line-height:1.35}
.cmp-buy-also{display:inline-block;margin-top:4px;font-size:12px;font-weight:700;color:#3a2f00 !important;text-decoration:underline}
.cmp-h2{font-family:var(--wf-display);font-size:26px;color:#fff;margin:34px 0 12px}
.cmp-table{width:100%;border-collapse:separate;border-spacing:0;background:rgba(17,24,33,.94);border:1px solid #2d3743;border-radius:14px;overflow:hidden;font-size:15px}
.cmp-table th,.cmp-table td{padding:11px 12px;text-align:left;vertical-align:top;border-bottom:1px solid #1d2630;line-height:1.45}
.cmp-table tr:last-child th,.cmp-table tr:last-child td{border-bottom:0}
.cmp-table thead th{font-size:13px;text-transform:uppercase;letter-spacing:.8px;color:#FDBA74;background:#151c25}
.cmp-table tbody th{color:#94A3B8;font-weight:700;width:22%}
.cmp-picks{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.cmp-pick{background:rgba(17,24,33,.94);border:1px solid #2d3743;border-radius:14px;padding:16px}
.cmp-pick h3{margin:0 0 6px;font-size:17px;color:#fff}
.cmp-pick p{margin:0;font-size:15.5px;line-height:1.55}
.cmp-verdict{background:linear-gradient(135deg,rgba(249,115,22,.18),rgba(17,24,33,.94));border:1px solid #7c3a12;border-radius:16px;padding:18px}
.cmp-verdict p{margin:0;font-size:16.5px;line-height:1.6;color:#fff}
.cmp-events{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.cmp-ev-col h3{margin:0 0 10px;font-size:18px;color:#fff}
.cmp-ev{position:relative;background:rgba(17,24,33,.94);border:1px solid #2d3743;border-radius:14px;padding:14px 16px;margin:0 0 12px}
.cmp-ev h4{margin:0 0 4px;font-size:16.5px;line-height:1.3}
.cmp-ev h4 a{color:#fff !important;text-decoration:none}
.cmp-ev-when{margin:0;font-size:14.5px;color:#E6EDF3;font-weight:700}
.cmp-ev-note{margin:4px 0 0;font-size:13.5px;color:#aab4c2;line-height:1.45}
.cmp-ev-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.cmp-ev-acts a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:12px;font-size:14px;font-weight:800;text-decoration:none;border:1px solid #2d3743;background:#151c25;color:#E6EDF3 !important}
.cmp-soldout{display:inline-block;transform:rotate(-6deg);border:3px solid #ef4444;color:#ef4444;font-weight:900;letter-spacing:2px;padding:2px 10px;border-radius:6px;font-size:15px;margin:4px 0 2px;background:rgba(239,68,68,.08)}
.cmp-stay{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cmp-stay a{display:flex;align-items:center;gap:12px;background:rgba(17,24,33,.94);border:1px solid #2d3743;border-radius:14px;padding:13px 15px;text-decoration:none;color:#E6EDF3 !important;min-height:56px}
.cmp-stay strong{display:block;font-size:14.5px}
.cmp-stay small{display:block;font-size:12px;color:#94A3B8;margin-top:2px}
.cmp-stay em{margin-left:auto;flex-shrink:0;font-style:normal;background:#F97316;color:#111;border-radius:999px;padding:7px 13px;font-size:12px;font-weight:800}
.cmp-faq h3{font-size:16.5px;margin:16px 0 4px;color:#fff}
.cmp-faq p{margin:0;font-size:15.5px;line-height:1.55;color:#cbd5df}
.cmp-more{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;padding:0;list-style:none;margin:0}
.cmp-more a{display:block;padding:12px 14px;border:1px solid #2d3743;border-radius:12px;background:rgba(21,28,37,.94);color:#E6EDF3 !important;text-decoration:none;font-weight:700;font-size:14.5px}
.cmp-sources{font-size:13px;color:#94A3B8;line-height:1.6;margin:30px 0 0}
.cmp-sources a{color:#94A3B8 !important}
.cmp-disclose{font-size:12.5px;color:#cbd5df;margin:10px 0 0}
.cmp-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:16px;margin:0 0 28px}
.cmp-card{display:block;background:rgba(17,24,33,.94);border:1px solid #2d3743;border-radius:16px;overflow:hidden;text-decoration:none;color:#E6EDF3 !important}
.cmp-card-pics{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:3px}
.cmp-card-pics img{display:block;width:100%;height:150px;object-fit:cover;background:#0f151d}
.cmp-card-pics .cmp-vs{width:42px;height:42px;font-size:15px;border-width:2px}
.cmp-card-body{padding:12px 14px 14px}
.cmp-card-body h2{font-family:var(--wf-display);font-size:20px;margin:0 0 6px;color:#fff;line-height:1.2}
.cmp-card-body p{margin:0;font-size:14px;line-height:1.5;color:#cbd5df}
.cmp-tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#111;background:#FDBA74;border-radius:999px;padding:3px 9px;margin:0 0 8px}
@media(max-width:640px){
  .cmp-sides,.cmp-picks,.cmp-events,.cmp-stay{grid-template-columns:1fr}
  .cmp-table{font-size:14px}
  .cmp-table th,.cmp-table td{padding:9px 8px}
  .cmp-table tbody th{width:26%}
  .cmp-h2{font-size:23px}
  .cmp-vs{width:48px;height:48px;font-size:17px}
}
`;
