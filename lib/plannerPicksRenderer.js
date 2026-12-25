// One active renderer per picks response. A deferred SDK success from a stale
// response cannot mount, and a late error cannot destroy the next renderer.
export function pinRenderSignature(pins) {
  return JSON.stringify(pins.map((p) => [p.n, p.id, p.name, p.lat, p.lng, p.photo, p.distance, p.href, p.external, p.rel]));
}
export function startPicksRenderer({ loadApple, mountApple, mountFallback, clear, onFailed }) {
  let dead = false, phase = "loading", dispose = null;
  const teardown = () => {
    const old = dispose; dispose = null;
    try { old?.(); } finally { clear(); }
  };
  const fail = (from) => {
    // Some SDKs dispatch error during construction; defer so its disposer is
    // captured before transitioning, and ignore obsolete/duplicate callbacks.
    queueMicrotask(() => {
      if (dead || phase !== from) return;
      teardown();
      if (from === "apple" || from === "loading") {
        phase = "fallback";
        try { dispose = mountFallback(() => fail("fallback")); }
        catch { fail("fallback"); }
      } else {
        phase = "failed";
        onFailed();
      }
    });
  };
  Promise.resolve().then(() => dead ? null : loadApple()).then((sdk) => {
    if (dead || phase !== "loading") return;
    if (!sdk) { fail("loading"); return; }
    phase = "apple";
    try { dispose = mountApple(sdk, () => fail("apple")); }
    catch { fail("apple"); }
  }, () => fail("loading"));
  return () => { if (dead) return; dead = true; teardown(); };
}
