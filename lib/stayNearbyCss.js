// lib/stayNearbyCss.js — styles for the stay nearby box, the strip under event
// ticket buttons and the statewide trip-base picks (owner 2026-12-16).
// Components draw them inline by default (event pages, holiday pages, and the
// node render tests, which cannot load .css). A page that must keep zero
// inline <style> tags (city landing pages, scripts/test-seo-20261207-isr-perf.mjs)
// imports app/components/stayNearby.css instead and passes cssLoaded. The two
// copies must match: scripts/test-stay-nearby-box.mjs compares them.
export const STAY_NEARBY_CSS = `
.wf-staybox{margin:16px 14px 6px;padding:18px;border-radius:20px;border:1px solid rgba(249,115,22,.3);background:linear-gradient(140deg,rgba(249,115,22,.14),rgba(23,32,46,.72) 55%,rgba(13,19,28,.9));box-shadow:0 18px 44px rgba(0,0,0,.32);min-width:0}
.wf-staybox-k{margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#F97316}
.wf-staybox-t{margin:0;font-size:19px;font-weight:850;line-height:1.2;color:#F8FAFC;overflow-wrap:anywhere}
.wf-staybox-d{margin:5px 0 0;font-size:13.5px;line-height:1.45;color:#CBD5E1}
.wf-staybox-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:14px 0 0}
.wf-staybox-opt{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border-radius:15px;border:1px solid rgba(148,163,184,.2);background:rgba(13,19,28,.55)}
.wf-staybox-oh{display:flex;align-items:center;gap:10px;min-width:0}
.wf-staybox-ic{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:11px;background:rgba(249,115,22,.16);color:#FDBA74}
.wf-staybox-on{margin:0;font-size:15px;font-weight:800;color:#F1F5F9;line-height:1.25}
.wf-staybox-os{margin:2px 0 0;font-size:12.5px;line-height:1.4;color:#94A3B8}
.wf-staybox-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 18px;border-radius:13px;background:#F97316;border:1px solid #F97316;color:#0D1117;font-size:14.5px;font-weight:850;text-decoration:none;white-space:nowrap;box-shadow:0 10px 26px rgba(249,115,22,.25);transition:transform .15s ease;margin-top:auto}
.wf-staybox-btn:hover{transform:translateY(-1px)}
.wf-staybox-btn2{background:rgba(148,163,184,.08);border-color:rgba(249,115,22,.55);color:#FDBA74;box-shadow:none}
.wf-staybox-note{margin:12px 0 0;font-size:11.5px;line-height:1.4;color:#94A3B8}
@media (max-width:560px){.wf-staybox{margin:14px 10px 4px;padding:15px}.wf-staybox-btn{width:100%}}
.wf-staybox-merged .wf-staybox-t{font-size:20px}
.wf-staybox-merged .wf-event-stays{margin:14px 0 4px}
.wf-staybox-row{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 0}
.wf-staybox-row .wf-staybox-btn{flex:1 1 200px;margin-top:0}
@media (max-width:560px){.wf-staybox-merged{padding:15px 12px}}
.wf-staystrip{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:12px 0 4px;padding:11px 12px;border-radius:14px;border:1px solid rgba(249,115,22,.26);background:rgba(249,115,22,.07);min-width:0}
.wf-staystrip-q{flex:1 1 200px;margin:0;font-size:13.5px;line-height:1.4;color:#E2E8F0;min-width:0}
.wf-staystrip-q b{color:#FDBA74;font-weight:800}
.wf-staystrip-a{display:flex;flex-wrap:wrap;gap:8px;flex:0 1 auto;min-width:0}
.wf-staystrip-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid rgba(249,115,22,.55);background:rgba(13,19,28,.6);color:#FDBA74;font-size:13.5px;font-weight:800;text-decoration:none;white-space:nowrap}
.wf-staystrip-btn:hover{border-color:#F97316;color:#F97316}
@media (max-width:560px){.wf-staystrip-a{width:100%}.wf-staystrip-btn{flex:1 1 0}}
.wf-staycities{margin:8px 0 26px;padding:18px;border-radius:20px;border:1px solid rgba(249,115,22,.3);background:linear-gradient(140deg,rgba(249,115,22,.12),rgba(23,32,46,.78) 55%,rgba(13,19,28,.92));min-width:0}
.wf-staycities-k{margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#F97316}
.wf-staycities h2{margin:0;font-size:20px;font-weight:850;line-height:1.2;color:#F8FAFC}
.wf-staycities-d{margin:6px 0 0;font-size:13.5px;line-height:1.45;color:#CBD5E1}
.wf-staycities-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin:14px 0 0;padding:0;list-style:none}
.wf-staycities-c{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border-radius:15px;border:1px solid rgba(148,163,184,.2);background:rgba(13,19,28,.6)}
.wf-staycities-n{margin:0;font-size:16px;font-weight:850;color:#F1F5F9}
.wf-staycities-w{margin:2px 0 0;font-size:12.5px;line-height:1.4;color:#94A3B8}
.wf-staycities-a{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}
.wf-staycities-b{flex:1 1 0;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid #F97316;background:#F97316;color:#0D1117;font-size:13.5px;font-weight:850;text-decoration:none;white-space:nowrap}
.wf-staycities-b2{background:rgba(148,163,184,.08);border-color:rgba(249,115,22,.55);color:#FDBA74}
.wf-staycities-note{margin:12px 0 0;font-size:11.5px;line-height:1.4;color:#94A3B8}
`;
