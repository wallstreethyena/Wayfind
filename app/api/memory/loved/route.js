// GET /api/memory/loved — signed-in members only.
//
// Reads public.wf_recommendation_outcomes with the service role because RLS
// denies every browser role. The filter is the verified Supabase user id
// (posthog.identify stores that id as distinct_id). A caller cannot pass
// another visitor's id, and coordinates are not accepted or returned.
// A missing table or a failed read returns no places. Nothing is written.

import { recommendationEnv } from "../../../../lib/recommendationLog.js";
import { lovedOutcomesPath, outcomesToLovedPlaces } from "../../../../lib/lovedNearby.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "private, no-store" };

function json(body, status) {
  return Response.json(body, { status, headers: NO_STORE });
}

async function sessionUser(req, cfg, anon, doFetch) {
  const header = String(req.headers.get("authorization") || "");
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match || match[1].trim().length < 20) return null;
  try {
    const res = await doFetch(cfg.url + "/auth/v1/user", {
      headers: { apikey: anon, Authorization: "Bearer " + match[1].trim() },
      cache: "no-store",
    });
    if (!res || !res.ok) return null;
    const user = await res.json();
    if (!user || !user.id) return null;
    return { id: String(user.id) };
  } catch (e) {
    return null;
  }
}

export async function GET(req) {
  const cfg = recommendationEnv(process.env);
  const anon = String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!cfg || anon.length < 20) return json({ places: [], error: "unconfigured" }, 503);
  const doFetch = globalThis.fetch;
  const user = await sessionUser(req, cfg, anon, doFetch);
  if (!user) return json({ places: [] }, 401);
  const path = lovedOutcomesPath(user.id);
  if (!path) return json({ places: [] }, 403);
  let res;
  try {
    res = await doFetch(cfg.url + path, {
      headers: {
        apikey: cfg.key,
        Authorization: "Bearer " + cfg.key,
        accept: "application/json",
      },
      cache: "no-store",
    });
  } catch (e) {
    return json({ places: [] }, 200);
  }
  if (!res || !res.ok) return json({ places: [] }, 200);
  let rows = [];
  try { rows = await res.json(); } catch (e) { rows = []; }
  return json({ places: outcomesToLovedPlaces(rows) }, 200);
}
