// scripts/test-place-products.mjs — locks the verified-product lookup that gates
// the place-card booking button (owner: no verified product, no button). Guards
// the route's robustness (id sanitization, batch cap, verified-product rule,
// server-only read, fail-soft) and the hook's batching + session cache.
import { readFileSync } from "fs";
import { JSDOM } from "jsdom";
import { createElement } from "react";
import { usePlaceProduct } from "../lib/placeProduct.js";

let pass = 0;
const fail = (m) => { console.error("test-place-products: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const route = readFileSync(new URL("../app/api/place-products/route.js", import.meta.url), "utf8");


// Route — security + correctness.
ok(/const SAFE_ID = \/\^\[A-Za-z0-9_-\]/.test(route), "route hard-filters ids to the google place-id charset (no PostgREST injection)");
ok(/\.slice\(0, 80\)/.test(route), "route caps the batch at 80 ids");
ok(/new Set\(/.test(route), "route dedupes ids before querying");
ok(/rn=eq\.1/.test(route) && /wf_place_products/.test(route), "route applies the verified-product rule (wf_place_products, rn=1)");
ok(/SUPABASE_SERVICE_ROLE_KEY/.test(route) && !/NEXT_PUBLIC_SUPABASE_ANON/.test(route), "route reads via the service role only (server-only, anti-scraping)");
ok(/select=place_id,provider,product_title,product_url/.test(route), "route selects exactly the fields the button needs");
ok((route.match(/products: \{\} \}/g) || []).length >= 2 || /\{ products: \{\} \}/.test(route), "route fail-soft returns { products: {} } (no button beats a wrong button)");
ok(/if \(!s\)/.test(route), "route returns empty when Supabase env is absent (never throws)");

// Exercise the public hook across mounting cards; no live service or browser is needed.
const dom = new JSDOM('<div id="root"></div>', { url: "https://wayfind.test/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { createRoot } = await import("react-dom/client");
const { flushSync } = await import("react-dom");
const host = document.getElementById("root");
const root = createRoot(host);
const calls = [];
globalThis.fetch = async (url, options) => {
  const ids = JSON.parse(options.body).ids;
  if (url !== "/api/place-products" || options.method !== "POST") throw Error("Unexpected product lookup");
  return new Promise((resolve, reject) => calls.push({ ids, resolve, reject }));
};

function Card({ id }) {
  const product = usePlaceProduct(id);
  return createElement("span", null, product?.title || "none");
}
function paint(ids) {
  flushSync(() => root.render(ids.map((id, index) => createElement(Card, { id, key: index }))));
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(condition, message) {
  const deadline = Date.now() + 5000;
  while (!condition() && Date.now() < deadline) await delay(10);
  ok(condition(), message);
}
function finish(call) {
  const products = Object.fromEntries(call.ids.map(id => [id, { title: id }]));
  call.resolve({ ok: true, json: async () => ({ products }) });
}

try {
  paint(["small1", "small2", "small1"]);
  await waitFor(() => calls.length > 0, "a frame of cards issues a lookup");
  ok(calls.length === 1 && calls[0].ids.join(",") === "small1,small2", "an in-cap frame issues one deduplicated POST");
  paint(["small1", "small2", "small1", "small2"]);
  await delay(100);
  ok(calls.length === 1, "a subscriber mounted during the request shares the pending lookup");
  finish(calls[0]);
  await waitFor(() => host.textContent === "small1small2small1small2", "all callers receive the correct resolved product");

  const ids = Array.from({ length: 167 }, (_, index) => "large" + index);
  paint(ids);
  ok([...host.children].every(node => node.textContent === "none"), "a reused card never shows the preceding place's booking");
  await waitFor(() => calls.length >= 4, "a larger frame dispatches all of its lookup batches");
  const batches = calls.slice(1);
  ok(batches.map(call => call.ids.length).join(",") === "80,80,7", "167 unique places fit three batches at the route's cap");
  ok(batches.flatMap(call => call.ids).join(",") === ids.join(","), "every requested identity is looked up exactly once");
  for (const call of batches.reverse()) finish(call);
  await waitFor(() => host.textContent === ids.join(""), "tail-batch cards and out-of-order responses resolve correctly");

  paint(["unavailable", "unavailable"]);
  await waitFor(() => calls.length === 5, "failed-batch fixture made its request");
  calls[4].reject(new Error("owned product read unavailable"));
  await delay(20);
  paint([]);
  paint([ids[166], "unavailable", "small1"]);
  await delay(100);
  ok(calls.length === 5 && host.textContent === ids[166] + "nonesmall1", "hits and failed lookups are cached; no wrong booking is shown");
} finally {
  flushSync(() => root.unmount());
  dom.window.close();
}

console.log(`test-place-products: OK — ${pass} assertions (owned product identity, batching, cache, shared in-flight lookups and failure)`);
