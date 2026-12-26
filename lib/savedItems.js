// lib/savedItems.js — Save/Share for monetized non-place cards (Viator
// experiences + UT deals). Places keep using saved_places; these ride in the new
// wf_saved_items table (RLS by user_id), keyed uniquely on
// (user_id, item_type, item_id) so a save is idempotent. Signed-in only — the
// caller gates on auth before calling saveItem.
import { getSupabase } from "./lazySupabase.js";
import { isNative } from "./isNativeQuick.js";

// item: { item_type: 'experience'|'deal', item_id, item_title, item_image, item_url, provider }
export async function saveItem(userId, item) {
  if (!userId || !item || !item.item_id) return false;
  try {
    const supabase = await getSupabase();
    if (!supabase) return false;
    const { error } = await supabase.from("wf_saved_items").upsert({
      user_id: userId,
      item_type: item.item_type,
      item_id: String(item.item_id),
      item_title: item.item_title || "",
      item_image: item.item_image || null,
      item_url: item.item_url || null,
      provider: item.provider || null,
    }, { onConflict: "user_id,item_type,item_id" });
    // Every surface that saves an event comes through here, so the iPhone app's
    // Apple Wallet copy (lib/nativeWallet.js) can never miss one. Not awaited:
    // the save is done whatever Wallet answers.
    if (!error && item.item_type === "event" && item.item_url && isNative()) {
      import("./nativeWallet.js").then((m) => m.addSavedEventToWallet(item.item_url)).catch(() => {});
    }
    return !error;
  } catch { return false; }
}

export async function removeSavedItem(userId, itemType, itemId) {
  if (!userId) return false;
  try {
    const supabase = await getSupabase();
    if (!supabase) return false;
    const { error } = await supabase.from("wf_saved_items").delete()
      .eq("user_id", userId).eq("item_type", itemType).eq("item_id", String(itemId));
    return !error;
  } catch { return false; }
}

// Newest-first list of the user's saved experiences/deals. [] when signed out.
export async function fetchSavedItems(userId) {
  if (!userId) return [];
  try {
    const supabase = await getSupabase();
    if (!supabase) return [];
    const { data } = await supabase.from("wf_saved_items").select("*")
      .eq("user_id", userId).order("saved_at", { ascending: false });
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}
