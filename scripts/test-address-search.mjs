import { looksLikeChatQuestion, namesASuggestion } from '../lib/askChat.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { GREENVILLE_CENTER, GREENVILLE_HREF, isGreenvilleArea, isGreenvilleCenter } from '../lib/greenvilleEntry.js';
import { knownCityGeocode } from '../lib/knownCityGeocode.js';
import { localCitySuggestions, createSearchAttempt } from '../lib/searchExperience.js';
import { localityFromFormattedAddress, centerAgreesWithLabel } from '../lib/locationHonesty.js';
import { themeParkIntent } from '../lib/themeParks.js';
import { attachOfficialScoreReceipt } from '../lib/lawfulOrder.js';
import { readableScoreReceipt } from '../lib/scoreExplanation.js';
import { resolveSearchIntent } from '../lib/searchIntent.js';
import { cardComplete, searchEditorialCard } from '../lib/score.js';

// Run the actual UI handlers. React setters, the network and sheet rendering
// are the only boundaries mocked here; no copied search algorithm.
const source = readFileSync(process.argv[2] || new URL('../app/home.js', import.meta.url), 'utf8');
const ast = ts.createSourceFile('home.jsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
const functions = new Map();
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node.getText(ast));
  ts.forEachChild(node, visit);
}
visit(ast);
const row = (extra = {}) => ({ id: 'known-cafe', displayName: {text:'Known Cafe'}, formattedAddress:'123 Main St, Orlando, FL 32801, USA', location:{latitude:28.54,longitude:-81.38}, exactMatch:true, ...extra });
function harness(query, response = {status:'ok',places:[row()]}) {
  const state = { query, greenvilleEntry:0, suggestions: [], searchFeedback:'', calls:[], events:[], detail:{id:'old'}, hookDetail:{id:'old'} };
  const target = {
    setTimeout, clearTimeout,
    startTransition: fn => fn(), // INP 2026-10-27: React's startTransition runs its callback synchronously; the harness has no scheduler
    query, center:{lat:28.54,lng:-81.38}, deviceLoc:{lat:25.76,lng:-80.19}, locName:'Orlando, FL', screen:'suggested',
    suggestions:[], manualRef:{current:true}, debounceRef:{current:null}, suggestionRequestRef:{current:0}, searchRetryOptionsRef:{current:null},
    searchInputRef:{current:{focus(){state.inputFocused=true;}}}, mainSearchAbortRef:{current:null}, mainSearchAttemptRef:{current:null}, detailOpenRequestRef:{current:0},
    GREENVILLE_CENTER, GREENVILLE_HREF, isGreenvilleArea, isGreenvilleCenter,
    localCitySuggestions, createSearchAttempt, themeParkIntent, localityFromFormattedAddress, centerAgreesWithLabel, attachOfficialScoreReceipt,
    geocodeCity: async q => knownCityGeocode(q), feelingToMoment:()=>null,
    resolveSearchIntent, cardComplete, searchEditorialCard,
    // 2026-12-31: a typed question goes to the chat; the harness records it instead of opening the window.
    greenvilleHome:false, looksLikeChatQuestion, namesASuggestion, askFromSearch(){state.asked=target.query;},
    EXPERIENCES:{ pizza:{label:'Pizza',keyword:'pizza'}, coffee:{label:'Coffee',keyword:'coffee shop'}, citytrap:{label:'Best of Sarasota',keyword:'Sarasota highlights'} },
    C:{accent:'#ff7a12'},
    logEvent:(name,place,extra)=>state.events.push({name,place,...extra}),
    normalizeSearchPlace:p=> p?.id && Number.isFinite(p.location?.latitude) && Number.isFinite(p.location?.longitude) ? ({id:p.id,name:p.displayName.text,address:p.formattedAddress||'',lat:p.location.latitude,lng:p.location.longitude}) : null,
    openDetail:(p,context)=>{state.detail=p;state.detailContext=context;},
    openExperience:key=>state.experience=key, openMoment:feel=>state.moment=feel, openCurated:key=>state.curated=key,
    pickCat:key=>state.category=key, openSurprise:()=>state.surprise=true,
    fetch:async(url,init)=>{state.calls.push({url,init});return {ok:true,json:async()=>response};},
    window:{
      scrollTo(){},
      location:{href:"https://www.gowayfind.com/",assign(url){state.destination=url;}},
      history:{state:{},replaceState(_state,_title,to){target.window.location.href=String(to);}},
    },
  };
  const ctx = new Proxy(target, {
    has:(obj,key)=>key in obj || typeof key === 'string' && /^set[A-Z]/.test(key),
    get:(obj,key)=> {
      if (key in obj) return obj[key];
      if (typeof key === 'string' && /^set[A-Z]/.test(key)) return value=> {
        const prop=key[3].toLowerCase()+key.slice(4);
        state[prop]=typeof value==='function'?value(state[prop]):value;
        if (['query','center','locName','screen'].includes(prop)) obj[prop]=state[prop];
      };
    },
  });
  for (const name of ['cancelMainSearch','clearCatalogSearchUrl','clearSearch','onQueryChange','mainSearchJson','isSafeSearchHref','ownedSearch','searchFailureMessage','fetchSuggestions','closeSearchLayers','openGreenvilleMarket','goToSearchCity','openSearchPlace','pickSuggestion','submitSearch']) {
    assert(functions.has(name), `${name} exists`);
    target[name]=new Function('ctx', `with(ctx) { return (${functions.get(name)}); }`)(ctx);
  }
  return {ctx,state};
}
{
  const go = async (query, extra = {}) => { const { ctx, state } = harness(query); Object.assign(ctx, extra.ctx || {}); if (extra.suggestions) { state.suggestions = extra.suggestions; } await ctx.submitSearch(extra.arg); return state; };
  const asked = await go('where should we eat tonight?');
  assert.equal(asked.asked, 'where should we eat tonight?', 'Enter hands a question to the chat as typed');
  assert.equal(asked.calls.length + asked.events.length, 0, 'and runs no search');
  for (const q of ['Build A Bear Workshop Orlando', '123 Main St, Orlando, FL', 'Orlando', 'Known Cafe']) assert.equal((await go(q)).asked, undefined, 'still a search: ' + q);
  assert.equal((await go('ignored', { arg: 'where should we eat tonight?' })).asked, undefined, 'a caller with its own words always searches');
}
const outcomes=s=>s.events.filter(e=>e.name==='search_outcome');
function oneOutcome(state, expected) {
  assert.equal(outcomes(state).length,1,'one terminal outcome per submitted attempt');
  if(expected) assert.equal(outcomes(state)[0].outcome,expected);
  const searches=state.events.filter(e=>e.name==='search');
  assert.equal(searches.length,1);
  assert.equal(searches[0].search_id,outcomes(state)[0].search_id);
}
// A destination search must work even when the user has manually selected a Florida city.
async function checkGreenvilleFromParrish(query, action) {
 const {ctx,state}=harness(query, {status:'empty',places:[]});
 ctx.locName='Parrish, FL';
 ctx.center=knownCityGeocode(ctx.locName);
 assert.ok(ctx.center?.lat && ctx.center?.lng, 'Parrish control has a real center');
 if (action==='suggestion') {
   await ctx.fetchSuggestions(ctx.query);
   assert.equal(state.suggestions[0]?.text,'Greenville, SC');
   ctx.pickSuggestion(state.suggestions[0]);
 } else if (action==='arrow') await ctx.submitSearch({type:'click'});
 else await ctx.submitSearch();
 assert.equal(state.destination,undefined, query + ' stays on home via ' + action);
 assert.equal(ctx.locName,'Greenville, SC');
 assert.deepEqual(ctx.center,{name:'Greenville, SC',...GREENVILLE_CENTER});
 assert.equal(state.browseCat,null);
 assert.equal(state.greenvilleEntry,1);
 assert.equal(state.calls.length,0,'no nearby venue lookup for an exact destination');
 assert.equal(state.searchFeedback,'');
 oneOutcome(state,'city_changed');
}
for (const query of ['Greenville sc', 'Greenville.SC', 'greenvile', 'greenvilel', 'greenv ile', 'Greenvilel, S.C., U.S.A.']) {
 for (const action of ['arrow', 'enter', 'suggestion']) await checkGreenvilleFromParrish(query, action);
}
for (const query of ['Greenville, FL', 'greenvilel FL', 'Greenvile, NC', 'greenvilel zoo', 'Greenville Avenue']) {
 assert.equal(isGreenvilleArea(query), false, query);
 assert.deepEqual(localCitySuggestions(query), [], query);
}
{
 const {ctx,state}=harness('Known Cafe'); await ctx.submitSearch();
 assert.equal(state.detail.id,'known-cafe'); assert.equal(state.query,'');
 assert.equal(state.calls.length,1); assert.match(state.calls[0].url,/^\/api\/search\?/);
 assert(state.calls[0].init.signal,'request has cancellation/deadline');
 assert.equal(new URL(state.calls[0].url,'https://local').searchParams.get('lat'),'28.54','manual city wins over GPS');
 oneOutcome(state,'place_opened'); assert.equal(state.searchBusy,false);
}
{
 const card = { kind:"event",id:"event:family-fixture",name:"Family fixture",href:"/florida-events/family-fixture",experienceProfile:{kind:"event",facets:["family"]} };
 const {ctx,state}=harness('Family activities',{status:"ok",places:[],cards:[card],city:"Tampa",source:"owned-experience-catalog"});
 const discoveryUrl="https://www.gowayfind.com/?q=Family+activities&near=Tampa&facet=family&lang=en#content";
 ctx.window.location.href=discoveryUrl;
 await ctx.submitSearch("Family activities",{near:"Tampa",catalog:{facets:["family"]}});
 const params=new URL(state.calls[0].url,"https://www.gowayfind.com").searchParams;
 assert.equal(params.get("facet"),"family");
 assert.equal(params.get("near"),"Tampa");
 assert.equal(state.searchFeed[0].id,card.id);
 assert.equal(ctx.window.location.href,discoveryUrl);
 await ctx.submitSearch("Orlando");
 assert.equal(ctx.window.location.href,"https://www.gowayfind.com/?lang=en#content");
}
{
 const {ctx,state}=harness('123 Main St, Orlando, FL'); await ctx.submitSearch();
 assert.equal(state.detail.id,'known-cafe');
 assert(!JSON.stringify(state.events).includes('123 Main'),'street query never reaches analytics');
 oneOutcome(state,'place_opened');
}
for(const places of [[row({exactMatch:false})],[row(),row({id:'second'})]]) {
 const {ctx,state}=harness('Known Cafe',{status:'ok',places}); await ctx.submitSearch();
 assert.equal(state.detail.id,'old','partial or ambiguous match never autoopens');
 assert.equal(state.suggestions.length,places.length);
 oneOutcome(state);
 const searchId=outcomes(state)[0].search_id;
 ctx.pickSuggestion(state.suggestions[0]);
 assert.equal(state.detail.id,'known-cafe'); assert.equal(state.detail._searchId,searchId);
 assert.equal(outcomes(state).length,1,'choosing a submitted result does not doublecount terminal outcome');
}
{
 const native = row({id:'wfadd_siesta_key_area',displayName:{text:'Siesta Key'},location:{latitude:27.274813,longitude:-82.549327}});
 const response = {status:'ok',places:[native],results:[{kind:'event',title:'Island festival',href:'/florida-events/island'}],cards:[{kind:'event',id:'festival',name:'Island festival',href:'/florida-events/island'}]};
 const {ctx,state}=harness('Siesta Key',response);
 await ctx.submitSearch('Siesta Key',{placeIntent:true,near:'Sarasota, FL'});
 assert.equal(state.detail.id,native.id,'explicit place scope opens the sole exact area even with an unrelated event');
 oneOutcome(state,'place_opened');
 const ordinary=harness('Siesta Key',response); await ordinary.ctx.submitSearch();
 assert.equal(ordinary.state.calls.length,0,'ordinary city search still recenters without a venue read');
 oneOutcome(ordinary.state,'city_changed');
 const missing=harness('Siesta Key',{status:'empty',places:[]});
 await missing.ctx.submitSearch('Siesta Key',{placeIntent:true,near:'Sarasota, FL'});
 oneOutcome(missing.state,'city_changed');
 const other = row({id:'terminal-cafe', exactMatch:false});
 const ambiguous=harness('Tampa International Airport',{...response,places:[row({id:'airport'}),other]});
 await ambiguous.ctx.submitSearch('Tampa International Airport',{placeIntent:true,near:'Tampa, FL'});
 assert.equal(ambiguous.state.detail.id,'old','multiple venue candidates are never auto-opened');
 assert.equal(ambiguous.state.suggestions[0].placeId,'airport','exact venue remains available above unrelated ranked content');
 oneOutcome(ambiguous.state,'choices_shown');
}
for(const query of ['Orlando','Sarasota','Sarasota, Florida']) {
 const {ctx,state}=harness(query); await ctx.submitSearch();
 assert.equal(state.calls.length,0,'known city never needs a provider');
 assert.match(state.cityTransition.text,/Now exploring/);
 assert.equal(state.detail,null); assert.equal(state.hookDetail,null);
 assert.equal(state.experience,undefined,'city wins over experience keyword containing city');
 oneOutcome(state,'city_changed');
}
{
 const {ctx,state}=harness('stale text'); await ctx.submitSearch('Orlando');
 assert.equal(state.events.find(e=>e.name==='search').q,'Orlando','programmatic override is the logged query');
}
for(const response of [{status:'empty',places:[]},{status:'unavailable',places:[],reason:'source_unavailable'},null,{status:'ok',places:[{}]}]) {
 const {ctx,state}=harness('Missing Cafe',response); await ctx.submitSearch();
 assert.match(state.searchFeedback,/Not on our curated list|Search hit a snag/i);
 assert.equal(state.searchMissing,response?.status==='empty');
 assert.equal(state.query,'Missing Cafe'); assert.equal(state.searchRecovery,true); assert.equal(state.searchBusy,false);
 oneOutcome(state);
}
{
 const {ctx,state}=harness('Missing Cafe'); ctx.fetch=async()=>({ok:false,status:503}); await ctx.submitSearch();
 assert.match(state.searchFeedback,/Search hit a snag/i); oneOutcome(state,'unavailable');
}
{
 const {ctx,state}=harness(''); await ctx.submitSearch();
 assert.equal(state.calls.length,0); assert(state.searchFeedback); assert.equal(state.surprise,undefined);
}
{
 const {ctx,state}=harness('old cafe'); let finish;
 ctx.fetch=()=>new Promise(resolve=>finish=resolve);
 const pending=ctx.submitSearch();
 for(let i=0;i<30&&!finish;i++)await Promise.resolve();
 assert(finish,'old request started');
 ctx.onQueryChange('Orlando');
 clearTimeout(ctx.debounceRef.current); ctx.debounceRef.current=null;
 await ctx.submitSearch();
 finish({ok:true,json:async()=>({status:'ok',places:[row()]})}); await pending;
 assert.equal(state.detail,null,'old place cannot replace a newer city');
 assert.match(state.locName,/Orlando/); assert.equal(state.searchBusy,false);
 assert.equal(outcomes(state).length,2); assert.equal(outcomes(state)[0].outcome,'superseded'); assert.equal(outcomes(state)[1].outcome,'city_changed');
}
{
 const {ctx,state}=harness('Orl'); ctx.pickSuggestion(localCitySuggestions('Orl')[0]);
 assert.match(state.locName,/Orlando/); oneOutcome(state,'city_changed');
}
for (const [query,kind,value] of [['Coffee shop','experience','coffee'],['Pizza','experience','pizza'],['Hotel','category','hotels'],['Restaurante','category','food']]) {
 const {ctx,state}=harness(query); await ctx.submitSearch();
 assert.equal(state[kind],value); assert.equal(state.calls.length,0);
 oneOutcome(state,kind==='category'?'category_opened':'exploration_opened');
 assert.equal(outcomes(state)[0].count,undefined,'opening discovery is not proof of loaded results');
}
{
 const {ctx,state}=harness('Orlando, California',{status:'unavailable',reason:'unsupported_location',places:[]});
 await ctx.submitSearch(); assert.equal(state.cityTransition,null); assert.equal(state.detail.id,'old');
 assert.match(state.searchFeedback,/not in that city yet/i); oneOutcome(state,'unavailable');
}
{
 const {ctx,state}=harness('Timed out Cafe'); let timeout;
 ctx.setTimeout=(fn,ms)=>{assert.equal(ms,10000);timeout=fn;return 1;}; ctx.clearTimeout=()=>{};
 ctx.fetch=(_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('timeout'))));
 const pending=ctx.submitSearch(); for(let i=0;i<30&&!timeout;i++)await Promise.resolve();
 assert(timeout,'deadline is armed'); timeout(); await pending;
 assert.equal(state.searchBusy,false); assert.equal(state.query,'Timed out Cafe');
 assert.match(state.searchFeedback,/Search hit a snag/i); oneOutcome(state,'unavailable');
}
{
 const {ctx,state}=harness('Known Cafe'); await ctx.submitSearch('Known Cafe',{placeIntent:true,near:'Savannah, GA'}); // Key West became a covered market 2026-11-18
 assert.equal(state.calls.length,0,'an unsupported explicit guide region never searches the visitor city');
 assert.equal(state.detail.id,'old'); oneOutcome(state,'unavailable');
 assert.equal(outcomes(state)[0].reason,'unsupported_location');
}
{
 const {ctx,state}=harness('EPCOT',{status:'empty',reason:'not_in_library',places:[]});
 ctx.fetch=async(url,init)=>{state.calls.push({url,init});return url.startsWith('/api/theme-parks')?{ok:false,status:503}:{ok:true,json:async()=>({status:'empty',reason:'not_in_library',places:[]})};};
 await ctx.submitSearch(); oneOutcome(state,'unavailable');
 assert.equal(outcomes(state)[0].reason,'source_unavailable','park outage is not mislabeled a missing catalog entry');
}
{
 const {ctx,state}=harness('Known Cafe'); await ctx.submitSearch();
 assert.equal(state.detail._ownedSearchOnly,true,'owned search identity cannot trigger paid detail/insight enrichment');
 Object.assign(ctx,{
   sessionStorage:{setItem(){}}, experienceBadges(){}, scrollRef:{current:null},
   fetchMemberSignals:()=>Promise.resolve(null), supabase:null, recordSignal(){}, OFFERS:{},recentRef:{current:[]},
   videoCache:{current:{}},insightFullCache:{current:{}},insightCache:{current:{}},detailCache:{current:{}},
   getCachedInsight:()=>null, HINTS:{}, loadInsight(){},
   fetchPlaceDetail:()=>{throw new Error('owned search must not buy details');},
 });
 const realDetail=new Function('ctx',`with(ctx){return (${functions.get('openDetail')});}`)(ctx);
 await realDetail(state.detail,'search');
 assert.equal(state.detailExtra._resolved,true,'uncached details settle to honest unavailable state');
 assert.equal(readableScoreReceipt(state.detail),null,'an unscored search result invents no score receipt');
 const scoredPlace={...state.detail,wfScore:90,creator_video:true,distMi:4};
 await realDetail(scoredPlace,'search');
 const receipt=readableScoreReceipt(state.detail);
 assert(receipt,'the real imported official scorer reaches the owned-search detail');
 assert.equal(state.detail.governed_score,92,'creator evidence uses the official score calculation');
 assert.equal(receipt.score,state.detail.governed_score,'detail receipt explains the displayed number');
 assert.equal(scoredPlace.score_explanation,undefined,'detail decoration leaves the source search result untouched');
 const mismatchedPlace={...scoredPlace,governed_score:99};
 await realDetail(mismatchedPlace,'search');
 assert.equal(state.detail.governed_score,99,'a stamped result keeps its authoritative number');
 assert.equal(readableScoreReceipt(state.detail),null,'a mismatched calculation never invents an explanation');
 assert.equal(state.calls.length,1,'official score receipts add no provider request to free search');
 for(const name of ['loadInsight','loadFullInsight']) {
   const actual=new Function('ctx',`with(ctx){return (${functions.get(name)});}`)(ctx);
   const before=state.calls.length; await actual(state.detail,state.detailExtra);
   assert.equal(state.calls.length,before,name+' uses only already-owned insight for this search');
 }
}
for (const [query,outcome] of [['EPCOT','place_opened'],['Disney parks','results_shown']]) {
 const park={id:'verified-park',name:'EPCOT',lat:28.3747,lng:-81.5494};
 const {ctx,state}=harness(query,{items:[park]}); await ctx.submitSearch();
 assert.equal(state.calls.length,1); assert.match(state.calls[0].url,/^\/api\/theme-parks\?/);
 oneOutcome(state,outcome);
 assert.equal(outcomes(state)[0].result_source,'owned-theme-parks');
 if(outcome==='place_opened') assert.equal(state.detail.id,park.id);
 else assert.equal(state.hookDetail.places[0].id,park.id);
}
assert(source.includes('aria-busy={searchBusy}'),'search announces loading');
assert(source.includes('prefers-reduced-motion') || readFileSync(new URL('../app/components/css.js',import.meta.url),'utf8').includes('prefers-reduced-motion'),'motion respects preference');
assert(readFileSync(new URL('../middleware.js',import.meta.url),'utf8').includes('"/api/search"'),'free database route keeps full origin guard');
console.log('test-address-search: OK — real handlers: exact/ambiguous/address/city/override/empty/unavailable/stale, outcome linkage and privacy');

{
 const {ctx,state}=harness('Missing Cafe',{status:'empty',places:[]}); await ctx.submitSearch();
 assert.equal(state.searchMissing,true); ctx.clearSearch();
 assert.equal(state.query,''); assert.equal(state.searchFeedback,''); assert.equal(state.searchRecovery,false);
 assert.equal(state.searchMissing,false); assert.equal(state.suggestions.length,0); assert.equal(state.sugIdx,-1);
 assert.equal(state.searchBusy,false); assert.equal(state.inputFocused,true);
}
{
 const {ctx,state}=harness('Slow Cafe'); let finish;
 ctx.fetch=()=>new Promise(resolve=>finish=resolve);
 const pending=ctx.submitSearch();
 for(let i=0;i<30&&!finish;i++)await Promise.resolve();
 assert(finish,"request began before clear"); ctx.clearSearch();
 finish({ok:true,json:async()=>({status:'ok',places:[row()]})}); await pending;
 assert.equal(state.query,''); assert.equal(state.detail.id,'old','clearing suppresses a late result');
 assert.equal(state.suggestions.length,0); assert.equal(state.searchFeedback,'');
}
// Map screen city + category natural search routing (Owner 2026-11-23).
for (const [q, cityRx, expectedCat, expectedSub] of [
  ['food parrish', /Parrish/i, 'food', 'all'],
  ['breakfast in parrish', /Parrish/i, 'food', 'breakfast'],
  ['coffee near tampa', /Tampa/i, 'food', 'cafes'],
  ['parks in sarasota', /Sarasota/i, 'attractions', 'outdoors'],
  ['best ice cream around st pete', /St\.?\s*Pete/i, 'food', 'dessert'],
]) {
  const { ctx, state } = harness(q);
  ctx.screen = 'map';
  ctx.categoryChosenRef = { current: false };
  await ctx.submitSearch(q, { keepMapScreen: true });
  assert.equal(state.calls.length, 0, `${q} on /map resolves locally without hitting /api/search`);
  assert.equal(state.screen, 'map', `${q} stays on /map`);
  assert.match(state.locName, cityRx, `${q} moves map center to ${cityRx}`);
  assert.equal(state.cat, expectedCat, `${q} selects category ${expectedCat}`);
  assert.equal(state.sub, expectedSub, `${q} selects subfilter ${expectedSub}`);
  assert.equal(ctx.manualRef.current, true, `${q} preserves manualRef.current = true`);
  assert.ok(state.mapCatRev >= 1, `${q} bumps mapCatRev to clear allCategories`);
  oneOutcome(state, 'city_changed');
}
{
  // Venue names starting with a category word ("Food + Beer") must NOT be hijacked into a city search.
  const { ctx, state } = harness('Food + Beer');
  ctx.screen = 'map';
  await ctx.submitSearch('Food + Beer', { keepMapScreen: true });
  assert.equal(state.calls.length, 1, 'Food + Beer falls through to /api/search rather than hijacking as city+category');
}

// The lazy Greenville typeahead must not replace a newer Florida city.
{
 const {ctx,state}=harness('Bisc');
 let release;
 const old=ctx.fetchSuggestions('Bisc',()=>new Promise(resolve=>release=resolve));
 await ctx.fetchSuggestions('Tampa, FL');
 release([{kind:'guide',text:'Biscuit Head',href:'/greenville-sc#food-biscuit-head'}]);
 await old;
 assert.equal(state.suggestions[0]?.text,'Tampa, FL');
 assert.equal(state.calls.length,0);
}
