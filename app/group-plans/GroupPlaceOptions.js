"use client";
import IconicPlaceCard from "../components/IconicPlaceCard.js";
import RailCard from "../components/RailCard.js";
import { toDisplayScore } from "../../lib/score.js";
import { PhotoSrcFilterContext } from "../components/photoPolicyContext.js";
import { cardPhotoRequest } from "../../lib/cardPhotoRequest.js";

// Group Vote cards ask for the same shared photo answer as every other card.
// Identity binding: only this place's own free attributed photo, or a card photo
// request for this exact place id, may render; anything else is blanked.
export function groupPhotoFilter(place){return (src)=>{if(place.photo&&place.photoAttr&&place.photoAttrHref&&src===place.photo)return src;const req=cardPhotoRequest(src);return req&&new URL(req,"https://www.gowayfind.com").searchParams.get("place")===place.id?src:"";};}

// A tour renders as the same RailCard the homepage tour rail uses. Its photo is
// the tour's own Viator image (credited), and nothing else may render in it.
function experienceFacts(place) {
  const mins=place.durationMin;
  return [place.city||null,place.reviews>0?Number(place.reviews).toLocaleString("en-US")+" reviews":null,
    mins?(mins>=60?Math.round(mins/60)+"h":mins+"m"):null].filter(Boolean);
}
export function experiencePhotoFilter(place){return (src)=>place.photo&&src===place.photo?src:"";}
function ExperienceCard({place}) {
  return <PhotoSrcFilterContext.Provider value={experiencePhotoFilter(place)}><div className="gp-card-list gp-tour-card"><RailCard photo={place.photo||null} photoAttr={place.photoAttr||null} photoAttrHref={place.photoAttrHref||null} title={place.name} eyebrow="Tour" score={Number.isFinite(place.score)?toDisplayScore(place.score):null} facts={experienceFacts(place)} actionItem={{id:place.id.slice(3),type:"experience",title:place.name,image:place.photo||null,url:"",provider:"viator"}} ariaLabel={place.name}/></div></PhotoSrcFilterContext.Provider>;
}

// Plain functions (called, not mounted) so tests and the readOnly organizer view
// see the canonical card element directly in the returned tree.
export function PlaceCard({place}) {
  if(!place.unavailable&&place.kind==="experience")return ExperienceCard({place});
  return place.unavailable?<div className="gp-empty"><h3>{place.name}</h3><p>Details are unavailable. Check the venue before finalizing.</p></div>:<PhotoSrcFilterContext.Provider value={groupPhotoFilter(place)}><ul className="gp-card-list"><IconicPlaceCard place={{id:place.id,name:place.name,lat:place.lat,lng:place.lng,primaryType:place.primaryType,cardCategory:place.category,governed_score:place.score,photo:place.photo||null,_members:{ownerPick:place.curatorPick},creator_video:place.creatorVideo,trending:place.trending,trend_reason:place.trendReason}} href={place.placeUrl} photoAttr={place.photoAttr} photoAttrHref={place.photoAttrHref} editorial={place.editorial?.text||null} cardActionsReadOnly surface="group_plan"/></ul></PhotoSrcFilterContext.Provider>;
}

// Inventory facts older than 30 days still show the real card; say so once, quietly.
export function staleFactsNote(place,timeZone) {
  if(!place||place.unavailable||place.factsStale!==true)return null;
  const at=Date.parse(place.factsCheckedAt);
  if(!Number.isFinite(at))return null;
  let label;
  try{label=new Intl.DateTimeFormat("en-US",{timeZone:timeZone||"UTC",month:"short",day:"numeric"}).format(new Date(at));}
  catch{label=new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"short",day:"numeric"}).format(new Date(at));}
  return <p className="gp-note gp-muted" data-facts-stale="true">Details last checked {label}.</p>;
}

function PlaceResearch({place}) {
  const reasons=place.comparisonReasons?.length?place.comparisonReasons:place.matchReasons;
  return <details className="gp-research"><summary>Why this place & sources</summary><div>{place.editorial?.status==="verified"?<p>{place.editorial.text}</p>:<><p className="gp-muted">{reasons?.length?reasons.join(" · "):"We’re still checking what makes this place stand out."}</p>{reasons?.length?<p className="gp-note">What it’s known for is still being checked.</p>:null}</>}

    {place.editorial?.checkedAt&&<p className="gp-note">Sources checked {new Date(place.editorial.checkedAt).toLocaleDateString("en-US",{timeZone:"UTC"})}</p>}
    {!!place.editorial?.sources?.length&&<div className="gp-source-list">{place.editorial.sources.map((url,n)=><a key={url} href={url} target="_blank" rel="noopener noreferrer">Source {n+1}</a>)}</div>}
  </div></details>;
}

// Venue suitability affects the vote itself, so it stays visible while longer
// editorial evidence and source links remain optional reading.
function PlaceHoursNote({place}) {
  const unknown=!!place.unverifiedTimeIds?.length||["unverified","partially_verified"].includes(place.hoursStatus);
  const closed=!!place.closedTimeIds?.length;
  if(closed)return <p className="gp-note" data-hours-warning="closed">Known hours conflict with at least one proposed time. Choose carefully before confirming.{unknown?" Hours for other options aren’t verified.":""}</p>;
  if(unknown)return <p className="gp-note" data-hours-warning="unverified">{place.hoursStatus==="unverified"&&place.hoursNote?place.hoursNote:"Hours aren’t verified for every option. Check with the venue before confirming."}</p>;
  return place.hoursStatus?<p className="gp-note">Regular hours fit the checked times. Special closures can still change them.</p>:null;
}

function CheckIcon() {
  return <svg className="gb-check" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4.5 10.5l3.6 3.6 7.4-8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

// The vote button is a sibling of the card, never inside its link, so a vote
// can never open the place page; stopPropagation covers any wrapping handler.
function VoteCard({place,label,selected,onSelect,onDetail,timeZone}) {
  const on=selected===place.id;
  // Tapping the card opens "Look closer" lower on this page instead of leaving the vote (owner, 2026-12-12).
  const look=typeof onDetail==="function"&&!place.unavailable;
  const openDetail=(e)=>{if(e.target?.closest?.("a")){e.preventDefault();e.stopPropagation();onDetail(place.id);}};
  return <section className={`gb-card${on?" is-selected":""}`} data-place-id={place.id}>
    {label&&<p className="gb-label">{label}</p>}
    {look?<div className="gb-card-tap" onClickCapture={openDetail}>{PlaceCard({place})}</div>:PlaceCard({place})}
    {staleFactsNote(place,timeZone)}
    <button type="button" className={`gb-vote${on?" is-on":""}`} aria-pressed={on} aria-label={`Vote for ${place.name}`} onClick={(e)=>{e.stopPropagation?.();onSelect(place.id);}}>{on?<><CheckIcon/><span>Your vote</span></>:<span>{place.kind==="experience"?"Vote for this tour":"Vote for this place"}</span>}</button>
    {look&&<button type="button" className="gb-more" aria-label={`See details for ${place.name}`} onClick={(e)=>{e.stopPropagation?.();onDetail(place.id);}}>See details</button>}
    {PlaceHoursNote({place})}
    {PlaceResearch({place})}
  </section>;
}

const firstName=(value)=>{const raw=String(value||"").trim().split(/\s+/)[0]||"Your host";return raw.length>1?raw[0].toUpperCase()+raw.slice(1):raw.toUpperCase();};

export function GroupPlaceOptions({plan,selected,onSelect,onDetail,readOnly=false}) {
  if(readOnly) return <div className="gp-grid">{plan.places.slice(0,5).map((place,i)=><section className="gp-option" key={place.id}>
    <p className="gp-tag">{place.id===plan.originalPlaceId?"Original idea":place.kind==="experience"?`Experience · Option ${i+1}`:`Alternative ${i}`}</p>
    {PlaceCard({place})}
    {staleFactsNote(place,plan.timeZone)}
    {PlaceHoursNote({place})}
    {PlaceResearch({place})}
  </section>)}</div>;
  const original=plan.places.find((p)=>p.id===plan.originalPlaceId)||plan.places[0];
  const alternatives=plan.places.filter((p)=>p!==original).slice(0,4);
  if(!original) return null;
  return <div className="gb-options">
    <VoteCard place={original} label={`${firstName(plan.organizerName)}’s pick`} selected={selected} onSelect={onSelect} onDetail={onDetail} timeZone={plan.timeZone}/>
    {alternatives.length>0&&<><p className="gb-or">Or vote for one of these instead</p>
      {alternatives.map((place)=><VoteCard key={place.id} place={place} label={place.kind==="experience"?"Matching experience":undefined} selected={selected} onSelect={onSelect} onDetail={onDetail} timeZone={plan.timeZone}/>)}</>}
  </div>;
}
