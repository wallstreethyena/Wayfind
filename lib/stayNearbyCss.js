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
.wf-staycities{--sc-a:#F97316;--sc-line:rgba(249,115,22,.45);--sc-bg1:#17202E;--sc-bg2:#0D131C;--sc-btn:#F97316;--sc-ink:#0D1117;--sc-cream:#F8FAFC;--sc-muted:#CBD5E1;margin:8px 0 26px;padding:18px 0 16px;border-radius:20px;border:1px solid rgba(249,115,22,.3);background:linear-gradient(140deg,rgba(249,115,22,.12),rgba(23,32,46,.78) 55%,rgba(13,19,28,.92));min-width:0;overflow:hidden}
.wf-hp[data-holiday-theme] .wf-staycities{--sc-a:var(--hp-accent);--sc-line:var(--hp-line);--sc-bg1:var(--surface);--sc-bg2:var(--hp-deep);--sc-btn:var(--wf-holiday-action-bg);--sc-ink:var(--wf-holiday-action-text);--sc-cream:var(--cream);--sc-muted:var(--muted)}
.wf-staycities-k{margin:0 18px 4px;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--sc-a)}
.wf-staycities h2{margin:0 18px;font-size:20px;font-weight:850;line-height:1.2;color:var(--sc-cream)}
.wf-staycities-d{margin:6px 18px 0;font-size:13.5px;line-height:1.45;color:var(--sc-muted)}
.wf-staycities-grid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(248px,82%);gap:12px;margin:14px 0 0;padding:2px 18px 4px;list-style:none;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding-inline:18px;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.wf-staycities-grid::-webkit-scrollbar{display:none}
.wf-staycities-c{scroll-snap-align:start;display:flex;flex-direction:column;min-width:0;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.24);overflow:hidden}
.wf-staycities-ph{position:relative;aspect-ratio:16/10;overflow:hidden;background:var(--sc-bg2)}
.wf-staycities-ph img{display:block;width:100%;height:100%;object-fit:cover}
.wf-staycities-cr{position:absolute;right:0;bottom:0;max-width:100%;margin:0;padding:2px 7px;border-top-left-radius:8px;background:rgba(0,0,0,.58);color:#fff;font-size:10px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wf-staycities-cr a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.wf-staycities-tile{display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:radial-gradient(ellipse at 50% 38%,rgba(255,255,255,.16),transparent 62%),linear-gradient(150deg,var(--sc-bg1),var(--sc-bg2));color:var(--sc-a)}
.wf-staycities-tile svg{width:40px;height:40px}
.wf-staycities-body{display:flex;flex:1;flex-direction:column;gap:12px;padding:12px}
.wf-staycities-n{margin:0;font-size:16.5px;font-weight:850;line-height:1.2;color:var(--sc-cream)}
.wf-staycities-w{margin:3px 0 0;font-size:12.5px;line-height:1.4;color:var(--sc-muted)}
.wf-staycities-a{display:flex;gap:8px;margin-top:auto}
.wf-staycities-b{flex:1 1 0;display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0;min-height:44px;padding:0 8px;border-radius:12px;border:1px solid transparent;background:var(--sc-btn);color:var(--sc-ink);font-size:13px;font-weight:850;text-decoration:none;white-space:nowrap}
.wf-staycities-b2{background:transparent;border-color:var(--sc-line);color:var(--sc-cream)}
.wf-staycities-note{margin:12px 18px 0;font-size:11.5px;line-height:1.4;color:var(--sc-muted)}
@media (min-width:720px){.wf-staycities-grid{grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(3,minmax(0,1fr));overflow:visible;scroll-snap-type:none}}
`;
