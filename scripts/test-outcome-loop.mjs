// Outcome loop: flag key, flag-off sends nothing, validation, and a missing
// wf_recommendations table is a silent 204 with no second round trip.
import { readFileSync } from "node:fs";
import { readOutcomeLoopEnabled, OUTCOME_LOOP_FLAG, withRec, mintRecId, REC_ID_RX } from "../lib/outcomeLoopFlags.js";
import { sendImpressions } from "../lib/outcomeLoopClient.js";
import { resetRecommendationLogState } from "../lib/recommendationLog.js";
import { ONE_MOVE_FLAG } from "../lib/oneMoveFlags.js";

let pass = 0;
const fail = (m) => { console.error("test-outcome-loop: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

ok(OUTCOME_LOOP_FLAG === "outcome_loop", "the PostHog flag key is exactly outcome_loop");
ok(ONE_MOVE_FLAG === "one_move", "the one_move flag key is unchanged");

ok(readOutcomeLoopEnabled({}) === false, "no client means the flag is off");
ok(readOutcomeLoopEnabled({ posthog: { isFeatureEnabled() { return undefined; } } }) === false, "an unloaded flag is off");
ok(readOutcomeLoopEnabled({ posthog: { isFeatureEnabled() { return false; } } }) === false, "false stays off");
ok(readOutcomeLoopEnabled({ posthog: { isFeatureEnabled() { return "control"; } } }) === false, "a non true flag is off");
ok(readOutcomeLoopEnabled({ posthog: { isFeatureEnabled() { throw new Error("nope"); } } }) === false, "a thrown flag read is off");
let seenKey = "";
ok(readOutcomeLoopEnabled({ posthog: { isFeatureEnabled(key) { seenKey = key; return true; } } }) === true && seenKey === "outcome_loop", "exactly true on outcome_loop turns capture on");
ok(readOutcomeLoopEnabled({ search: "?outcome_loop=1", hostname: "www.gowayfind.com" }) === false, "production ignores the query override");
ok(readOutcomeLoopEnabled({ search: "?outcome_loop=1", hostname: "wayfind-abc.vercel.app" }) === true, "a Vercel preview honors ?outcome_loop=1");

const bare = { kind: "place", id: "abc" };
ok(withRec(bare, "") === bare, "flag off keeps the same event object");
ok(withRec(bare, "nope") === bare, "a bad rec id does not change the event");
const stamped = withRec(bare, mintRecId());
ok(stamped !== bare && REC_ID_RX.test(stamped.rec_id) && stamped.kind === "place", "a real rec id is added beside the existing fields");

const calls = [];
const off = sendImpressions({
  surface: "search",
  recId: mintRecId(),
  items: [{ item_type: "place", item_id: "ChIJtestplace", rank: 1 }],
}, { enabled: false, send: (body) => calls.push(body) });
ok(off.sent === false && calls.length === 0, "flag off does not send an impression");

const boom = sendImpressions({
  surface: "surprise",
  recId: mintRecId(),
  items: [{ item_type: "place", item_id: "ChIJtestplace", rank: 1 }],
}, { enabled: true, send() { throw new Error("network"); } });
ok(boom.sent === false, "a failed send is swallowed");

const clientSrc = readFileSync(new URL("../lib/outcomeLoopClient.js", import.meta.url), "utf8");
ok(!/posthog\.capture|captureOrQueue|from ["'].*\/track/.test(clientSrc), "the impression sender does not capture PostHog");

const sheet = readFileSync(new URL("../app/components/OneMoveSheet.js", import.meta.url), "utf8");
ok(/emit\("one_move_shown"/.test(sheet) && /emit\("one_move_next"/.test(sheet) && /emit\("one_move_cta_click"/.test(sheet), "One Move still emits its existing events once");

const mig = readFileSync(new URL("../supabase/migrations/20261207123000_wf_recommendations.sql", import.meta.url), "utf8");
ok(/create table if not exists public\.wf_recommendations/.test(mig), "the migration creates wf_recommendations");
ok(!/outcome_events/.test(mig), "there is no second outcome table");
ok(/enable row level security/.test(mig) && /revoke all on table public\.wf_recommendations from public, anon, authenticated/.test(mig), "browser roles are denied");
ok(/grant select, insert on table public\.wf_recommendations to service_role/.test(mig), "only the service role writes");
ok(/create or replace view public\.wf_recommendation_outcomes/.test(mig) && /security_invoker = true/.test(mig), "the outcome view is security invoker");
ok(/wf_affiliate_clicks/.test(mig) && /wf_affiliate_commissions/.test(mig) && /wf_affiliate_sales/.test(mig) && /public\.events/.test(mig), "the view joins the existing outcome tables");
ok(/as bounce/.test(mig), "bounce is the absence of an outcome");
ok(/wf_recommendations_distinct_idx/.test(mig) && /wf_recommendations_rec_idx/.test(mig) && /wf_recommendations_created_idx/.test(mig), "visitor, rec id, and created_at are indexed");

const { POST } = await import("../app/api/recs/route.js");
const savedUrl = process.env.SUPABASE_URL;
const savedKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const savedPublic = process.env.NEXT_PUBLIC_SUPABASE_URL;

function post(body, ip) {
  return POST(new Request("https://www.gowayfind.com/api/recs", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

const bad = await post("not-json", "203.0.113.10");
ok(bad.status === 400, "invalid JSON is rejected, got " + bad.status);

const empty = await post({ events: [] }, "203.0.113.11");
ok(empty.status === 400, "an empty batch is rejected, got " + empty.status);

const emailRow = await post({
  events: [{
    rec_id: mintRecId(),
    surface: "search",
    distinct_id: "person@example.com",
    item_type: "place",
    item_id: "ChIJtestplace",
    rank: 1,
  }],
}, "203.0.113.12");
ok(emailRow.status === 204, "a row is not stored when the database is unconfigured, got " + emailRow.status);

resetRecommendationLogState();
let fetches = 0;
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_URL = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key-not-real-value";
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  fetches += 1;
  ok(String(url).includes("/rest/v1/wf_recommendations"), "the write targets wf_recommendations");
  ok(init && init.method === "POST", "the write is an insert");
  return new Response(JSON.stringify({
    code: "PGRST205",
    message: "Could not find the table 'public.wf_recommendations' in the schema cache",
  }), { status: 404, headers: { "content-type": "application/json" } });
};

const recId = mintRecId();
const goodBody = {
  events: [{
    rec_id: recId,
    surface: "one_move",
    distinct_id: "ph_distinct_1",
    device_id: "d_device1",
    item_type: "place",
    item_id: "ChIJtestplace",
    rank: 1,
    context: { source: "one_move", intent: "datenight" },
    cta_partner: "viator",
    flag_variant: "on",
  }],
};
const missing = await post(goodBody, "203.0.113.20");
ok(missing.status === 204 && fetches === 1, "a missing table is a silent 204, fetches " + fetches + " status " + missing.status);
const again = await post(goodBody, "203.0.113.21");
ok(again.status === 204 && fetches === 1, "a known missing table does not call Supabase again, fetches " + fetches);

resetRecommendationLogState();
fetches = 0;
globalThis.fetch = async () => {
  fetches += 1;
  return new Response(null, { status: 201 });
};
const stored = await post(goodBody, "203.0.113.22");
const storedBody = await stored.json();
ok(stored.status === 200 && storedBody.stored === 1 && fetches === 1, "a present table stores the batch, status " + stored.status);

resetRecommendationLogState();
globalThis.fetch = async () => { throw new Error("down"); };
const down = await post(goodBody, "203.0.113.23");
ok(down.status === 204, "a storage exception is still a silent 204, got " + down.status);

globalThis.fetch = realFetch;
if (savedUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = savedUrl;
if (savedKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = savedKey;
if (savedPublic === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = savedPublic;
resetRecommendationLogState();

console.log("test-outcome-loop: OK — " + pass + " assertions");
