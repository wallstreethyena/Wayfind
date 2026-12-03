// Operator tool: mark removed first, then delete private bytes. A tombstone
// prevents a visitor from silently purchasing and restoring the removed image.
import { readStoredGooglePhoto, removeStoredGooglePhoto } from "../lib/googlePhotoStore.js";
import { purgeStoredPhotoCdn } from "../lib/storedPhotoCdn.js";
const args = process.argv.slice(2);
const placeId = args.find(x => !x.startsWith("--"));
if (!/^[A-Za-z0-9_-]{16,}$/.test(placeId || "") || args.some(x => x.startsWith("--") && x !== "--apply")) {
  console.error("Usage: node scripts/remove-google-photo.mjs PLACE_ID [--apply]");
  process.exitCode = 1;
} else if (args.includes("--apply")) {
  const removed = await removeStoredGooglePhoto(placeId);
  // The CDN copy must go too, or the old URL keeps serving the bytes.
  // Purge even when object cleanup failed: delivery is already tombstoned.
  const cdn = await purgeStoredPhotoCdn(placeId);
  console.log(JSON.stringify({ placeId, removed, cdnPurged: cdn.ok, cdnReason: cdn.reason || null }));
  if (!cdn.ok) console.error(`CDN copy NOT cleared (${cdn.reason}). Run now: vercel cache dangerously-delete --tag google-photo-${placeId}`);
  if (!removed || !cdn.ok) process.exitCode = 1;
} else {
  const photo = await readStoredGooglePhoto(placeId);
  console.log(JSON.stringify({ placeId, found: !!photo, apply: false }));
}
