// The Christmas page's menu, in one place: the pill strip, the Filters / Map /
// count row and the filter sheet. Owner 2026-12-24: the Christmas in Florida
// page "is the default standard. We will simply change the theme and
// recommendations, but appearance and function should leverage" it. Christmas
// and every other holiday page read these same strings, so the menu cannot
// drift. A page recolors them through lib/holidayThemes.js, never here.
export const HOLIDAY_STRIP_CSS = `.xm-map-toggle{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 18px;border:1px solid #E8B48A;border-radius:999px;background:transparent;color:#FFE9C8;font:inherit;font-size:15px;font-weight:800;cursor:pointer}
.xm-map-toggle[aria-expanded="true"]{background:#E8B48A22}.xm-map-toggle[data-promoted]{background:linear-gradient(180deg,#FFE9C8,#E8C395);color:#3D0914;box-shadow:0 3px 12px #18020826}
.xm-map-toggle:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xm-temporal-bar{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0 12px;margin:0;-webkit-overflow-scrolling:touch}
.xm-temporal-bar::-webkit-scrollbar{display:none}
.xm-temporal-btn{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border:1px solid #E8B48A66;border-radius:999px;background:#230710aa;color:#FFE9C8;font:inherit;font-size:14px;font-weight:750;white-space:nowrap;cursor:pointer}
.xm-temporal-btn[aria-pressed="true"]{border-color:#E8B48A;background:linear-gradient(180deg,#FFE9C8,#E8C395);color:#3D0914;box-shadow:0 3px 12px #18020833}
.xm-temporal-btn:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xm-temporal-cnt{font-size:12px;opacity:.82}
.xm-controls .xm-count-inline{margin:0 0 0 auto}`;

export const HOLIDAY_CONTROLS_CSS = `.xm-controls{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:18px;padding-bottom:16px;border-bottom:1px solid rgba(232,180,138,.22)}
/* Owner 2026-11-26 (mobile clutter): on a phone the first listing card reaches
   the fold. Tighter title, a two line intro (the full text stays in the page),
   and tighter spacing around the picks, actions, time strip and count. */
@media(max-width:600px){.xm-controls{gap:8px;margin-top:2px;padding-bottom:10px}.xm-picks{margin:8px 0 2px}.xm-pick-photo{height:112px}.xm-count{margin-top:8px;font-size:13px}.xm-temporal-bar{padding-bottom:8px}}
.xm-sort-note{font-size:13px;color:#E1C6B6;line-height:1.4}.xm-clear{min-height:44px;margin-left:auto;padding:8px 4px;border:0;background:transparent;color:#E8B48A;cursor:pointer;font:inherit;font-size:13px}.xm-clear:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}.xm-see-all{display:flex;align-items:center;width:100%;min-height:44px;margin:10px 0 0;padding:10px 14px;border:1px solid #E8B48A;border-radius:12px;background:#2a1a14;color:#FFE9C8;cursor:pointer;font:inherit;font-size:15px;font-weight:700;text-align:left}.xm-see-all:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xm-count{margin:14px 0 0;font-size:14px;color:var(--muted)}
.xm-more{margin-top:16px;min-height:48px;padding:0 22px;border-radius:12px;cursor:pointer;background:linear-gradient(180deg,#FFE9B8,#F5C451);color:#4A0610;border:2px solid #E8B48A;font-size:15px;font-weight:800}
.xm-more:disabled{opacity:.7;cursor:default}
`;

export const HOLIDAY_SHEET_CSS = `
.xm-filter-trigger{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:11px 19px;border:1px solid #E8B48A;border-radius:999px;background:linear-gradient(180deg,#FFE9C8,#E8C395);color:#3D0914;font:inherit;font-size:15px;font-weight:800;cursor:pointer;box-shadow:0 3px 12px #18020826;white-space:nowrap}
.xm-filter-trigger svg{flex:none}.xm-filter-caret{font-size:12px;opacity:.65}.xm-filter-badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 4px;border-radius:999px;background:#630F22;color:#FFF7ED;font-size:11px}
.xm-filter-trigger:focus-visible,.xm-menu button:focus-visible,.xm-menu select:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xm-menu-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:24px;background:#120207b8;backdrop-filter:blur(7px)}
.xm-menu{box-sizing:border-box;display:flex;flex-direction:column;width:min(100%,520px);max-height:min(85dvh,760px);border:1px solid #E8B48A66;border-radius:24px;background:linear-gradient(160deg,#3E0C19,#230710 75%);color:#FFF7ED;box-shadow:0 24px 90px #0008;font-family:inherit;overflow:hidden}
.xm-menu-head{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:24px 24px 19px;border-bottom:1px solid #E8B48A26}.xm-menu-kicker{display:block;margin:0 0 6px;color:#E8B48A;font-size:10px;font-weight:750;letter-spacing:2px;text-transform:uppercase}.xm-menu h2{margin:0;color:#FFF7ED;font-family:Georgia,serif;font-size:25px;font-weight:500;line-height:1.2;letter-spacing:-.5px}
.xm-menu-close{display:grid;place-items:center;flex:none;width:44px;height:44px;border:1px solid #E8B48A40;border-radius:50%;background:transparent;color:#FFE9C8;font-size:24px;cursor:pointer}
.xm-menu-body{overflow-y:auto;overscroll-behavior:contain;padding:22px 24px;min-height:0}.xm-menu-group{margin:0 0 24px}.xm-menu-group:last-child{margin-bottom:0}.xm-menu-label{display:block;margin:0 0 10px;color:#E8B48A;font-size:11px;font-weight:750;letter-spacing:1.3px;text-transform:uppercase}.xm-menu-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.xm-menu-choice{min-width:0;min-height:46px;padding:11px 12px;border:1px solid #E8B48A35;border-radius:12px;background:#1802083b;color:#E5D0C6;font:inherit;font-size:13px;line-height:1.35;text-align:left;cursor:pointer;transition:background .15s,border-color .15s}.xm-menu-choice[aria-pressed="true"]{border-color:#E8B48A;background:#E8B48A20;color:#FFF7ED;font-weight:750}.xm-menu-choice:hover{border-color:#E8B48A99}.xm-menu-hint{margin:9px 0 0;color:#C9B8B0;font-size:12px;line-height:1.5}
.xm-menu-dates{display:flex;flex-wrap:wrap;gap:8px}.xm-menu-dates .xm-menu-choice{text-align:center;flex:1 0 auto;padding:10px 13px}
.xm-menu-select{box-sizing:border-box;min-width:0;width:100%;min-height:48px;padding:10px 12px;border:1px solid #E8B48A55;border-radius:12px;background:#2A0A12;color:#FFF7ED;font:inherit;font-size:14px}.xm-menu-foot{display:flex;align-items:center;gap:16px;padding:16px 24px max(16px,env(safe-area-inset-bottom));border-top:1px solid #E8B48A26;background:#230710}.xm-menu-reset{min-height:44px;padding:8px 4px;border:0;background:transparent;color:#E8B48A;font:inherit;font-size:14px;cursor:pointer}.xm-menu-done{flex:1;min-height:48px;border:1px solid #E8B48A;border-radius:12px;background:linear-gradient(180deg,#FFE9C8,#E8C395);color:#3D0914;font:inherit;font-size:15px;font-weight:800;cursor:pointer}
@media(max-width:600px){.xm-menu-overlay{align-items:flex-end;padding:0}.xm-menu{width:100%;max-height:88dvh;border-radius:24px 24px 0 0;border-bottom:0}.xm-menu-head{padding:20px 20px 17px}.xm-menu-body{padding:20px}.xm-menu-foot{padding-left:20px;padding-right:20px}}
@media(prefers-reduced-motion:reduce){.xm-menu-choice{transition:none}}
`;
