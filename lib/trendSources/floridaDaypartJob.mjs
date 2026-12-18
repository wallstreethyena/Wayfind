import { easternRefreshSlot } from "./daypartEvidence.mjs";
import { collectFloridaClues } from "./floridaClues.mjs";

// No network until caller supplies a successful durable slot claim.
// This is a separate snapshot: never write to the research or public rank rows.
export async function runFloridaDaypart({ now, enabled, claim, writeSnapshot, getPublic, parseRss }) {
  if (enabled !== true) return { status:"disabled" };
  const slot=easternRefreshSlot(new Date(now));
  if (!slot) return { status:"outside_slot" };
  if (typeof claim!=="function"||typeof writeSnapshot!=="function") return { status:"unconfigured" };
  try {
    if (await claim(slot)!==true) return { status:"already_claimed" };
    const r=await collectFloridaClues({ getPublic,parseRss,now });
    if (!r.ok) return { status:"source_unavailable" };
    if (await writeSnapshot({ version:1,slot,observedAt:now,clues:r.clues })!==true) return { status:"write_failed" };
    return { status:"ok",count:r.clues.length };
  } catch {
    return { status:"job_unavailable" };
  }
}
