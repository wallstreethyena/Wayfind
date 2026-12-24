// Styles for /grand-openings and /grand-openings/[slug] (owner 2026-12-10).
// The look follows his poster: a chalkboard in a wood frame on deep green.
// Phones first: every block stacks at 390px.
export const OPENINGS_CSS = `
.go{max-width:980px;margin:0 auto;padding:18px 16px 56px;color:#E6EDF3;position:relative;z-index:1}
.go a{color:#FDE68A}
.go-back{display:inline-block;font-size:13.5px;color:#cbd5df !important;text-decoration:none;margin:0 0 14px}
.go-board{background:#16201b;border:10px solid #7a4a25;border-radius:10px;box-shadow:inset 0 0 0 2px #5d3719,inset 0 0 60px rgba(0,0,0,.55),0 14px 40px rgba(0,0,0,.45);padding:22px 18px 20px;margin:0 0 22px;text-align:center}
.go-eyebrow{font-size:12px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#FDE68A;margin:0 0 8px}
.go h1{font-family:var(--wf-display);font-size:clamp(30px,7vw,52px);line-height:1.06;margin:0 0 10px;color:#fff;font-weight:800}
.go-dek{font-size:16.5px;line-height:1.55;color:#E6EDF3;margin:0 auto;max-width:700px}
.go-meta{font-size:13px;color:#a8b3ad;margin:12px 0 0}
.go-jump{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}
.go-jump a{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid #3a4a41;background:rgba(17,24,33,.9);color:#fff !important;font-size:14px;font-weight:700;text-decoration:none}
.go-h2{font-family:var(--wf-display);font-size:27px;color:#fff;margin:30px 0 4px}
.go-h2-note{font-size:14px;color:#a8b3ad;margin:0 0 14px}
.go-h3{font-size:13px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#FDE68A;margin:22px 0 10px}
.go-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.go-card{display:flex;flex-direction:column;background:rgba(17,24,33,.95);border:1px solid #2d3743;border-radius:16px;overflow:hidden;text-decoration:none;color:#E6EDF3 !important}
.go-card:hover,.go-card:focus-visible{border-color:#FACC15}
.go-pic{position:relative;aspect-ratio:16/9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;overflow:hidden}
.go-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.go-pic-icon{font-size:40px;line-height:1}
.go-pic-label{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.85)}
.go-ribbon{position:absolute;left:0;right:0;bottom:0;padding:6px 8px;background:#FACC15;color:#111;font-size:11.5px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;text-align:center}
.go-ribbon[data-label]::before,.go-brand[data-label]::before,.go-pic-label[data-label]::before{content:attr(data-label)}
.go-brand{position:absolute;left:8px;top:8px;z-index:4;max-width:68%;padding:4px 7px;background:rgba(4,8,15,.88);color:#fff;font-size:10px;font-weight:800;letter-spacing:.03em;text-transform:uppercase;line-height:1.2;border-radius:6px}
.go-when{position:absolute;top:10px;right:10px;background:rgba(4,8,15,.82);border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:5px 9px;font-size:12px;font-weight:800;color:#fff}
.go-card-body{padding:12px 14px 15px;display:flex;flex-direction:column;gap:6px;text-decoration:none;color:inherit !important}
.go-pic-link{position:absolute;inset:0;display:block}
.go-card-kicker{font-size:11.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#FDBA74;margin:0}
.go-card h3{font-family:var(--wf-display);font-size:20px;line-height:1.18;margin:0;color:#fff}
.go-card p{margin:0;font-size:14.5px;line-height:1.5;color:#cbd5df}
.go-card-more{font-size:13.5px;font-weight:800;color:#FDE68A;margin-top:2px}
.go-hero{position:relative;border-radius:18px;overflow:hidden;aspect-ratio:16/8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;margin:0 0 8px}
.go-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.go-hero .go-pic-icon{font-size:64px}
.go-credit{font:var(--wf-photo-credit-font);color:#94A3B8;margin:0 0 16px}
.go-illustration{font-size:11.5px;color:#94A3B8;margin:0 0 16px}
.go-credit a{color:#94A3B8 !important}
.go-status{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.go-pill{display:inline-flex;align-items:center;min-height:34px;padding:0 13px;border-radius:999px;font-size:13.5px;font-weight:800}
.go-pill.is-open{background:#14532D;color:#DCFCE7;border:1px solid #22C55E}
.go-pill.is-soon{background:#FACC15;color:#111}
.go-pill.is-plain{background:rgba(17,24,33,.95);color:#E6EDF3;border:1px solid #2d3743}
.go-lede{font-size:18px;line-height:1.6;color:#fff;margin:0 0 6px;max-width:760px}
.go-box{background:rgba(17,24,33,.94);border:1px solid #2d3743;border-left:4px solid #FACC15;border-radius:14px;padding:15px 18px;margin:0 0 16px}
.go-box h2{font-size:13.5px;letter-spacing:1.2px;text-transform:uppercase;color:#FDE68A;margin:0 0 6px}
.go-box p{margin:0;font-size:16px;line-height:1.6;color:#E6EDF3}
.go-box p + p{margin-top:8px}
.go-actions{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 6px}
.go-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border-radius:12px;font-size:15.5px;font-weight:900;text-decoration:none}
.go-btn.is-main{background:#FACC15;color:#111 !important}
.go-btn.is-ghost{background:rgba(17,24,33,.95);color:#fff !important;border:1px solid #3a4a41}
.go-sources{font-size:13.5px;line-height:1.6;color:#a8b3ad;margin:22px 0 0;padding-left:18px}
.go-sources a{color:#cbd5df !important}
.go-checked{font-size:13px;color:#94A3B8;margin:10px 0 0}
@media(max-width:560px){.go-board{border-width:8px;padding:18px 14px}.go-grid{grid-template-columns:1fr}.go-hero{aspect-ratio:16/10}}
`;
