"use client";
import { useEffect, useRef, useState } from "react";
import { formatGroupTimeShort } from "../../lib/groupPlanTime.js";
import { groupShareMessage } from "../../lib/groupPlanShareText.js";
import { shareOut } from "../../lib/shareOut.js";
import { copyShareLink } from "../../lib/shareChooser.js";
import { SITE_URL } from "../../lib/site.js";
import { C } from "../components/kit.js";
import { SantaSvg } from "../components/santaArt.js";
import IconicPlaceCard from "../components/IconicPlaceCard.js";
import { PhotoSrcFilterContext } from "../components/photoPolicyContext.js";
import { GroupPlaceOptions, PlaceCard, staleFactsNote, groupPhotoFilter } from "./GroupPlaceOptions.js";
import { GroupVoteIntro } from "./GroupFrame.js";
import { GroupTextInvite } from "./GroupTextInvite.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { groupConvergeBanner } from "./GroupConverge.js";

// Group Vote organizer dashboard (Wayfind dark slate + orange + green).
// Motion budget: everything <= 0.6s, confetti <= 1s, and every animation is
// switched off under prefers-reduced-motion.
export const GROUP_ORGANIZER_CSS=`
.gpo{--gpo-ok:${C.green};--gpo-accent:var(--gp-accent,${C.accent});--gpo-line:var(--gp-border);--gpo-track:var(--gp-track);--gpo-soft:var(--gp-muted);font-family:var(--wf-sans),system-ui,sans-serif}

.gpo-overview{background:linear-gradient(125deg,rgba(249,115,22,.1),var(--gp-panel));border-color:rgba(249,115,22,.35)}.gpo-overview h2{max-width:680px}.gpo-summary-grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:22px}.gpo-summary-grid h3{font-size:13px;color:var(--gpo-soft)}.gpo-date-list{list-style:none;padding:0;margin:0;display:grid;gap:12px;font-size:15px;font-weight:700}.gpo-date-list li{display:flex;align-items:flex-start;gap:10px}.gpo-date-list li span{color:var(--gpo-accent);font-size:20px;line-height:1}.gpo-invites{border-color:rgba(249,115,22,.32)}.gpo-invites>.gp-button.primary{min-width:220px}.gpo-overview .gpo-friends{margin-top:0;gap:10px}.gpo-overview .gpo-circle{border-style:solid;border-color:var(--gpo-accent);background:rgba(249,115,22,.12);color:var(--gpo-accent)}
@media(max-width:560px){.gpo-summary-grid{grid-template-columns:1fr;gap:18px}.gpo-invites>.gp-button.primary{width:100%}}
.gpo-sub{margin:-4px 0 14px;font-size:15px;line-height:1.55;max-width:680px;color:var(--gpo-soft)}
.gpo-head{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.gpo-ring{position:relative;width:64px;height:64px;flex-shrink:0}.gpo-ring svg{width:64px;height:64px;transform:rotate(-90deg)}
.gpo-ring-track{fill:none;stroke:var(--gpo-track);stroke-width:5}.gpo-ring-arc{fill:none;stroke:var(--gpo-accent);stroke-width:5;stroke-linecap:round;transition:stroke-dashoffset .5s ease}
.gpo-ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:15px;font-weight:800}
.gpo-friends{display:flex;gap:14px;flex-wrap:wrap;margin:12px 0 4px;padding:0;list-style:none}
.gpo-friend{display:flex;align-items:center;gap:10px;min-width:0}
.gpo-circle{display:grid;place-items:center;width:44px;height:44px;flex-shrink:0;border-radius:50%;font-weight:800;font-size:14px;letter-spacing:.5px;box-sizing:border-box;border:2px dashed var(--gpo-line);color:var(--gpo-soft);background:transparent}
.gpo-circle.voted{border:2px solid var(--gpo-ok);background:rgba(34,197,94,.18);color:inherit;animation:gpo-pop .3s ease-out both}
.gpo-circle.declined{border:2px solid var(--gpo-line);background:var(--gpo-track);color:var(--gpo-soft);opacity:.75;text-decoration:line-through}
.gpo-friend-name{font-weight:700;overflow-wrap:anywhere}
.gpo-friend-state{display:block;font-size:13px;font-weight:400;color:var(--gpo-soft)}
.gpo-bars{display:grid;gap:12px;margin:12px 0}
.gpo-bar-label{display:flex;justify-content:space-between;gap:10px;font-weight:700;margin-bottom:5px}
.gpo-bar{height:10px;border-radius:99px;background:var(--gpo-track);overflow:hidden}.gpo-bar span{display:block;height:100%;border-radius:99px;background:var(--gpo-accent);transition:width .45s ease}
.gpo-bar.lead span{background:var(--gpo-ok)}
.gpo-times{display:grid;gap:10px;margin:12px 0}
.gpo-time{padding:12px 14px;border:1px solid var(--gpo-line);border-radius:12px}
.gpo-time.everyone{border-color:var(--gpo-ok);background:rgba(34,197,94,.12)}
.gpo-pill{display:inline-block;margin-left:8px;padding:3px 9px;border-radius:99px;font-size:12px;font-weight:800;background:rgba(34,197,94,.22)}
.gpo-listing{margin:6px 0;font-size:14px;line-height:1.55;color:var(--gpo-soft)}
.gpo-flip{perspective:900px;position:relative;margin:8px 0 18px}
.gpo-flip-inner{position:relative;transform-style:preserve-3d;transform:rotateY(180deg);animation:gpo-flip .6s ease-out both}
.gpo-face{backface-visibility:hidden;border:1px solid var(--gpo-line);border-radius:16px;padding:20px}
.gpo-front{position:absolute;inset:0;display:grid;place-items:center;font-weight:800}
.gpo-back{transform:rotateY(180deg);border-color:var(--gpo-ok);background:rgba(34,197,94,.12)}
.gpo-locked{color:var(--gpo-ok);font-weight:800;text-transform:uppercase;letter-spacing:1.2px;font-size:12px;margin:0 0 6px}
.gpo-flip.is-static .gpo-flip-inner{animation:none}
.gpo-confetti{position:absolute;left:50%;top:0;width:0;height:0;pointer-events:none}
.gpo-confetti i{position:absolute;width:8px;height:12px;border-radius:2px;opacity:0;animation:gpo-fall .9s ease-out both;background:var(--gpo-accent)}
.gpo-confetti i:nth-child(3n){background:var(--gpo-ok)}.gpo-confetti i:nth-child(3n+1){background:${C.blue}}.gpo-confetti i:nth-child(4n){background:${C.gold}}
.gpo-confetti i:nth-child(1){--dx:-150px;--dy:90px;--r:200deg}.gpo-confetti i:nth-child(2){--dx:-110px;--dy:130px;--r:-120deg}.gpo-confetti i:nth-child(3){--dx:-70px;--dy:70px;--r:300deg}.gpo-confetti i:nth-child(4){--dx:-30px;--dy:140px;--r:-220deg}.gpo-confetti i:nth-child(5){--dx:0px;--dy:100px;--r:160deg}.gpo-confetti i:nth-child(6){--dx:30px;--dy:150px;--r:-300deg}.gpo-confetti i:nth-child(7){--dx:70px;--dy:80px;--r:240deg}.gpo-confetti i:nth-child(8){--dx:110px;--dy:120px;--r:-180deg}.gpo-confetti i:nth-child(9){--dx:150px;--dy:95px;--r:320deg}.gpo-confetti i:nth-child(10){--dx:-90px;--dy:160px;--r:-90deg}.gpo-confetti i:nth-child(11){--dx:90px;--dy:165px;--r:100deg}.gpo-confetti i:nth-child(12){--dx:10px;--dy:60px;--r:-260deg}
.gpo-final-card{margin:14px 0}
.gpo-acks{display:grid;gap:2px;margin:10px 0}
@keyframes gpo-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes gpo-flip{from{transform:rotateY(0deg)}to{transform:rotateY(180deg)}}
@keyframes gpo-fall{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--r))}}
.gpo-head{align-items:flex-start}.gpo-head .gp-vote-intro{flex:1;min-width:0;margin-top:0}.gpo-head>.gpo-ring{margin-top:26px}.gpo-ring-arc{stroke:var(--gpo-accent)}
.gpo.has-send-bar{padding-bottom:110px}.gpo-layout{display:grid;gap:24px;align-items:start}.gpo-ballot,.gpo-shortlist{min-width:0}.gpo-ballot{border:1px solid var(--gp-border);border-radius:22px;background:var(--gp-panel);padding:20px}.gpo-ballot>.gp-panel{padding:0;margin:0 0 22px;border:0;border-radius:0;box-shadow:none;background:none}.gpo-ballot>.gp-panel:last-of-type{margin-bottom:0}
.gpo-overview .gpo-summary-grid{margin-top:16px;gap:16px}.gpo-overview .gpo-summary-grid h3{color:var(--gp-light)}.gpo-overview .gpo-date-list{font-size:14px}.gpo-overview h2{font-size:22px}.gpo-overview-head{display:flex;align-items:center;justify-content:space-between;gap:16px}
.gpo-response-ring{--response:0%;flex:none;width:60px;height:60px;padding:5px;display:grid;place-items:center;background:conic-gradient(var(--gpo-ok) var(--response),var(--gpo-track) 0);border-radius:50%}.gpo-response-ring b{display:grid;place-items:center;width:50px;height:50px;border-radius:50%;background:var(--gp-panel);color:var(--gpo-ok);font-size:17px}
.gpo-members{display:flex;gap:8px;flex-wrap:wrap;list-style:none;margin:16px 0 0;padding:16px 0 0;border-top:1px solid var(--gp-border)}.gpo-member{display:flex;align-items:center;gap:7px;max-width:100%;padding:6px 10px;border:1px solid var(--gp-border);border-radius:99px;background:var(--gp-card);font-size:13px;font-weight:800}.gpo-member.is-replied{border-color:var(--gpo-ok)}.gpo-member>i{display:grid;place-items:center;flex:none;width:25px;height:25px;border-radius:50%;background:var(--gp-light);color:#040810;font-style:normal;font-size:12px}.gpo-member:nth-child(3n+1)>i{background:var(--gpo-ok)}.gpo-member:nth-child(3n+2)>i{background:var(--gpo-accent)}.gpo-member-name{overflow-wrap:anywhere}.gpo-member-check{color:var(--gpo-ok)}
.gpo-group-share{padding:16px!important;border:1px solid rgba(249,115,22,.42)!important;border-radius:16px!important;background:linear-gradient(130deg,rgba(249,115,22,.12),var(--gp-card))!important;margin-bottom:20px!important}
.gpo-share-toggle{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.gpo-share-toggle .gp-button{min-height:44px;padding:8px 14px;font-size:13px}
.gpo-share-preview{margin:10px 0 14px;padding:12px;border:1px solid var(--gp-border);border-radius:12px;background:var(--gp-field);font-size:13px;line-height:1.5;color:var(--gp-light);overflow-wrap:anywhere}
.gpo-share-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
.gpo-share-actions>.gp-button{min-width:0;min-height:44px;box-sizing:border-box;text-align:center;line-height:1.2;border-radius:12px;padding:10px 8px}
.gpo-share-actions>.primary,.gpo-share-actions>.gp-field,.gpo-share-actions>.gpo-contact-action{grid-column:1/-1}
.gpo-share-actions>.primary{min-height:48px;font-size:15px;padding:12px 16px}
.gpo-share-actions svg{width:16px;height:16px;flex:none}
.gpo-link-note{display:block;margin-top:6px;color:var(--gp-muted);font-size:12px}
@media(max-width:360px){.gpo-share-actions>.gp-button:not(.primary) svg{display:none}}
.gpo-santa-mini{width:20px;height:24px;display:inline-block;flex:none}
.gpo-ballot>.gpo-invites{padding-top:18px;border-top:1px solid var(--gp-border)}.gpo-invites .gp-row{align-items:flex-start}.gpo-invites .gp-row .gp-button{font-size:13px;flex-shrink:0;padding:10px 13px}.gpo-invites .gpo-circle{width:32px;height:32px;font-size:12px}.gpo-invites .gpo-friend{gap:8px}.gpo-invites .gpo-friend-state{font-size:12px}.gpo-invites .gp-muted{font-size:14px}
.gpo-ballot>.gpo-results{padding-top:20px;border-top:1px solid var(--gp-border)}.gpo-results h2{font-size:18px;color:var(--gp-text)}.gpo-bars{gap:10px;margin:14px 0 20px}.gpo-vote-result{padding:13px 14px;border:1px solid var(--gp-border);border-radius:14px;background:var(--gp-card)}.gpo-vote-result.is-leading{border:2px solid var(--gpo-accent);padding:12px 13px;background:linear-gradient(115deg,rgba(249,115,22,.14),var(--gp-card))}.gpo-bar-label{font-size:15px;line-height:1.4;margin-bottom:8px}.gpo-bar-label>span:first-child{overflow-wrap:anywhere;min-width:0}.gpo-bar-label>span:last-child{flex-shrink:0;color:var(--gp-light)}.gpo-vote-result.is-leading .gpo-bar-label>span:last-child{color:${C.gold}}.gpo-bar{height:9px}.gpo-bar span{background:var(--gp-light)}.gpo-bar.lead span{background:linear-gradient(90deg,var(--gpo-accent),${C.gold})}
.gpo-times{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));margin-top:14px}.gpo-time{display:flex;flex-direction:column;gap:8px;justify-content:center;padding:14px;border-radius:14px;background:var(--gp-card)}.gpo-time strong{font-size:15px;line-height:1.45}.gpo-time.everyone{border:2px solid var(--gpo-ok);background:rgba(34,197,94,.1)}.gpo-pill{order:-1;align-self:flex-start;margin:0;background:var(--gpo-ok);color:#04120A;font-size:10px;letter-spacing:.3px;text-transform:uppercase}.gpo-time .gpo-listing{font-size:13px}.gpo-time.everyone .gpo-listing{color:#86EFAC}
.gpo-shortlist>.gp-section-head{margin:0 0 14px}.gpo-shortlist>.gp-section-head h2{color:var(--gp-text);font-size:22px}.gpo-shortlist .gp-grid{grid-template-columns:1fr;gap:18px}.gpo-shortlist .gp-option{padding:14px;border:1px solid var(--gp-border);border-radius:18px;background:var(--gp-panel)}.gpo-shortlist .gp-option>.gp-tag{margin:0 0 10px;color:var(--gpo-accent);border-color:rgba(249,115,22,.45)}
.gpo-ballot .gp-actions>.primary,.gpo-ballot .gp-panel>.primary{width:100%}.gpo-ballot .gpo-locked{color:var(--gpo-ok)}.gpo-ballot .gpo-back{background:rgba(34,197,94,.1)}
@media(min-width:900px){.gpo-layout{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}.gpo-shortlist{position:sticky;top:calc(var(--wf-fixed-top,0px) + 20px)}}
@media(max-width:560px){.gpo-ballot{padding:16px 14px;border-radius:18px}.gpo-shortlist .gp-option{padding:12px}.gpo-head>.gpo-ring{width:54px;height:54px;margin-top:20px}.gpo-head>.gpo-ring svg{width:54px;height:54px}.gpo-response-ring{width:54px;height:54px}.gpo-response-ring b{width:44px;height:44px;font-size:15px}.gpo-times{grid-template-columns:1fr}.gpo-ballot .gpo-summary-grid{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.gpo-circle.voted,.gpo-flip-inner,.gpo-confetti i{animation:none!important}.gpo-confetti{display:none}.gpo-ring-arc,.gpo-bar span{transition:none!important}.gpo-flip-inner{transform:none}.gpo-front{display:none}.gpo-back{transform:none}}
`;

function planUrl(plan,token,kind="invite") {return `${SITE_URL}/group-plans/${encodeURIComponent(plan.id)}#${kind}=${encodeURIComponent(token)}`;}
export function initialsOf(name) {return String(name||"").trim().split(/\s+/).filter(Boolean).slice(0,2).map((w)=>[...w][0]).join("").toUpperCase()||"?";}
export function friendState(slot) {return !slot.response?"none":slot.response.declined?"declined":"voted";}
// The four honest per-friend states. Opening a share sheet is never delivery.
export function friendStateText(slot) {return slot.response?(slot.response.declined?"Replied: can’t make it":"Vote received"):slot.shareInitiatedAt?"Sharing started · no reply yet":"Link ready · sharing not started";}
export function countdownLabel(deadlineMs,nowMs) {
  const left=deadlineMs-nowMs;if(!(left>0))return "0m";
  const m=Math.floor(left/60000),h=Math.floor(left/3600000),d=Math.floor(left/86400000);
  return d>=1?`${d}d`:h>=1?`${h}h`:m>=1?`${m}m`:"<1m";
}
const RING_RADIUS=26,RING_LENGTH=2*Math.PI*RING_RADIUS;
function CountdownRing({plan,nowMs}) {
  const end=Date.parse(plan.deadline),start=Date.parse(plan.startedAt||plan.createdAt);
  const total=end-start,fraction=total>0?Math.max(0,Math.min(1,(end-nowMs)/total)):0,label=countdownLabel(end,nowMs);
  return <div className="gpo-ring" role="img" aria-label={`Voting closes in ${label==="0m"?"under a minute":label}`}>
    <svg viewBox="0 0 64 64" aria-hidden="true"><circle className="gpo-ring-track" cx="32" cy="32" r={RING_RADIUS}/><circle className="gpo-ring-arc" cx="32" cy="32" r={RING_RADIUS} strokeDasharray={RING_LENGTH} strokeDashoffset={RING_LENGTH*(1-fraction)}/></svg>
    <b aria-hidden="true">{label}</b>
  </div>;
}
function Friend({slot}) {
  const state=friendState(slot),words=state==="voted"?"voted":state==="declined"?"can’t make it":"no reply yet";
  return <span className="gpo-friend"><span className={`gpo-circle ${state}`} role="img" aria-label={`${slot.name}: ${words}`}>{initialsOf(slot.name)}</span><span className="gpo-friend-name">{slot.name}<span className="gpo-friend-state">{friendStateText(slot)}</span></span></span>;
}
function names(list) {return list.join(", ");}
const openReplyLabel=(count)=>count===0?"No replies yet":`${count} ${count===1?"reply":"replies"} so far`;
export function groupFinalShareText(plan) {
  return plan.finalPlan?.isCommonTime
    ? plan.openGroup ? "Our plan is ready. This time works for the organizer and everyone who voted." : "Our plan is ready. The time works for everyone in the group."
    : "Here’s the plan. Check the attendance details on Wayfind.";
}
function Results({plan,onCommand,busy}) {
  const summary=plan.summary,invitees=plan.invitees||[];
  const pending=invitees.filter((s)=>!s.response),declined=invitees.filter((s)=>s.response?.declined);
  const organizerTimes=plan.organizer?.availableTimeIds||[];
  const top=Math.max(0,...summary.placeResults.map((r)=>r.votes));
  const denom=summary.expectedCount>0?summary.expectedCount:Math.max(1,summary.votedCount);
  const heading=plan.openGroup?openReplyLabel(summary.responseCount):`${summary.responseCount} of ${summary.expectedCount} replied`;
  return <section className="gp-panel gpo-results" aria-label="Results so far">
    <div className="gp-step">2 · Crew votes on the spot</div>
    <h2>{heading}</h2>
    <div className="gpo-bars">{plan.places.map((p)=>{const votes=summary.placeResults.find((r)=>r.placeId===p.id)?.votes||0;const pct=summary.expectedCount>0?Math.round(100*votes/denom):0;
      return <div key={p.id} className={`gpo-vote-result${votes>0&&votes===top?" is-leading":""}`}><div className="gpo-bar-label"><span>{p.name}</span><span>{votes} {votes===1?"vote":"votes"}</span></div><div className={`gpo-bar${votes>0&&votes===top?" lead":""}`} role={plan.openGroup?undefined:"meter"} aria-hidden={plan.openGroup||undefined} aria-label={plan.openGroup?undefined:`${p.name}: ${votes} of ${summary.expectedCount} votes`} aria-valuemin={plan.openGroup?undefined:0} aria-valuemax={plan.openGroup?undefined:Math.max(1,summary.expectedCount)} aria-valuenow={plan.openGroup?undefined:votes}><span style={{width:`${pct}%`}}/></div></div>;})}</div>
    {declined.length>0&&<p className="gpo-listing">Can’t make it, not counted as votes: {names(declined.map((s)=>s.name))}</p>}
    {pending.length>0&&<p className="gpo-listing">No reply yet, not counted as votes: {names(pending.map((s)=>s.name))}</p>}
    {plan.status==="open"&&plan.shareMode==="group"&&summary.responseCount>0&&<div className="gp-actions" style={{marginBottom:16}}><button type="button" className="gp-button primary" disabled={busy} onClick={()=>onCommand({type:"close"})}>Close voting & pick winner</button></div>}
    <h3>3 · Find your day</h3>
    <div className="gpo-times">{plan.times.map((t)=>{
      const unconfirmed=invitees.filter((s)=>!(s.response&&!s.response.declined&&s.response.availableTimeIds.includes(t.id))).map((s)=>s.name);
      const organizerOk=organizerTimes.includes(t.id);const everyone=organizerOk&&unconfirmed.length===0&&summary.commonTimeIds.includes(t.id);
      const count=summary.availabilityCounts.find((r)=>r.timeId===t.id)?.count||0;
      const missing=organizerOk?unconfirmed:[...unconfirmed,"You"];
      return <div key={t.id} className={`gpo-time${everyone?" everyone":""}`}><strong>{formatGroupTimeShort(t,plan.timeZone)}</strong>{everyone&&<span className="gpo-pill">{plan.openGroup?"Works for the organizer and everyone who voted":"Works for everyone"}</span>}<p className="gpo-listing" style={{margin:"4px 0 0"}}>{plan.openGroup?`${count} ${count===1?"friend":"friends"} said yes so far.`:`${count} of ${summary.expectedCount} friends said yes.`}{!everyone&&summary.expectedCount>0&&missing.length>0&&` Not confirmed by: ${names(missing)}.`}</p></div>;})}</div>
  </section>;
}
function FinalPlaceCard({place,plan}) {
  if(!place)return null;
  if(place.unavailable)return <div className="gp-empty"><h3>{place.name}</h3><p>Details are unavailable. Check the venue before going.</p></div>;
  if(place.kind==="experience")return <><div className="gpo-final-card">{PlaceCard({place})}</div>{staleFactsNote(place,plan.timeZone)}</>;
  return <><PhotoSrcFilterContext.Provider value={groupPhotoFilter(place)}><ul className="gp-card-list gpo-final-card"><IconicPlaceCard place={{id:place.id,name:place.name,lat:place.lat,lng:place.lng,primaryType:place.primaryType,cardCategory:place.category,governed_score:place.score,photo:place.photo||null,_members:{ownerPick:place.curatorPick},creator_video:place.creatorVideo,trending:place.trending,trend_reason:place.trendReason}} href={place.placeUrl} photoAttr={place.photoAttr} photoAttrHref={place.photoAttrHref} editorial={place.editorial?.text||null} cardActionsReadOnly surface="group_plan"/></ul></PhotoSrcFilterContext.Provider>{staleFactsNote(place,plan.timeZone)}</>;
}
const CONFETTI=Array.from({length:12},(_,i)=><i key={i}/>);
export function GroupOrganizer({plan,onCommand,onDelete,busy,nowMs:nowOverride,onTrack}) {
  const [notice,setNotice]=useState("");const [placeId,setPlaceId]=useState(plan.summary.winnerPlaceId||plan.places[0]?.id||"");
  const [timeId,setTimeId]=useState(plan.summary.commonTimeIds[0]||"");
  const [ackPartial,setAckPartial]=useState(false),[ackTie,setAckTie]=useState(false),[ackUnavailable,setAckUnavailable]=useState(false),[hoursAck,setHoursAck]=useState(false);
  const [clock,setClock]=useState(()=>Date.now());
  // New state hooks kept after original slots so positional test seeds stay aligned.
  const [useSantaText,setUseSantaText]=useState(false),[confirmDelete,setConfirmDelete]=useState(false);
  const nowMs=nowOverride??clock;
  const clearAcks=()=>{setAckPartial(false);setAckTie(false);setAckUnavailable(false);setHoursAck(false);};
  const previousStatus=useRef(plan.status);
  // Celebrate only when this screen watched the plan become final, not on every reload.
  const animateFinal=useRef(plan.status!=="finalized").current;
  useEffect(()=>{if(plan.status==="closed"&&previousStatus.current!=="closed"){setPlaceId(plan.summary.winnerPlaceId||plan.places[0]?.id||"");setTimeId(plan.summary.commonTimeIds[0]||"");clearAcks();}previousStatus.current=plan.status;},[plan.status,plan.summary.winnerPlaceId,plan.summary.commonTimeIds.join(",")]);
  useEffect(()=>{if(plan.status!=="open")return undefined;const id=setInterval(()=>setClock(Date.now()),30000);return ()=>clearInterval(id);},[plan.status]);
  const summary=plan.summary;
  const selectedPlace=plan.places.find((p)=>p.id===placeId),venueClosed=selectedPlace?.closedTimeIds?.includes(timeId)===true,venueHoursVerified=selectedPlace?.openTimeIds?.includes(timeId)===true;
  // One box per server flag, rendered only when its condition applies.
  const needPartial=summary.pendingCount>0,needTie=summary.tie===true,needUnavailable=!!timeId&&!summary.commonTimeIds.includes(timeId),needHours=!!timeId&&!venueClosed&&!venueHoursVerified;
  const acksMissing=(needPartial&&!ackPartial)||(needTie&&!ackTie)||(needUnavailable&&!ackUnavailable)||(needHours&&!hoursAck);
  const finalizeCommand=()=>{const command={type:"finalize",placeId,timeId,expectedRevision:plan.revision};
    if(needPartial&&ackPartial)command.acknowledgePartial=true;if(needTie&&ackTie)command.acknowledgeTie=true;
    if(needUnavailable&&ackUnavailable)command.acknowledgeUnavailable=true;if(needHours&&hoursAck)command.acknowledgeVenueHours=true;return command;};
  const groupUrl=plan.groupToken?planUrl(plan,plan.groupToken,"group"):"";
  const isSingleFriend=plan.invitees.length===1&&!plan.openGroup;
  const groupBody=groupUrl?groupShareMessage({organizerName:plan.organizerName,places:plan.places,url:groupUrl,santa:useSantaText,single:isSingleFriend}):"";
  const copyGroupLink=async()=>{
    if(!groupUrl)return;
    const copied=await copyShareLink(groupUrl);
    setNotice(copied?"Group vote link copied. Paste it into your group text or DM.":"Couldn’t copy here. Try Share options.");
  };
  const shareGroupOut=()=>{
    if(!groupUrl)return;
    shareOut({title:"Group Vote on Wayfind",text:groupBody.replace(groupUrl,"").trim(),url:groupUrl},()=>setNotice("Group vote link copied. Paste it into your group text or DM."));
  };
  const shareInvite=(slot)=>{
    const token=plan.invites.find((i)=>i.slotId===slot.id)?.token;if(!token)return;
    const result=shareOut({title:"Group Vote on Wayfind",text:`${slot.name}, ${plan.organizerName||"a friend"} started a group vote on Wayfind. Help pick the spot and the day.`,url:planUrl(plan,token)},()=>setNotice(`Link for ${slot.name} copied. Send it privately.`));
    if(result!=="failed"){setNotice(`Share options opened for ${slot.name}. Choose how to send their private link. Delivery isn’t confirmed by Wayfind.`);onCommand({type:"start",slotId:slot.id},{quiet:true});}
    else setNotice("Share options could not open. Please try again.");
  };
  const finalShare=()=>{if(!plan.finalToken)return;shareOut({title:"Our plan is ready",text:groupFinalShareText(plan),url:planUrl(plan,plan.finalToken,"final")},()=>setNotice("Final plan link copied."));};
  const finalPlace=plan.finalPlan&&plan.places.find((p)=>p.id===plan.finalPlan.placeId),finalTime=plan.finalPlan&&plan.times.find((t)=>t.id===plan.finalPlan.timeId);
  const ackBox=(checked,set,text)=><label className="gp-choice"><input type="checkbox" checked={checked} onChange={(e)=>set(e.target.checked)}/><span>{text}</span></label>;
  const openHeadline=plan.openGroup?(summary.responseCount===0?"Ready to share with your group":openReplyLabel(summary.responseCount)):`${summary.responseCount} of ${summary.expectedCount} friends replied`;
  return <div className={`gpo${plan.status==="open"&&groupUrl?" has-send-bar":""}`}>
    <style dangerouslySetInnerHTML={styleHtml(GROUP_ORGANIZER_CSS)}/>
    {plan.convergence?groupConvergeBanner(plan,onTrack):null}
    <div className="gpo-head"><GroupVoteIntro><p className="gp-lede">{plan.status==="draft"?"Your next good day starts here. Review your group, then open the vote.":"Your people. A few great options. One plan together."}</p></GroupVoteIntro>{plan.status==="open"&&<CountdownRing plan={plan} nowMs={nowMs}/>}</div>
    <div className="gpo-layout"><div className="gpo-ballot">
    <section className={`gp-panel gpo-overview${plan.status==="draft"?" is-draft":""}`} aria-label="Your group vote at a glance">
      <div className="gpo-overview-head"><div><div className="gp-step">{plan.status==="draft"?"1 · Get your crew together":plan.status==="finalized"?"Plan locked":plan.status==="cancelled"?"Plan cancelled":"1 · Your crew’s ballot"}</div>
      <h2>{plan.status==="draft"?`Make a day of ${plan.places.find((p)=>p.id===plan.originalPlaceId)?.name||"your idea"}`:plan.status==="finalized"?"Make it happen.":plan.status==="cancelled"?"This plan was cancelled.":openHeadline}</h2>
      </div>{plan.status!=="draft"&&(!plan.openGroup||summary.expectedCount>0)&&<div className="gpo-response-ring" role="img" aria-label={plan.openGroup?openReplyLabel(summary.responseCount):`${summary.responseCount} of ${summary.expectedCount} friends replied`} style={{"--response":`${!plan.openGroup&&summary.expectedCount?100*summary.responseCount/summary.expectedCount:0}%`}}><b aria-hidden="true">{plan.openGroup?summary.responseCount:`${summary.responseCount}/${summary.expectedCount}`}</b></div>}</div>
      {plan.status!=="draft"&&plan.invitees.length>0&&<ul className="gpo-members" aria-label="Your crew">{plan.invitees.map((slot)=><li key={slot.id} className={`gpo-member${slot.response?" is-replied":""}`}><i aria-hidden="true">{initialsOf(slot.name)}</i><span className="gpo-member-name">{slot.name}</span><span className="gpo-member-check" role="img" aria-label={slot.response?(slot.response.declined?"Can’t make it":"Voted"):"Awaiting reply"}>{slot.response?(slot.response.declined?"−":"✓"):"…"}</span></li>)}</ul>}
      {plan.status==="draft"&&<div className="gpo-summary-grid"><div><h3>When could we go?</h3><ul className="gpo-date-list">{plan.times.map((t)=><li key={t.id}><span aria-hidden="true">◷</span>{formatGroupTimeShort(t,plan.timeZone)}</li>)}</ul></div><div><h3>Your people</h3><ul className="gpo-friends">{plan.invitees.length?plan.invitees.map((slot)=><li key={slot.id}><span className="gpo-friend"><span className="gpo-circle" aria-hidden="true">{initialsOf(slot.name)}</span><span className="gpo-friend-name">{slot.name}</span></span></li>):<li className="gp-note">Anyone with your group link can vote (up to 10 people).</li>}</ul></div></div>}
      <p className="gp-note">Reply by {formatGroupTimeShort(plan.deadline,plan.timeZone)}.{plan.openGroup?" Close voting anytime once your group replies.":" Voting closes earlier if everyone responds."}</p>
    </section>
    {plan.status==="open"&&groupUrl&&<section className="gp-panel gpo-group-share" aria-label="Share the ballot">
      <div className="gp-step">Group invite</div>
      <h2>Share the ballot</h2>
      <p className="gp-muted">Send one link in a text or DM. Friends open it, enter a first name, and vote on the spot and dates.</p>
      <div className="gpo-share-toggle" role="group" aria-label="Invite message style">
        <button type="button" className={`gp-button${!useSantaText?" is-active":""}`} aria-pressed={!useSantaText} onClick={()=>setUseSantaText(false)}>Simple text</button>
        <button type="button" className={`gp-button${useSantaText?" is-active":""}`} aria-pressed={useSantaText} onClick={()=>setUseSantaText(true)}><span className="gpo-santa-mini" aria-hidden="true"><SantaSvg face="wink" arm="wave" glow={false}/></span>Santa’s text (optional)</button>
      </div>
      <div className="gpo-share-preview">{groupBody.slice(0,-groupUrl.length).trim()}
        <span className="gpo-link-note">Voting link included</span>
      </div>
      <div className="gpo-share-actions">
        <GroupTextInvite key={plan.id} body={groupBody} single={isSingleFriend} onNotice={setNotice}/>
        <button type="button" className="gp-button" onClick={copyGroupLink}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>Copy link</button>
        <button type="button" className="gp-button" onClick={shareGroupOut}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3m-4 4 4-4 4 4M6 10H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/></svg>Share options</button>
      </div>
    </section>}
    {plan.status==="open"&&groupUrl&&<div className="gq-bar gpo-send-bar"><button type="button" className="gp-button primary gq-send" onClick={shareGroupOut}>Send to group</button></div>}
    {["draft","open"].includes(plan.status)&&(plan.status==="draft"||plan.invitees.length>0)&&<section className="gp-panel gpo-invites"><details open={plan.status==="draft"||(!groupUrl&&plan.status==="open")||undefined}><summary>{groupUrl&&plan.status==="open"?"Or send separate private links":"Share private voting links"}</summary><div className="gp-step">Invite your people</div><h2>{plan.status==="draft"?"Let’s get your friends voting":"Get your friends in on it"}</h2><p className="gp-muted">Each friend gets their own voting link. Send it privately in your messaging app. No account needed.</p>
      {plan.status==="draft"&&plan.draftExpired?<><p className="gp-status">This draft’s reply deadline has passed. No invitations were started.</p><a className="gp-button primary" href={`/group-plans/new?place=${encodeURIComponent(plan.originalPlaceId)}`}>Start a new plan</a></>:plan.status==="draft"?<><button className="gp-button primary" disabled={busy} onClick={()=>onCommand({type:"start"})}>Start invitations</button><p className="gp-note">This opens voting. It does not send messages. Choices and your guest list are then fixed.</p></>:plan.invitees.map((slot)=><div className="gp-row" key={slot.id}><Friend slot={slot}/><button className="gp-button" disabled={busy} onClick={()=>shareInvite(slot)}>{slot.shareInitiatedAt?"Share again":"Share invite"}</button></div>)}
      <p className="gp-note">A link is for its named friend. Forwarding it lets someone else answer for them. We don’t mark a link delivered when a share window opens.</p></details>
    </section>}
    {["closed","finalized"].includes(plan.status)&&plan.invitees.length>0&&<section className="gp-panel"><details><summary>Reply details</summary><ul className="gpo-friends">{plan.invitees.map((slot)=><li key={slot.id}><Friend slot={slot}/></li>)}</ul></details></section>}
    {["open","closed","finalized"].includes(plan.status)&&<Results plan={plan} onCommand={onCommand} busy={busy}/>}
    {plan.status==="closed"&&<section className="gp-panel"><div className="gp-step">Your result</div><h2>{summary.commonTimeIds.length?(plan.openGroup?"A time works for the organizer and everyone who voted":"A time works for everyone"):summary.pendingCount?"A result, with replies missing":plan.openGroup?"No time is confirmed for all voters and the organizer":"No time works for everyone"}</h2>
      <p>{summary.tie?"The place vote is tied. You get to choose.":summary.winnerPlaceId?`${plan.places.find((p)=>p.id===summary.winnerPlaceId)?.name} has the most votes.`:"There are no place votes yet."}</p>
      {summary.pendingCount>0&&<p>{summary.pendingCount} {summary.pendingCount===1?"friend hasn’t":"friends haven’t"} replied yet. A time that works for respondents is not confirmed for everyone.</p>}
      {summary.declinedCount>0&&<p>{summary.declinedCount} friend{summary.declinedCount===1?" can’t":"s can’t"} make it. Declines are not votes and don’t block you.</p>}
      <label className="gp-field">Choose the place<select value={placeId} onChange={(e)=>{setPlaceId(e.target.value);clearAcks();}}>{plan.places.map((p)=><option key={p.id} value={p.id}>{p.name} · {(()=>{const v=summary.placeResults.find((r)=>r.placeId===p.id)?.votes||0;return `${v} ${v===1?"vote":"votes"}`;})()}</option>)}</select></label>
      <label className="gp-field">Choose a time<select required value={timeId} onChange={(e)=>{setTimeId(e.target.value);clearAcks();}}><option value="">Pick a time</option>{plan.times.map((t)=><option key={t.id} value={t.id}>{formatGroupTimeShort(t,plan.timeZone)} · {(() => {const count=summary.availabilityCounts.find((r)=>r.timeId===t.id)?.count||0;return plan.openGroup?`${count} ${count===1?"friend":"friends"} said yes`:`${count} of ${summary.expectedCount} ${summary.expectedCount===1?"friend":"friends"} can make it`;})()}</option>)}</select></label>
      {timeId&&venueClosed?<p className="gp-status gp-error">The venue’s known hours conflict with this time. Choose another time or place.</p>:needHours?<><p className="gp-status">Your friends’ availability does not tell us the venue’s hours. Check the venue before confirming.</p>{selectedPlace?.placeUrl&&<a className="gp-button" href={selectedPlace.placeUrl} target="_blank" rel="noopener noreferrer">Check venue details</a>}</>:null}
      {(needPartial||needTie||needUnavailable||needHours)&&<div className="gpo-acks">
        {needPartial&&ackBox(ackPartial,setAckPartial,"Not everyone replied. Finalize anyway.")}
        {needTie&&ackBox(ackTie,setAckTie,"It’s a tie. I’m choosing.")}
        {needUnavailable&&ackBox(ackUnavailable,setAckUnavailable,plan.openGroup?"This time is not confirmed for all voters and the organizer. Finalize anyway.":"Not everyone can make this time. Finalize anyway.")}
        {needHours&&!venueClosed&&ackBox(hoursAck,setHoursAck,"Opening hours for this time aren’t confirmed. I’ve checked with the venue that this time works.")}
      </div>}
      <p className="gp-note">Missing replies, tied votes and unconfirmed availability will stay visible on the final plan.</p>
      <div className="gp-actions"><button className="gp-button primary" disabled={busy||!timeId||venueClosed||acksMissing} onClick={()=>onCommand(finalizeCommand())}>Confirm the plan</button><a className="gp-button" href={`/group-plans/new?place=${encodeURIComponent(plan.originalPlaceId)}`}>Try new times</a></div>
    </section>}
    {plan.status==="finalized"&&plan.finalPlan&&<section className="gp-panel"><div className={`gpo-flip${animateFinal?"":" is-static"}`}>{animateFinal&&<div className="gpo-confetti" aria-hidden="true">{CONFETTI}</div>}
      <div className="gpo-flip-inner"><div className="gpo-face gpo-front" aria-hidden="true">Locking in your plan…</div>
        <div className="gpo-face gpo-back"><p className="gpo-locked">Plan locked</p><h2 style={{margin:"0 0 6px"}}>{finalPlace?.name||"The final plan"}</h2>{finalTime&&<p style={{margin:0}}>{formatGroupTimeShort(finalTime,plan.timeZone)}</p>}</div></div></div>
      <GroupFinal plan={plan} headline={false} withStyle={false}/><button className="gp-button primary" onClick={finalShare}>Share final plan</button></section>}
    {["draft","open","closed"].includes(plan.status)&&<details><summary>Cancel this plan</summary><p className="gp-note">This stops voting and makes its links unavailable. Your friends will not receive an automatic text.</p><button className="gp-button" disabled={busy} onClick={()=>onCommand({type:"cancel"})}>Cancel plan</button></details>}
    {typeof onDelete==="function"&&<details><summary>Delete from history</summary><p className="gp-note">Permanently removes this group vote from your history and turns off its links.</p>{confirmDelete?<div className="gp-actions"><button type="button" className="gp-button danger" disabled={busy} onClick={()=>onDelete(plan.id)}>Yes, delete permanently</button><button type="button" className="gp-button" onClick={()=>setConfirmDelete(false)}>Keep it</button></div>:<button type="button" className="gp-button danger" disabled={busy} onClick={()=>setConfirmDelete(true)}>Delete this vote</button>}</details>}
    {notice&&<p className="gp-status" role="status">{notice}</p>}
    </div>
    <section className="gpo-shortlist" aria-label="Places in this vote"><div className="gp-section-head"><div><div className="gp-step">The shortlist · Make it your kind of day</div><h2>{plan.places.length===1?"Your starting idea":"Good places. Your group’s call."}</h2></div><span className="gp-tag">{plan.places.length} {plan.places.length===1?"option":"options"}</span></div>
    <GroupPlaceOptions plan={plan} readOnly/>
    {plan.places.length<3&&<p className="gp-status">{plan.alternativesStatus==="evidence_check_incomplete"?"We kept your original idea. The comparison checks could not finish; this is not a complete alternative search.":plan.places.length===1?"Your pick is the one to beat. Wayfind didn’t find a similar nearby place that scores higher.":"Wayfind found one more great option nearby. We only show places that truly compare."}</p>}
    </section>
    </div>
  </div>;
}
// Read-only plan summary. No response controls; safe for participants and the final link.
export function GroupFinal({plan,headline=true,withStyle=true}) {
  const final=plan.finalPlan;if(!final)return null;
  const place=plan.places.find((p)=>p.id===final.placeId),time=plan.times.find((t)=>t.id===final.timeId);
  return <div className="gpo">{withStyle&&<style dangerouslySetInnerHTML={styleHtml(GROUP_ORGANIZER_CSS)}/>}
    {headline&&<><p className="gpo-locked">Plan locked</p><h2>{place?.name||"The final plan"}</h2>{time&&<p>{formatGroupTimeShort(time,plan.timeZone)}</p>}</>}
    {plan.organizerName&&<p className="gp-note">Organized by {plan.organizerName}</p>}
    <FinalPlaceCard place={place} plan={plan}/>
    <p className="gp-status">{final.isCommonTime?(plan.openGroup?"This time works for the organizer and everyone who voted.":"This time was marked available by every invited person and the organizer."):plan.openGroup?`${final.confirmedInviteeCount} ${final.confirmedInviteeCount===1?"friend":"friends"} marked this time available. It is not confirmed for all voters and the organizer.`:`${final.confirmedInviteeCount} of ${final.expectedInviteeCount} friends marked this time available. It is not confirmed for everyone.`}</p>
    {final.isTie&&<p className="gp-note">The organizer resolved a tied place vote.</p>}
    {final.isPartial&&<p className="gp-note">Some friends had not replied when the plan was chosen.</p>}
    <p className="gp-note">This is a plan, not a reservation. Check opening hours and book directly if needed.</p>
    {place?.placeUrl&&<a className="gp-button" href={place.placeUrl}>See the place</a>}
  </div>;
}
