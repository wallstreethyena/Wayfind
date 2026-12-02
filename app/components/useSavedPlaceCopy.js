"use client";

import { useEffect, useState } from "react";
import { fetchJsonWithDeadline } from "../../lib/clientJson.js";
import { toHookLine } from "../../lib/editorialHook.js";

// One batch per mounting group, one in-flight lookup per location across all cards.
const pending = new Map();
const cache = new Map();
let timer = null;

async function deliver(batch) {
  try {
    const data = await fetchJsonWithDeadline("/api/known-for", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: batch.map(([id]) => id), includeSavedSummary: true }),
    });
    for (const [id, finish] of batch) {
      const line = data.lines?.[id] || "";
      const fact = data.facts?.[id] || "";
      const summary = data.summaries?.[id] || null;
      const copy = line || fact || summary ? { line, fact, summary, tier: data.tiers?.[id] || "known" } : null;
      const entry = cache.get(id);
      entry.expires = Date.now() + (data.degraded ? 15000 : copy ? 3600000 : 60000);
      finish(copy);
    }
  } catch {
    for (const [id, finish] of batch) {
      cache.delete(id);
      finish(undefined);
    }
  }
}

function lookup(id) {
  const now = Date.now();
  const entry = cache.get(id);
  if (entry && entry.expires > now) return entry.promise;
  if (cache.size >= 500) {
    for (const [key, value] of cache) {
      if (value.expires !== Infinity) cache.delete(key);
      if (cache.size < 450) break;
    }
  }
  const promise = new Promise(resolve => pending.set(id, resolve));
  cache.set(id, { promise, expires: Infinity });
  if (timer === null) {
    timer = setTimeout(() => {
      timer = null;
      const batch = [...pending];
      pending.clear();
      for (let start = 0; start < batch.length; start += 40) {
        void deliver(batch.slice(start, start + 40));
      }
    }, 0);
  }
  return promise;
}

export function savedPlaceCopyId(place) {
  // The catalog's owned hotel key still identifies its booking and detail
  // page. Its mapped Google ID identifies the saved editorial record.
  return place?.googlePlaceId || place?.place_id || place?.id || "";
}

export async function loadSavedPlaceCopies(places) {
  const entries = await Promise.all(places.map(async (place) => {
    const id = savedPlaceCopyId(place);
    return [place.id || place.place_id, id ? await lookup(id) : null];
  }));
  return Object.fromEntries(entries);
}

// Some rail adapters supply only the first line of the same cached summary.
export function matchesSavedSummaryLead(take, name, summary) {
  if (typeof take !== "string" || !summary) return false;
  const lead = toHookLine(summary.card_line_1, name);
  return !!lead && toHookLine(take, name) === lead;
}

export default function useSavedPlaceCopy(place) {
  const id = savedPlaceCopyId(place);
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    if (!id) return;
    let active = true;
    lookup(id).then(copy => { if (active && copy) setAnswer({ id, ...copy }); });
    return () => { active = false; };
  }, [id]);
  if (!answer || answer.id !== id) return null;
  const line = toHookLine(answer.line, place.name);
  return { line, fact: answer.fact, summary: answer.summary, tier: answer.tier };
}
