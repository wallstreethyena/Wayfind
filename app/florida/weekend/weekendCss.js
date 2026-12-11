// One stylesheet for /florida/weekend and its itineraries. Dark Wayfind palette
// with translucent panels, so the seasonal site backdrop (red Christmas field,
// lights and snow, lib/christmasBackdrop.js) shows through .wf-page-canvas.
export const WEEKEND_CSS = `
.wk-page{min-height:100vh;background:#0D1117;color:#F1F5F9;font-family:var(--wf-sans,system-ui,-apple-system,sans-serif)}
.wk-wrap{max-width:820px;margin:0 auto;padding:22px 16px 72px;box-sizing:border-box;min-width:0}
.wk-wrap *,.wk-wrap *::before,.wk-wrap *::after{box-sizing:border-box}
.wk-crumb a{font-size:13px;color:#CBD5E1;text-decoration:none}
.wk-kicker{margin:16px 0 6px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#FBBF24}
.wk-page h1{margin:0 0 10px;font-size:clamp(28px,7vw,42px);line-height:1.1;font-weight:850;letter-spacing:-.01em;overflow-wrap:anywhere}
.wk-lede{margin:0 0 16px;font-size:16.5px;line-height:1.55;color:#E2E8F0;max-width:680px}
.wk-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:0 0 14px}
.wk-fact{padding:12px 14px;border-radius:14px;background:rgba(17,24,39,.78);border:1px solid rgba(251,191,36,.35)}
.wk-fact small{display:block;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#FBBF24;margin-bottom:3px}
.wk-fact b{font-size:15.5px;line-height:1.35;font-weight:750;color:#F8FAFC}
.wk-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 18px}
.wk-jump{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;background:rgba(30,41,59,.85);border:1px solid #334155;color:#F1F5F9;font-size:14px;font-weight:700;text-decoration:none}
.wk-hero{margin:0 0 6px}
.wk-hero a{position:relative;display:block;border-radius:18px;overflow:hidden;aspect-ratio:16/9;background:#11161F;box-shadow:0 14px 34px rgba(0,0,0,.45)}
.wk-hero img{width:100%;height:100%;object-fit:cover;display:block}
.wk-hero figcaption{margin:0}
.wk-credit{margin:6px 2px 0;font-size:11.5px;line-height:1.35;color:#94A3B8}
.wk-credit a{color:#94A3B8}
.wk-section{margin:34px 0 0;min-width:0}
.wk-section h2{margin:0 0 6px;font-size:clamp(21px,5.4vw,27px);line-height:1.2;font-weight:800}
.wk-lead{margin:0 0 14px;font-size:15px;line-height:1.5;color:#CBD5E1}
.wk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.wk-card{display:flex;flex-direction:column;min-width:0;border-radius:16px;overflow:hidden;background:rgba(17,24,39,.9);border:1px solid #2D3748;box-shadow:0 10px 26px rgba(0,0,0,.35)}
.wk-card-photo{position:relative;display:block;aspect-ratio:16/9;background:#11161F;overflow:hidden}
.wk-card-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.wk-card-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:14px;text-align:center;font-weight:700;color:#CBD5E1;background:linear-gradient(145deg,#1E293B,#0F172A)}
.wk-card-body{flex:1 1 auto;display:flex;flex-direction:column;gap:4px;padding:12px 14px 14px;min-width:0}
.wk-card h3{margin:0;font-size:17px;line-height:1.25;font-weight:800;overflow-wrap:anywhere}
.wk-card h3 a{color:#F8FAFC;text-decoration:none}
.wk-card .wk-credit{margin:0 0 2px}
.wk-when{margin:2px 0 0;font-size:14px;font-weight:700;color:#FDE68A}
.wk-where{margin:0;font-size:13.5px;color:#CBD5E1}
.wk-hook{margin:4px 0 0;font-size:14px;line-height:1.45;color:#E2E8F0}
.wk-card-foot{margin-top:auto;padding-top:10px;display:flex;flex-direction:column;gap:6px}
.wk-buy,.wk-details{display:flex;align-items:center;justify-content:center;min-height:46px;padding:0 14px;border-radius:12px;font-size:15px;font-weight:800;text-decoration:none;text-align:center}
.wk-buy{background:#FACC15;color:#111827;box-shadow:0 4px 14px rgba(250,204,21,.25)}
.wk-details{background:transparent;color:#F8FAFC;border:1px solid #475569}
.wk-price{font-size:13px;color:#CBD5E1;text-align:center}
.wk-soldout-note{display:flex;align-items:center;justify-content:center;min-height:46px;border-radius:12px;border:1px solid #7F1D1D;color:#FCA5A5;font-weight:800}
.wk-days{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.wk-day{padding:14px 16px;border-radius:16px;background:rgba(17,24,39,.85);border:1px solid #2D3748}
.wk-day h3{margin:0 0 8px;font-size:18px;font-weight:850;color:#FBBF24}
.wk-day ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.wk-day li{display:grid;grid-template-columns:104px 1fr;gap:10px;align-items:start}
.wk-slot{font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#94A3B8;padding-top:3px}
.wk-day p{margin:0;font-size:15px;line-height:1.5;color:#E2E8F0}
.wk-inline{color:#FDE68A;font-weight:700;text-decoration:underline;text-underline-offset:2px}
@media (max-width:420px){.wk-day li{grid-template-columns:1fr;gap:2px}}
.wk-rails{display:grid;gap:18px}
.wk-tips{margin:0;padding:0 0 0 18px;display:grid;gap:8px}
.wk-tips li{font-size:15px;line-height:1.5;color:#E2E8F0}
.wk-bars{display:grid;grid-template-columns:repeat(12,1fr);gap:5px;align-items:end;height:150px;padding:12px 10px 8px;border-radius:14px;background:rgba(17,24,39,.85);border:1px solid #2D3748}
.wk-bar{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}
.wk-bar span{display:block;width:100%;max-width:26px;border-radius:5px 5px 2px 2px;background:#475569}
.wk-bar.is-peak span{background:#FBBF24}
.wk-bar.is-now span{outline:2px solid #F8FAFC;outline-offset:1px}
.wk-bar b{margin-top:5px;font-size:11px;font-weight:700;color:#94A3B8}
.wk-source{margin:6px 2px 0;font-size:11.5px;color:#94A3B8}
.wk-faq details{border-radius:14px;background:rgba(17,24,39,.85);border:1px solid #2D3748;margin:0 0 8px;padding:0 14px}
.wk-faq summary{cursor:pointer;min-height:48px;display:flex;align-items:center;font-size:15.5px;font-weight:750;color:#F8FAFC}
.wk-faq p{margin:0 0 14px;font-size:15px;line-height:1.55;color:#E2E8F0}
.wk-links{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.wk-links a{display:flex;align-items:center;min-height:46px;padding:0 14px;border-radius:12px;background:rgba(17,24,39,.85);border:1px solid #2D3748;color:#F1F5F9;font-weight:700;text-decoration:none}
.wk-note{margin:28px 0 0;font-size:12.5px;line-height:1.5;color:#94A3B8}
.wk-hub-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin-top:18px}
.wk-answer{margin:10px 0 14px;padding:13px 15px;border-radius:14px;background:rgba(251,191,36,.08);border:1px solid rgba(251,191,36,.35)}
.wk-answer strong{display:block;margin-bottom:5px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#FBBF24}
.wk-answer p{margin:0;font-size:15px;line-height:1.55;color:#F8FAFC}
.wk-table-sec{margin:18px 0 18px}
.wk-table-h{margin:0 0 8px;font-size:16px;font-weight:800;color:#F8FAFC}
.wk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.wk-table{width:100%;min-width:440px;border-collapse:collapse;background:rgba(17,24,39,.9);border:1px solid #2D3748;border-radius:14px;overflow:hidden;font-size:14px;line-height:1.45}
.wk-table th,.wk-table td{padding:10px 12px;text-align:left;border-bottom:1px solid #1E293B;vertical-align:top}
.wk-table thead th{background:#111827;color:#FBBF24;font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.wk-table tbody th{color:#F8FAFC;font-weight:750;width:30%}
.wk-table tbody td{color:#E2E8F0}
.wk-table tbody tr:last-child th,.wk-table tbody tr:last-child td{border-bottom:none}
`;
