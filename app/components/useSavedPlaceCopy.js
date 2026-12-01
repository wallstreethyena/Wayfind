"use client";

import { useEffect, useState } from "react";
import { toHookLine } from "../../lib/editorialHook.js";

// One batch per mounting group, one in-flight lookup per location across all cards.
const pending = new Map();
const cache = new Map();
let timer = null;

async function deliver(batch) {
  try {
    const response = await fetch("/api/known-for", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: batch.map(([id]) => id), includeSavedSummary: true }),
    });
    if (!response.ok) throw new Error("Place copy unavailable");
    const data = await response.json();
    for (const [id, finish] of batch) {
      const line = data.lines?.[id] || "";
      const entry = cache.get(id);
      entry.expires = Date.now() + (line ? 3600000 : data.degraded ? 15000 : 60000);
      const fact = data.facts?.[id] || "";
      finish(line || fact ? { line, fact, tier: data.tiers?.[id] || "wayfind" } : null);
    }
  } catch {
    for (const [id, finish] of batch) {
      cache.delete(id);
      finish(null);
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

export default function useSavedPlaceCopy(place) {
  const id = place?.place_id || place?.id;
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    if (!id) return;
    let active = true;
    lookup(id).then(copy => { if (active && copy) setAnswer({ id, ...copy }); });
    return () => { active = false; };
  }, [id]);
  if (!answer || answer.id !== id) return null;
  const line = toHookLine(answer.line, place.name);
  return { line, fact: answer.fact, tier: answer.tier };
}
