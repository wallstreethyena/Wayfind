"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { analyticsSuppressionReason, isOwnerUser } from "../../lib/browserAnalytics.js";
import { wfOptedOut } from "../../lib/deviceId.js";
import { supabase } from "../../lib/supabase.js";
import { parseZonedDateTime, formatGroupTimeShort } from "../../lib/groupPlanTime.js";
import { groupShareMessage } from "../../lib/groupPlanShareText.js";
import { shareOut, shareNatively, canShareNatively } from "../../lib/shareOut.js";
import { SITE_URL } from "../../lib/site.js";
import { railPhotoSrc } from "../../lib/cardPhotoRequest.js";
import { distanceMiles } from "../../lib/deviceDistance.js";
import { displayedWfScore } from "../../lib/creatorBoost.js";
import { wayfindScore } from "../../lib/wayfindScore.js";
import { RecDeck } from "../components/PlannerRecs.js";
import { GroupTextInvite } from "./GroupTextInvite.js";
import { signInUrlWithReturn } from "../../lib/authReturn.js";
import { rewardMoment } from "../../lib/heartRewards.js";
import { SantaSvg } from "../components/santaArt.js";
import { GroupFrame, GroupVoteIntro } from "./GroupFrame.js";
import { GroupDeckHero, LineupDeck } from "./GroupVoteDeck.js";
import { PlaceCard } from "./GroupPlaceOptions.js";
import { GroupOrganizer, GroupFinal } from "./GroupOrganizer.js";
import { GroupBallot } from "./GroupBallot.js";
import { readStoredCenter, fetchIpCenter } from "../../lib/intentLocationFallback.js";
import { resolveVisitorLocation, VISITOR_DEFAULT_NOTICE } from "../../lib/visitorLocation.js";
import { GROUP_CONVERGE_HEADER } from "../../lib/groupConvergeFlags.js";
import { groupConvergeBanner } from "./GroupConverge.js";

export { GROUP_PLAN_CSS, GroupFrame } from "./GroupFrame.js";
export { GroupPlaceOptions, groupPhotoFilter } from "./GroupPlaceOptions.js";
export { GroupOrganizer, GroupFinal } from "./GroupOrganizer.js";
export { GroupBallot } from "./GroupBallot.js";

function ErrorNotice({message}) {return message?<p className="gp-status gp-error" role="alert">{message}</p>:null;}
function useAccount() {
  const [session,setSession]=useState(undefined);
  useEffect(()=>{let alive=true,initialLookup=true; if(!supabase){setSession(null);return;}
    const timeout=setTimeout(()=>{if(alive&&initialLookup)setSession(null);},8000);
    supabase.auth.getSession().then(({data})=>{clearTimeout(timeout);if(alive&&initialLookup)setSession(data?.session||null);}).catch(()=>{clearTimeout(timeout);if(alive&&initialLookup)setSession(null);});
    const {data}=supabase.auth.onAuthStateChange((_event,value)=>{initialLookup=false;clearTimeout(timeout);if(alive)setSession(value||null);});
    return ()=>{alive=false;clearTimeout(timeout);data?.subscription?.unsubscribe();};
  },[]);
  return session;
}
function countGroupStage(session) {
  try {
    if(window.__WF_ANALYTICS_SUPPRESSED || wfOptedOut() || isOwnerUser(session?.user))return false;
    const nav=window.navigator,storage=window.localStorage;
    if(nav.globalPrivacyControl || !storage || storage.getItem("wf_optout")==="1")return false;
    const key=process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if(window.posthog?.has_opted_out_capturing?.() || (key && storage.getItem("__ph_opt_in_out_"+key)==="0"))return false;
    return !analyticsSuppressionReason({
      storage,userAgent:nav.userAgent,webdriver:nav.webdriver,
    });
  } catch { return false; }
}
async function groupRequest(path,body,session,converge,inviteEntry=false) {
  let response;
  const headers={"content-type":"application/json",...(session?.access_token?{authorization:`Bearer ${session.access_token}`}:{}),...(converge?{[GROUP_CONVERGE_HEADER]:"1"}:{})};
  // An optional one-bit signal on the existing request. Never attach a tracking
  // token to an invitation or load browser analytics on these private pages.
  if ((inviteEntry || body.action==="create" || body.action==="command") &&
      countGroupStage(session)) {
    headers["x-wf-group-count"]="1";
  }
  try {response=await fetch(path,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(20000)});}
  catch {throw new Error("We couldn’t confirm this request. Please retry; the same action will not be counted twice.");}
  const result=await response.json();
  if(!response.ok||!result.ok) throw Object.assign(new Error(result.message||"Something went wrong. Please retry."),{code:result.error});
  return result;
}
export function signInBlock(returnPath, placeName="") {return <section className="gp-panel"><h2>Keep your group together</h2>{placeName&&<p>Your pick: <strong>{placeName}</strong></p>}<p>Organizers sign in to manage invites and share the final plan. Friends vote from their link without an account.</p><a className="gp-button primary" href={signInUrlWithReturn(returnPath)}>Sign in to Wayfind</a><p className="gp-note">After you sign in, we bring you right back to this page.</p></section>;}

// The Wayfind Score a search result shows: the site's own number for that place, worked out the way every place
// card works it out (lib/wayfindScore.js from the place's real rating and review count, then the shown-score
// terms in lib/creatorBoost.js). The search answers with ratings, not finished scores, so before 2026-12-12 every
// result reached the cards with no score at all. A row with no rating has no score, never a made up one.
export function searchRowScore(row) {
  const governed=Number(row?.governed_score);
  if(Number.isFinite(governed)&&governed>0)return governed;
  const given=Number(row?.wfScore??row?.score);
  const rating=Number(row?.rating);
  const base=Number.isFinite(given)&&given>0?(given>10?given:given*10):rating>0?wayfindScore(rating,Number(row?.reviews??row?.userRatingCount)||0):null;
  if(base==null)return null;
  const meters=Number(row?.distanceMeters);
  const distMi=Number.isFinite(Number(row?.distMi))&&row?.distMi!=null?Number(row.distMi):Number.isFinite(meters)&&row?.distanceMeters!=null?meters/1609.344:null;
  return displayedWfScore({id:row?.id,name:row?.displayName?.text||row?.name||"",address:row?.address||"",wfScore:base,...(distMi!=null?{distMi}:{})});
}
// The search's answer as picker results. The same place can come back twice (a name match and a card); it is
// listed once, in the search's own order, with the fuller card filling in what the name match lacks.
export function pickerItemsFromSearch(data,experiences=[]) {
  const cards=new Map();
  for(const c of Array.isArray(data?.cards)?data.cards:[])if(c?.id&&(c?.kind||"place")==="place"&&!cards.has(String(c.id)))cards.set(String(c.id),c);
  const seen=new Set(),items=[];
  const add=(obj)=>{
    const id=String(obj?.id||"");
    if(!id||!obj?.name||seen.has(id)||items.length>=10)return;
    seen.add(id);
    items.push(obj);
  };
  const place=(p,c)=>({id:p?.id??c?.id,kind:"place",name:String(p?.displayName?.text||p?.name||c?.name||""),city:p?.shortFormattedAddress||p?.formattedAddress||p?.address||c?.address||c?.city||"",photo:p?.photo||c?.photo||null,score:searchRowScore({...(c||{}),...(p||{}),distMi:c?.distMi??p?.distMi}),lat:p?.location?.latitude??p?.lat??c?.lat??null,lng:p?.location?.longitude??p?.lng??c?.lng??null,primaryType:p?.primaryType||c?.primaryType||null,category:p?.cardCategory||p?.category||c?.category||c?.navCategory||null});
  for(const p of Array.isArray(data?.places)?data.places:[])add(place(p,cards.get(String(p?.id||""))||null));
  for(const c of cards.values())add(place(null,c));
  for(const e of Array.isArray(experiences)?experiences:[])add({...e,kind:"experience"});
  return items;
}
async function searchWayfindAll(q,near,session,request=groupRequest) {
  const params=new URLSearchParams({q});
  if(near&&Number.isFinite(near.lat)&&Number.isFinite(near.lng)){params.set("lat",String(near.lat));params.set("lng",String(near.lng));}
  const [data,expRes]=await Promise.all([
    fetch("/api/search?"+params.toString(),{headers:{accept:"application/json"}}).then((r)=>r.json().catch(()=>null)).catch(()=>null),
    session?.access_token?request("/api/group-plans",{action:"search_experiences",query:q,near:near||null},session).catch(()=>({experiences:[]})):Promise.resolve({experiences:[]}),
  ]);
  return pickerItemsFromSearch(data,expRes?.experiences);
}

// Name test for the place a person came from ("Dry Dock Waterfront Grill —
// found on Wayfind", "dry dock waterfront grill" and "The Dry Dock Waterfront
// Grill" are the same place).
const placeKey=(v)=>String(v||"").toLowerCase().replace(/\s+[—–-]\s+found on wayfind$/i,"").replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").replace(/^the\s+/,"").trim();
export function samePlaceName(a,b) {
  return !!placeKey(a)&&placeKey(a)===placeKey(b);
}
function milesBetween(a,b){
  if(!a||!b||![a.lat,a.lng,b.lat,b.lng].every((v)=>v!=null&&Number.isFinite(Number(v))))return null;
  const r=(d)=>Number(d)*Math.PI/180,dLat=r(b.lat-a.lat),dLng=r(b.lng-a.lng);
  const h=Math.sin(dLat/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLng/2)**2;
  return 3958.8*2*Math.asin(Math.min(1,Math.sqrt(h)));
}
// The one result that is the place the link named, or null. Exact names win;
// with the card's own spot (near) the closest same-named branch within a few
// miles is that place; a name that only starts the other ("Dry Dock" and
// "Dry Dock Waterfront Grill") counts when it is the only such result. Two
// same-named spots and no spot to tell them apart: the organizer picks, never
// a guess (owner bugs 2026-11-27, 2026-12-11).
export function pickerAutoChoice(items,q,near=null) {
  const list=(Array.isArray(items)?items:[]).filter((x)=>x&&x.kind!=="experience"&&x.id);
  const key=placeKey(q);
  if(key.length<2)return null;
  const closest=(cands)=>{
    if(cands.length===1)return near?((milesBetween(near,cands[0])??0)<=30?cands[0]:null):cands[0];
    if(!near)return null;
    const ranked=cands.map((c)=>({c,d:milesBetween(near,c)})).filter((x)=>x.d!==null).sort((a,b)=>a.d-b.d);
    return ranked.length&&ranked[0].d<=5&&(ranked.length===1||ranked[1].d-ranked[0].d>=0.5)?ranked[0].c:null;
  };
  const exact=list.filter((x)=>placeKey(x.name)===key);
  if(exact.length)return closest(exact);
  if(key.length<4)return null;
  const loose=list.filter((x)=>{const k=placeKey(x.name);return k.length>=4&&(k.startsWith(key+" ")||key.startsWith(k+" "));});
  return loose.length?closest(loose):null;
}
// What the tapped card already knew, carried through every step of the link
// (sign-in included): the event's day and name, the card's spot and city.
export function groupContextQuery(context) {
  const c=context||{},qs=new URLSearchParams();
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(c.when||"")))qs.set("when",c.when);
  if(c.event)qs.set("ev",String(c.event).slice(0,60));
  if(c.near&&Number.isFinite(c.near.lat)&&Number.isFinite(c.near.lng))qs.set("near",`${c.near.lat},${c.near.lng}`);
  if(c.city)qs.set("city",String(c.city).slice(0,40));
  const out=qs.toString();
  return out?"&"+out:"";
}
async function pickerPoint() {
  const stored = readStoredCenter();
  if (stored) return resolveVisitorLocation({ stored });
  const device = await new Promise((resolve) => {
    try {
      if (!navigator.geolocation) return resolve(null);
      const timer = setTimeout(() => resolve(null), 2500);
      navigator.geolocation.getCurrentPosition((pos) => { clearTimeout(timer); resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }); }, () => { clearTimeout(timer); resolve(null); }, { timeout: 2500 });
    } catch { resolve(null); }
  });
  if (device) return resolveVisitorLocation({ device });
  const ip = await fetchIpCenter();
  return resolveVisitorLocation({ ip });
}
// Keyword search first (free). When it finds fewer than 3 spots, the server
// reads the ask in plain language ("somewhere fun") and answers with real
// Wayfind places of the matching kinds (lib/groupVoteSmartSearch.js). Either
// half failing leaves the other half's answer.
export async function searchGroupPicker(q,near,session,request=groupRequest,searchAll=searchWayfindAll) {
  let items=[];
  try{items=await searchAll(q,near,session,request);}catch{items=[];}
  let label="";
  if(items.length<3&&session?.access_token){
    const smart=await request("/api/group-plans",{action:"smart_search",query:q,near:near||null},session).catch(()=>null);
    const seen=new Set(items.map((x)=>String(x.id)));
    const extra=[...(Array.isArray(smart?.places)?smart.places:[]),...(Array.isArray(smart?.experiences)?smart.experiences.map((e)=>({...e,kind:"experience"})):[])]
      .filter((x)=>x&&x.id&&x.name&&!seen.has(String(x.id))&&seen.add(String(x.id)));
    if(extra.length){items=[...items,...extra].slice(0,12);label=String(smart?.label||"");}
  }
  return {items,label};
}
// The search results are Santa's swipe deck (owner 2026-12-12, sending a picture of the chat's deck and asking
// for the results to look like it): the same stacked cards, each with the place's photo, its name, the Wayfind Score badge in the card
// text (never on the photo) and one button that picks it. The photo is the result's own, else the shared card
// photo every Wayfind card shows for this place; no photo shows the site's "no photo" tile, never another place's
// picture. A region slug ("manatee-sarasota") is not a city a person would say, so it is left out.
const GENERIC_TYPE=/^(?:point_of_interest|establishment|place|store|food)$/;
const pickerKind=(place)=>place?.kind==="experience"?"Experience":String((place?.primaryType&&!GENERIC_TYPE.test(place.primaryType)?place.primaryType:place?.category)||"").replace(/_/g," ").trim();
export function pickerCardFacts(place) {
  const raw=Number(place?.score);
  const ten=Number.isFinite(raw)&&raw>0?(raw>10?raw/10:raw):null;
  const score=ten!=null&&ten<=10?(Math.round(ten*10)/10).toFixed(1).replace(/\.0$/,""):null;
  const city=String(place?.city||"").trim();
  const kind=pickerKind(place);
  const meta=[kind,/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(city)?"":city].filter(Boolean).join(" · ");
  const own=typeof place?.photo==="string"&&/^(https:\/\/|\/)/.test(place.photo)?place.photo:null;
  return {score,meta,photo:own||(place?.kind!=="experience"&&place?.id?railPhotoSrc({id:place.id}):null)};
}
// One search result in the shape the deck draws. The distance shows only from the visitor's own device fix, never
// from a search center or a guessed area (lib/deviceDistance.js); a result with no kind, address or score simply
// shows less, nothing is filled in.
export function pickerDeckPick(place,near=null) {
  const {score,photo}=pickerCardFacts(place);
  const kind=pickerKind(place);
  const city=String(place?.city||"").trim();
  const miles=near&&near.source==="device"?distanceMiles(near,place):null;
  return {
    id:String(place?.id||""),name:String(place?.name||""),photo,
    score:score==null?null:Number(score),
    type:kind?kind.charAt(0).toUpperCase()+kind.slice(1):"",
    distanceMi:miles!=null&&miles<500?Math.round(miles*10)/10:undefined,
    fitReason:/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(city)?"":city,
  };
}
const PICKER_IDEAS=["Somewhere fun","Date night","Rainy day with kids","Drinks","Brunch","Outdoors"];

export function GroupPlacePicker({session,initialQuery="",context=null,request=groupRequest,navigate}) {
  const [query,setQuery]=useState(initialQuery);const [results,setResults]=useState(null);const [busy,setBusy]=useState(false);const [point,setPoint]=useState(null);
  // Arriving from a card: say so while the card's place is found, never flash
  // an empty "Where should your group go?" first (owner bug 2026-12-11).
  const [resolving,setResolving]=useState(()=>!!String(initialQuery||"").trim());const [error,setError]=useState("");const [label,setLabel]=useState("");const [asked,setAsked]=useState("");const [areaNote,setAreaNote]=useState("");
  const go=navigate||((href)=>window.location.assign(href));
  const choose=(place)=>{
    const name=place?.name||"";
    const qs=new URLSearchParams({place:String(place.id)});
    if(name)qs.set("name",String(name).slice(0,60));
    go("/group-plans/new?"+qs.toString()+groupContextQuery({...(context||{}),near:null}));
  };
  const run=async(raw,{fromLink=false}={})=>{
    const q=String(raw||"").trim();
    if(!q||busy)return;
    setBusy(true);setError("");setLabel("");setAsked(q);
    try {
      const cardSpot=fromLink&&context?.near&&Number.isFinite(context.near.lat)&&Number.isFinite(context.near.lng)?{lat:context.near.lat,lng:context.near.lng,source:"card"}:null;
      const near=cardSpot||await pickerPoint();
      setAreaNote(near&&near.source==="default"?VISITOR_DEFAULT_NOTICE:"");setPoint(near||null);
      const {items,label:smartLabel}=await searchGroupPicker(q,near,session,request);
      // Arrived from a card that had no place id: when one result is clearly
      // that same place, start the vote on it, as the card meant.
      const auto=fromLink?pickerAutoChoice(items,q,cardSpot):null;
      if(auto){choose(auto);return;}
      setResults(items);setLabel(smartLabel);
      if(!items.length)setError("Nothing on Wayfind matched that yet. Try one of these, or a place name.");
    } catch {setError("Search did not answer. Try again.");}
    finally {setBusy(false);setResolving(false);}
  };
  const autoRan=useRef(false);
  useEffect(()=>{if(!autoRan.current&&initialQuery.trim()){autoRan.current=true;run(initialQuery,{fromLink:true});}},[]); // eslint-disable-line react-hooks/exhaustive-deps
  const search=(event)=>{event.preventDefault();run(query);};
  const tryIdea=(idea)=>{setQuery(idea);run(idea);};
  if(resolving)return <section className="gp-panel" aria-busy="true"><div className="gp-step">Your pick</div><h2>Finding {initialQuery}…</h2><p className="gp-muted">Starting your vote on the spot you tapped, with similar places nearby.</p></section>;
  const fromCard=!!String(initialQuery||"").trim();
  return <section className="gp-panel"><div className="gp-step">First · Pick the spot</div><h2>{fromCard?`Which ${initialQuery} did you mean?`:"Where should your group go?"}</h2><p className="gp-muted">{fromCard?"Tap the right one and we’ll add similar real spots nearby you can keep or swap.":"Search any place or experience on Wayfind, or just say what you feel like. We’ll pair it with similar nearby options you can keep or swap."}</p>
    <form onSubmit={search} className="gp-field"><label className="gp-field">Search places & experiences<input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Try somewhere fun, date night, sushi, or a place name" autoComplete="off" enterKeyHint="search"/></label><button type="submit" className="gp-button primary" disabled={busy||!query.trim()}>{busy?"Searching…":"Search"}</button></form>
    <ErrorNotice message={error}/>
    {areaNote?<p className="gp-note" data-visitor-area="default" role="status">{areaNote}</p>:null}
    {label&&results?.length?<p className="gp-note" role="status">Ideas for “{asked}”: {label}</p>:null}
    {results?.length?<div className="gp-pick-deck" data-gp-pick-deck={results.length}><RecDeck picks={results.map((place)=>pickerDeckPick(place,point))} disabled={busy} pickLabel="Pick this spot" onPick={(pick)=>{const place=results.find((x)=>String(x.id)===pick.id);if(place)choose(place);}}/>{results.length>1?<p className="gp-note gp-pick-hint">Swipe to see all {results.length}, then pick one.</p>:null}</div>:null}
    {!busy&&(!results||!results.length)?<div className="gp-ideas" aria-label="Search ideas">{PICKER_IDEAS.map((idea)=><button type="button" key={idea} className="gp-tag gp-idea" onClick={()=>tryIdea(idea)}>{idea}</button>)}</div>:null}
  </section>;
}

function returnPathFor(mode,planId,placeId,placeName,pickQuery="",context=null) {return mode==="new"?(!placeId?`/group-plans/new?pick=1${pickQuery?`&q=${encodeURIComponent(pickQuery)}`:""}${groupContextQuery(context)}`:`/group-plans/new?place=${encodeURIComponent(placeId||"")}${placeName?`&name=${encodeURIComponent(placeName)}`:""}${groupContextQuery(context)}`):mode==="list"?"/group-plans":planId?`/group-plans/${encodeURIComponent(planId)}`:"/group-plans";}
function localDefault(days,hour) {
  const date=new Date();date.setDate(date.getDate()+days);date.setHours(hour,0,0,0);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}T${String(date.getHours()).padStart(2,"0")}:00`;
}
// Suggest an actual instant before the earliest outing, then display it in the
// browser's zone. An edited deadline lives separately and is never replaced.
export function suggestedGroupDeadline(times,zone,nowMs=Date.now(),folds={}) {
  const starts=times.flatMap((t,i)=>{try{return [Date.parse(parseZonedDateTime(t.start,zone,{disambiguation:folds[`start-${i}`]||"reject"}))];}catch{return [];}});
  if(!starts.length)return "";
  const first=Math.min(...starts),left=first-nowMs;
  if(left<=60000)return "";
  const instant=Math.min(nowMs+14*86400000-60000,first-Math.min(86400000,left/2));
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(instant); // one-clock-ok: format the explicit reply-deadline instant in the user's plan zone, never derive a discovery daypart.
  const part=(type)=>parts.find((p)=>p.type===type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function SuggestionCard({item,picked,disabled,onToggle}) {
  const scoreLabel=Number.isFinite(item.score)?(item.score>10?(item.score/10).toFixed(1):Number(item.score).toFixed(1)):null;
  return <div className={`gp-suggest-card${picked?" is-picked":""}`}>
    <div className="gp-suggest-top">
      <div className="gp-suggest-meta">
        <strong>{item.name}</strong>
        <span className="gp-note">{item.kind==="experience"?"Experience":item.category||"Place"}{item.city?` · ${item.city}`:""}</span>
        {item.matchReasons?.length>0&&<div className="gp-suggest-reasons">{item.matchReasons.slice(0,3).map((r)=><span key={r}>{r}</span>)}</div>}
      </div>
      {scoreLabel?<span className="gp-tag accent" aria-label={`Wayfind score ${scoreLabel}`}>{scoreLabel}</span>:item.kind==="experience"?<span className="gp-tag">Tour</span>:null}
    </div>
    <button type="button" className={`gp-button${picked?" is-active":""}`} disabled={!picked&&disabled} onClick={()=>onToggle(item)}>{picked?"In your vote ✓":"+ Add to vote"}</button>
  </div>;
}

export function GroupCreateForm({placeId,placeName="",session,onCreated,emailAvailable=false,hasVerifiedEmail=false,request=groupRequest}) {
  // Keep original 12 state hooks in exact slot order for deterministic test seeds.
  const [name,setName]=useState("");const [invitees,setInvitees]=useState([""]);
  const [zone,setZone]=useState("America/New_York");const [deadline,setDeadline]=useState("");
  const [times,setTimes]=useState([{start:"",end:null}]);const [folds,setFolds]=useState({});
  const [email,setEmail]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [ambiguous,setAmbiguous]=useState(null);
  const [deadlineEdited,setDeadlineEdited]=useState(false),[fieldError,setFieldError]=useState("");
  // New lineup builder, optional Santa AI, site-wide search, and organizer SMS state.
  const [selectedPlaces,setSelectedPlaces]=useState([]);
  const [suggestedPlaces,setSuggestedPlaces]=useState([]);
  const [suggestedExperiences,setSuggestedExperiences]=useState([]);
  const [suggestLoading,setSuggestLoading]=useState(false);
  const [santaMode,setSantaMode]=useState(false);
  const [santaLoading,setSantaLoading]=useState(false);
  const [santaNote,setSantaNote]=useState("");
  const [addQuery,setAddQuery]=useState("");
  const [addResults,setAddResults]=useState(null);
  const [addBusy,setAddBusy]=useState(false);
  const createKey=useRef(null),inFlight=useRef(false),deadlineNow=useRef(Date.now());

  useEffect(()=>{setZone(Intl.DateTimeFormat().resolvedOptions().timeZone||"America/New_York");setTimes([{start:localDefault(3,18),end:null}]);},[]);
  useEffect(()=>{
    if(!placeId||!session?.access_token)return;
    let alive=true;
    setSuggestLoading(true);
    request("/api/group-plans",{action:"suggest",placeId},session)
      .then((res)=>{
        if(!alive)return;
        if(res?.seed)setSelectedPlaces((prev)=>prev.length?prev:[res.seed]);
        setSuggestedPlaces(Array.isArray(res?.places)?res.places:[]);
        setSuggestedExperiences(Array.isArray(res?.experiences)?res.experiences:[]);
      })
      // Say so instead of silently starting from nothing: the organizer came here for this place.
      .catch((e)=>{if(alive)setError(e?.code==="PLACE_UNAVAILABLE"?`${placeName||"That spot"} can’t be used for a group vote right now. Search below for it or for another spot.`:"We couldn’t load that spot yet. Search below, or refresh to try again.");})
      .finally(()=>{if(alive)setSuggestLoading(false);});
    return ()=>{alive=false;};
  },[placeId,session?.access_token]);

  const suggested=suggestedGroupDeadline(times,zone,deadlineNow.current,folds),replyBy=(deadlineEdited||deadline)?deadline:suggested;
  const emailAddress=typeof session?.user?.email==="string"?session.user.email:"";
  const canEmail=emailAvailable&&hasVerifiedEmail&&!!emailAddress;
  const selectedIds=selectedPlaces.map((p)=>p.id);
  const canAddMore=selectedPlaces.length<5;

  const toggleOption=(item)=>{
    if(!item?.id)return;
    setError("");
    setSelectedPlaces((prev)=>{
      const exists=prev.some((p)=>p.id===item.id);
      if(exists)return prev.length>1?prev.filter((p)=>p.id!==item.id):prev;
      if(prev.length>=5)return prev;
      return [...prev,item];
    });
  };
  const removeOption=(id)=>{
    setSelectedPlaces((prev)=>prev.length>1?prev.filter((p)=>p.id!==id):prev);
  };
  const runSantaPick=async()=>{
    if(santaLoading)return;
    const seedId=selectedPlaces[0]?.id||placeId;
    if(!seedId)return;
    setSantaMode(true);setSantaLoading(true);setError("");
    try {
      const res=await request("/api/group-plans",{action:"santa_suggest",placeId:seedId},session);
      const pool=[res?.seed,...(res?.places||[]),...(res?.experiences||[])].filter(Boolean);
      const byId=new Map(pool.map((x)=>[x.id,x]));
      const chosen=(res?.santa?.selectedIds||[]).map((id)=>byId.get(id)).filter(Boolean);
      if(chosen.length)setSelectedPlaces(chosen.slice(0,5));
      if(Array.isArray(res?.places))setSuggestedPlaces(res.places);
      if(Array.isArray(res?.experiences))setSuggestedExperiences(res.experiences);
      setSantaNote(res?.santa?.note||"Santa picked a balanced lineup from Wayfind’s top nearby options. Tweak anything you like.");
    } catch(e){setError(e.message||"Santa couldn’t load picks right now. You can still build the vote yourself.");}
    finally{setSantaLoading(false);}
  };
  const runAddSearch=async()=>{
    const q=addQuery.trim();
    if(!q||addBusy)return;
    setAddBusy(true);setError("");
    try {
      const anchor=selectedPlaces[0];
      let near=(anchor&&Number.isFinite(anchor.lat)&&Number.isFinite(anchor.lng))?{lat:anchor.lat,lng:anchor.lng}:null;
      if(!near){const origin=await pickerPoint();near={lat:origin.lat,lng:origin.lng};}
      const items=await searchWayfindAll(q,near,session,request);
      setAddResults(items);
    } catch {setError("Search did not answer. Try again.");}
    finally {setAddBusy(false);}
  };

  const updateTime=(i,field,value)=>{const key=`${field}-${i}`;setTimes(times.map((t,n)=>n===i?{...t,[field]:value}:t));setFolds((previous)=>({...previous,[key]:"reject"}));setAmbiguous((previous)=>previous?.key===key?null:previous);setError("");};
  const removeTime=(i)=>{setTimes(times.filter((_t,n)=>n!==i));setFolds((previous)=>Object.fromEntries(Object.entries(previous).flatMap(([key,value])=>{const match=/^(start|end)-(\d+)$/.exec(key);if(!match)return [[key,value]];const n=Number(match[2]);return n===i?[]:[[`${match[1]}-${n>i?n-1:n}`,value]];})));setAmbiguous(null);setFieldError("");setError("");};
  const parseField=(value,key,label)=>{try{return parseZonedDateTime(value,zone,{disambiguation:folds[key]||"reject"});}catch(e){setFieldError(key);if(e.code==="AMBIGUOUS_LOCAL_TIME")setAmbiguous({key,label});e.message=`${label}: ${e.message}`;throw e;}};
  // Shown next to the button and the field scrolled into view: on iPhone Safari a
  // native "required" bubble on a field far up the page looked like the button did nothing.
  const showFieldProblem=(id,message)=>{setError(message);try{const el=document.getElementById(id);el?.scrollIntoView?.({block:"center",behavior:"smooth"});el?.focus?.({preventScroll:true});}catch{}};
  const submit=async(event)=>{event.preventDefault();if(inFlight.current)return;
    if(!String(name||"").trim()){showFieldProblem("gp-organizer-name","Add your first name above so your friends know who’s asking.");return;}
    if(times.some((t)=>!String(t.start||"").trim())){showFieldProblem("gp-time-start-0","Pick a day and start time for your outing.");return;}
    inFlight.current=true;setError("");setAmbiguous(null);setFieldError("");setBusy(true);
    try {
      const proposed=times.map((t,i)=>({startsAt:parseField(t.start,`start-${i}`,`Option ${i+1} start`),endsAt:t.end?parseField(t.end,`end-${i}`,`Option ${i+1} end`):null}));
      const namedInvitees=invitees.map((v)=>String(v||"").trim()).filter(Boolean).map((value)=>({name:value}));
      const pickedIds=selectedPlaces.map((p)=>p.id).filter(Boolean);
      const payload={
        action:"create",
        originalPlaceId:pickedIds[0]||placeId,
        ...(pickedIds.length?{selectedPlaceIds:pickedIds}:{}),
        organizerName:name,
        shareMode:"group",
        openGroup:namedInvitees.length===0,
        autoStart:true,
        invitees:namedInvitees,
        timeZone:zone,
        deadline:parseField(replyBy,"deadline","Reply deadline"),
        times:proposed,
        emailConsent:canEmail&&email,
      };
      const fingerprint=JSON.stringify(payload);
      if(createKey.current?.fingerprint!==fingerprint) createKey.current={id:crypto.randomUUID(),fingerprint};
      const result=await request("/api/group-plans",{...payload,createKey:createKey.current.id},session);
      rewardMoment("group");
      onCreated(result.plan);
    }catch(e){setError(e.message);}finally{inFlight.current=false;setBusy(false);}
  };
  const foldChoice=(key)=>ambiguous?.key===key?<label className="gp-field gp-fold">{ambiguous.label} happens twice when clocks change<select required value={folds[key]||""} onChange={(e)=>{setFolds({...folds,[key]:e.target.value});setError("");}}><option value="">Choose which time</option><option value="earlier">First occurrence</option><option value="later">Second occurrence</option></select></label>:null;

  return <form onSubmit={submit} className="gp-create" noValidate>
    <section className="gp-panel gp-builder" aria-label="Build your vote lineup">
      <div className="gp-section-head">
        <div><div className="gp-step">1 · Your vote options (1–5)</div><h2>{selectedPlaces.length?"Your pick is locked in — tweak or add more":placeName?`Starting with ${placeName}`:"Your starting pick"}</h2></div>
        <span className="gp-tag accent">{selectedPlaces.length||1} of 5 selected</span>
      </div>
      <div className="gp-santa-bar">
        <div className="gp-santa-id">
          <div className="gp-santa-avatar" aria-hidden="true"><SantaSvg face={santaMode?"grin":"happy"} arm={santaMode?"wand":"wave"} glow={false}/></div>
          <div><strong>Build it yourself, or let Santa pick</strong><p className="gp-note" style={{margin:"2px 0 0"}}>Optional — Santa only chooses from real Wayfind spots & matching experiences nearby.</p></div>
        </div>
        <div className="gp-santa-actions">
          <button type="button" className={`gp-button${!santaMode?" is-active":""}`} onClick={()=>{setSantaMode(false);setSantaNote("");}}>Build it myself</button>
          <button type="button" className={`gp-button${santaMode?" is-active":""}`} disabled={santaLoading} onClick={runSantaPick}>{santaLoading?"Santa is picking…":"Let Santa pick for me"}</button>
        </div>
      </div>
      {santaNote&&<p className="gp-santa-note" role="status">{santaNote}</p>}
      {selectedPlaces.length>0?<div className="gp-lineup-grid">
        {selectedPlaces.map((place,idx)=><div key={place.id} className={`gp-lineup-item${place.id===placeId?" is-original":""}`}>
          <div className="gp-lineup-head">
            <span className={`gp-tag${place.id===placeId?" accent":""}`}>{place.id===placeId?"Your original pick":place.kind==="experience"?"Experience":`Option ${idx+1}`}</span>
            <button type="button" className="gp-button gp-remove" disabled={selectedPlaces.length<=1} onClick={()=>removeOption(place.id)} aria-label={`Remove ${place.name}`}>{selectedPlaces.length<=1?"Keep ≥ 1":"Remove"}</button>
          </div>
          {PlaceCard({place})}
        </div>)}
      </div>:suggestLoading?<p className="gp-note" role="status">Loading your selected spot and similar Wayfind matches…</p>:placeName?<p className="gp-status">Your pick: <strong>{placeName}</strong> is pre-selected for this vote.</p>:null}

      {suggestedPlaces.length>0&&<div className="gp-suggest-group">
        <h3>Similar spots nearby (location, type & vibe)</h3>
        <p className="gp-note">Tap to add up to 5 choices total. You can remove your original pick once another option is added.</p>
        <div className="gp-suggest-grid">{suggestedPlaces.map((item)=><SuggestionCard key={item.id} item={item} picked={selectedIds.includes(item.id)} disabled={!canAddMore} onToggle={toggleOption}/>)}</div>
      </div>}

      {suggestedExperiences.length>0&&<div className="gp-suggest-group">
        <h3>Matching experiences nearby</h3>
        <p className="gp-note">Add a tour or activity alongside your dining or night-out pick.</p>
        <div className="gp-suggest-grid">{suggestedExperiences.map((item)=><SuggestionCard key={item.id} item={item} picked={selectedIds.includes(item.id)} disabled={!canAddMore} onToggle={toggleOption}/>)}</div>
      </div>}

      <div className="gp-suggest-group">
        <h3>Add any place or experience on Wayfind</h3>
        <div className="gp-search-row">
          <input value={addQuery} onChange={(e)=>setAddQuery(e.target.value)} onKeyDown={(e)=>{if(e.key==="Enter"){e.preventDefault();runAddSearch();}}} placeholder="Search any restaurant, bar, or tour on Wayfind" autoComplete="search" aria-label="Search Wayfind to add to vote"/>
          <button type="button" className="gp-button" disabled={addBusy||!addQuery.trim()} onClick={runAddSearch}>{addBusy?"Searching…":"Search Wayfind"}</button>
        </div>
        {addResults?.length>0&&<div className="gp-suggest-grid">{addResults.map((item)=><SuggestionCard key={item.id} item={item} picked={selectedIds.includes(item.id)} disabled={!canAddMore} onToggle={toggleOption}/>)}</div>}
        {addResults&&addResults.length===0&&<p className="gp-note" style={{marginTop:8}}>No matches found for that search. Try a neighborhood, cuisine, or spot name.</p>}
      </div>
    </section>

    <section className="gp-panel"><div className="gp-step">2 · Your people & your text</div><h2>Who’s voting?</h2><p className="gp-muted">Invite up to 10 people with one link — works for 1 friend or a group text. No account needed.</p>
      <label className="gp-field">Your first name<input id="gp-organizer-name" required maxLength={40} autoComplete="given-name" value={name} onChange={(e)=>setName(e.target.value)}/></label>
      <p className="gp-note">Friend names are optional — leave blank to drop one link in any group chat, or add names to track who replied.</p>
      <div className="gp-people">{invitees.map((value,i)=><div className="gp-person" key={i}><label className="gp-field">Friend {i+1} (optional)<input maxLength={40} autoComplete="off" placeholder="First name" value={value} onChange={(e)=>setInvitees(invitees.map((v,n)=>n===i?e.target.value:v))}/></label>{invitees.length>1&&<button className="gp-button gp-remove" type="button" onClick={()=>setInvitees(invitees.filter((_v,n)=>n!==i))} aria-label={`Remove friend ${i+1}`}>Remove</button>}</div>)}</div>
      {invitees.length<10&&<button className="gp-button" type="button" onClick={()=>setInvitees([...invitees,""])}>Add a friend</button>}<p className="gp-note">You’re included too. Only you see the guest list.</p>
    </section>

    <section className="gp-panel"><div className="gp-step">3 · Make some plans</div><h2>When could you go?</h2><p className="gp-muted">Pick up to 3 times you can make. Friends tap every option that works.</p>
      {times.map((time,i)=><div className="gp-time-option" key={i}><div className="gp-option-head"><h3>Option {i+1}</h3>{times.length>1&&<button className="gp-button gp-remove" type="button" onClick={()=>removeTime(i)}>Remove time</button>}</div><div className="gp-time"><div><label className="gp-field">Day & start time<input id={`gp-time-start-${i}`} type="datetime-local" required value={time.start} onChange={(e)=>updateTime(i,"start",e.target.value)}/></label>{foldChoice(`start-${i}`)}</div>{time.end!=null?<div><label className="gp-field">End time<input type="datetime-local" required value={time.end} onChange={(e)=>updateTime(i,"end",e.target.value)}/></label>{foldChoice(`end-${i}`)}<button className="gp-button gp-remove" type="button" onClick={()=>updateTime(i,"end",null)}>Remove end time</button></div>:<button className="gp-button gp-add-end" type="button" onClick={()=>updateTime(i,"end","")}>Add end time</button>}</div></div>)}
      {times.length<3&&<button type="button" className="gp-button" onClick={()=>setTimes([...times,{start:"",end:null}])}>Add another time</button>}
      <p className="gp-note">Times shown in your local time</p>
    </section>

    <section className="gp-panel gp-review"><div className="gp-create-finish"><div><div className="gp-step">Ready to share</div><p className="gp-note">{replyBy?<>Replies close {(()=>{try{return formatGroupTimeShort(parseZonedDateTime(replyBy,zone,{disambiguation:folds.deadline||"reject"}),zone);}catch{return "at your chosen time";}})()} or when everyone responds.</>:"Choose a future start time to suggest a reply deadline."}</p></div><button type="submit" className="gp-button primary gp-create-submit" disabled={busy}>{busy?"Creating your vote…":"Create group vote"}</button></div>
      <details open={fieldError==="deadline"||undefined}><summary>Reply deadline & updates</summary><label className="gp-field">Reply by<input type="datetime-local" value={replyBy} onChange={(e)=>{setDeadline(e.target.value);setDeadlineEdited(true);setFolds({...folds,deadline:"reject"});setAmbiguous(null);}}/></label>{foldChoice("deadline")}<p className="gp-note">Before the outing, within the next 14 days. Your edited deadline stays as you set it.</p>{(deadlineEdited||deadline)&&<button type="button" className="gp-button" onClick={()=>{setDeadline("");setDeadlineEdited(false);setFieldError("");setAmbiguous(null);setError("");}}>Use suggested deadline</button>}
      {canEmail?<label className="gp-choice"><input type="checkbox" checked={email} onChange={(e)=>setEmail(e.target.checked)}/><span>Email me when voting closes<small className="gp-note" style={{display:"block"}}>Sent to {emailAddress}</small></span></label>:<p className="gp-note">{!emailAvailable?"Email updates aren’t available right now. Your result stays here.":"Verify your account email to get voting updates. Your result stays here."}</p>}</details>
      <ErrorNotice message={error}/><p className="gp-note">Nothing is sent to friends yet — you’ll get one tap to text your friend or whole group next.</p>
    </section>
  </form>;
}

// ── Quick Group Vote (owner redesign, 2026-11-28: "really weird and difficult
// to use"). One short screen: pick spots in a swipe rail, say when, tap
// "Send to group". The phone's own share sheet / Messages sends the link, so
// friends' numbers never touch Wayfind. Name is optional; no friend-name form.
// A region slug ("manatee-sarasota") is not a city a person would say.
function quickCity(city){const c=String(city||"").trim();return !c||/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(c)?"":c;}
function QuickCard({item,on,disabled,onToggle,original,why=""}) {
  const score=Number.isFinite(item.score)?(item.score>10?(item.score/10).toFixed(1):Number(item.score).toFixed(1)):null;
  const own=typeof item.photo==="string"&&/^(https:\/\/|\/)/.test(item.photo)?item.photo:null;
  // No credited photo of its own: the same shared card photo every Wayfind card shows for this place.
  const photo=own||(item.kind!=="experience"?railPhotoSrc({id:item.id}):null);
  const [broken,setBroken]=useState(false);
  const kind=item.kind==="experience"?"Tour":String(item.category||"").replace(/_/g," ");
  return <button type="button" className={`gq-card${on?" is-on":""}`} aria-pressed={on} disabled={!on&&disabled} onClick={()=>onToggle(item)} aria-label={`${on?"Remove":"Add"} ${item.name}`}>
    <span className="gq-photo">{photo&&!broken?<img src={photo} alt="" loading="lazy" decoding="async" onError={()=>setBroken(true)}/>:<span className="gq-photo-blank" aria-hidden="true">{String(item.name||"?").slice(0,1)}</span>}
      <span className="gq-check" aria-hidden="true">{on?"✓":"+"}</span>
      {score&&<span className="gq-score" aria-hidden="true">{score}</span>}
      {original&&<span className="gq-orig">Your pick</span>}
    </span>
    <span className="gq-body"><strong>{item.name}</strong><span>{[kind,quickCity(item.city)].filter(Boolean).join(" · ")}</span></span>
    {why?<span className="gq-why">{why}</span>:null}
    {own&&item.photoAttr&&<span className="gq-credit">{item.photoAttr}</span>}
  </button>;
}
// A local "YYYY-MM-DDTHH:MM" a few hours ahead or later, else null.
function usableLocalTime(day,time){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(day||""))||!/^\d{2}:\d{2}$/.test(String(time||"")))return null;
  const value=`${day}T${time}`,at=new Date(value).getTime();
  return Number.isFinite(at)&&at>Date.now()+4*3600000?value:null;
}
export function GroupQuickCreate({placeId,placeName="",session,request=groupRequest,initialPool=null,demo=false,context=null}) {
  const metaName=String(session?.user?.user_metadata?.first_name||session?.user?.user_metadata?.given_name||session?.user?.user_metadata?.full_name||session?.user?.user_metadata?.name||"").trim().split(/\s+/)[0]||"";
  // initialPool/demo serve only the preview-build demo page (app/group-plans/preview).
  const [pool,setPool]=useState(()=>Array.isArray(initialPool)?initialPool:[]),[selected,setSelected]=useState(()=>Array.isArray(initialPool)&&initialPool[0]?[initialPool[0]]:[]),[loading,setLoading]=useState(false);
  const [times,setTimes]=useState([""]),[zone,setZone]=useState("America/New_York"),[name,setName]=useState(metaName);
  const [addOpen,setAddOpen]=useState(false),[addQuery,setAddQuery]=useState(""),[addResults,setAddResults]=useState(null),[addBusy,setAddBusy]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[created,setCreated]=useState(null),[notice,setNotice]=useState("");
  const [seedState,setSeedState]=useState(null),[seedRetry,setSeedRetry]=useState(0);
  // AI setup (owner ask 2026-12-11): grounded picks, a day and time, a title.
  // Applied only to what the organizer has not touched yet.
  const [title,setTitle]=useState(""),[why,setWhy]=useState({}),[aiNote,setAiNote]=useState(""),[aiSource,setAiSource]=useState("");
  const touched=useRef({picks:false,times:false,title:false});
  const [preference,setPreference]=useState(""),[refining,setRefining]=useState(false);
  const automatic=useRef(new Set()),dismissed=useRef(new Set()),revision=useRef(0);
  const rail=useRef(null);
  const eventDay=/^\d{4}-\d{2}-\d{2}$/.test(String(context?.when||""))?context.when:"";
  const selectedSeed=seedState?.id===placeId?seedState:null;
  const checkingSeed=!demo&&!!placeId&&(!selectedSeed||selectedSeed.status==="checking");
  const createKey=useRef(null),inFlight=useRef(false);
  useEffect(()=>{setZone(Intl.DateTimeFormat().resolvedOptions().timeZone||"America/New_York");setTimes([usableLocalTime(eventDay,"18:00")||localDefault(3,18)]);},[]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{
    if(demo||!placeId||!session?.access_token)return;
    const start=++revision.current;setRefining(false);
    let alive=true;setLoading(true);setSeedState((prev)=>prev?.id===placeId&&prev.status==="verified"?prev:{id:placeId,status:"checking"});
    // Two calls at once (owner report 2026-12-12: "taking a long time to load").
    // "suggest" reads only our own tables and answers quickly: it verifies the
    // pick and fills the rail, so the page is usable right away. "ai_setup"
    // returns the same real spots plus the AI's lineup, day, time and title,
    // and is applied when it arrives. Either answer alone is enough to show the
    // pick, so the vote never waits on AI and never depends on one call.
    const ask={action:"ai_setup",placeId,...(eventDay?{eventDay}:{}),...(context?.event?{eventName:context.event}:{})};
    let shown=false;const errors=[];
    const others=(res)=>[...(res?.places||[]),...(res?.experiences||[])].filter((item)=>item?.id&&item.id!==placeId);
    const showPick=(res)=>{
      if(!alive||shown)return;
      const seed=res?.seed;
      if(seed?.id!==placeId||!seed.name)throw new Error("Your pick did not come back.");
      shown=true;
      setPool([seed,...others(res)]);
      setSelected((prev)=>selectedSeed?.status==="verified"?prev.map((p)=>p.id===placeId?seed:p):[seed,...prev.filter((p)=>p.id!==placeId)].slice(0,5));
      setSeedState({id:placeId,status:"verified"});
    };
    const applySetup=(res)=>{
      if(!alive||start!==revision.current||res?.seed?.id!==placeId)return;
      const setup=res?.setup&&typeof res.setup==="object"?res.setup:null;
      if(!setup)return;
      const more=others(res);
      const picks=Array.isArray(setup.pickIds)?setup.pickIds.map((id)=>more.find((m)=>m.id===id)).filter(Boolean).slice(0,3):[];
      if(!touched.current.picks&&selectedSeed?.status!=="verified"){
        setPool([res.seed,...more]);
        automatic.current=new Set(picks.map((p)=>p.id));
        if(picks.length)setSelected((prev)=>{
          const base=[...prev];
          for(const p of picks)if(!base.some((b)=>b.id===p.id))base.push(p);
          return base.slice(0,5);
        });
      }
      const lines={};for(const [id,line] of Object.entries(setup.why||{}))if(typeof line==="string"&&line.trim())lines[id]=line.trim().slice(0,80);
      setWhy(lines);setAiNote(typeof setup.note==="string"?setup.note.slice(0,160):"");setAiSource(setup.source==="ai"?"ai":"fallback");
      if(!touched.current.title&&typeof setup.title==="string")setTitle(setup.title.slice(0,48));
      const when=usableLocalTime(eventDay||setup.day,setup.time);
      if(!touched.current.times&&when)setTimes([when]);
    };
    const quick=Promise.resolve().then(()=>context?.event
      ? request("/api/group-plans",{action:"suggest",placeId,eventName:context.event},session)
      : request("/api/group-plans",{action:"suggest",placeId},session)).then(showPick).catch((e)=>{errors.push(e);});
    const smart=Promise.resolve().then(()=>request("/api/group-plans",ask,session)).then((res)=>{showPick(res);applySetup(res);}).catch((e)=>{errors.push(e);});
    Promise.all([quick,smart]).then(()=>{
      if(!alive)return;
      if(!shown&&selectedSeed?.status!=="verified")setSeedState({id:placeId,status:errors.some((e)=>e?.code==="PLACE_UNAVAILABLE")?"unavailable":"retry"});
      setLoading(false);
    });
    return ()=>{alive=false;};
  },[placeId,session?.access_token,seedRetry]);
  const isOn=(item)=>selected.some((p)=>p.id===item.id);
  const toggle=(item)=>{
    touched.current.picks=true;
    revision.current++;
    setRefining(false);
    setAiNote("");
    setError("");
    automatic.current.delete(item.id);
    if(isOn(item)) dismissed.current.add(item.id);
    else dismissed.current.delete(item.id);
    setSelected((prev)=>prev.some((p)=>p.id===item.id)?prev.filter((p)=>p.id!==item.id):prev.length>=5?prev:[...prev,item]);
  };
  const keep=selected.filter((item)=>!automatic.current.has(item.id));
  const refine=async()=>{
    if(refining||busy||keep.length>=5)return;
    const current=++revision.current;
    const skip=[...new Set([...selected.map((p)=>p.id),...Array.from(dismissed.current).reverse()])].slice(0,24);
    touched.current.picks=true;
    setRefining(true);
    setAiSource("");
    setAiNote("");
    try{
      const res=await request("/api/group-plans",{
        action:"ai_setup",placeId,eventDay,eventName:context?.event||"",
        preference:preference.trim(),excludeIds:skip,
      },session);
      if(current!==revision.current||inFlight.current)return;
      const setup=res?.setup;
      if(res?.seed?.id!==placeId||!setup)throw new Error();
      if(setup.source==="fallback") {
        setAiNote("AI is unavailable right now. Your picks are unchanged.");
        return;
      }
      const choices=[...(res.places||[]),...(res.experiences||[])];
      const ids=[...new Set(setup.pickIds||[])].filter((id)=>!skip.includes(id)&&id!==placeId);
      const picks=ids.map((id)=>choices.find((p)=>p.id===id)).filter(Boolean).slice(0,Math.min(3,5-keep.length));
      if(!picks.length){
        setAiNote("No new matches. Your picks are safe. Try fewer details or add a spot.");
        return;
      }
      for(const id of automatic.current)dismissed.current.add(id);
      automatic.current=new Set(picks.map((p)=>p.id));
      const updated=[...keep,...picks];
      setSelected(updated);
      setPool([...new Map([...picks,...keep,res.seed,...choices].map((p)=>[p.id,p])).values()]);
      setWhy(setup.why||{});
      setAiSource("ai");
      setAiNote("Added "+picks.map((p)=>p.name).join(", ")+".");
      if(rail.current)rail.current.scrollLeft=0;
    }catch{
      if(current===revision.current)setAiNote("AI couldn’t finish. Your picks are unchanged. Try again.");
    }finally{
      if(current===revision.current)setRefining(false);
    }
  };
  const runAdd=async()=>{
    const q=addQuery.trim();if(!q||addBusy)return;setAddBusy(true);setError("");
    try{const a=selected[0]||pool[0];let near=a&&Number.isFinite(a.lat)&&Number.isFinite(a.lng)?{lat:a.lat,lng:a.lng}:null;if(!near){const origin=await pickerPoint();near={lat:origin.lat,lng:origin.lng};}setAddResults(await searchWayfindAll(q,near,session,request));}
    catch{setError("Search didn’t answer. Try again.");}finally{setAddBusy(false);}
  };
  const addFromSearch=(item)=>{setPool((prev)=>prev.some((p)=>p.id===item.id)?prev:[...prev,item]);if(!isOn(item))toggle(item);setAddOpen(false);setAddResults(null);setAddQuery("");};
  const send=async()=>{
    if(inFlight.current||checkingSeed)return;setError("");setNotice("");
    if(!selected.length){setError("Tap at least one spot so your group has something to vote on.");return;}
    let proposed;
    try{proposed=times.filter((t)=>String(t||"").trim()).map((t,i)=>({startsAt:parseZonedDateTime(t,zone,{disambiguation:"earlier"}),endsAt:null}));}
    catch{setError("One of your times isn’t a real time in your timezone. Pick another.");return;}
    if(!proposed.length){setError("Pick a day and time for your outing.");try{document.getElementById("gq-time-0")?.focus?.();}catch{}return;}
    const replyBy=suggestedGroupDeadline(times.filter((t)=>String(t||"").trim()).map((t)=>({start:t,end:null})),zone,Date.now(),{});
    if(!replyBy){setError("Pick a time at least a few hours from now.");return;}
    if(demo){setCreated({id:"preview",groupToken:"preview",organizerName:name.trim(),places:selected});return;}
    inFlight.current=true;setBusy(true);
    try{
      const ids=selected.map((p)=>p.id);
      const payload={action:"create",originalPlaceId:ids[0],selectedPlaceIds:ids,...(name.trim()?{organizerName:name.trim().slice(0,40)}:{}),...(title.trim()?{title:title.trim().replace(/[\u0000-\u001f<>{}\[\]`]/g," ").replace(/\s+/g," ").slice(0,48)}:{}),shareMode:"group",openGroup:true,autoStart:true,invitees:[],timeZone:zone,deadline:parseZonedDateTime(replyBy,zone,{disambiguation:"earlier"}),times:proposed,emailConsent:false};
      const fp=JSON.stringify(payload);if(createKey.current?.fp!==fp)createKey.current={id:crypto.randomUUID(),fp};
      const result=await request("/api/group-plans",{...payload,createKey:createKey.current.id},session);
      rewardMoment("group");setCreated(result.plan);
      const url=quickGroupUrl(result.plan);
      if(url&&canShareNatively()){
        // Straight to the phone's share sheet (through the site's one share
        // path). Where a phone wants a fresh tap, it falls back to Wayfind's
        // share choices, and the buttons below do the same in one more tap.
        shareNatively({title:"Group Vote on Wayfind",text:quickGroupText(result.plan,url).replace(url,"").trim(),url},()=>setNotice("Link copied. Paste it into your group chat."),{onShared:()=>setNotice("Sent. Track who voted on your vote page.")});
      }
    }catch(e){setError(e?.message||"We couldn’t create your vote. Please try again.");}
    finally{inFlight.current=false;setBusy(false);}
  };
  if(created){
    const url=quickGroupUrl(created),body=quickGroupText(created,url);
    return <section className="gp-panel gq-ready" aria-label="Your vote is ready">
      <div className="gp-step">Your vote is ready</div>
      <h2>{created.title?`“${created.title}” is ready to send`:"Send it to your group"}</h2>
      <p className="gp-muted">One link for everyone. Friends tap, add their name and vote. No app or account needed.</p>
      <div className="gq-preview">{body}</div>
      <div className="gq-send-stack">
        <GroupTextInvite key={created.id} body={body} single={false} onNotice={setNotice} remember/>
        <button type="button" className="gp-button" onClick={()=>shareOut({title:"Group Vote on Wayfind",text:body.replace(url,"").trim(),url},()=>setNotice("Link copied. Paste it into your group chat."))}>Send another way</button>
      </div>
      {notice&&<p className="gp-status" role="status">{notice}</p>}
      <a className="gq-link" href={demo?"?view=ballot":`/group-plans/${encodeURIComponent(created.id)}`}>{demo?"See what friends get →":"See who voted →"}</a>
    </section>;
  }
  // Stable order (cards never jump when tapped); anything picked but not in the
  // rail yet is shown at the end.
  const railItems=[...pool,...selected.filter((s)=>!pool.some((p)=>p.id===s.id))];
  const orderedPicks=[...selected].sort((a,b)=>(a.id===placeId?-1:b.id===placeId?1:0));
  return <div className="gq">
    {orderedPicks.length>0&&!checkingSeed&&<section className="gq-section" aria-label="Your group's choices">
      <LineupDeck items={orderedPicks} placeId={placeId} why={why}/>
    </section>}
    {!demo&&selectedSeed?.status==="verified"&&<section className="gd-ai gq-advisor" aria-label="Wayfind AI picks">
      <strong><span aria-hidden="true">✦ </span>{aiSource==="ai"?"Wayfind AI picks":"Ask Wayfind AI"}</strong>
      <label htmlFor="gq-preference">What would your group love?</label>
      <input id="gq-preference" value={preference} maxLength={140} autoComplete="off" enterKeyHint="go"
        placeholder="A sunset cruise, no party boats" disabled={refining||busy}
        onChange={(e)=>setPreference(e.target.value)}
        onKeyDown={(e)=>{if(e.key==="Enter"&&!e.nativeEvent?.isComposing){e.preventDefault();refine();}}}/>
      <div className="gq-prompts">{["Within 3 miles","Family friendly","Waterfront"].map((cue)=>
        <button key={cue} type="button" disabled={refining||busy} aria-pressed={preference===cue} onClick={()=>setPreference(preference===cue?"":cue)}>{cue}</button>
      )}</div>
      <button type="button" className="gp-button" disabled={refining||busy||keep.length>=5} onClick={refine}>
        {refining?"Finding new picks…":preference.trim()?"Find matches with AI":"Try new AI picks"}
      </button>
      <p className="gq-feedback" role="status">{keep.length>=5?"Remove a spot to make room.":refining?"Comparing nearby choices…":loading&&!aiNote?"Finding real spots like this one nearby…":aiNote}</p>
      <small>Only suggestions change. Your own picks stay.</small>
    </section>}
    <section className="gq-section" aria-label="Spots to vote on">
      <div className="gq-head"><h2>Pick the spots</h2><span className="gq-count">{checkingSeed?"Checking pick":`${selected.length} of 5`}</span></div>
      <p className="gp-note gq-sub">Tap to add or remove. Your group votes on these.</p>
      {checkingSeed&&<p className="gp-note" role="status">Checking your pick: <strong>{placeName||"Your shared place"}</strong></p>}
      {selectedSeed?.status==="retry"&&<div><p className="gp-note" role="status">Your pick is still <strong>{placeName||"your shared place"}</strong>. We couldn’t check it yet.</p><button type="button" className="gp-button" onClick={()=>setSeedRetry((n)=>n+1)}>Retry your pick</button></div>}
      {selectedSeed?.status==="unavailable"&&<p className="gp-note" role="status"><strong>{placeName||"Your shared place"}</strong> isn’t available for this vote. You can choose another place.</p>}
      <div className="gq-rail" ref={rail} role="list">
        {railItems.map((item)=><div role="listitem" key={item.id} className="gq-slot"><QuickCard item={item} on={isOn(item)} disabled={selected.length>=5} onToggle={toggle} original={item.id===placeId} why={why[item.id]}/></div>)}
        {loading&&<div role="listitem" className="gq-slot"><div className="gq-card gq-loading" aria-label="Loading similar spots"><span className="gq-photo"/><span className="gq-body"><strong>Finding great picks…</strong></span></div></div>}
        <div role="listitem" className="gq-slot gq-slot-add"><button type="button" className="gq-add" aria-expanded={addOpen} disabled={checkingSeed} onClick={()=>setAddOpen((v)=>!v)}><span aria-hidden="true">+</span>Add a place</button></div>
      </div>
      {addOpen&&<div className="gq-search">
        <div className="gp-search-row"><input autoFocus value={addQuery} onChange={(e)=>setAddQuery(e.target.value)} onKeyDown={(e)=>{if(e.key==="Enter"){e.preventDefault();runAdd();}}} placeholder="A name, or brunch, bowling, date night" aria-label="Search Wayfind to add a spot" enterKeyHint="search"/>
          <button type="button" className="gp-button" disabled={addBusy||!addQuery.trim()} onClick={runAdd}>{addBusy?"…":"Search"}</button></div>
        {addResults?.length>0&&<ul className="gq-results">{addResults.map((item)=><li key={item.id}><button type="button" onClick={()=>addFromSearch(item)} disabled={!isOn(item)&&selected.length>=5}><strong>{item.name}</strong><span>{[item.kind==="experience"?"Tour":item.category,item.city].filter(Boolean).join(" · ")}</span><b aria-hidden="true">{isOn(item)?"✓":"+"}</b></button></li>)}</ul>}
        {addResults&&addResults.length===0&&<p className="gp-note">Nothing matched. Try a name, or something like brunch or bowling.</p>}
      </div>}
    </section>
    <section className="gq-section" aria-label="When">
      <h2>When?</h2>
      {times.map((t,i)=><div className="gq-time" key={i}><input id={`gq-time-${i}`} type="datetime-local" value={t} aria-label={`Time option ${i+1}`} onChange={(e)=>{touched.current.times=true;setError("");setTimes(times.map((v,n)=>n===i?e.target.value:v));}}/>{times.length>1&&<button type="button" className="gq-x" aria-label={`Remove time ${i+1}`} onClick={()=>setTimes(times.filter((_v,n)=>n!==i))}>×</button>}</div>)}
      {times.length<3&&<button type="button" className="gq-more" onClick={()=>{touched.current.times=true;setTimes([...times,""]);}}>+ Another time</button>}
    </section>
    <section className="gq-section" aria-label="Vote title">
      <label className="gd-title"><h2>Name the vote <span className="gp-note">(optional)</span></h2><input maxLength={48} value={title} onChange={(e)=>{touched.current.title=true;setTitle(e.target.value);}} placeholder="Friday night out"/></label>
    </section>
    <section className="gq-section gq-name" aria-label="Your name">
      <label className="gp-field">Your name <span className="gp-note">(optional, shows in the text)</span><input maxLength={40} autoComplete="given-name" value={name} onChange={(e)=>setName(e.target.value)} placeholder="First name"/></label>
    </section>
    <div className="gq-bar">
      {error&&<p className="gp-status gp-error" role="alert">{error}</p>}
      <button type="button" className="gp-button primary gq-send" disabled={busy||checkingSeed} onClick={send}>{busy?"Creating your vote…":`Send to group${selected.length>1?` · ${selected.length} spots`:""}`}</button>
      <p className="gp-note gq-fine">Opens your phone’s share sheet. Friends vote from the link.</p>
    </div>
  </div>;
}
function quickGroupUrl(plan){return plan?.groupToken?`${SITE_URL}/group-plans/${encodeURIComponent(plan.id)}#group=${encodeURIComponent(plan.groupToken)}`:"";}
function quickGroupText(plan,url){return url?groupShareMessage({organizerName:plan?.organizerName,places:plan?.places||[],url,santa:false,single:false,title:plan?.title||""}):"";}

const PLAN_STATUS_LABELS={draft:"Invites not started",open:"Waiting for replies",closed:"Ready for your decision",finalized:"Final plan",cancelled:"Cancelled"};

export default function GroupPlanClient({mode="view",planId,placeId,placeName="",pickQuery="",context=null,enabled=false,converge=false}) {
  // Keep original 7 state hooks in exact slot order (0..6) for deterministic test seeds.
  const session=useAccount();const [loaded,setLoaded]=useState(null),[listState,setListState]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[credentials,setCredentials]=useState(undefined);
  const [emailReady,setEmailReady]=useState({emailAvailable:false,hasVerifiedEmail:false});
  const [confirmDeleteId,setConfirmDeleteId]=useState(null),[confirmCleanAll,setConfirmCleanAll]=useState(false),[historyBusy,setHistoryBusy]=useState(false);

  const identityKey=credentials?.token?`invite:${credentials.token}`:credentials?.groupToken?`group:${credentials.groupToken}`:credentials?.finalToken?`final:${credentials.finalToken}`:session?.user?.id?`owner:${session.user.id}`:"signed-out";
  const identityRef=useRef(identityKey);identityRef.current=identityKey;
  const plan=loaded?.identity===identityKey?loaded.plan:null,list=listState?.identity===identityKey?listState.data:null;
  const acceptPlan=(next,identity)=>{if(identityRef.current!==identity)return;setLoaded((previous)=>previous?.identity===identity&&previous.plan.id===next.id&&previous.plan.revision>next.revision?previous:{identity,plan:next});};
  const enteredPlan=useRef(null);
  const commandInFlight=useRef(false),pendingCommand=useRef(null),quietQueue=useRef([]);

  useEffect(()=>{
    const hash=new URLSearchParams(window.location.hash.slice(1));
    let token=hash.get("invite")||undefined;
    const groupToken=hash.get("group")||undefined;
    const finalToken=hash.get("final")||undefined;
    if(!token&&groupToken&&planId){
      try{const saved=window.sessionStorage?.getItem(`wf_gp_slot_${planId}`);if(saved)token=saved;}catch{}
    }
    setCredentials({token,groupToken,finalToken});
  },[planId]);

  const load=useCallback(async()=>{
    if(!enabled||credentials===undefined||session===undefined)return;
    const guest=credentials.token||credentials.groupToken||credentials.finalToken;
    const requestIdentity=identityKey;
    if(!guest&&!session)return;
    try{
      setError("");
      if(mode==="view"){
        // Only the initial invite load, never focus, polling or the slot refresh after a vote.
        const inviteEntry=Boolean(credentials.token||credentials.groupToken) && enteredPlan.current!==planId;
        if(inviteEntry)enteredPlan.current=planId;
        const r=await groupRequest(`/api/group-plans/${planId}`,{action:"view",...credentials},guest?null:session,converge,inviteEntry);
        acceptPlan(r.plan,requestIdentity);
      } else {
        const r=await groupRequest("/api/group-plans",{action:"list"},session);
        if(identityRef.current===requestIdentity){
          setListState({identity:requestIdentity,data:r});
          setEmailReady({identity:requestIdentity,emailAvailable:r.emailAvailable,hasVerifiedEmail:r.hasVerifiedEmail});
        }
      }
    }catch(e){if(identityRef.current===requestIdentity)setError(e.message);}
  },[credentials,session,enabled,mode,planId,identityKey,converge]);
  useEffect(()=>{load();const refresh=()=>load();window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh);},[load]);
  // Explicit refresh plus a focused-tab poll; hidden tabs do not keep polling.
  useEffect(()=>{if(!plan||plan.status!=="open")return;const timer=setInterval(()=>{if(document.visibilityState==="visible")load();},30000);return()=>clearInterval(timer);},[plan?.status,load]);

  const command=async(cmd,options={})=>{
    if(commandInFlight.current){if(options.quiet&&quietQueue.current.length<10)quietQueue.current.push(cmd);return;}
    const requestIdentity=identityKey;commandInFlight.current=true;setBusy(true);
    if(!options.quiet)setError("");
    const fingerprint=JSON.stringify(cmd);
    if(pendingCommand.current?.fingerprint!==fingerprint)pendingCommand.current={fingerprint,id:crypto.randomUUID()};
    try{
      const isGuest=!!(credentials?.token||credentials?.groupToken);
      const r=await groupRequest(`/api/group-plans/${planId}`,{action:"command",...credentials,command:{...cmd,id:pendingCommand.current.id}},isGuest?null:session,converge);
      if((cmd.type==="respond"||cmd.type==="join_respond")&&!cmd.declined)rewardMoment("vote");
      if(r.slotToken){
        try{window.sessionStorage?.setItem(`wf_gp_slot_${planId}`,r.slotToken);}catch{}
        const nextIdentity=`invite:${r.slotToken}`;
        identityRef.current=nextIdentity;
        setCredentials((prev)=>({...prev,token:r.slotToken}));
        acceptPlan(r.plan,nextIdentity);
      } else {
        acceptPlan(r.plan,requestIdentity);
      }
      pendingCommand.current=null;
      return r.plan;
    }catch(e){
      if(identityRef.current===requestIdentity){
        setError(e.message);
        if(["REVISION_CONFLICT","DEADLINE_PASSED","PLAN_NOT_OPEN"].includes(e.code))await load();
      }
    }finally{
      commandInFlight.current=false;setBusy(false);
      const next=quietQueue.current.shift();
      if(next)setTimeout(()=>{if(identityRef.current===requestIdentity)command(next,{quiet:true});},0);
    }
  };

  const deletePlan=async(targetId)=>{
    if(!session||historyBusy)return;
    setHistoryBusy(true);setError("");
    try {
      await groupRequest("/api/group-plans",{action:"delete",planId:targetId},session);
      setConfirmDeleteId(null);
      if(mode==="view"){window.location.assign("/group-plans");return;}
      setListState((prev)=>prev?{...prev,data:{...prev.data,plans:(prev.data?.plans||[]).filter((p)=>p.id!==targetId),notices:(prev.data?.notices||[]).filter((n)=>n.plan_id!==targetId)}}:prev);
    } catch(e){setError(e.message);}
    finally{setHistoryBusy(false);}
  };
  const cleanHistory=async(scope)=>{
    if(!session||historyBusy)return;
    setHistoryBusy(true);setError("");
    try {
      await groupRequest("/api/group-plans",{action:"clean_history",scope},session);
      setConfirmCleanAll(false);
      await load();
    } catch(e){setError(e.message);}
    finally{setHistoryBusy(false);}
  };
  const dismissNotice=async(noticeId)=>{
    if(!session||historyBusy)return;
    setHistoryBusy(true);setError("");
    try {
      await groupRequest("/api/group-plans",{action:"dismiss_notice",noticeId},session);
      setListState((prev)=>prev?{...prev,data:{...prev.data,notices:(prev.data?.notices||[]).filter((n)=>n.id!==noticeId)}}:prev);
    } catch(e){setError(e.message);}
    finally{setHistoryBusy(false);}
  };

  if(!enabled)return <GroupFrame><h1>Group Vote</h1><p className="gp-lede gp-muted">Invite your friends, compare a few places, and find a time together.</p><p className="gp-status">Group planning is being prepared and is not available yet.</p><a className="gp-button" href="/">Explore Wayfind</a></GroupFrame>;
  const guest=credentials?.token||credentials?.groupToken||credentials?.finalToken;
  const finishedCount=(list?.plans||[]).filter((item)=>["closed","finalized","cancelled"].includes(item.status)||item.draftExpired).length;

  return <GroupFrame>
    {mode==="new"?<GroupDeckHero line1={placeName?"Your pick.":"Less chat."} line2={placeName?"Their vote.":"More plans."} sub={placeName?`${placeName} is in. Add a few similar spots and a time, then send one link.`:"Pick a few spots and a time. Your group votes from one link."} from={context?.event||""}/>:mode!=="view"&&<GroupVoteIntro title="Your group votes"><p className="gp-lede">Good plans start with your people. Pick up where you left off.</p></GroupVoteIntro>}
    <ErrorNotice message={error}/>
    {session===undefined||credentials===undefined?<p role="status">{mode==="new"&&(placeName||pickQuery)?<>Opening Group Vote for <strong>{placeName||pickQuery}</strong>…</>:"Loading your group plans…"}</p>:!guest&&!session?signInBlock(returnPathFor(mode,planId,placeId,placeName,pickQuery,context),mode==="new"?placeName||pickQuery:""):mode==="new"&&!placeId?<GroupPlacePicker session={session} initialQuery={pickQuery} context={context}/>:mode==="new"?<GroupQuickCreate key={session.user.id+":"+placeId} placeId={placeId} placeName={placeName} session={session} context={context}/>:mode==="list"?<>
      {list?.notices?.length>0&&<section className="gp-panel"><h2>Updates for you</h2>{list.notices.map((notice)=><div className="gp-notice-row" key={notice.id}>
        <div>
          <a className="gp-button" href={`/group-plans/${notice.plan_id}`}>{notice.planTitle?`${notice.planTitle} · `:""}{notice.event_type==="voting_closed"?"Voting has finished":notice.event_type==="plan_finalized"?"Your plan is ready":"Plan cancelled"}</a>
          {notice.email_status==="pending_configuration"&&<span className="gp-note"> Email update pending setup.</span>}
          {["failed","suppressed"].includes(notice.email_status)&&<span className="gp-note"> Email was not confirmed. Your result is saved here.{notice.next_attempt_at?" We’ll retry the email automatically.":""}</span>}
        </div>
        <button type="button" className="gp-button gp-remove" disabled={historyBusy} onClick={()=>dismissNotice(notice.id)} aria-label="Dismiss update">Dismiss</button>
      </div>)}</section>}
      <section className="gp-panel">
        <div className="gp-history-head">
          <h2>Pick up where you left off</h2>
          <div className="gp-history-actions">
            <a className="gp-button primary" href="/group-plans/new">New group vote</a>
            {finishedCount>0&&<button type="button" className="gp-button" disabled={historyBusy} onClick={()=>cleanHistory("finished")}>Clean finished ({finishedCount})</button>}
            {list?.plans?.length>0&&(confirmCleanAll?<><button type="button" className="gp-button danger" disabled={historyBusy} onClick={()=>cleanHistory("all")}>Confirm clear all</button><button type="button" className="gp-button" onClick={()=>setConfirmCleanAll(false)}>Cancel</button></>:<button type="button" className="gp-button danger" disabled={historyBusy} onClick={()=>setConfirmCleanAll(true)}>Clear all</button>)}
          </div>
        </div>
        {list?.plans?.length?list.plans.map((item)=>{
          const label=item.draftExpired?"Draft expired":(PLAN_STATUS_LABELS[item.status]||item.status);
          const replyText=Number.isFinite(item.responseCount)&&(item.expectedCount>0||item.responseCount>0)?(item.openGroup?` · ${item.responseCount} ${item.responseCount===1?"reply":"replies"} so far`:item.expectedCount>0?` · ${item.responseCount}/${item.expectedCount} replied`:` · ${item.responseCount} replied`):"";
          return <div className="gp-row" key={item.id}>
            <div className="gp-row-meta">
              <span className="gp-row-title">{item.title||"Group vote"}</span>
              <span className="gp-note">{label}{replyText}{item.created_at?` · Created ${new Date(item.created_at).toLocaleDateString()}`:""}</span>
            </div>
            <div className="gp-row-actions">
              <a className="gp-button" href={`/group-plans/${item.id}`}>Open plan</a>
              {confirmDeleteId===item.id?<><button type="button" className="gp-button danger" disabled={historyBusy} onClick={()=>deletePlan(item.id)}>Confirm delete</button><button type="button" className="gp-button" onClick={()=>setConfirmDeleteId(null)}>Cancel</button></>:<button type="button" className="gp-button danger" disabled={historyBusy} onClick={()=>setConfirmDeleteId(item.id)}>Delete</button>}
            </div>
          </div>;
        }):<p className="gp-muted">Find any place or experience you like, tap Share, then Group Vote.</p>}
      </section>
    </>:plan?<>{plan.role==="organizer"?<GroupOrganizer key={plan.id} plan={plan} onCommand={command} onDelete={deletePlan} busy={busy||historyBusy}/>:plan.role==="final"?<>{plan.convergence?groupConvergeBanner(plan):null}<h1>Here’s the plan</h1><GroupFinal plan={plan}/></>:<GroupBallot key={plan.id} plan={plan} onCommand={command} busy={busy} converge={converge}/>}<button className="gp-button" disabled={busy} onClick={load}>Refresh replies</button></>:!error?<p role="status">Loading your invitation…</p>:<button className="gp-button" onClick={load}>Try again</button>}
  </GroupFrame>;
}
