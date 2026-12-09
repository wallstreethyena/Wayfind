// lib/bellEstates.js: the small pure rules behind the Bell Estates resident
// portal (/bell-estates). Pure so scripts/test-bell-estates-portal.mjs can call
// them. The real enforcement is in the database
// (supabase/migrations/20261209190000_be_resident_portal.sql); these keep an
// honest person from hitting a database error.
export const BE_PATH = "/bell-estates";
export const BE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const PHOTO_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// A random storage name for a wall photo, or null when the file is not allowed.
// The name carries no user id, so an anonymous post's photo names nobody.
export function bePhotoName(file, uuid = () => globalThis.crypto.randomUUID()) {
  if (!file || typeof file.size !== "number" || file.size <= 0 || file.size > BE_PHOTO_MAX_BYTES) return null;
  const ext = PHOTO_EXT[String(file.type || "").toLowerCase()];
  if (!ext) return null;
  const id = String(uuid()).toLowerCase();
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return id + "." + ext;
}

// The pay button only ever opens a Stripe hosted payment link. Anything else
// (a typo, another site) returns null and the button is not drawn.
export function bePayHref(payUrl, unit) {
  const raw = String(payUrl || "").trim();
  if (!/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_/-]{6,120}$/.test(raw)) return null;
  const u = String(unit || "");
  return /^[0-9]{2}$/.test(u) ? raw + "?client_reference_id=unit" + u : raw;
}

const MESSAGES = {
  be_sign_in_required: "Please sign in again.",
  be_already_claimed: "Your account already has a unit.",
  be_too_many_tries: "Too many wrong codes. Please wait an hour and try again, or contact the board.",
  be_claim_unit_first: "Claim your unit first.",
  be_bad_list: "Too many vehicles or pets were entered.",
  be_pet_type_required: "Tell us what type of pet you have.",
  be_members_only: "Finish your resident form first.",
  be_board_only: "Only the board can do that.",
  be_unknown_unit: "That unit does not exist.",
};

// Turn a Supabase error into one plain sentence. Never shows raw SQL text.
export function beErrorText(error) {
  const text = String((error && (error.message || error.details)) || "");
  for (const key of Object.keys(MESSAGES)) if (text.includes(key)) return MESSAGES[key];
  if (/row-level security|permission denied/i.test(text)) return "You do not have access to that yet. Finish your resident form, then try again.";
  if (/check constraint|violates/i.test(text)) return "Something in what you entered is not in the right format. Please check it and try again.";
  return "Something went wrong. Please try again.";
}

// Returns the first problem as a sentence, or "" when the form can be saved.
export function beValidateProfile(d) {
  const name = String(d?.full_name || "").trim();
  if (name.length < 2 || !/\s/.test(name)) return "Enter your full name (first and last).";
  if (!/^[0-9+() .-]{7,25}$/.test(String(d?.phone || "").trim()) || String(d.phone).replace(/\D/g, "").length < 10) return "Enter a cell phone number with area code.";
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[A-Za-z]{2,}$/.test(String(d?.email || "").trim())) return "Enter a valid email address.";
  const cars = Array.isArray(d?.vehicles) ? d.vehicles : [];
  if (!d?.no_car && !cars.length) return "Add your vehicle, or check that you do not keep one here.";
  for (const c of cars) {
    if (String(c?.make_model || "").trim().length < 2) return "Enter the make and model for each vehicle.";
    if (String(c?.color || "").trim().length < 2) return "Enter the color for each vehicle.";
    if (!/^[A-Za-z0-9 -]{2,12}$/.test(String(c?.plate || "").trim())) return "Enter the license plate for each vehicle (letters and numbers only).";
  }
  if (cars.length > 6) return "You can list up to six vehicles.";
  if (d?.has_pets) {
    const pets = Array.isArray(d.pets) ? d.pets : [];
    if (!pets.length || pets.some((p) => String(p?.kind || "").trim().length < 2)) return "Tell us what type of pet you have.";
    if (pets.length > 8) return "You can list up to eight pets.";
  }
  return "";
}

export function beInsuranceBody({ who, sendTo, notes }) {
  const lines = ["Needed by: " + String(who || "").trim(), "Send to: " + String(sendTo || "").trim()];
  const extra = String(notes || "").trim();
  if (extra) lines.push("Notes: " + extra);
  return lines.join("\n").slice(0, 3000);
}
