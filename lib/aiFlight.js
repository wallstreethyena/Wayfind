// One in-process model call per cache key, plus short markers in the shared
// place cache. Concurrent misses inside one lambda share the promise. A
// pending marker tells other lambdas that a call is already running, and a
// miss marker stops an empty or invalid answer from being bought again for
// fifteen minutes.

const FLIGHTS = globalThis.__wfAiFlights || (globalThis.__wfAiFlights = new Map());

export const NEGATIVE_TTL_MS = 15 * 60 * 1000;
export const PENDING_TTL_MS = 25 * 1000;

export function resetAiFlights() {
  FLIGHTS.clear();
}

export function shareFlight(key, fn) {
  const id = String(key);
  const existing = FLIGHTS.get(id);
  if (existing) return existing;
  const run = Promise.resolve().then(fn);
  FLIGHTS.set(id, run);
  const clear = () => { if (FLIGHTS.get(id) === run) FLIGHTS.delete(id); };
  run.then(clear, clear);
  return run;
}

function freshMarker(row, flag) {
  return !!(row && row.stale !== true && row.v && row.v[flag] === true);
}

export async function readPending(get, key) {
  try { return freshMarker(await get(key + "|pend"), "pending"); }
  catch { return false; }
}

export async function markPending(set, key) {
  try { await set(key + "|pend", { pending: true }, PENDING_TTL_MS); } catch { /* a missed marker still has the in-process flight */ }
}

export async function readNegative(get, key) {
  try { return freshMarker(await get(key + "|miss"), "miss"); }
  catch { return false; }
}

export async function markNegative(set, key) {
  try { await set(key + "|miss", { miss: true }, NEGATIVE_TTL_MS); } catch { /* the caller still returns the empty answer */ }
}
