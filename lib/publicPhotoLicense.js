// What a photo's `license` field may show to visitors (owner, 2026-12-23).
//
// The field holds two kinds of text: real licences ("CC BY-SA 4.0", "Public
// domain") that CC attribution requires us to show, and Wayfind's own rights
// notes ("venue photo, used to promote the venue's own event, owner directed
// Dec 4 2026"). The notes are our records, not a credit, so they never reach a
// visitor. One honest provenance note stays: a picture that is a rendering or
// is "not this location" says so.
const CC_RX = /^\s*CC[\s-]*(?:0(?:\s+1\.0)?(?:\s+Universal)?|BY(?:[\s-]+(?:SA|NC|ND)){0,2}(?:[\s-]+\d(?:\.\d)?)?(?:\s+(?:International|Unported|Generic|US))?)\s*$/i;
const PD_RX = /^\s*public[\s-]+domain\s*$/i;
const HONESTY_RX = /\bnot this location\b|\brendering\b/i;

export function publicPhotoLicense(license) {
  const text = typeof license === "string" ? license.replace(/\s+/g, " ").trim() : "";
  if (!text) return "";
  if (CC_RX.test(text)) return text.replace(/^CC[\s-]*BY[\s-]+(SA|NC|ND)/i, (_, x) => "CC BY-" + x.toUpperCase());
  if (PD_RX.test(text)) return "Public domain";
  if (HONESTY_RX.test(text)) return text;
  return "";
}
