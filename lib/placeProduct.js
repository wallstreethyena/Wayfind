"use client";
// lib/placeProduct.js — usePlaceProduct(placeId): does this place have a VERIFIED
// booking product? (Cowork's wf_place_products, rn = 1, surfaced via
// /api/place-products.) The place-card booking button renders ONLY when this
// returns a product — "no verified product, no button" (owner: kill the generic
// 'Search Viator' fallback). Lookups are BATCHED: many cards mounting in one
// frame collapse into a single POST, and every verdict is cached for the session
// so re-renders never re-fetch. Fail-soft: any error → null → no button.
import { useEffect, useState } from "react";

const mem = new Map(); // place_id -> product | null
const inFlight = new Map();
const pending = new Map();
let timer = null;

async function readBatch(entries) {
  let products = {};
  try {
    const ids = entries.map(([id]) => id);
    const response = await fetch("/api/place-products", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }),
    });
    if (response.ok) products = (await response.json()).products || {};
  } catch { /* A missing lookup leaves the place detail action available. */ }
  for (const [id, resolve] of entries) {
    const product = products[id] || null;
    mem.set(id, product);
    inFlight.delete(id);
    resolve(product);
  }
}

function flush() {
  timer = null;
  const entries = Array.from(pending);
  pending.clear();
  for (let start = 0; start < entries.length; start += 80) {
    void readBatch(entries.slice(start, start + 80));
  }
}

function lookup(id) {
  if (mem.has(id)) return Promise.resolve(mem.get(id));
  if (inFlight.has(id)) return inFlight.get(id);
  const promise = new Promise(resolve => pending.set(id, resolve));
  inFlight.set(id, promise);
  if (!timer) timer = setTimeout(flush, 250);
  return promise;
}

export function usePlaceProduct(placeId) {
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    if (!placeId) return;
    if (mem.has(placeId)) {
      setAnswer({ id: placeId, product: mem.get(placeId) });
      return;
    }
    let active = true;
    lookup(placeId).then(product => { if (active) setAnswer({ id: placeId, product }); });
    return () => { active = false; };
  }, [placeId]);
  return answer && answer.id === placeId ? answer.product : mem.get(placeId) || null;
}
