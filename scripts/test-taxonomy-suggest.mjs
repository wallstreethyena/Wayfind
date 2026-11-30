#!/usr/bin/env node
// Taxonomy suggestions stay in a needs-review queue. The flag is off by
// default, the model cannot invent a category, and nothing here updates a
// place, an event, or a guide.
process.env.WF_SUPPRESS_ANALYTICS = "1";
import { readFileSync } from "node:fs";
import {
  taxonomySuggestEnabled, cleanTaxonomyInput, parseTaxonomyCategory, suggestTaxonomy,
  SHARED_CATEGORIES, TAXONOMY_SUGGESTION_CAP, TAXONOMY_SKU,
} from "../lib/taxonomySuggest.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-taxonomy-suggest: FAIL — " + msg); } };

ok(taxonomySuggestEnabled({}) === false && taxonomySuggestEnabled({ WAYFIND_TAXONOMY_SUGGEST: "yes" }) === false, "the flag is off unless it is exactly on");
ok(taxonomySuggestEnabled({ WAYFIND_TAXONOMY_SUGGEST: "on" }) === true, "the exact on value enables suggestions");
ok(cleanTaxonomyInput({ kind: "place", id: "ChIJabc", name: "Ulele" }) && !cleanTaxonomyInput({ kind: "rank", id: "x", name: "Ulele" }), "only place, event, and guide items are accepted");
ok(parseTaxonomyCategory('{"category":"food"}') === "food" && parseTaxonomyCategory('{"category":"hidden gem"}') === null && parseTaxonomyCategory('{"category":null}') === null, "only a shared category survives");
ok(SHARED_CATEGORIES.includes("beach") && !SHARED_CATEGORIES.includes("score"), "the shared list is categories, not scores");

const off = await suggestTaxonomy({ kind: "place", id: "ChIJabc", name: "Ulele" }, {
  env: {},
  openaiRequest: async () => { throw new Error("model must not be called"); },
});
ok(off.skipped === "flag_off" && off.called === false, "flag off never calls the model");

function world({ count = 0, duplicate = false, status = 201 } = {}) {
  const writes = [];
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const target = String(url);
    calls.push({ target, method: init.method || "GET", body: init.body });
    if (target.includes("wf_spend_ledger")) return json([]);
    if (target.includes("status=eq.needs_review")) return json(duplicate ? [{ id: 1 }] : []);
    if (target.includes("select=id&created_at")) {
      return new Response("[]", { status: 200, headers: { "content-type": "application/json", "content-range": `0-0/${count}` } });
    }
    if (target.endsWith("/wf_taxonomy_suggestions") && (init.method || "").toUpperCase() === "POST") {
      writes.push(JSON.parse(init.body));
      return json(status === 201 ? [{ id: 9 }] : [], status);
    }
    throw new Error("unexpected " + target);
  };
  return { writes, calls, fetch: fetchImpl };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const base = { kind: "event", id: "evt-1", name: "Boat parade", hint: "holiday" };
const env = { WAYFIND_TAXONOMY_SUGGEST: "on", OPENAI_MONTHLY_REQUEST_CAP: "100" };
const sb = { url: "https://queue.test", key: "service-test" };

const w1 = world();
let asked = 0;
const saved = await suggestTaxonomy(base, {
  env, sb, accountCap: 100, readUsed: async () => 0, fetch: w1.fetch, apiKey: "sk-test",
  openaiRequest: async (_req, lane) => {
    asked += 1;
    ok(lane.sku === TAXONOMY_SKU && lane.cap === TAXONOMY_SUGGESTION_CAP, "the model lane is hard capped at 3000");
    return json({ choices: [{ message: { content: '{"category":"attractions","rank":9}' } }] });
  },
});
ok(saved.saved === true && saved.status === "needs_review" && saved.category === "attractions" && asked === 1, "a real category is queued for review");
ok(w1.writes.length === 1 && w1.writes[0].status === "needs_review" && !("rank" in w1.writes[0]), "the stored row is needs_review and drops anything else the model added");
ok(w1.calls.every((c) => c.target.includes("wf_taxonomy_suggestions")), "the only table touched is the review queue");

const w2 = world();
asked = 0;
const junk = await suggestTaxonomy(base, {
  env, sb, accountCap: 100, readUsed: async () => 0, fetch: w2.fetch, apiKey: "sk-test",
  openaiRequest: async () => { asked += 1; return json({ choices: [{ message: { content: '{"category":"best"}' } }] }); },
});
ok(junk.skipped === "unsure" && junk.called === true && w2.writes.length === 0 && asked === 1, "an invented category is not stored");

const w3 = world({ count: 3000 });
asked = 0;
const capped = await suggestTaxonomy(base, {
  env, sb, accountCap: 100, readUsed: async () => 0, fetch: w3.fetch, apiKey: "sk-test",
  openaiRequest: async () => { asked += 1; return json({}); },
});
ok(capped.skipped === "cap" && capped.called === false && asked === 0, "the 3000 suggestion cap stops before the model");

const w4 = world({ duplicate: true });
asked = 0;
const dup = await suggestTaxonomy(base, {
  env, sb, accountCap: 100, readUsed: async () => 0, fetch: w4.fetch, apiKey: "sk-test",
  openaiRequest: async () => { asked += 1; return json({}); },
});
ok(dup.skipped === "duplicate" && asked === 0, "an open suggestion is not asked again");

const src = readFileSync("lib/taxonomySuggest.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(/wf_inventory/.test(readFileSync("lib/placeCategory.js", "utf8")), "the absence probe finds wf_inventory in the category module");
ok(!/wf_inventory|wf_events|wf_guides/.test(src), "the suggester never names a live content table");
ok(/method:\s*"PATCH"/.test(readFileSync("lib/aiBoard/server.js", "utf8")), "the absence probe finds a real PATCH");
ok(!/\.patch\(|method:\s*"PATCH"|method:\s*"PUT"/i.test(src), "the suggester never updates a row");
const mig = readFileSync("supabase/migrations/20261130120000_wf_taxonomy_suggestions.sql", "utf8");
ok(/enable row level security/.test(mig) && /revoke all on table public\.wf_taxonomy_suggestions from anon, authenticated/.test(mig) && !/create policy/i.test(mig), "the queue is service-role only");
ok(/status\s+text\s+not\s+null\s+default\s+'needs_review'/.test(mig), "new rows start as needs_review");

const route = readFileSync("app/api/cron/taxonomy-suggest/route.js", "utf8");
ok(/CRON_SECRET/.test(route) && /taxonomySuggestEnabled\(\)/.test(route) && !/wf_inventory/.test(route), "the route is secret-gated and does not touch live content");

if (failed) { console.error(`test-taxonomy-suggest: ${failed} failed`); process.exit(1); }
console.log(`test-taxonomy-suggest: OK — ${passed} assertions (flag off, review queue only, hard cap 3000)`);
