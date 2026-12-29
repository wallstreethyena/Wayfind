import assert from 'node:assert/strict';
import { collectPlannerContext, loadPlannerContext } from '../lib/trendSources/floridaDaypartRuntime.mjs';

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
    const q = new URL(url);
    assert.equal(q.pathname, '/rest/v1/wf_places_cache');
    if (options.method === 'GET') {
      assert.equal(q.searchParams.get('k'), 'eq.planner-context:florida:v1');
      assert.equal(q.searchParams.get('select'), 'v,exp');
      assert.equal(q.searchParams.get('limit'), '1');
      assert(q.searchParams.get('exp').startsWith('gt.'));
      assert.equal(options.body, undefined);
      return Response.json([{ v: rows.get('planner-context:florida:v1'), exp: new Date(now + 12*3600000).toISOString() }]);
    }
    assert.equal(options.method, 'POST');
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
const priorCalls = calls;
assert.equal(await loadPlannerContext(service, { now, fetchImpl }), null);
assert.equal(calls, priorCalls);
assert.deepEqual(await loadPlannerContext(service, opts), snapshot);
assert.equal(publicCalls, 2);
assert.equal(await loadPlannerContext(service, { ...opts, now: now + 12*3600000 }), null);
rows.set('planner-context:florida:v1', { ...snapshot, clues: [
  { ...snapshot.clues[0], title: 'unused raw value' }, { ...snapshot.clues[0] },
  { ...snapshot.clues[0], topic: 'night_market', expires: now - 1 },
  { ...snapshot.clues[0], topic: 'parades', scope: 'city_demand' },
] });
assert.deepEqual(await loadPlannerContext(service, opts), snapshot);
assert.equal(await loadPlannerContext(service, { ...opts, fetchImpl: async () => { throw new Error('outage'); } }), null);
console.log('Florida daypart production transport with mock responses: PASS');
