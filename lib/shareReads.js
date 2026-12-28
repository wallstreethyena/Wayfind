// lib/shareReads.js: callers that ask for the same thing at the same moment
// share one read. Pure (no Next import), so plain node guards can load it.
//
// Right after a deploy one cold server instance refreshes dozens of static
// pages at once. Without this each page starts its own copy of the same heavy
// read, they starve each other, and all of them pass their deadline together
// (Sentry WAYFIND-2A, 2026-12-26).
//
// A failed read is never kept: everyone waiting sees the error, and the next
// caller tries again.
export function shareReads(read, { ttlMs = 0, now = Date.now } = {}) {
  let held = null;
  return function sharedRead() {
    if (held && (!held.done || now() - held.at < ttlMs)) return held.promise;
    const entry = { done: false, at: 0, promise: null };
    entry.promise = Promise.resolve().then(read).then(
      (value) => { entry.done = true; entry.at = now(); return value; },
      (error) => { if (held === entry) held = null; throw error; },
    );
    held = entry;
    return entry.promise;
  };
}
