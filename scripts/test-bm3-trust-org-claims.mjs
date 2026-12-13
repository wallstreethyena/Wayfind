#!/usr/bin/env node
// scripts/test-bm3-trust-org-claims.mjs — hermetic guard for the held
// STOP FOR GABE #2 PR (Organization public claims + venue/press outreach kits).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_URL } from "../lib/site.js";
import { organizationNode, siteGraph } from "../lib/brandEntity.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";
import { buildEventSubmissionDraft, buildVenueEditorialKit } from "../lib/venueOutreachKit.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");
const DASH = /—|–| - /;

let checks = 0;
function ok(cond, msg) {
  checks++;
  assert.ok(cond, msg);
}

// 1. Organization public claims + valid JSON-LD + backing page alignment
const org = organizationNode();
ok(org.foundingLocation?.name === "Sarasota and Tampa Bay, Florida", "Organization declares Sarasota and Tampa Bay foundingLocation");
ok(org.masthead === `${SITE_URL}/about`, "Organization declares masthead pointing to /about");
ok(org.ownershipFundingInfo === `${SITE_URL}/editorial-policy`, "Organization declares ownershipFundingInfo pointing to /editorial-policy");
ok(org.verificationFactCheckingPolicy === `${SITE_URL}/editorial-policy`, "Organization declares verificationFactCheckingPolicy pointing to /editorial-policy");
const aboutSrc = strip(read("app/about/page.js"));
const editorialSrc = strip(read("app/editorial-policy/page.js"));
const pressSrc = strip(read("app/press/page.js"));
ok(aboutSrc.includes("founded in Sarasota and Tampa Bay") && aboutSrc.includes("WAYFIND LLC") && aboutSrc.includes("Gabriel Pereira"), "/about backs Organization foundingLocation, legalName, and masthead");
ok(editorialSrc.includes("WAYFIND LLC") && editorialSrc.includes("commission") && editorialSrc.includes("Verification") && editorialSrc.includes('id="corrections"'), "/editorial-policy backs ownershipFundingInfo and verificationFactCheckingPolicy");
ok(pressSrc.includes("in Sarasota and Tampa Bay"), "/press boilerplate aligns with Sarasota and Tampa Bay founding wording");
assert.deepEqual(jsonLdProblems(siteGraph(), "siteGraph"), []);
checks++;

// 2. Venue editorial press mention & owner outreach kit
const kit = buildVenueEditorialKit({
  siteUrl: SITE_URL,
  id: "ChIJ--RbNpK02YgRuBwrQraWUZQ",
  name: "Lummus Park",
  city: "Miami Beach",
});
ok(kit.placeUrl === `${SITE_URL}/places/lummus-park-miami-beach`, "venue kit links canonical /places/{slug}");
ok(kit.badgePageUrl === `${SITE_URL}/badge/lummus-park-miami-beach`, "venue kit links canonical /badge/{slug}");
ok(kit.htmlMention.includes(`href="${kit.placeUrl}"`) && kit.htmlMention.includes('rel="noopener"') && !/nofollow/i.test(kit.htmlMention), "venue editorial press mention emits clean followed HTML link");
ok(kit.gmailHref.startsWith("https://mail.google.com/mail/?view=cm") && kit.mailtoHref.startsWith("mailto:?subject="), "venue outreach kit provides Gmail Web and mailto links");
ok(!DASH.test(kit.outreachBody) && !DASH.test(kit.plainMention), "venue kit copy has zero dashes");
const hostileKit = buildVenueEditorialKit({ siteUrl: SITE_URL, id: "ChIJ--RbNpK02YgRuBwrQraWUZQ", name: `Cafe "><script>alert(1)</script>`, city: "Sarasota" });
ok(!hostileKit.htmlMention.includes("<script>"), "buildVenueEditorialKit escapes untrusted venue names");

// 3. Organizer event submission kit
const draft = buildEventSubmissionDraft({
  eventName: "St. Pete Pier Market",
  organizer: "St. Pete Downtown Partnership",
  city: "St. Petersburg, FL",
  dates: "Jan 18, 2027 at 10:00 AM",
  admission: "Free",
  officialUrl: "https://stpetepier.org",
  siteUrl: SITE_URL,
});
ok(draft.gmailHref.includes("mail.google.com/mail/?view=cm") && draft.gmailHref.includes("hello%40gowayfind.com"), "event draft builds Gmail Web compose link");
ok(draft.mailtoHref.startsWith("mailto:hello@gowayfind.com?subject="), "event draft builds mailto link");
ok(draft.calendarHtml.includes(`href="${SITE_URL}/florida-events"`) && draft.calendarHtml.includes('rel="noopener"') && !/nofollow/i.test(draft.calendarHtml), "event draft builds followed calendar link");
const hostileDraft = buildEventSubmissionDraft({ eventName: `Fest "><script>alert(1)</script>`, siteUrl: SITE_URL });
ok(!hostileDraft.calendarHtml.includes("<script>"), "buildEventSubmissionDraft escapes untrusted event names");

// 4. Component wiring & clipboard hygiene
const badgeOutreachSrc = strip(read("app/components/BadgeOutreachKit.js"));
const submitKitSrc = strip(read("app/components/EventSubmitKitClient.js"));
ok(!/navigator\.clipboard/.test(badgeOutreachSrc) && badgeOutreachSrc.includes('document.execCommand("copy")'), "BadgeOutreachKit avoids navigator.clipboard");
ok(!/navigator\.clipboard/.test(submitKitSrc) && submitKitSrc.includes('document.execCommand("copy")'), "EventSubmitKitClient avoids navigator.clipboard");
ok(strip(read("app/badge/[id]/page.js")).includes("<BadgeOutreachKit"), "app/badge/[id]/page.js wires BadgeOutreachKit");
ok(strip(read("app/press/page.js")).includes("<EventSubmitKitClient"), "app/press/page.js wires EventSubmitKitClient");

console.log(`test-bm3-trust-org-claims: OK — ${checks} assertions`);
