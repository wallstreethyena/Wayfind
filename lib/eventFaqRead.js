// lib/eventFaqRead.js: SERVER ONLY. Reads the researched FAQ items for one
// event page from wf_event_faqs (supabase/migrations/20261204220000_wf_event_faqs.sql).
//
// Fails soft on purpose: the FAQ is an addition to the page, never a reason
// for it to fail. A missing table, an outage or a slow read returns [] and the
// page still shows the FAQ built from its own verified fields (lib/eventFaq.js).
import { supabase } from "./supabase.js";
import { cleanStoredFaq } from "./eventFaq.js";

const SLUG = /^[a-z0-9][a-z0-9-]{0,160}$/;

export async function readEventFaq(slug, { db = supabase, timeoutMs = 2500 } = {}) {
  if (!db || typeof slug !== "string" || !SLUG.test(slug)) return [];
  try {
    const { data, error } = await db
      .from("wf_event_faqs").select("items,researched_at").eq("event_slug", slug)
      .abortSignal(AbortSignal.timeout(timeoutMs)).maybeSingle();
    if (error || !data) return [];
    const researchDay = String(data.researched_at || "").slice(0, 10);
    return cleanStoredFaq(data.items).map(item => ({ ...item, researchDay }));
  } catch {
    return [];
  }
}
