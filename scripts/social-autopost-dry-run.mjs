#!/usr/bin/env node
// node scripts/social-autopost-dry-run.mjs <item.json> [context.json]
// Prints what the agent WOULD do. It has no way to post: it only reads local files.
import { readFileSync } from "node:fs";
import { ACCOUNTS, DEFAULT_SETTINGS, evaluate, quota, buildMetricoolPost } from "../lib/socialAutopost.js";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const [itemPath, ctxPath] = process.argv.slice(2);
if (!itemPath) { console.error("usage: social-autopost-dry-run.mjs <item.json> [context.json]"); process.exit(2); }
const item = read(itemPath);
const ctx = { now: new Date().toISOString(), settings: DEFAULT_SETTINGS, brand: null, history: null, ...(ctxPath ? read(ctxPath) : {}) };
console.log(`DRY RUN, nothing is posted. Mode: ${ctx.settings.mode}`);
if (Array.isArray(ctx.history)) {
  const q = quota(item, ctx.history, Date.parse(item.publish_at), { ...DEFAULT_SETTINGS, ...ctx.settings });
  console.log(`Monthly limit: ${q.used} used + ${q.needed} for this item + ${q.reserved} kept for the blog job, of ${q.cap}: ${q.fits ? "fits" : "does not fit"}`);
}
for (const n of Object.keys(ACCOUNTS)) {
  const r = evaluate(item, n, ctx);
  console.log(`${n} (${ACCOUNTS[n].handle}): ${r.ok ? "WOULD PASS" : "HELD: " + r.reasons.join(", ")}`);
  if (r.ok) { const p = buildMetricoolPost(item, n, ctx); console.log(`  would create: draft=${p.info.draft} autoPublish=${p.info.autoPublish} at ${p.date} brand ${p.blogId}`); }
}
