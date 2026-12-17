// Server-only transport. Uses two dedicated keys in the existing expiring
// cache, never a public research snapshot or a photo/cache management key.
const TABLE = "/rest/v1/wf_places_cache";
const SNAPSHOT = "planner-context:florida:v1";
const SLOT = /^\d{4}-\d{2}-\d{2}:(?:06|12|17)$/;
const TOPICS = new Set(["weather_context","holiday_lights","parades","night_market"]);
const HOUR = 3600000;

export function floridaDaypartStore(db, now) {
  if (typeof db!=="function"||!Number.isFinite(now)) throw new TypeError("invalid-planner-context-store");
  const iso=ms=>new Date(ms).toISOString();
  return {
    async claim(slot) {
      if (!SLOT.test(slot)) return false;
      const key="planner-context:florida:claim:"+slot;
      const row=await db(TABLE+"?on_conflict=k",{method:"POST",prefer:"resolution=ignore-duplicates,return=representation",
        body:{k:key,v:{version:1},exp:iso(now+72*HOUR)}});
      return Array.isArray(row)&&row.length===1&&row[0]?.k===key;
    },
    async writeSnapshot(snapshot) {
      if (snapshot?.version!==1||snapshot.observedAt!==now||!SLOT.test(snapshot.slot)||
          !Array.isArray(snapshot.clues)||snapshot.clues.length>TOPICS.size) return false;
      const clues=[];
      for (const c of snapshot.clues) {
        if (!TOPICS.has(c?.topic)||c.scope!=="florida_context"||c.source!=="google_trending_rss"||
            !Number.isFinite(c.timestamp)||!Number.isFinite(c.expires)||c.timestamp>now||
            c.expires<=now||c.expires>c.timestamp+12*HOUR) return false;
        clues.push({topic:c.topic,scope:c.scope,source:c.source,timestamp:c.timestamp,expires:c.expires});
      }
      const safe={version:1,slot:snapshot.slot,observedAt:now,clues};
      const row=await db(TABLE+"?on_conflict=k",{method:"POST",prefer:"resolution=merge-duplicates,return=representation",
        body:{k:SNAPSHOT,v:safe,exp:iso(now+12*HOUR)}});
      return Array.isArray(row)&&row.length===1&&row[0]?.k===SNAPSHOT;
    },
  };
}
