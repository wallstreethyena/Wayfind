// Render both real event page functions with deterministic provider fixtures.
// The shared shell, story, and action controls are real. Provider, payment,
// storage, analytics, and map leaves are stubbed so this stays deterministic.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as eventOverview from '../lib/eventOverviewCopy.js';
// REAL, not stubbed: the venue-photo rung is the thing under test below.
import { eventVenueImageSrc, withTampaPassFacts } from '../lib/eventPageImage.js';
import { eventPlaceholder } from '../lib/eventPlaceholder.js';
import { eventDatesLabel, occurrenceDatesFor } from '../lib/eventOccurrences.js';
import { ticketPrice } from '../lib/christmasTickets.js';
import { christmasEventPageRow } from '../lib/christmasEventPage.js';
import * as stayNearby from '../lib/stayNearby.js';
import { siteTodayStr } from '../lib/siteTime.js';
import { eventStaySchedule, upcomingListedDays } from '../lib/eventStaySchedule.js';
import { FALL_EVENT_IMAGE_HOLDS } from '../lib/fallEventImage.js';
import { FALL_DISCOVERIES_2026 } from '../lib/fallDiscoveries2026.js';
import { orderPlaceRecommendations } from '../lib/placeRecommendationOrder.js';
import { eventNearbyPlaces } from '../lib/eventNearbyPlaces.js';
import * as eventVisitFacts from '../lib/eventVisitFacts.js';
import * as eventTimeReal from '../lib/eventTime.js';
import * as forrestFrank from '../lib/forrestFrank2027.js';
import * as tampaRnbTourTickets from '../lib/tampaRnbTourTickets.js';
import { loadComponent } from './lib/jsxLoad.mjs';
import { providerEventJsonLd } from '../lib/providerEventJsonLd.js';
import * as crownCampaign from '../lib/crownCampaign.js';
import * as videoEmbed from '../lib/videoEmbed.js';
import * as editorialStandardLib from '../lib/editorialStandard.js';
const ticketFile=path.resolve('app/events/[city]/[slug]/TicketButton.js');
const TicketButton=(await loadComponent(ticketFile,process.cwd())).default;
const stayBox=await loadComponent(path.resolve('app/components/StayNearbyBox.js'),process.cwd());
const { eventMetaDescription } = await import("../lib/eventStory.js");
const { providerEventStoryCopy } = eventOverview;
let event, curated, photographs, social = [];
let mapPicks, nearbyPicks;
let today = '2026-12-05';
const reviewDir = process.argv.includes("--write-review") ? "public/design" : null;
const leaf = () => null;
const modules = new Map();

const contentActions = {
 saved: false, liked: false, disliked: false,
 toggleSave() {}, toggleLike() {}, toggleDislike() {}, share() {},
};

function page(file) {
 if(modules.has(file)) return modules.get(file);
 const src=fs.readFileSync(file,'utf8');
 const code=ts.transpileModule(src,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 const stubs={
  timeEventPairings:(_event, places)=>places,
  notFound:()=>{throw new Error('NOT_FOUND');},headers:()=>({get:()=>null}),
  resolveEventById:async()=>event,idFromSlug:()=> 'fixture',isEventWindow:()=>false,
  // lib/venueAnchor.js (2026-10-22): the page anchors a resolved Ticketmaster row on an owned venue row; pass-through here.
  anchorEventVenue:async(row)=>row,
  cachedCuratedEventList:()=>async()=>[],
  floridaEventsHubPageModel:()=>({eligible:[], rails:[], empty:true}), FLORIDA_EVENTS_HUB_EMPTY_COPY:'No listed events.',
  fetchCuratedEventBySlug:async()=>curated,fetchCuratedEvents:async()=>[],
  // Christmas v4 layer (lib/christmasEventPage.js): a non Christmas row passes through unchanged.
  christmasEventPageRow:(row)=>row,
  // 2026-12-12: the page reads through the live wrapper; an ended research row is the ended page's.
  christmasLiveEventPageRow:(row)=>row,christmasEndedResearchPageRow:()=>null,
  eventJsonLd:()=>null,dateRangeLabel:()=> 'September 18',eventWebsiteUrl:()=>null,
  eventPhotos:()=>photographs,eventVenueImageSrc,withTampaPassFacts,eventDatesLabel,occurrenceDatesFor,ticketPrice,addressLine:e=>e.address||'123 Test St, Sarasota, FL',
  directionsUrl:()=> 'https://www.google.com/maps/dir/?api=1&destination=test',
  appleDirectionsUrl:()=> 'https://maps.apple.com/?daddr=27.3,-82.5&dirflg=d',
  websiteUrl:()=> 'https://www.universalorlando.com',websiteHost:()=> 'universalorlando.com',safeUrl:()=>null,SITE_URL:'https://www.gowayfind.com',
  eventPairings:async()=>Array.from({length:6},(_,i)=>({id:'fixture-place-'+i,name:['A long nearby restaurant name that should wrap cleanly','Nearby coffee and breakfast','A nearby dinner spot'][i%3],lat:27.3+i*.01,lng:-82.5,cat:'Restaurant',wfScore:98,distMi:1.2})),
  cachedEventPairings:async()=>({places:Array.from({length:6},(_,i)=>({id:'fixture-place-'+i,name:['A long nearby restaurant name that should wrap cleanly','Nearby coffee and breakfast','A nearby dinner spot'][i%3],lat:27.3+i*.01,lng:-82.5,cat:'Restaurant',wfScore:98,distMi:1.2})),unavailable:false}),pairingHref:()=>'/p/fixture',clockLabel:()=>null,
  eventSocialPosts:()=>social,
  PLATFORM:{instagram:{label:"Instagram",color:"#E1306C"}},
  eventDetailTicketAction:()=>curated?.is_free?null:{kind:'affiliate',href:'/api/commerce/go?offer=test',label:'Get tickets ↗'},
  eventTicketCta:()=>curated?.is_free?null:{href:'/api/commerce/go?offer=test',label:'Get tickets ↗'},
  isTicketmasterFamily:()=>true,eventMetaDescription,
  useContentCardActions:()=>contentActions,addPlaceToTrips:(trips)=>trips,
  shareOut:()=> 'clipboard',track:()=>{},
  // lib/comparePages.js (2026-12-04): the fixture event is in no compare series, so no compare links.
  compareLinksForEventSeries:()=>[],
 };
 const require=(spec)=>{
  if(spec==='react')return React;
  if(spec.includes('StayNearbyBox'))return stayBox;
  if(spec.endsWith('lib/stayNearby.js'))return {...stayNearby,stayNearbyLink:input=>stayNearby.stayNearbyLink({today,...input})};
  if(spec.endsWith('lib/siteTime.js'))return {siteTodayStr:()=>today};
  if(spec.endsWith('lib/eventStaySchedule.js'))return {eventStaySchedule,upcomingListedDays};
  if(spec.includes('forrestFrank2027'))return {
   forrestFrankShow:e=>forrestFrank.forrestFrankShow(e,today),
   forrestFrankSaleWeekShows:()=>forrestFrank.forrestFrankSaleWeekShows(today),
  };
  if(spec.includes('tampaRnbTourTickets'))return tampaRnbTourTickets;
  if(spec.includes('providerEventJsonLd'))return {providerEventJsonLd};
  if(spec.includes('eventVisitFacts'))return eventVisitFacts;
  if(spec.includes('eventOverviewCopy'))return eventOverview;
  if(/\blib\/videoEmbed(?:\.js)?$/.test(spec))return videoEmbed;
  if(spec.endsWith('lib/eventTime.js'))return eventTimeReal;
  if(spec.includes('placeRecommendationOrder'))return {orderPlaceRecommendations};
  if(spec.includes('lib/eventNearbyPlaces'))return {eventNearbyPlaces};
  if(spec.includes('CreatorPlaybackDetails'))return {default:p=>React.createElement(React.Fragment,null,p.children,React.createElement('button',null,'Details'),React.createElement('div',null,p.details)),usePlaybackDetails:()=>null};
  if(spec.includes('CreatorVideoRail'))return {default:page('app/components/CreatorVideoRail.js')};
  if(spec.includes('VideoFacade'))return {default:page('app/components/VideoFacade.js')};
  if(spec.includes('editorialStandard.js'))return editorialStandardLib;
  if(spec.includes('EditorialStandard'))return {default:page('app/components/EditorialStandard.js')};
  if(spec.includes('EventDetailShell'))return {default:page('app/components/EventDetailShell.js')};
  if(spec.includes('EventExperienceStyles'))return {default:page('app/components/EventExperienceStyles.js')};
  if(spec.includes('/EventStory') || spec.endsWith('./EventStory.js'))return {default:page('app/events/[city]/[slug]/EventStory.js')};
  if(spec.includes('/EventActions') || spec.endsWith('./EventActions.js'))return {default:page('app/events/[city]/[slug]/EventActions.js')};
  if(spec.includes('SaveEventButton'))return {default:page('app/florida-events/[slug]/SaveEventButton.js')};
  if(spec.includes('SaveContentButton'))return {default:page('app/components/SaveContentButton.js')};
  if(spec.includes('ShareButton'))return {default:page('app/components/ShareButton.js')};
  if(spec.includes('PortraitAwareImg'))return {default:page('app/components/PortraitAwareImg.js')};
  if(spec.includes('EventPlacePhoto'))return {default:page('app/components/EventPlacePhoto.js')};
  if(spec.includes('eventPlaceholder'))return {eventPlaceholder};
  if(spec.includes('EventHeroPhotoContext'))return {EventHeroPhotoProvider:p=>p.children,EventHeroCredit:()=>null,useEventHeroPhoto:()=>null};
  if(spec.includes('EventVenueMapLoader'))return {default:p=>{mapPicks=p.picks;return React.createElement('div',{style:{height:420,display:'grid',placeItems:'center',background:'#17202b'}},'Map area · layout fixture');}};
  if(spec.includes('EventNearbyCards'))return {default:p=>{nearbyPicks=p.places;return null;}};
  if(spec.includes('EventMapPlaces'))return {default:page('app/components/EventMapPlaces.js')};
  if(spec.includes('TicketButton'))return {default:TicketButton};
  if(spec.includes('EventWhere'))return {default:page('app/components/EventWhere.js')};
  if(spec.includes('crownCampaign'))return crownCampaign;
  if(spec.includes('EventRouteJump'))return {default:p=>React.createElement('a',{className:'wfw-btn wfw-dir',href:'#event-route'},p.children)};
  return new Proxy({...stubs,default:leaf},{get:(o,k)=>k in o?o[k]:leaf});
 };
 vm.runInNewContext(code,{exports,require,React,console,URL,Date,Number,String,JSON},{filename:file});
 modules.set(file,exports.default);
 return exports.default;
}
const live=page('app/events/[city]/[slug]/page.js');
const local=page('app/florida-events/[slug]/page.js');
const longReason='A specific reason to go that deliberately wraps across several lines on a narrow phone: arrive early for the opening set, expect a lively crowd, and leave enough time to find the entrance with your group.';
const longHook='An evening concert at Fixture Hall with live bands and a rotating line-up.';
const longVerdict='Worth traveling for if you like being scared, can handle the crowd, and want a full evening plan whose recommendation wraps without colliding with Save or Share.';
const fixture={id:'fixture',name:'A deliberately long real fixture concert title for narrow phones',date:'2026-09-18',time:'19:00',venue:'Fixture Hall With A Long Formal Venue Name',city:'Sarasota',lat:27.3,lng:-82.5,image:'/fixture-photo.jpg',url:'https://www.ticketmaster.com/fixture',price:'$45–$70',ticketed:true,source:'Fixture provider'};
function assertShellOrder(html,label){
 const facts=html.indexOf('class="wf-event-summary"');
 const reason=html.indexOf('class="wf-event-reason"');
 const actions=html.indexOf('class="wf-event-actions"');
 const media=html.indexOf('class="wf-event-media"');
 const where=html.indexOf('class="wfw"');
 assert.ok(facts>=0 && reason>facts && media>=0 && facts>media && actions>reason && where>actions,`${label}: media -> facts -> reason -> actions -> EventWhere DOM order`);
 assert.match(html.slice(facts,reason),/<dt>When<\/dt>/,`${label}: date is present in the facts block before the reason and actions`);
 assert.doesNotMatch(html,/margin:-\d+px/,`${label}: no negative inline margin can pull actions into the answer`);
 assert.doesNotMatch(html,/What it looks like/,`${label}: no duplicate photo heading`);
 checks+=4;
}
function photoCount(html){return (html.match(/class="wf-event-photo(?: [^"]+)?"/g)||[]).length;}
let checks=0;
{
 const repeated = "Local makers fill the covered courtyard.";
 const notes = "Doors open at 7 p.m. " + repeated + " Bring a light jacket.";
 assert.deepEqual(providerEventStoryCopy({whyGo:repeated,bestFor:"Friends looking for a relaxed night",expect:"Free water at the south entrance."},notes),
   {bestFor:"Friends looking for a relaxed night",expect:"Free water at the south entrance."});
 assert.deepEqual(providerEventStoryCopy({whyGo:repeated,bestFor:repeated,expect:repeated},""),{whyGo:repeated});
 assert.deepEqual(providerEventStoryCopy({whyGo:repeated},notes),{});
 assert.deepEqual(providerEventStoryCopy(null,notes),{});
 assert.deepEqual(providerEventStoryCopy({expect:"Free parking beside the south entrance."},"Parking beside the south entrance."),
   {expect:"Free parking beside the south entrance."});
 event={...fixture,description:longReason};
 const rendered=renderToStaticMarkup(await live({params:{city:"sarasota",slug:"fixture"}}));
 assert.equal(rendered.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').split(longReason).length-1,1,"the organizer's words are printed once on the page (providerEventStoryCopy above covers the repeat)");
 assert.ok(!/What to know|worth going/.test(rendered),"an event with no written story shows no stock paragraph (owner 2026-12-29)");
 assert.match(rendered,/Organizer notes/,"provider detail retains original organizer notes");
 checks+=8;
}
// Real provider page, ticket button, JSON-LD and directory. Inject the publication
// date and two stored public identities so these checks never read a provider.
const tourSlug='forrest-frank-the-jesus-generation-world-tour';
const title='Forrest Frank: The Jesus Generation World Tour';
const stops=[
 {city:'Tampa', id:'tm_vvG1VZ_9DxOWaY', retail:'0D00657EE283D270', date:'2027-07-09', venue:'Raymond James Stadium', address:'4201 North Dale Mabry Highway', zip:'33607'},
 {city:'Miami', id:'tm_vvG1VZ_bGl7BW-', retail:'0D0065832B13AF61', date:'2027-07-11', venue:'loanDepot park', address:'501 Marlins Way', zip:'33125'},
];
for(const stop of stops){
 const [year,month,day]=stop.date.split('-');
 const city=stop.city.toLowerCase();
 const url=`https://www.ticketmaster.com/forrest-frank-the-jesus-generation-world-${city}-florida-${month}-${day}-${year}/event/${stop.retail}`;
 const params={city,slug:tourSlug+'--'+stop.id};
 event={...fixture,...stop,name:title,time:'19:00:00',url,source:'Ticketmaster',status:'offsale',price:'$123'};
 const markup=renderToStaticMarkup(await live({params}));
 const note=markup.match(/<h2>Ticket sale dates<\/h2>([\s\S]*?)<\/div>/)?.[1];
 assert.ok(note,`${city} sale notice`);
 assert.match(note,/December 2026.*Eastern/i);
 assert.match(note,/venue, promoter and radio presales.*December 10 from 10 a\.m\. to 10 p\.m\./i);
 assert.match(note,/public sale.*December 11 at 10 a\.m\./i);
 if(city==='tampa')assert.match(note,/artist and VIP package presales.*December 9 at 10 a\.m\..*December 10 at 10 p\.m\./i);
 else assert.doesNotMatch(note,/artist|VIP|December 9/i);
 assert.ok(markup.includes(`${stop.address}, ${stop.city}, FL ${stop.zip}`));
 assert.match(markup,/Phil Wickham and Chris Tomlin/);
 assert.match(markup,/Doors open at 5 p\.m\. Eastern.*7 p\.m\. Eastern/i);
 assert.doesNotMatch(markup,/\$123|InStock|tickets available now/i);
 const actions=Array.from(markup.matchAll(/href="(\/api\/ticketmaster\/go\?[^"]+)"/g));
 assert.equal(actions.length,1);
 const action=new URL(actions[0][1].replaceAll('&amp;','&'),'https://www.gowayfind.com');
 assert.equal(action.searchParams.get('url'),url);
 assert.equal(action.searchParams.get('content'),stop.id);
 const schema=JSON.parse(markup.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
 assert.equal(schema.startDate,stop.date+'T19:00:00-04:00');
 assert.equal(schema.location.address.postalCode,stop.zip);
 assert.equal(schema.location.address.streetAddress,stop.address);
 assert.ok(!schema.offers?.availability && !schema.offers?.price && !schema.offers?.lowPrice);
 const mismatches=[{status:'postponed'},{status:'sold_out'},{id:'tm_other'},{venue:'Another stadium'},
  {city:'Orlando'},{date:'2027-07-12'},{time:'18:00'},{url:url.replace(stop.retail,'OTHER')}];
 for(const incompatible of mismatches)
  assert.equal(forrestFrank.forrestFrankShow({...event,...incompatible},today),null);
 event={...event,status:'cancelled'};
 const cancelled=renderToStaticMarkup(await live({params}));
 assert.doesNotMatch(cancelled,/Ticket sale dates|href="\/api\/ticketmaster\/go/);
 assert.match(cancelled,/cancelled by the organizer/);
 checks+=18+mismatches.length;
}
event={...event,status:'scheduled'};
const hub=page('app/florida-events/page.js');
for(const date of ['2026-12-04','2026-12-05','2026-12-11','2026-12-12']){
 today=date;
 const active=date==='2026-12-05'||date==='2026-12-11';
 const markup=renderToStaticMarkup(await hub());
 for(const stop of stops){
  const href=`/events/${stop.city.toLowerCase()}/${tourSlug}--${stop.id}`;
  assert.equal(markup.split('href="'+href+'"').length-1,active?1:0);
 }
 const detail=renderToStaticMarkup(await live({params:{city:'miami',slug:tourSlug+'--'+stops[1].id}}));
 assert.equal(detail.includes('Ticket sale dates'),active);
 checks+=3;
}
today='2026-12-05';
// Read the actual server-rendered link. No requests, click IDs, provider or login.
{
 const slug='christmas-lane-plant-city-2026';
 const lane=christmasEventPageRow({event_id:slug,slug,event_name:'Christmas Lane',venue:'Florida Strawberry Festival Grounds',address:'2508 West Oak Ave, Plant City, FL 33563',city:'Plant City',state:'FL',start_date:'2026-11-27',end_date:'2026-12-24'},slug);
 const renderStay=async(row,day)=>{
  today=day;
  curated=row;
  const html=renderToStaticMarkup(await local({params:{slug:row.slug}}));
  return html.match(/<aside [^>]*data-wf-stay-nearby="1"[\s\S]*?<\/aside>/)?.[0]||'';
 };
 const verify=(html,id,start,end)=>{
  const href=html.match(/<a [^>]*href="([^"]+)"/)?.[1]?.replaceAll('&amp;','&');
  assert.ok(href?.startsWith('/hotels-nearby?'),id+' opens our hotel cards');
  const q=new URL(href,'https://www.gowayfind.com').searchParams;
  assert.equal(q.get('from'),'florida_event_stay');
  assert.ok(q.get('near'),'the hotel cards page names the town');
  assert.equal(q.has('click_id'),false);
  assert.equal(q.get('checkin'),start);
  assert.equal(q.get('checkout'),end);
  assert.equal(html.includes('with your dates filled in'),!!start);
  assert.equal(html.includes('Compare hotels and rentals near'),!start);
  assert.match(html,/We may earn a commission/);
  if(start)assert.ok(html.includes(stayNearby.stayNightLabel({checkin:start,checkout:end})));
 };
 for(const [day,start,end] of [['2026-12-07','2026-12-10','2026-12-11'],['2026-12-14','2026-12-17','2026-12-18'],['2026-12-21','2026-12-21','2026-12-22'],['2026-12-25',null,null]]){
  verify(await renderStay(lane,day),slug,start,end);
 }
 const stay={surface:'florida_event_stay',content:slug,slug,address:lane.address,...eventStaySchedule(lane,'2026-12-07')};
 const selected=renderToStaticMarkup(React.createElement(page('app/components/EventWhere.js'),{
  address:lane.address,venue:lane.venue,stay:{...stay,selectedDate:'2026-12-12'},
 }));
 verify(selected,slug,'2026-12-12','2026-12-13');
 const location=new URL('https://www.gowayfind.com/florida-events/'+slug+'?date=2026-12-13');
 const checkinAt=iso=>stayNearby.selectedEventStayLink(stay,location,siteTodayStr(new Date(iso))).dates?.checkin;
 assert.equal(checkinAt('2026-12-14T04:59:59Z'),'2026-12-13');
 assert.equal(checkinAt('2026-12-14T05:00:00Z'),'2026-12-17');
 assert.equal(checkinAt('2026-12-25T05:00:00Z'),undefined);
 assert.equal(stayNearby.selectedEventStayLink({...stay,slug:'other-event'},location,'2026-12-07'),null);
 // A visitor may follow either hotel button. Exercise the real strip with
 // the same hook result it receives on hydration, without an affiliate click.
 const top={...stay,surface:'florida_event_stay_top'};
 const strip=await loadComponent(path.resolve('app/components/StayNearbyStrip.js'),process.cwd(),{
  sourceOverrides:new Map([[path.resolve('app/components/StayNearbyBox.js'),
   'export function useEventStayChoice(input) {return input?.testLink || null}']])
 });
 const initial=stayNearby.stayNearbyLink(top).href;
 const testTop=(search,day,want)=>{
  const url=new URL(location.origin+location.pathname+search);
  const link=stayNearby.selectedEventStayLink(top,url,day);
  assert.ok(link,'the upper hotel strip accepts the same event schedule');
  assert.deepEqual(link.dates,stayNearby.selectedEventStayLink(stay,url,day).dates);
  const homes=stayNearby.vacationHomesLink({city:'Orlando',surface:'florida_event_stay_top_homes',content:slug,dates:{checkin:'2026-12-22',checkout:'2026-12-23'}});
  assert.ok(homes?.href);
  const markup=renderToStaticMarkup(React.createElement(strip.default,{
   homesHref:homes.href,
   hotelsHref:initial,stayInput:{...top,testLink:link},surface:top.surface,contentId:slug,
  }));
  const href=markup.match(/<a [^>]*href="([^"]+)"/)?.[1]?.replaceAll('&amp;','&');
  assert.equal(href,link.href);
  const q=new URL(href,location.origin).searchParams;
  assert.equal(new URL(href,location.origin).pathname,'/hotels-nearby');
  assert.equal(q.get('from'),top.surface);
  assert.ok(q.get('near'),'the upper strip keeps the named area');
  const fallback=new URL(link.partnerHref,location.origin);
  assert.equal(fallback.pathname,'/api/hotels/go');
  assert.equal(fallback.searchParams.get('surface'),top.surface);
  assert.equal(fallback.searchParams.get('content'),slug);
  assert.equal(fallback.searchParams.get('checkin'),want);
  assert.equal(fallback.searchParams.get('checkout'),q.get('checkout'));
  assert.equal(q.get('checkout'),want?new Date(Date.parse(want)+86400000).toISOString().slice(0,10):null);
  assert.equal(q.get('checkin'),want);
  assert.equal(q.has('click_id'),false);
  const second=[...markup.matchAll(/<a [^>]*href="([^"]+)"/g)][1];
  const homeUrl=new URL(second[1].replaceAll('&amp;','&'),location.origin);
  assert.equal(homeUrl.pathname,'/api/commerce/go');
  for(const key of ['content','surface','offer','provider']) {
   assert.equal(homeUrl.searchParams.get(key),new URL(homes.href,location.origin).searchParams.get(key));
  }
  assert.equal(homeUrl.searchParams.get('checkin'),want);
  assert.equal(homeUrl.searchParams.get('checkout'),q.get('checkout'));
  assert.equal(homeUrl.searchParams.has('click_id'),false);
 };
 testTop('?date=2026-12-24','2026-12-22','2026-12-24');
 testTop('?date=2026-12-16','2026-12-22','2026-12-22');
 testTop('?date=2026-12-23&date=2026-12-24','2026-12-22','2026-12-22');
 testTop('','2026-12-22','2026-12-22');
 testTop('','2026-12-25',null);
 assert.equal(stayNearby.selectedEventStayLink({...top,surface:'city_page_stay'},location,'2026-12-21'),null);
 const ordinary={slug:'parade',event_id:'parade',event_name:'Parade',venue:'Downtown',city:'Sarasota',state:'FL',start_date:'2026-12-18'};
 verify(await renderStay(ordinary,'2026-12-14'),'parade','2026-12-18','2026-12-19');
 verify(await renderStay({...ordinary,start_date:'2026-12-01',end_date:'2026-12-31',schedule_note:'Saturdays only'},'2026-12-14'),'parade','2026-12-19','2026-12-20');
 verify(await renderStay({...ordinary,start_date:'2026-12-01',end_date:'2026-12-31',schedule_note:'Select nights only'},'2026-12-14'),'parade',null,null);
 const visit=async(id,first,last,day,checkin,checkout,fields={})=>{
  const row={...ordinary,slug:id,event_id:id,start_date:first,end_date:last,...fields};
  verify(await renderStay(row,day),id,checkin,checkout);
 };
 const garden='winter-wonderland-flamingo-gardens-davie-2026';
 const note={schedule_note:'nightly; dark Nov 26, Dec 24 and Dec 25'};
 await visit(garden,'2026-11-21','2026-12-30','2026-12-14','2026-12-14','2026-12-15',note);
 await visit(garden,'2026-11-21','2026-12-30','2026-12-24','2026-12-26','2026-12-27',note);
 await visit('mckee-jungle-lights-2026','2026-11-29','2027-01-02','2026-12-31','2027-01-02','2027-01-03');
 await visit('baytowne-grinchmas-2026','2026-12-11','2026-12-18','2026-12-14','2026-12-18','2026-12-19');
 await visit('flagler-museum-holiday-evening-tours-2026','2026-12-18','2026-12-27','2026-12-19','2026-12-19','2026-12-20');
 await visit('florida-keys-latin-festival-2027','2027-03-20','2027-03-21','2026-12-14','2027-03-20','2027-03-21',{schedule_note:'Sat & Sun 11 AM–8 PM'});
 for(const id of ['the-ben-winter-wonderland-2026','winter-wonderland-at-the-ben-west-palm-beach-2026']){
  await visit(id,'2026-11-01','2027-01-03','2026-12-14','2026-12-16','2026-12-17');
  await visit(id,'2026-11-01','2027-01-03','2026-12-21','2026-12-21','2026-12-22');
 }
 await visit('a-dickens-christmas-appleton-museum-2026','2026-11-07','2027-01-10','2026-12-14','2026-12-15','2026-12-16');
 await visit('a-dickens-christmas-appleton-museum-2026','2026-11-07','2027-01-10','2026-12-25','2026-12-26','2026-12-27');
 await visit('asolo-wonderful-life-2026','2026-12-02','2027-01-03','2026-12-14','2026-12-15','2026-12-16');
 await visit('fst-deck-the-halls-2026','2026-11-28','2026-12-24','2026-12-21',null,null);
 await visit('gainesville-hippodrome-christmas-carol-2026','2026-12-05','2026-12-20','2026-12-14',null,null);
 const daily='cityplace-wpb-nightly-snowfall-2026';
 for(const [id,start,end] of [
  ['st-andrews-oaks-by-the-bay-lighting-2026','2026-11-27','2027-01-02'],
  ['pensacola-downtown-first-city-lights-2026','2026-11-05','2027-01-16'],
 ]){
  const input={...stay,slug:id,content:id,...eventStaySchedule({slug:id,start_date:start,end_date:end},'2026-12-14')};
  const link=stayNearby.selectedEventStayLink(input,new URL('https://www.gowayfind.com/florida-events/'+id+'?date=2026-12-25'),'2026-12-14');
  assert.deepEqual(link?.dates,{checkin:'2026-12-25',checkout:'2026-12-26'},'the Christmas Day lights selection survives the trip to '+id);
 }
 const chosen={...stay,slug:daily,content:daily,...eventStaySchedule({slug:daily,start_date:'2026-11-14',end_date:'2026-12-31'},'2026-12-14')};
 const dailyChoice=day=>stayNearby.selectedEventStayLink(chosen,new URL('https://www.gowayfind.com/florida-events/'+daily+'?date='+day),'2026-12-14').dates;
 assert.deepEqual(dailyChoice('2026-12-20'),{checkin:'2026-12-20',checkout:'2026-12-21'});
 assert.equal(dailyChoice('2027-01-01').checkin,'2026-12-14');
 for(const id of ['grinch-musical-kravis-center-west-palm-beach-2026','colorful-christmas-crayola-experience-orlando-2026','christmas-palace-hialeah-gardens-2026']){
  await visit(id,'2026-12-22','2026-12-27','2026-12-25','2026-12-26','2026-12-27');
 }
 await visit('orlando-phil-messiah-2026','2026-12-16','2026-12-17','2026-12-14','2026-12-16','2026-12-17');
 await visit('orlando-phil-messiah-2026','2026-12-16','2026-12-17','2026-12-17',null,null);
 await visit('cocoa-village-hot-cocoa-holidays-2026','2026-11-28','2026-12-31','2026-12-14','2026-12-18','2026-12-19');
 await visit('wekiva-island-winter-wonderland-2026','2026-11-29','2026-12-25','2026-12-22','2026-12-24','2026-12-25');
 await visit('homestead-winter-wonderland-2026','2026-11-21','2027-01-10','2026-12-14',null,null,{schedule_note:'daily style run with themed weekends'});
 await visit('parade','2026-12-01','2026-12-31','2026-12-14','2026-12-26','2026-12-27',{
  select_nights:true,visit_schedule:{weekdays:[6],closed_dates:['2026-12-19']},
 });
 const nye={start_time:'19:00',end_time:'01:00'};
 await visit('nye','2026-12-31','2027-01-01','2026-12-31','2026-12-31','2027-01-01',nye);
 await visit('nye','2026-12-31','2027-01-01','2027-01-01',null,null,nye);
 verify(await renderStay({...lane,season_undated:true},'2026-12-14'),slug,null,null);
 assert.equal(await renderStay({...lane,venue_pending:true},'2026-12-14'),'');
 console.log('event stay: verified selected and next open nights, Eastern midnight, no-date fallback, pending venue and ordinary event controls');
 today='2026-12-05';curated=undefined;
}
// EventWhere's admission and displayed-score order are real, not a null leaf.
// The provider/map leaves record the ONE array sent to both card and pin views.
const where=page('app/components/EventWhere.js');
const nearbyFixture=[
 {id:'lower',name:'Lower score',href:'/p/lower',lat:27.31,lng:-82.51,distMi:1,wfScore:80},
 {id:'invalid',name:'No exact point',href:'/p/invalid',lat:null,lng:-82.51,distMi:1,wfScore:100},
 {id:'higher',name:'Higher score',href:'/p/higher',lat:27.32,lng:-82.52,distMi:2,wfScore:98},
 {id:'no-route',name:'No detail route',lat:27.33,lng:-82.53,distMi:1,wfScore:99},
];
const whereProps={venue:'Fixture Hall',address:'123 Test St',lat:27.3,lng:-82.5,picks:nearbyFixture};
renderToStaticMarkup(React.createElement(where,whereProps));
assert.deepEqual(mapPicks.map(p=>p.id),['higher','lower'],'EventWhere admits valid rows in displayed-score order');
assert.equal(nearbyPicks,mapPicks,'map pins and nearby cards receive the same ordered array');
assert.deepEqual(nearbyFixture.map(p=>p.id),['lower','invalid','higher','no-route'],'recommendation rendering does not mutate provider selection');
mapPicks=nearbyPicks=undefined;
const noPoint=renderToStaticMarkup(React.createElement(where,{...whereProps,lat:null}));
assert.equal(mapPicks,undefined,'missing venue coordinates cannot claim map pins');
assert.equal(nearbyPicks,undefined,'missing venue coordinates cannot claim nearby cards');
assert.doesNotMatch(noPoint,/id="event-nearby"|aria-label="Map key"/,'unlocated venue has no map or nearby shell');
checks+=6;
for(const cancelled of [false,true])for(const hasPhoto of [false,true]){
 event={...fixture,status:cancelled?'cancelled':'scheduled',image:hasPhoto?fixture.image:null};
 const html=renderToStaticMarkup(await live({params:{city:'sarasota',slug:'fixture'}}));
 assert.match(html,/class="wf-event-experience"/);assert.match(html,/class="wf-event-booking"/);
 assert.match(html,/deliberately long real fixture/);assert.match(html,/\$45/);assert.match(html,/123 Test St/);
 assert.equal(html.includes('data-commerce-owner="TicketButton"'),!cancelled);
 assert.equal(html.includes('src="/fixture-photo.jpg"'),hasPhoto);
 assert.equal(photoCount(html),1);assert.equal(/class="wf-event-photo wf-event-photo-fallback"/.test(html),!hasPhoto);
 assert.match(html,/♡ Save event/);assert.match(html,/Share this event/);assert.ok(!/worth going|A specific reason to go/.test(html),'no stock story on a provider event');
 assert.ok(!html.includes('$59'));checks+=8;
 checks+=5;assertShellOrder(html,`live ${cancelled?'cancelled':'scheduled'} ${hasPhoto?'photo':'fallback'}`);
}
for(const free of [false,true])for(const hasPhoto of [false,true]){
 curated={event_id:'fixture',event_name:'Fixture local event with a deliberately long title',year:2026,city:'Sarasota',state:'FL',venue:'Fixture Hall',is_free:free,price_band:'$25',visit_restrictions:['Timed entry required'],lat:27.3,lng:-82.5,card_hook:longHook,editorial_summary:longHook,why_go:longReason,wayfind_verdict:longVerdict,hero_image:hasPhoto?'/row-photo.jpg':null,image_alt:'Venue exterior'};
 photographs=hasPhoto?{hero:{src:'/owned-photo.jpg',alt:'Owned event photo',w:1200,h:630},photos:[{src:'/owned-photo.jpg',alt:'Duplicate hero',w:1200,h:630},{src:'/portrait-one.jpg',alt:'Portrait one',w:853,h:1280},{src:'/portrait-two.jpg',alt:'Portrait two',w:853,h:1280}],credit:'Fixture photographer'}:null;
 const html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
 assert.match(html,/class="wf-event-booking"/);assert.match(html,/Fixture local event/);assert.match(html,/123 Test St/);
 assert.equal(html.includes('/api/commerce/go?offer=test'),!free);
 assert.equal(html.includes('src="/owned-photo.jpg"'),hasPhoto);
 assert.equal((html.match(/src="\/owned-photo.jpg"/g)||[]).length,hasPhoto?1:0);
 assert.equal(photoCount(html),hasPhoto?3:1);
 assert.equal(html.includes('/row-photo.jpg'),false);
 assert.ok(!html.includes('$59'));checks+=6;
 assert.match(html,/Worth traveling for/);assert.match(html,/A specific reason to go/);
 assert.equal((html.match(/An evening concert at Fixture Hall/g)||[]).length,1,'the real event page renders an identical hook and summary only once');checks++;
 assert.match(html,/>Save</);assert.match(html,/>Share</);
 assert.match(html,/Timed entry required/,'the real visit-facts helper preserves the provider entry restriction');
 checks+=8;assertShellOrder(html,`curated ${free?'free':'paid'} ${hasPhoto?'owned':'fallback'}`);
 if(reviewDir && !free && hasPhoto){
  fs.mkdirSync(reviewDir,{recursive:true});
  const document='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Event layout fixture</title></head><body style="margin:0;background:#080b10">'+html.replaceAll('/owned-photo.jpg','/brand/orlando-roller-coaster-portrait.jpg').replaceAll(/src="\/api\/photo[^"]*"/g,'src="/fixture-intentionally-missing.jpg"')+'</body></html>';
  fs.writeFileSync(path.join(reviewDir,'event-fixture.html'),document);
  fs.writeFileSync(path.join(reviewDir,'event-mobile-review.html'),'<!doctype html><html><head><title>Mobile layout review</title></head><body style="margin:0;background:#1b2330;color:white;font-family:Arial"><p>Layout verification fixture. Fictional event; map and booking integrations are stubbed.</p>'+[320,390,430].map(w=>'<iframe title="'+w+'px mobile layout" src="event-fixture.html" style="display:inline-block;vertical-align:top;width:'+w+'px;height:860px;border:1px solid #536070;margin:5px"></iframe>').join('')+'</body></html>');
 }
}

// The row-photo rung and the no-photo rung are distinct from the owned-photo cases above.
curated={...curated,is_free:true,hero_image:'/row-only.jpg',image_alt:'A venue-only row photograph'};photographs=null;
let html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
assert.equal(photoCount(html),1);assert.match(html,/src="\/row-only.jpg"/);assert.doesNotMatch(html,/class="wf-event-photo wf-event-photo-fallback"/);checks+=3;
curated={...curated,hero_image:null};
html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
assert.equal(photoCount(html),1);assert.match(html,/class="wf-event-photo wf-event-photo-fallback"/);assert.match(html,/role="img"/);checks+=3;

// THE VENUE-PHOTO RUNG (owner, 2026-10-01, Ananda Farm): the Fall rail card
// showed the venue's own photo (/api/photo?place=<its place_id>) and the page
// it opened showed initials. A row with no hero_image but an exact place_id
// must render the card's exact URL, not the monogram.
const ANANDA='ChIJScJ5bQAZw4gRjNIj9iS5bus';
const cardUrl='/api/photo?place='+ANANDA+'&g=2&w=1200';
curated={...curated,event_id:'ananda-farm-fall-festival-2026',place_id:ANANDA,hero_image:null};
html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
assert.ok(html.includes('src="'+cardUrl.replaceAll('&','&amp;')+'"'),'venue-photo rung: page renders the same /api/photo?place= URL the rail card shows');
assert.doesNotMatch(html,/class="wf-event-photo wf-event-photo-fallback"/,'venue-photo rung: no initials panel when the venue has an exact place_id');
assert.equal(photoCount(html),1);checks+=3;
// The registry rung: a database row lagging its place_id still gets the
// registry's identity, exactly like the rail (mergeFallDiscoveryRows).
const reg=FALL_DISCOVERIES_2026.find(r=>r.place_id&&!r.hero_image&&!FALL_EVENT_IMAGE_HOLDS.has(r.event_id));
assert.ok(reg,'registry fixture: at least one place_id-only discovery row exists (positive control)');
curated={...curated,event_id:reg.event_id,place_id:null,hero_image:null};
html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
assert.ok(html.includes('/api/photo?place='+encodeURIComponent(reg.place_id)),'registry rung: '+reg.event_id+' renders its registry venue photo');checks+=2;
// Holds stay held: an image hold must not leak back in through this rung.
const held=[...FALL_EVENT_IMAGE_HOLDS][0];
curated={...curated,event_id:held,place_id:ANANDA,hero_image:null};
html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
assert.match(html,/class="wf-event-photo wf-event-photo-fallback"/,'image hold '+held+' still renders the initials panel');
assert.doesNotMatch(html,/\/api\/photo\?place=/,'image hold '+held+' never wears a venue photo');checks+=2;
// A stored hero still wins over the venue photo (no regression to the row rung).
curated={...curated,event_id:'ananda-farm-fall-festival-2026',place_id:ANANDA,hero_image:'/row-only.jpg'};
html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
assert.match(html,/src="\/row-only.jpg"/);assert.doesNotMatch(html,/\/api\/photo\?place=/);checks+=2;
curated={...curated,event_id:'fixture',place_id:null,hero_image:null};
console.log(`test-event-experience: OK — ${checks} assertions across real page renders; live/cancelled, paid/free, owned/row/venue/held/missing photos. Provider/map internals remain covered separately.`);

// Render the real event/facade chain: the cover must already be visible before
// any image load event (including a cached image that precedes hydration).
social=[{platform:'instagram',creator:'fixturecreator',url:'https://www.instagram.com/reel/De-lBfCIBGZ/'}];
curated={...curated,is_free:false,hero_image:'/venue-cover.jpg'};
for(const owned of [true,false]) {
 photographs=owned?{hero:{src:'/event-cover.jpg',alt:'Event cover',w:1200,h:630},photos:[]}:null;
 const html=renderToStaticMarkup(await local({params:{slug:'fixture'}}));
 assert.match(html,/THE @fixturecreator EDIT/);
 assert.match(html,/Swipe to see every creator post/);
 assert.match(html,/aria-label="Previous creator posts about Fixture local event/);
 assert.match(html,/role="region" aria-label="creator posts about Fixture local event/);
 assert.doesNotMatch(html,/THE CINDY SELECTS EDIT|Cindy Selects · Video guide/);
 assert.match(html,/font-family:Georgia,serif/);
 assert.match(html,/aspect-ratio:3 \/ 4/);
 assert.match(html,/Event cover shown/);
 assert.match(html,owned?/src="\/event-cover.jpg"/:/src="\/venue-cover.jpg"/);
 assert.doesNotMatch(html,/opacity:0/);
 assert.doesNotMatch(html,/<iframe/);
 assert.match(html,/0 0 22px rgba\(249,115,22,.30\)/);
}
console.log('event creator style: 24 assertions across owned and venue header covers; shared Cindy rail, visible poster before hydration, real creator credit, click-to-load, glow');
