import assert from 'node:assert/strict';
import { collectPlannerContext } from '../lib/trendSources/floridaDaypartRuntime.mjs';

const now = Date.parse('2026-12-17T17:03:00Z');
const service = { url: 'https://mock.supabase.co', key: 'fixture-not-a-secret' };
const rows = new Map();
let calls = 0;
let publicCalls = 0;
let fail = false;
const fetchImpl = async (url, options) => {
  calls++;
  assert.equal(options.redirect, 'error');
  assert(options.signal instanceof AbortSignal);
  if (url.startsWith(service.url)) {
    assert.equal(options.headers.apikey, service.key);
    assert.equal(options.method, 'POST');
    assert.equal(new URL(url).pathname, '/rest/v1/wf_places_cache');
    const body = JSON.parse(options.body);
    if (options.headers.Prefer.startsWith('resolution=ignore-duplicates') && rows.has(body.k)) return Response.json([]);
    rows.set(body.k, body.v);
    return Response.json([{ k: body.k }]);
  }
  publicCalls++;
  assert.equal(url, 'https://trends.google.com/trending/rss?geo=US-FL');
  assert(!options.headers.apikey && !options.headers.Authorization);
  if (fail) return new Response('', { status: 503 });
  const ts = new Date(now - 60000).toUTCString();
  return new Response(`<rss><channel><item><title>holiday lights</title><pubDate>${ts}</pubDate></item></channel></rss>`);
};
assert.deepEqual(await collectPlannerContext(service, { now, fetchImpl }), { status: 'disabled' });
assert.deepEqual(await collectPlannerContext(service, { now: now + 3600000, enabled: true, fetchImpl }), { status: 'outside_slot' });
assert.deepEqual(await collectPlannerContext(null, { now, enabled: true, fetchImpl }), { status: 'unconfigured' });
assert.equal(calls, 0);
const opts = { now, enabled: true, fetchImpl };
assert.deepEqual(await collectPlannerContext(service, opts), { status: 'ok', count: 1 });
assert.deepEqual(await collectPlannerContext(service, opts), { status: 'already_claimed' });
assert.equal(publicCalls, 1);
const snapshot = rows.get('planner-context:florida:v1');
assert.deepEqual(snapshot.clues.map(c => c.topic), ['holiday_lights']);
assert(!JSON.stringify(snapshot).includes('holiday lights'));
fail = true;
assert.deepEqual(await collectPlannerContext(service, { ...opts, now: now + 5 * 3600000 }), { status: 'source_unavailable' });
assert.equal(rows.get('planner-context:florida:v1'), snapshot);
console.log('Florida daypart production transport with mock responses: PASS');
