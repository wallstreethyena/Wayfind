import assert from 'node:assert/strict';
import { loadPlannerCatalogCards } from '../lib/trendSources/plannerCatalogCards.mjs';
const now = Date.parse('2026-12-17T22:00:00Z');
const request = {area:'sarasota', date:'2026-12-19', startMinute:1080, endMinute:1140, budget:80};
const base = {event_id:12,city:'Sarasota',event_name:'UTC lights',slug:'utc-lights',venue:'UTC', start_date:request.date,
  start_time:'18:30:00',end_time:'19:00:00',timezone:'America/New_York', event_status:'scheduled',
  ticket_status:'free',is_free:true,admission_offer:'free_admission',source_tier:1,verification_confidence:'high',
  last_verified_at:new Date(now-30000).toISOString(),official_event_url:'https://test.example/utc', fixtureVerified:true};
const alt = {...base,event_id:13,event_name:'Holiday music',slug:'holiday-music',start_time:'19:00:00',end_time:'20:00:00'};
const clue = {topic:'holiday_lights',scope:'florida_context',source:'google_trending_rss',timestamp:now-10000,expires:now+10000};
const proof = {request,now,firstParty:r=>r.fixtureVerified===true, detail:r=>'/florida-events/'+r.slug,
 classify:()=> 'holiday_lights',interestFits:r=>r.event_id===12,budgetFits:r=>r.fixtureVerified===true};
const run=(rows,snapshot,more={})=>loadPlannerCatalogCards({...proof,readInventory:async()=>rows,readClues:async()=>snapshot,...more});
const baseline = await run([base,alt],null);
assert.equal(baseline.bestMatch.id,'12');
assert.deepEqual(baseline.nearby,[]);
const assisted = await run([base,alt],{clues:[clue]});
assert.deepEqual(assisted.bestMatch,baseline.bestMatch);
assert.equal(assisted.nearby[0].reason,'seasonal_context');
assert.deepEqual(assisted.nearby[0].deviations,['outside_time']);
assert.deepEqual(await run([base,alt],null,{readClues:async()=>{throw Error('source unavailable')}}),baseline);
assert.equal(await run(null,{clues:[clue]}),null);
assert.equal((await run([base,{...base,event_status:'conflict'}],{clues:[clue]})).noVerifiedMatch,true);
assert.equal((await run([base],null,{budgetFits:undefined})).noVerifiedMatch,true);
for(const patch of [{start_date:'2026-12-20'},{city:'Tampa'},{ticket_status:'sold_out'},
 {last_verified_at:new Date(now-86400001).toISOString()},{fixtureVerified:false},
 {admission_offer:'free_admission_paid_activities'},{end_date:'2026-12-20'}]) {
  assert.equal((await run([{...base,...patch}],{clues:[clue]})).noVerifiedMatch,true);
}
console.log('Planner catalog-to-card Sarasota fixtures passed');
