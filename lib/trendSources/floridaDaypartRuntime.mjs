import { easternRefreshSlot } from './daypartEvidence.mjs';
import { runFloridaDaypart } from './floridaDaypartJob.mjs';
import { floridaDaypartStore } from './floridaDaypartStore.mjs';
import { parseTrendingRss } from './googleTrendsRss.js';
import { nativeTransport } from './nativeEngine.js';

// Use the native collector's bounded, separated public/private transports.
export async function collectPlannerContext(service, {
  enabled = false, now = Date.now(), fetchImpl = fetch,
} = {}) {
  if (enabled !== true) return { status: 'disabled' };
  if (!easternRefreshSlot(new Date(now))) return { status: 'outside_slot' };
  if (!service) return { status: 'unconfigured' };
  try {
    const { db, publicRequest } = nativeTransport(service, {
      fetchImpl, deadline: Date.now() + 18000,
    });
    return await runFloridaDaypart({
      now, enabled, ...floridaDaypartStore(db, now),
      getPublic: publicRequest, parseRss: parseTrendingRss,
    });
  } catch {
    return { status: 'job_unavailable' };
  }
}
