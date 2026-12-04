// The "Top picks with tickets" row shared by the statewide holiday pages
// (/christmas-in-florida first, /new-years-in-florida since 2026-12-02, owner:
// "the design still does not look like the christmas page"). Plain module so a
// server page can inline it; the markup is TopPicks in
// app/components/ChristmasTickets.js. Colors are the Christmas page's; a page
// with its own palette overrides them under its own root attribute.
export const HOLIDAY_TOP_PICKS_CSS = `/* Top picks sit under the title for every visitor (paid Google included).
   Only the ad's own subject card stays hidden until that landing. Wide cards
   so the next one peeks and invites a swipe. */
.xm-pick[data-feature-pick]{display:none}
.xm-picks-label .xm-picks-from{display:none}
.xm-pick-from{position:absolute;left:8px;top:8px;z-index:1;margin:0;padding:3px 8px;border-radius:999px;background:#F5C451;color:#4A0610;font-size:11px;font-weight:800;line-height:1.3}
.xm-picks{margin:12px 0 4px}
.xm-picks-label{margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:.02em;color:#FFE9C8}
.xm-picks-row{display:flex;gap:10px;margin:0 -16px;padding:0 16px 4px;list-style:none;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.xm-picks-row::-webkit-scrollbar{display:none}
.xm-pick{flex:0 0 min(78vw,300px);min-width:0;scroll-snap-align:start;display:flex;flex-direction:column;overflow:hidden;border-radius:12px;border:1px solid rgba(232,180,138,.9);background:#5A0712;box-shadow:0 8px 20px rgba(40,2,8,.5)}
.xm-pick-photo{position:relative;height:132px;background:#3A0510;overflow:hidden}
.xm-pick-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.xm-pick-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:10px;text-align:center;background:linear-gradient(180deg,#5A0712,#2A0309);color:#F7DCCB;font-size:12px;font-weight:600}
.xm-pick-credit{position:absolute;left:6px;right:8px;bottom:5px;margin:0;color:rgba(255,255,255,.7);font-size:9.5px;line-height:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.7)}
.xm-pick-body{flex:1 1 auto;display:flex;flex-direction:column;gap:4px;padding:10px 12px 12px}
.xm-pick h3{margin:0;font-size:15px;line-height:1.3;font-weight:700;color:#FFF6F0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xm-pick-meta{margin:0;font-size:12.5px;line-height:1.35;color:#F7DCCB;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xm-pick-urgent{align-self:flex-start;display:inline-block;margin:0;padding:2px 8px;border-radius:999px;background:#FFD24A;color:#3A0508;font-size:11px;font-weight:800;line-height:1.35}
.xm-pick-cta-row{margin-top:auto;padding-top:6px;display:flex;align-items:center;gap:10px}
.xm-pick-price{flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-start;margin:0;line-height:1.1}
.xm-pick-from-lbl{font-size:10.5px;color:#E9C3B0}
.xm-pick-amt{font-size:18px;font-weight:800;color:#FFF6F0;text-shadow:0 1px 2px rgba(40,0,6,.7)}
.xm-pick-buy{flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:44px;padding:6px 10px;border-radius:12px;background:linear-gradient(180deg,#FFE9B8,#F5C451);color:#4A0610;border:2px solid #E8B48A;font-size:14.5px;font-weight:800;line-height:1.2;text-decoration:none;text-align:center}
.xm-pick-buy:focus-visible{outline:2px solid #FFD9AE;outline-offset:2px}
.xm-pick-via{margin:2px 0 0;font-size:11px;line-height:1.3;color:#E9C3B0;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Phones (owner 2026-12-03, "make the ticket picks row smaller on phones"):
   each pick is a compact side by side card, photo on the left and the name,
   dates, price and ticket button on the right, about half the old height, so
   the first listing reaches the screen. The next card still peeks to invite a
   swipe. The photo credit wraps instead of being cut off. */
@media(max-width:600px){.xm-picks{margin:8px 0 2px}.xm-pick{flex:0 0 min(86vw,340px);flex-direction:row}.xm-pick-photo{flex:0 0 104px;height:auto;min-height:128px}.xm-pick-credit{left:5px;right:5px;bottom:4px;font-size:9px;line-height:11px;white-space:normal;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical}.xm-pick-from{left:5px;top:5px;font-size:10px;padding:2px 6px}.xm-pick-body{min-width:0;gap:3px;padding:8px 10px 9px}.xm-pick h3{font-size:14.5px}.xm-pick-meta{font-size:12px}.xm-pick-cta-row{padding-top:4px;gap:8px}.xm-pick-amt{font-size:16px}.xm-pick-buy{min-height:44px;padding:5px 8px;font-size:13.5px}.xm-pick-via{font-size:10.5px;text-align:left}}
`;
