import assert from "node:assert/strict";
import {runFloridaDaypart} from "../lib/trendSources/floridaDaypartJob.mjs";
import {floridaDaypartStore} from "../lib/trendSources/floridaDaypartStore.mjs";
const now=Date.parse("2026-12-17T17:00:00Z"), rows=new Map();
let fetches=0;
const db=async (url,{method,prefer,body})=>{
 assert.equal(url,"/rest/v1/wf_places_cache?on_conflict=k");
 assert.equal(method,"POST");
 if(prefer.startsWith("resolution=ignore-duplicates")&&rows.has(body.k))return [];
 rows.set(body.k,body);return [body];
};
const opts={now,enabled:true,...floridaDaypartStore(db,now),
 getPublic:async url=>{ fetches++; assert.equal(url,"https://trends.google.com/trending/rss?geo=US-FL"); return new Response("<rss><channel></channel></rss>"); },
 parseRss:()=>[{title:"weather",pubDate:new Date(now-5000).toISOString()},{title:"mu stock",pubDate:new Date(now-5000).toISOString()}]};
assert.equal((await runFloridaDaypart({...opts,enabled:false})).status,"disabled");
assert.equal((await runFloridaDaypart({...opts,now:now+3600000})).status,"outside_slot");
assert.equal(fetches,0);
const a=await Promise.all([runFloridaDaypart(opts),runFloridaDaypart(opts)]);
assert.deepEqual(a.map(x=>x.status).sort(),["already_claimed","ok"]);
assert.equal(fetches,1);
const snapshot=rows.get("planner-context:florida:v1").v;
assert.equal(snapshot.slot,"2026-12-17:12");
assert.deepEqual(snapshot.clues.map(c=>c.topic),["weather_context"]);
assert(!("title" in snapshot.clues[0]));
const later=now+5*3600000;
const failing={...opts,now:later,...floridaDaypartStore(db,later),getPublic:async()=>new Response("",{status:503})};
assert.equal((await runFloridaDaypart(failing)).status,"source_unavailable");
assert.equal(rows.get("planner-context:florida:v1").v,snapshot);
assert.equal(await floridaDaypartStore(db,now).writeSnapshot({...snapshot,clues:[{...snapshot.clues[0],scope:"city_demand"}]}),false);
console.log("Florida daypart store + bounded job: PASS");
