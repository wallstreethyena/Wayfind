// Locks the December 10, 2026 restaurant history and tips migration.
// Parses each place's prose and facts straight out of the SQL file and runs the
// same honesty gate the Atlas cron uses (lib/atlasVerify.js): every number and
// proper noun in the prose must appear in that row's own fact claims, and every
// fact must cite a page that was actually read. Also: no dashes, no banned
// words, no prices, no number repeated across fields of one place, and the
// write guards that keep the file safe to re-run.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyAtlasEditorial, BANNED } from "../lib/atlasVerify.js";

const FILE = "supabase/migrations/20261210150000_restaurant_history_and_tips.sql";
const sql = readFileSync(new URL("../" + FILE, import.meta.url), "utf8");

// Pages read on 2026-12-10. A fact may cite only these.
const READ_URLS = [
  "https://bernssteakhouse.com/our-story/",
  "https://bernssteakhouse.com/Harry-Waugh-Dessert-Room/",
  "https://bernssteakhouse.com/",
  "https://bernssteakhouse.com/what-to-expect/",
  "https://thatssotampa.com/harry-waugh-dessert-room-tampa/",
  "https://www.marinajacks.com/",
  "https://www.marinajacks.com/water-front-dining/the-marina-jack-dining-room.html",
  "https://hsosc.com/2021/02/15/you-wouldnt-recognize-the-place/",
  "https://hsosc.com/the-story-of-sarasotas-municipal-pier-bayfront-park-and-marina-jack/",
  "https://www.yourobserver.com/news/2015/dec/29/top-story-september-gecko-s-owners-buy-longboat-landmark/",
  "https://docfords.com/fort-myers-beach/",
  "https://www.fortmyersbeachtalk.com/news/business/2023/11/doc-fords-celebrates-20-years/",
  "https://santivachronicle.com/news/doc-fords-commemorates-15th-anniversary-on-fort-myers-beach/",
  "https://www.fortmyersbeach.org/blog/dixie-fish-ninth-anniversary/",
  "https://hmrestaurantgroup.com/our-story/",
  "https://saltrockgrill.com/",
  "https://saltrockgrill.com/about/",
];
for (const u of READ_URLS) assert.ok(sql.includes(u), `header lists ${u}`);

// Tokenise SQL literals in order: '...' (with '' escapes), $tag$...$tag$, and bare null.
function literals(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === "-" && text[i + 1] === "-") { i = text.indexOf("\n", i); if (i < 0) break; continue; }
    if (c === "'") {
      let s = ""; i++;
      for (;;) {
        if (text[i] === "'" && text[i + 1] === "'") { s += "'"; i += 2; continue; }
        if (text[i] === "'") { i++; break; }
        s += text[i++];
      }
      out.push(s); continue;
    }
    const dq = /^\$([a-z_]*)\$/.exec(text.slice(i));
    if (dq) {
      const tag = dq[0];
      const end = text.indexOf(tag, i + tag.length);
      out.push({ dollar: text.slice(i + tag.length, end) });
      i = end + tag.length; continue;
    }
    if (/^null\b/i.test(text.slice(i)) && !/[a-z_.]/i.test(text[i - 1] || "")) { out.push(null); i += 4; continue; }
    i++;
  }
  return out;
}

const PROSE = ["hook", "why_here", "know_before", "best_time", "local_tip"];
const DASH = /[‐-―−-]/; // any hyphen or dash, including " - "
const PRICE = /\$\s?\d|\bdollars?\b/i;

function checkRow(name, row) {
  const claims = row.facts.map((f) => f.claim).join(" ");
  const problems = verifyAtlasEditorial(row, claims, READ_URLS);
  assert.deepEqual(problems, [], `${name}: verifier problems ${JSON.stringify(problems)}`);
  const seenNums = new Map();
  for (const f of PROSE) {
    const v = row[f];
    if (v == null) continue;
    assert.equal(DASH.test(v), false, `${name}.${f} has a dash: ${v}`);
    assert.equal(PRICE.test(v), false, `${name}.${f} mentions a price: ${v}`);
    for (const b of BANNED) assert.equal(v.toLowerCase().includes(b), false, `${name}.${f} banned word ${b}`);
    for (const n of v.match(/\b\d{2,}\b/g) || []) {
      assert.equal(seenNums.has(n), false, `${name}: ${n} repeated in ${seenNums.get(n)} and ${f}`);
      seenNums.set(n, f);
    }
  }
  for (const fact of row.facts) {
    assert.ok(fact.claim && fact.claim.length > 10, `${name}: fact has a claim`);
    assert.equal(/[–—]/.test(fact.claim), false, `${name}: fact claim has a long dash`);
  }
}

// Rows 1 to 5: guarded upserts.
const EXPECT = {
  "ChIJKQXHdmfDwogRJFCLuT7eJ6I": "Bern's Steak House",
  "ChIJx-U-VRFAw4gR7HuX82hYW8w": "Marina Jack",
  "ChIJXcmR7Qk824gRBAZE-WEmS3o": "Doc Ford's Fort Myers Beach",
  "ChIJtRAj3gk824gRS2InArHtwMM": "Dixie Fish Co.",
  "ChIJm_sXnTj5wogRdsFOovTLNSs": "Salt Rock Grill",
};
const inserts = sql.split(/(?=insert into public\.wf_editorial)/).slice(1);
assert.equal(inserts.length, 5, "five guarded inserts");
const seen = new Set();
for (const stmt of inserts) {
  const body = stmt.slice(0, stmt.indexOf(";", stmt.indexOf("on conflict")) + 1);
  assert.match(body, /on conflict \(place_id\) do update/);
  assert.match(body, /where e\.verified is not true and e\.hook is null and e\.why_here is null;/, "upsert only fills an empty, unverified row");
  assert.match(body, /true, null, 'atlas-590-v1', now\(\)/);
  const vals = literals(body.slice(body.indexOf("values (")));
  const [place_id, hook, why_here, know_before, best_time, local_tip, factsLit] = vals;
  const name = EXPECT[place_id];
  assert.ok(name, `unexpected place_id ${place_id}`);
  seen.add(place_id);
  const facts = JSON.parse(factsLit.dollar);
  const row = { hook, why_here, know_before, best_time, local_tip, facts };
  // Same floor as the wf_editorial_verified_needs_content check constraint.
  assert.ok(hook.trim().length >= 20, `${name}: hook >= 20`);
  assert.ok(why_here.trim().length >= 120, `${name}: why_here >= 120`);
  assert.ok(facts.length >= 1, `${name}: at least one fact`);
  checkRow(name, row);
}
assert.equal(seen.size, 5, "each place once");

// Row 6: Dry Dock keeps its text and gains one sentence plus its fact.
const dd = sql.slice(sql.indexOf("update public.wf_editorial"));
assert.match(dd, /where place_id = 'ChIJ38CBz8Vqw4gRg0oFYUGBU_s'/);
assert.match(dd, /why_here not like '%Hammersand%'/);
assert.match(dd, /coalesce\(facts::text, ''\) not like '%Hammersand%'/);
assert.match(dd, /set why_here = why_here \|\| /, "appends, never replaces");
const ddLits = literals(dd.slice(0, dd.indexOf(" where place_id")));
const appended = ddLits.find((l) => typeof l === "string" && l.includes("Hammersand"));
const ddFacts = JSON.parse(ddLits.find((l) => l && l.dollar).dollar);
assert.ok(appended.startsWith(" "), "appended sentence starts with a space");
checkRow("Dry Dock (added sentence)", { why_here: appended.trim(), facts: ddFacts });

// Sails Restaurant, Naples has no inventory row, so nothing is written for it.
assert.equal(/insert into public\.wf_inventory/i.test(sql), false, "no new inventory rows");

console.log("restaurant editorial dec10: 6 places checked, verifier clean");
