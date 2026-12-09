// The Bell Estates portal look: black and gold, taken from the association's
// own sign (public/bell-estates/logo.png). Scoped under .be-root so nothing
// here can touch a Wayfind page.
export const BE_GOLD = "#BB9532";

export const BE_CSS = `
.be-root{--be-gold:#BB9532;--be-gold-hi:#E2C26A;--be-ink:#0B0B0C;--be-panel:#141416;--be-line:rgba(187,149,50,.28);--be-text:#F4F1E8;--be-dim:#B9B4A6;
  min-height:100dvh;background:radial-gradient(1200px 520px at 50% -120px,#2a2413 0%,#111112 55%,#0B0B0C 100%);color:var(--be-text);
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;-webkit-font-smoothing:antialiased}
.be-root *{box-sizing:border-box}
.be-wrap{max-width:920px;margin:0 auto;padding:28px 18px 72px}
.be-logo{display:block;width:100%;max-width:560px;height:auto;margin:0 auto 6px;filter:drop-shadow(0 14px 30px rgba(0,0,0,.6))}
.be-serif{font-family:Georgia,"Times New Roman",Times,serif}
.be-kicker{text-align:center;letter-spacing:.32em;text-transform:uppercase;font-size:12px;color:var(--be-gold-hi);margin:14px 0 4px}
.be-h1{text-align:center;font-size:30px;line-height:1.2;margin:6px 0 10px;font-weight:400}
.be-sub{text-align:center;color:var(--be-dim);max-width:520px;margin:0 auto 22px}
.be-rule{height:1px;border:0;background:linear-gradient(90deg,transparent,var(--be-gold),transparent);margin:22px auto;max-width:420px}
.be-card{background:linear-gradient(180deg,#19191c,#121214);border:1px solid var(--be-line);border-radius:16px;padding:22px;margin:0 0 18px;box-shadow:0 18px 40px rgba(0,0,0,.35)}
.be-card h2{font-family:Georgia,"Times New Roman",Times,serif;font-weight:400;font-size:22px;margin:0 0 6px;color:var(--be-gold-hi)}
.be-card h3{font-size:15px;margin:18px 0 8px;letter-spacing:.08em;text-transform:uppercase;color:var(--be-gold-hi)}
.be-card p{margin:0 0 12px;color:var(--be-dim)}
.be-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:12px 20px;border-radius:12px;border:1px solid var(--be-gold);
  background:linear-gradient(180deg,#d7b455,#a9842a);color:#17130a;font-weight:700;font-size:16px;cursor:pointer;text-decoration:none;width:100%}
.be-btn:disabled{opacity:.55;cursor:default}
.be-btn.ghost{background:transparent;color:var(--be-text);border-color:var(--be-line)}
.be-btn.small{min-height:40px;padding:8px 14px;font-size:14px;width:auto}
.be-btn.danger{background:transparent;color:#f0a39a;border-color:rgba(240,163,154,.45)}
.be-btn:focus-visible,.be-tab:focus-visible,.be-in:focus-visible{outline:3px solid var(--be-gold-hi);outline-offset:2px}
.be-stack{display:grid;gap:12px}
.be-row{display:grid;gap:12px;grid-template-columns:1fr}
.be-label{display:block;font-size:13px;letter-spacing:.04em;color:var(--be-dim);margin:0 0 6px}
.be-in{width:100%;min-height:48px;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:#0d0d0f;color:var(--be-text);font-size:16px;font-family:inherit}
textarea.be-in{min-height:110px;resize:vertical}
.be-check{display:flex;align-items:center;gap:10px;color:var(--be-text);font-size:15px;min-height:44px}
.be-check input{width:22px;height:22px;accent-color:var(--be-gold)}
.be-tabs{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;padding:4px 2px 12px;margin:0 -4px 8px;scrollbar-width:none}
.be-tabs::-webkit-scrollbar{display:none}
.be-tab{flex:0 0 auto;min-height:44px;padding:9px 16px;border-radius:999px;border:1px solid var(--be-line);background:transparent;color:var(--be-text);font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap}
.be-tab[aria-selected="true"]{background:linear-gradient(180deg,#d7b455,#a9842a);color:#17130a;border-color:var(--be-gold)}
.be-note{border-left:3px solid var(--be-gold);padding:10px 14px;background:rgba(187,149,50,.08);border-radius:0 10px 10px 0;color:var(--be-text);margin:0 0 14px;white-space:pre-wrap}
.be-err{border:1px solid rgba(240,163,154,.5);background:rgba(240,163,154,.08);color:#f6c4bd;border-radius:10px;padding:10px 14px;margin:0 0 12px}
.be-ok{border:1px solid rgba(146,208,150,.5);background:rgba(146,208,150,.08);color:#c9ecca;border-radius:10px;padding:10px 14px;margin:0 0 12px}
.be-item{border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:14px;background:#0f0f11}
.be-meta{font-size:13px;color:var(--be-dim)}
.be-post-body{white-space:pre-wrap;word-break:break-word;margin:8px 0;color:var(--be-text)}
.be-photo{display:block;max-width:100%;border-radius:10px;margin:10px 0;border:1px solid rgba(255,255,255,.1)}
.be-comment{border-top:1px solid rgba(255,255,255,.08);padding:10px 0 0;margin-top:10px}
.be-pill{display:inline-block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;border:1px solid var(--be-line);border-radius:999px;padding:3px 10px;color:var(--be-gold-hi)}
.be-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;color:var(--be-gold-hi);font-size:15px}
.be-foot{text-align:center;color:#8d897d;font-size:13px;margin-top:34px}
.be-linkbtn{background:none;border:0;color:var(--be-gold-hi);text-decoration:underline;cursor:pointer;font-size:14px;padding:8px 0;min-height:40px}
@media (min-width:640px){.be-row.two{grid-template-columns:1fr 1fr}.be-row.three{grid-template-columns:2fr 1fr 1fr}.be-h1{font-size:36px}.be-btn{width:auto}.be-btn.block{width:100%}}
`;
