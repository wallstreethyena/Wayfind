#!/usr/bin/env node
/**
 * check-rail-art-matches-copy — the rail tile's headline is PIXELS, not text.
 * When the copy changes and the art does not, the reader keeps reading the old
 * claim while every copy guard in the repo reports green.
 *
 * MEASURED 2026-08-16, on the live page. The trending rail was renamed from
 * "Exploding Trends Near You" to "Most Talked About Near You" because the
 * spike signal it claimed does not exist (wf_place_popularity holds 164 rows,
 * all wikipedia; restaurants and bars could never qualify). lib/rails.js was
 * updated, the alt text and aria-label were updated, and test-buzz's
 * spike-word assertion went green — it reads lib/rails.js.
 *
 * The tile still said, in baked type over a burger photograph:
 *
 *     🔥 EXPLODING TRENDS NEAR YOU
 *     Everyone's searching this. You should too.
 *     [See what's trending →]
 *
 * That is the exact unfalsifiable claim the rename removed, still shipping,
 * because public/cards-v8/trending-*.{avif,webp,jpg} was never regenerated.
 * A guard reading source cannot read a JPEG, so the two drifted silently.
 *
 * WHAT THIS DOES: pins each rail's COPY to a hash of its ART. Change the copy
 * without regenerating the art and it fires, naming the file to rebuild.
 * Change the art without touching the copy and it also fires — an art refresh
 * that quietly reintroduces old wording is the same bug pointed the other way.
 *
 * It cannot read the pixels, and does not pretend to. It asserts only that the
 * two were last changed TOGETHER, which is the property that was violated.
 * Re-point it by updating the pair below and saying what the art now reads.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

const rails = readFileSync("lib/rails.js", "utf8");
const dayRail = readFileSync("app/components/DaypartRail.js", "utf8");
const sha = (b) => createHash("sha256").update(b).digest("hex").slice(0, 16);

// rail id -> the {copy, art} hash pair last CONFIRMED to say the same thing.
// A rail may instead carry `artStale: true` in lib/rails.js, which means its
// art is known to contradict its copy and its tile is therefore not rendered.
// Every rail with art must be in exactly one of those two states.
const PAIRS = {
  // Owner-supplied poster, viewed at 760px: "Halloween Starts Here".
  // Resampled without cropping or redrawing the original frame.
  // 2026-10-18: re-read the unchanged 760px pixels. They say only
  // "Halloween Starts Here", with no rail count. The new bars/treats subtitle
  // accurately describes the expanded collection; the headline still matches.
  // 2026-10-28: owner supplied a new poster, a paper ghost in a witch hat
  // under the words "BEST OF HALLOWEEN". Looked at the 760px pixels: no count
  // or claim the rail cannot back; the headline copy still fits it.
  halloween: { copy: "3c55f1625b28499c", art: "807c6aaa35a531a7" },
  // Pin a rail here only after LOOKING at public/cards-v8/<id>-760.jpg and
  // confirming the words in the image match the words in lib/rails.js.
  //
  // BASELINE 2026-08-16: all fourteen below were opened and read at 300px
  // before being pinned. None makes a claim its rail cannot support, which is
  // the bar — the art is not required to quote the copy word for word.
  //
  // TWO WORTH THE OWNER'S EYE, recorded here rather than silently blessed.
  // Neither is false, so neither blocks; both look like copy that moved on
  // without its art:
  //   tonight  RESOLVED in v8.90 — the owner's own poster replaced the art
  //            whose eyebrow read "THE BEST AROUND YOU". See its pin below.
  //   best     the art is a mood picker — "What are you in the mood for?" /
  //            "FIND MY VIBE" — while the rail is "The Best Around You" /
  //            "See the top scores". Different promise, same destination.
  //
  // `trending` is deliberately absent: its art still reads "EXPLODING TRENDS
  // NEAR YOU / Everyone's searching this." It carries artStale: true instead
  // and renders no tile until it is redrawn.
  // v8.66 — both tiles are the owner's OWN posters (2026-08-26), byte-derived
  // by scripts/make-rail-art.mjs, zero redraw. Pixels read at pin time:
  //   chef reads "CURATED BY A TOP CHEF / CHEF RON DUPRAT'S TOP 7 /
  //   7 restaurants a Top Chef says are worth the trip. / Chef-approved
  //   dining picks" — the rail copy says the same four things.
  //   augtober now reads "FALL IN FLORIDA" over a pumpkin field and scarecrow
  //   — the owner's replacement for the previous Florida fall poster. Its
  //   promise matches the statewide fall intent collection behind it.
  chef: { copy: "0b5d7b04d1dce6fd", art: "3df8871be0a36cc1" },
  augtober: { copy: "e7191fc07c1f6cd9", art: "a967d61a38691881" },
  // christmas (2026-10-08): the owner's poster, read at 760px before pinning. It says
  // "Florida Christmas / Beautifully Curated" over a red glass ornament, which matches the
  // title "Florida Christmas" and makes no other claim.
  // Re-pinned 2026-10-09 (Christmas v3, lead decision): the copy now reads "Lights, parades,
  // parties & pop up bars"; the art is unchanged and names no rail, so it still matches.
  christmas: { copy: "6767f881b1a24730", art: "89e374eef72e7a0f" },
  // Owner-supplied poster (2026-12-10), viewed at 760px: a shopkeeper leaning
  // on a chalkboard that reads "Grand Opening" over a "Welcome" banner. No
  // count and no claim the drop cannot back: the rail is named Grand Openings
  // and holds places that just opened or are announced to open soon.
  openings: { copy: "bd7a57c25fa69bd6", art: "a5a6a5a2e4eb35d1" },
  // The reusable poster reads "New Year’s Eve in Florida" over waterfront fireworks.
  newyear: { copy: "609527e679e69ab8", art: "7abf0ebd77872701" },
  beach: { copy: "bc2e671d898c25b0", art: "10af9b34c86feb0b" },
  // Owner portrait, September 9: no baked text; DaypartRail overlays the live title and CTA.
  cindy: { copy: "30d97235cfc066b7", art: "a5712afd8afe9338" },
  // v8.16 (owner, 2026-08-19: "when I give you a card for the amazon rail use
  // it EXACTLY as I provided it"): the v8.15 tiles were REDRAWN flat mocks of
  // the owner's posters. Replaced with the owner's own artwork, byte-derived
  // from the provided PNGs (941x1672 -> 760x1350, a 1px edge trim, zero
  // redraw). Pixels re-verified by eye: birthday reads "BIRTHDAY PLANS,
  // SOLVED." on the celadon T-rex poster, breakfast "BEST BREAKFAST PICKS."
  // on the yellow coffee poster — both match the rail copy.
  // v8.15 (2026-08-18) — pixels verified by eye at pin time: the birthday tile
  // reads "BIRTHDAY PLANS, SOLVED. / Make their birthday worth remembering.",
  // the breakfast tile "BEST BREAKFAST PICKS. / HANDPICKED. LOCAL. WORTH
  // WAKING UP FOR." — both match the rail copy they were drawn for.
  // v8.17 (owner: "you also removed the top 20 trends amazon rail card") —
  // tile restored, VIEWED at pin time: burger art, baked headline "EXPLODING
  // TRENDS NEAR YOU / Everyone's searching this. You should too. / See
  // what's trending →" — matches the restored rail copy, and the drop now
  // leads with the owner's 20 curated trends (v8.12), so the claim is backed.
  // v8.93.1 re-pin, CONFIRMED BY READING BOTH. The poster's baked type is
  // "TRENDING NEAR YOU / What people are searching and experiencing right
  // now."; the rail copy is short "Trending near you", sub "What people are
  // searching and experiencing right now". The old sub also claimed a COUNT
  // ("The 20 trends taking over") the rail never promised — on a quiet night
  // there are fewer than twenty verified near you, and this guard is exactly
  // the thing that should have caught a number the art does not say.
  //
  // v8.94 re-pin — SAME ART, COPY ONLY. The art hash is byte-identical to the
  // v8.93.1 line above because nothing about the poster changed; what changed
  // is the one field v8.93.1 left behind. Its own note transcribes the baked
  // headline as "TRENDING NEAR YOU" and then pins a rail still TITLED
  // "Exploding Trends Near You" — and the title is what the reader actually
  // meets, in the "Showing <rail> near <city>" drop bar, the tile alt and the
  // /r/trending <h1>. This file's bar is "no claim the rail cannot support";
  // a name the picture above it contradicts is the narrowest possible version
  // of exactly that. Pixels re-read at 760px and 380px before re-pinning:
  //     wayfind ⌖
  //     TRENDING
  //     NEAR YOU
  //     What people are searching
  //     and experiencing right now.
  // and nothing else — no CTA is baked in, which is why the rail's cta is free
  // to be plain text ("See what's trending"), the same arrangement the Date
  // Night poster already ships.
  // v31 re-pin (owner, 2026-11-05) — the green poster, read at 760px before
  // pinning: "TRENDING / NOW / The spots everyone is talking about." over a
  // magnifying glass on a rising arrow, no CTA baked in. Rail title "Trending
  // Now", short "The spots everyone is talking about" — same words.
  // v32 re-pin (owner, 2026-11-13) — the Santa poster, read at 760px and 380px
  // before pinning: "TRENDING / NOW / Near You." with a lime underline over
  // Santa in sunglasses pointing up, on green. No sub, no CTA, no count baked
  // in. Title "Trending Now" is the headline's own words; copy unchanged.
  // Master: art/rail-sources/trending.png, sha256 898bd08b8373734e...
  // v33 re-pin (2026-12-31) — Christmas is over, so the v31 poster is back byte for byte from commit 0b42bc1ce, and this is
  // the hash v31 was pinned at. Read again at 760px: "TRENDING / NOW / The spots everyone is talking about." Copy unchanged.
  // Master: art/rail-sources/trending.png, sha256 2189b68a0d76509d...
  trending: { copy: "e96cd4380f8c85e4", art: "839fd667e2a5aea0" },
  // v8.95 — owner's purple 941x1672 poster, read before pinning: "wayfind /
  // YOUR BEST DAY EVER / happy birthday". It opens Birthday Plans, Solved;
  // the promise and destination agree without asserting an unsupported deal.
  birthday: { copy: "e30656dbabf938e6", art: "bc6e72ccb1f16676" },
  // 2026-12-31 re-pin, pixels read at 760px: "BEST BREAKFAST PICKS. / HANDPICKED.
  // LOCAL. WORTH WAKING UP FOR." on the owner's yellow coffee cup poster. The rail
  // is titled "Breakfast Picks", short "Worth waking up for", so the promise and
  // the drop agree. The art's extra "BEST" is the owner's own wording and ships as
  // supplied, like BEST BLOGS below. #3922 marked this artStale over that word and
  // the poster vanished from every morning; do not do that again.
  breakfast: { copy: "bb75504ebb530dad", art: "502233352f9fc2aa" },
  // 2026-09-10 — A DELIBERATE MISMATCH, PINNED WITH THE OWNER'S EYES OPEN.
  // His replacement poster reads "BEST BLOGS" over a typewriter. The rail is
  // called "Local Guides", its button says "Read the guides", and it opens
  // /guides. So the tile says BLOGS and everything behind it says GUIDES.
  // This guard flagged exactly that and it was RIGHT to; the owner was shown
  // the conflict (art retitled to GUIDES / copy switched to BLOGS / ship the
  // art as-is) and chose to ship his art untouched, which is consistent with
  // his standing v8.16 rule that his posters are used exactly as provided.
  //
  // DO NOT "FIX" THIS BY EDITING EITHER SIDE. If a future reader thinks the
  // pair disagrees, they are correct and it is intentional. Changing it is an
  // owner decision, not a tidy-up. What the pin still guarantees is that
  // NEITHER side can drift again without a human looking: swap the art or
  // reword the rail and this goes red on the next run.
  //
  // The one thing that would make this a real defect rather than a wording
  // preference: the poster promises reading, and the rail delivers reading —
  // "Written by someone who went / The catch, the parking, the hour" opening
  // the guides library. A reader who taps BEST BLOGS gets written guides.
  // The promise is kept; only the noun differs.
  blog: { copy: "390c7f9cbf645d12", art: "94833b5a99b8c187" },
  break: { copy: "8da3d9103f225a40", art: "23219929258396e1" },
  // 2026-09-01 re-pin, CONFIRMED BY READING BOTH. The owner's true 9:16 pink
  // LOVE poster replaces the earlier 941×1672 frame and is regenerated at
  // 760×1350 with no redraw. The poster's baked type is
  // "DATE NIGHT / An unforgettable night. Already planned."; the rail copy is
  // short "Already planned", sub "An unforgettable night, ranked for two".
  // The LOVE prop is visual only and adds no unsupported product claim.
  datenight: { copy: "dee84f0d45e6897a", art: "f6c1d8f07a4f1e1b" },
  drive: { copy: "3886fcf87019ef5d", art: "e338daa7257af817" },
  eat: { copy: "e76ee14790d3fb92", art: "18d7d66f30860e3d" },
  // v8.29.16 — RE-PINNED, PIXELS READ AT 760px BEFORE PINNING (the bar this
  // file sets for itself). The tile is the owner's own poster, byte-derived from
  // his 941x1672 PNG by scripts/make-rail-art.mjs — a 1px edge trim and a
  // cover-fit resample, zero redraw. It reads:
  //     wayfind
  //     WHAT'S HAPPENING NEAR YOU?
  //     We already picked the good stuff.
  //     CONCERTS. FESTIVALS. SHOWS. POP-UPS.
  //     The best things happening near you — ranked by Wayfind.
  //     [SEE WHAT'S ON ->]
  // lib/rails.js now says the same four things (title / short / sub / cta), and
  // the axis widened from "ticketed and dated" to the DATE, because the curated
  // schedule this tile now opens includes free events and pop-ups.
  //
  // The one line worth naming out loud: "ranked by Wayfind". It is a ranking
  // claim, not a Score claim — lib/frontEvents.js eventStature really does rank
  // these, and test-event-rail-images still forbids an event card ever wearing
  // a Wayfind Score. Replaces the purple "YOUR NIGHT STARTS HERE / Local
  // events. Real experiences." art, which was off-brand and made no promise
  // about what was actually behind it.
  events: { copy: "12d73e13f0973f31", art: "70e5f6df7ebd983a" },
  // 2026-09-10 — RE-PINNED AFTER READING THE NEW POSTER AT 760px. The owner's
  // replacement art reads "FAMILY DAY, SOLVED." over a family of four facing
  // the water, arms up. Both hashes moved in the same commit and that is the
  // point: the rail title, the /family page <title> and the intent card line
  // all became "solved" so the baked word and every word around it agree.
  // The rail promises "Nobody melts down at 3pm / Kid-approved, pet-friendly,
  // shade checked" and opens the family intent collection — the poster makes
  // no claim beyond that, and asserts no deal, price or Score.
  // Note for a future reader: this art is a BEACH scene and "Beach Day" is its
  // own rail one tile away. They are distinguished by their baked words, not
  // their photography — if the beach poster is ever redrawn, check the pair
  // still reads as two different promises.
  // 2026-09-10: refreshed poster viewed at 760px; its only baked headline is
  // "Family Day, SOLVED." over the beach family, matching this rail's title.
  family: { copy: "d2077983a0b43b62", art: "a8bf04ed63669cda" },
  // 2026-09-10 — RE-PINNED AFTER READING THE NEW POSTER AT 760px. The owner's
  // art reads "Creators Pick" in script over a creator holding an iced coffee
  // outside a café. Both hashes moved together: the rail title became
  // "Creators Pick" and app/components/BestNearby.js's section label moved
  // with it, because that section renders the SAME creator pool and one pool
  // must not wear two names.
  //
  // WHAT THE POSTER DOES NOT CHANGE: the rail's axis is still "a real person
  // went and posted it", and the cards behind the tile still come only from
  // the creator library, each carrying the name of the creator who posted it.
  // The poster renames the shelf; it makes no claim about any specific place,
  // asserts no Score, and the person in it is not presented as the source of
  // any recommendation — the sourcing rule is enforced in lib/railsData.js,
  // not by the picture, and it is unchanged.
  // 2026-10-13: original 760px pixels re-read. The headline remains
  // "Creators Pick" and contains no visit/filming claim; it supports the
  // source-neutral "Featured by creators" copy. Owner artwork is byte-identical.
  locals: { copy: "ea5d6b7de44cce05", art: "a0b6fa45c0572421" },
  // 2026-09-03 — RE-PINNED AFTER PIXEL REVIEW AT 760px. The owner-supplied
  // poster reads “wayfind / BEST SUMMER EVER” over the pool-and-watermelon
  // photograph. The rail names Summer Picks, repeats “Best summer ever,” and
  // opens the ten summer decision rails promised by its subline and CTA.
  season: { copy: "60c078eece82d3ae", art: "894b8ebf3f52cfb3" },
  // 2026-09-04 — generated deterministically from the owner's supplied wall
  // photograph and read at 760px before pinning. Pixels say “LUNCH IN MY
  // CITY”, “TAP THE BOX TO ACCEPT YOUR LUNCH IN MY CITY CHALLENGE”, and “One
  // place around you—wherever you are now.” The metadata makes the same three
  // promises and the tile follows the exact /p/ destination the owner supplied.
  lunchcity: { copy: "3de0964362d069b7", art: "9244af0b50529515" },
  // 2026-09-02 — the three competing homepage posters (Today, Best Around
  // You, Places You'd Never Find) are one decision surface now. Pixels read
  // at 760px before pinning: the owner's exact poster says "Make today a
  // really GOOD DAY! / DO SOMETHING BETTER". The rail says "Today's Best
  // Options / Do something better" and opens the ten evidence-specific
  // discovery rails, so the visual promise and payoff agree.
  // 2026-12-28: visitor title is now "Today's Picks". Looked at
  // public/cards-v8/today-760.jpg again: the pixels still say
  // "Make today a really GOOD DAY! / DO SOMETHING BETTER", which matches
  // the rail short "Do something better" and does not say best.
  today: { copy: "686bde519199f4f5", art: "e4642747138d1148" },
  // v8.90 — RE-PINNED, and this one closes a mismatch that had been recorded
  // and tolerated since the 2026-08-16 baseline: the old art's eyebrow read
  // "THE BEST AROUND YOU", which is a DIFFERENT rail's name, on a card called
  // Tonight's Move. The owner replaced it with his own poster and the two now
  // agree word for word — the art says "NIGHTLIFE / TONIGHT'S MOVE / Concerts,
  // live music, comedy & events actually worth going out for tonight / Ranked
  // for right now", and the copy is title "Tonight's Move", sub "Concerts,
  // live music, comedy & events", short "Ranked for right now".
  //
  // Read at 300px before re-pinning, which is what this file asks for.
  // v9.00 — pixels re-read before pinning: NIGHT OUT / Clubs, cocktails,
  // live music, shows, dining & experiences — ranked near you. / Tonight,
  // actually sorted. The metadata carries those same three promises and the
  // drop now renders the ten exclusive intent rails behind them.
  tonight: { copy: "8559e889f59e2896", art: "7fdd2d758290fd44" },
};

const railRow = (id) => (rails.match(new RegExp(`\\{ id: "${id}",[\\s\\S]*?\\},`)) || [""])[0];
const readerCopy = (row) =>
  (row.match(/title: "([^"]*)"/) || [])[1] + "|" +
  (row.match(/short: "([^"]*)"/) || [])[1] + "|" +
  (row.match(/\bsub: "([^"]*)"/) || [])[1] + "|" +
  (row.match(/cta: "([^"]*)"/) || [])[1];

let pass = 0;
const fail = [];
const staleIds = [];

// Every rail that HAS art must be accounted for — pinned, or declared stale.
const withArt = [...new Set(
  readdirSync("public/cards-v8").map((f) => f.replace(/-\d+\.(avif|webp|jpg)$/, ""))
)].filter((id) => railRow(id));

for (const id of withArt) {
  const row = railRow(id);
  const stale = /\bartStale: true\b/.test(row);
  const artBase = id === "cindy" ? /art: "([^"]+)"/.exec(row)?.[1] : id;
  const artPath = `public/cards-v8/${artBase}-760.jpg`;
  if (!existsSync(artPath)) { fail.push(`${artPath} is missing — the tile has copy but no fallback art`); continue; }

  const copyHash = sha(readerCopy(row));
  const artHash = sha(readFileSync(artPath));
  const pinned = PAIRS[id];

  if (stale) {
    // artStale HIDES the tile (DaypartRail filters r.artStale). The trending
    // art still reads EXPLODING TRENDS NEAR YOU and the accordion is dark, so
    // shipping the tile would advertise a surface that cannot open. The flag
    // still tracks the mismatch until the art is redrawn.
    if (pinned) {
      fail.push(`rail "${id}" is BOTH pinned and marked artStale. Pick one: if the art now matches, drop artStale; if it does not, drop the pin.`);
      continue;
    }
    // The note sits ABOVE the rail, and the flag sits on the rail's own line —
    // so look BACKWARDS from the declaration, not forwards from the flag.
    const at = rails.indexOf(`{ id: "${id}",`);
    const preamble = at > 0 ? rails.slice(Math.max(0, at - 1200), at) : "";
    if (!/artStale/.test(preamble)) {
      fail.push(`rail "${id}" is marked artStale with no note above it saying what the art actually reads. A bare flag is indistinguishable from a forgotten one.`);
      continue;
    }
    staleIds.push(id);
    pass++;
    continue;
  }

  if (!pinned) {
    fail.push(
      `rail "${id}" is neither pinned nor marked artStale.\n` +
      `      Its tile renders ${artPath}, whose headline is BAKED INTO THE IMAGE, and nothing\n` +
      `      has confirmed those pixels still match:\n` +
      `        "${readerCopy(row).split("|").join('" / "')}"\n` +
      `      Look at the image. If it matches:  ${id}: { copy: "${copyHash}", art: "${artHash}" }\n` +
      `      If it does not: add artStale: true to the rail until the art is redrawn.`
    );
    continue;
  }
  if (pinned.copy !== copyHash && pinned.art === artHash) {
    fail.push(`rail "${id}": the COPY changed but ${artPath} did not. The tile still shows the old headline in baked type — redraw the art (or mark artStale), then re-pin.`);
    continue;
  }
  if (pinned.art !== artHash && pinned.copy === copyHash) {
    fail.push(`rail "${id}": ${artPath} changed but the copy did not. Confirm the new art does not reintroduce wording the copy no longer makes, then re-pin.`);
    continue;
  }
  if (pinned.copy !== copyHash || pinned.art !== artHash) {
    fail.push(`rail "${id}": both copy and art changed. Confirm they now say the same thing, then re-pin: { copy: "${copyHash}", art: "${artHash}" }`);
    continue;
  }
  pass++;
}


// 2026-10-14: the track filter moved to lib/posterSeasons.js railOnPosterTrack (DaypartRail calls it); follow the code there.
const posterSeasonsSrc = readFileSync("lib/posterSeasons.js", "utf8");
const filterHides = /railOnPosterTrack\(r, (?:siteDay|siteTodayStr\(\))\)/.test(dayRail) && /r\.artStale/.test(posterSeasonsSrc);
if (!/if \(r\.artStale\) return null/.test(dayRail) && !/!r\.artStale/.test(dayRail) && !filterHides) {
  fail.push("DaypartRail must hide artStale tiles — Exploding Trends baked type must not render");
}

if (fail.length) {
  console.error(`check-rail-art-matches-copy: ${pass} pinned, ${fail.length} NEEDS ATTENTION`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`check-rail-art-matches-copy: OK — ${pass}/${withArt.length} rails with baked tile art are accounted for (pinned to the copy they depict, or declared artStale)`);
if (staleIds.length) {
  console.log(`  OUTSTANDING ART DEBT — ${staleIds.length} tile(s) still show a headline the copy has moved past. The reader sees the image, not lib/rails.js:`);
  for (const id of staleIds) console.log(`    ${id}  ->  redraw public/cards-v8/${id}-{380,760}.{avif,webp,jpg}, then drop artStale and pin the pair`);
}
