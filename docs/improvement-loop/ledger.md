# Improvement ledger

Append only. One section per US Eastern day. Do not rewrite an older day.
A later measurement is a new heading under that day, or a later day, never an edit of the pick lines.

Picks name the expected metric and the expected effect. The measured effect stays in its own note, written 3 to 7 days after the fix ships.

## 2026-12-14

Picks:

1. `copy-right-now-4feeca13c6f2` score 1.350
   Page: https://www.gowayfind.com/about
   Problem: 23 pages show right now in visible text. Examples: https://www.gowayfind.com/about, https://www.gowayfind.com/guides/anna-maria-island-day-trip, https://www.gowayfind.com/guides/best-restaurants-disney-springs, https://www.gowayfind.com/guides/de-soto-national-memorial-bradenton, https://www.gowayfind.com/guides/sarasota-half-price-dining, https://www.gowayfind.com/guides/sarasota-rainy-day, https://www.gowayfind.com/guides/seaworld-orlando-christmas-celebration-2026, https://www.gowayfind.com/guides/siesta-key-vs-lido-key. Excerpt: wer one question honestly: what's actually worth your time, right now? Wayfind is an AI Local Decision Engine for Florida, founded in Saraso
   Expected metric: pages whose visible text contains the phrase
   Expected effect: Visible text on these pages no longer contains the phrase.
   PR: (not shipped yet)

2. `copy-best-5b0e19ecc63a` score 0.900
   Page: https://www.gowayfind.com/things-to-do/orlando
   Problem: 377 pages show the word best in body copy. Examples: https://www.gowayfind.com/things-to-do/orlando, https://www.gowayfind.com/things-to-do/tampa, https://www.gowayfind.com/things-to-do/anna-maria-island, https://www.gowayfind.com/guides, https://www.gowayfind.com/things-to-do/cortez, https://www.gowayfind.com/things-to-do/palmetto, https://www.gowayfind.com/restaurants/lakewood-ranch, https://www.gowayfind.com/restaurants/miami. Excerpt: The best things to do in Orlando, FL.
   Expected metric: pages whose body copy contains the word
   Expected effect: Body copy on these pages no longer contains the word.
   PR: (not shipped yet)

3. `rails-098329c41d11` score 0.450
   Page: https://www.gowayfind.com/things-to-do/sarasota
   Problem: /things-to-do/sarasota does not render the shared rail markers Florida uses (wf-rail, wf-rail-heading, and data-rail).
   Expected metric: market pages whose HTML renders the shared rail markers
   Expected effect: This page renders wf-rail, wf-rail-heading, and data-rail.
   PR: (not shipped yet)

Needs Gabe (not a pick):
- `copy-best-search-0a1a4e5f44ae` status needs_gabe
  Page: https://www.gowayfind.com/beaches/anna-maria-island
  Problem: 83 pages show the word best in a title, a meta description, or the page URL. 81 of them use it in a title or meta description. 7 URLs contain it: /best-beaches/manatee-sarasota, /best-beaches/orlando, /best-beaches/tampa, /guides/best-cuban-sandwich-tampa, /guides/best-hotels-near-magic-kingdom, /guides/best-restaurants-disney-springs, /why-locals-go/best-restaurants-tampa. Example title: Best Beaches in Anna Maria Island, FL (2026).

Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.
## 2026-12-21

Picks:

1. `copy-right-now-4feeca13c6f2` score 1.350
   Page: https://www.gowayfind.com/about
   Problem: 23 pages show right now in visible text. Examples: https://www.gowayfind.com/about, https://www.gowayfind.com/guides/anna-maria-island-day-trip, https://www.gowayfind.com/guides/best-restaurants-disney-springs, https://www.gowayfind.com/guides/de-soto-national-memorial-bradenton, https://www.gowayfind.com/guides/sarasota-half-price-dining, https://www.gowayfind.com/guides/sarasota-rainy-day, https://www.gowayfind.com/guides/seaworld-orlando-christmas-celebration-2026, https://www.gowayfind.com/guides/siesta-key-vs-lido-key. Excerpt: wer one question honestly: what's actually worth your time, right now? Wayfind is an AI Local Decision Engine for Florida, founded in Saraso.
   Expected metric: pages whose visible text contains the phrase
   Expected effect: Visible text on these pages no longer contains the phrase.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3712

2. `copy-best-5b0e19ecc63a` score 0.900
   Page: https://www.gowayfind.com/things-to-do/orlando
   Problem: 402 pages show the word best in body copy. Examples: https://www.gowayfind.com/things-to-do/orlando, https://www.gowayfind.com/florida-events, https://www.gowayfind.com/things-to-do/tampa, https://www.gowayfind.com/restaurants/lakewood-ranch, https://www.gowayfind.com/things-to-do/anna-maria-island, https://www.gowayfind.com/guides, https://www.gowayfind.com/restaurants/miami, https://www.gowayfind.com/restaurants/parrish. Excerpt: s New Year's Valentine's Spring Break ‹ Back to Wayfind The best things to do in Orlando, FL Plan a day in Orlando → Bookable highlights nea.
   Expected metric: pages whose body copy contains the word
   Expected effect: Body copy on these pages no longer contains the word.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3713

3. `rails-098329c41d11` score 0.450
   Page: https://www.gowayfind.com/things-to-do/sarasota
   Problem: /things-to-do/sarasota does not render the shared rail markers Florida uses (wf-rail, wf-rail-heading, and data-rail).
   Expected metric: market pages whose HTML renders the shared rail markers
   Expected effect: This page renders wf-rail, wf-rail-heading, and data-rail.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3714

Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.

Needs Gabe (not a pick):
- `copy-best-search-0a1a4e5f44ae` status needs_gabe
  Page: https://www.gowayfind.com/beaches/anna-maria-island
  Problem: 94 pages show the word best in a title, a meta description, or the page URL. Examples: https://www.gowayfind.com/beaches/anna-maria-island, https://www.gowayfind.com/beaches/bradenton, https://www.gowayfind.com/beaches/cortez, https://www.gowayfind.com/beaches/longboat-key, https://www.gowayfind.com/beaches/miami, https://www.gowayfind.com/beaches/palmetto, https://www.gowayfind.com/beaches/sarasota, https://www.gowayfind.com/beaches/siesta-key. Excerpt: Best Beaches in Anna Maria Island, FL (2026) | Real Reviews Best beaches in Anna. 79 of them use it in a title or meta description. 20 URLs contain it: /best-beaches/manatee-sarasota, /best-beaches/orlando, /best-beaches/tampa, /florida-events/fever-candlelight-the-best-of-frank-sinatra-fort-lauderdale-487917, /florida-events/fever-candlelight-the-best-of-frank-sinatra-miami-164778, /florida-events/fever-candlelight-the-best-of-frank-sinatra-miami-beach-148153, /florida-events/fever-candlelight-the-best-of-frank-sinatra-west-palm-beach-287426, /florida-events/fever-candlelight-the-best-of-hans-zimmer-clearwater-714563.
## 2026-12-22

Picks:

1. `past-listed-97139f071f3b` score 2.125
   Page: https://www.gowayfind.com/florida/this-weekend
   Problem: 1 listed event ended before 2026-12-22: Now Snowing Nightly in Celebration /florida-events/now-snowing-celebration-2026 (ended 2026-12-02).
   Expected metric: count of events on this page whose end date is before today (US Eastern)
   Expected effect: The count on this page is 0.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3722

2. `placeholder-05d15526f377` score 1.600
   Page: https://www.gowayfind.com/greenville-sc
   Problem: 2 photo placeholder or initials signals on this page (monogram 2, unavailable 0, fallback image 0, placeholder text 0).
   Expected metric: cards on this page whose media is initials or a photo placeholder
   Expected effect: That count is 0, or each remaining card is an intentional non-photo tile.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3723

3. `rails-3cce009594d8` score 0.450
   Page: https://www.gowayfind.com/florida/anna-maria-island
   Problem: /florida/anna-maria-island does not render the shared rail markers Florida uses (wf-rail, wf-rail-heading, and data-rail).
   Expected metric: market pages whose HTML renders the shared rail markers
   Expected effect: This page renders wf-rail, wf-rail-heading, and data-rail.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3724

Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.

Needs Gabe (not a pick):
- `copy-best-search-0a1a4e5f44ae` status needs_gabe
  Page: https://www.gowayfind.com/beaches/anna-maria-island
  Problem: 94 pages show the word best in a title, a meta description, or the page URL. Examples: https://www.gowayfind.com/beaches/anna-maria-island, https://www.gowayfind.com/beaches/bradenton, https://www.gowayfind.com/beaches/cortez, https://www.gowayfind.com/beaches/longboat-key, https://www.gowayfind.com/beaches/miami, https://www.gowayfind.com/beaches/palmetto, https://www.gowayfind.com/beaches/sarasota, https://www.gowayfind.com/beaches/siesta-key. Excerpt: Best Beaches in Anna Maria Island, FL (2026) | Real Reviews Best beaches in Anna. 79 of them use it in a title or meta description. 20 URLs contain it: /best-beaches/manatee-sarasota, /best-beaches/orlando, /best-beaches/tampa, /florida-events/fever-candlelight-the-best-of-frank-sinatra-fort-lauderdale-487917, /florida-events/fever-candlelight-the-best-of-frank-sinatra-miami-164778, /florida-events/fever-candlelight-the-best-of-frank-sinatra-miami-beach-148153, /florida-events/fever-candlelight-the-best-of-frank-sinatra-west-palm-beach-287426, /florida-events/fever-candlelight-the-best-of-hans-zimmer-clearwater-714563.
## 2026-12-23

Picks:

1. `slow-252671b599a8` score 0.300
   Page: https://www.gowayfind.com/restaurants/tampa
   Problem: This URL took 4431 ms to read, over the 4000 ms lead threshold.
   Expected metric: server response time for this URL
   Expected effect: A repeat read finishes under 4 seconds.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3769

2. `slow-3749565d6b39` score 0.300
   Page: https://www.gowayfind.com/restaurants/st-petersburg
   Problem: This URL took 4159 ms to read, over the 4000 ms lead threshold.
   Expected metric: server response time for this URL
   Expected effect: A repeat read finishes under 4 seconds.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3773

3. `slow-9206c6d8f4b1` score 0.300
   Page: https://www.gowayfind.com/restaurants/anna-maria-island
   Problem: This URL took 4183 ms to read, over the 4000 ms lead threshold.
   Expected metric: server response time for this URL
   Expected effect: A repeat read finishes under 4 seconds.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3777

Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.

Needs Gabe (not a pick):
- `copy-best-search-0a1a4e5f44ae` status needs_gabe
  Page: https://www.gowayfind.com/beaches/anna-maria-island
  Problem: 93 pages show the word best in a title, a meta description, or the page URL. Examples: https://www.gowayfind.com/beaches/anna-maria-island, https://www.gowayfind.com/beaches/bradenton, https://www.gowayfind.com/beaches/cortez, https://www.gowayfind.com/beaches/longboat-key, https://www.gowayfind.com/beaches/miami, https://www.gowayfind.com/beaches/palmetto, https://www.gowayfind.com/beaches/sarasota, https://www.gowayfind.com/beaches/siesta-key. Excerpt: Best Beaches in Anna Maria Island, FL (2026) | Real Reviews Best beaches in Anna. 78 of them use it in a title or meta description. 20 URLs contain it: /best-beaches/manatee-sarasota, /best-beaches/orlando, /best-beaches/tampa, /florida-events/fever-candlelight-the-best-of-frank-sinatra-fort-lauderdale-487917, /florida-events/fever-candlelight-the-best-of-frank-sinatra-miami-164778, /florida-events/fever-candlelight-the-best-of-frank-sinatra-miami-beach-148153, /florida-events/fever-candlelight-the-best-of-frank-sinatra-west-palm-beach-287426, /florida-events/fever-candlelight-the-best-of-hans-zimmer-clearwater-714563.

## 2026-12-28

Scan: `node scripts/improvement-scan.mjs` exit 0. Complete. 2387 sitemap URLs. Weights unchanged: no category produced a measurable result.

Holiday week traffic confounds every before and after comparison. Measured effect is separate from the expected effect.

### Measured `copy-right-now-4feeca13c6f2` on 2026-12-28
Measured effect: Before 2026-12-15 to 2026-12-20, /about had 1 pageview. After 2026-12-22 to 2026-12-27, 0. Not enough data. Live body has no "right now" or "real time". The fix holds.
Lesson: copy_rule_violation fixes hold live, but these pages get almost no traffic, so measure copy fixes by rule compliance, not metrics.
Weight copy_rule_violation: 1 -> 1

### Measured `copy-best-5b0e19ecc63a` on 2026-12-28
Measured effect: Before 2 pageviews, after 1. Not enough data. Live Orlando body still shows best inside Wayfind award labels. The earlier prose fix partly holds.
Lesson: copy_rule_violation fixes hold live, but these pages get almost no traffic, so measure copy fixes by rule compliance, not metrics.
Weight copy_rule_violation: 1 -> 1

### Measured `rails-098329c41d11` on 2026-12-28
Measured effect: Before 6 pageviews, 6 users, 0 outbound clicks. After 22 pageviews, 16 users, 13 exits, 0 outbound clicks. Pageviews rose, but holiday traffic and a tiny sample mean no attributable change. Outbound clicks had no measurable change. Live page still renders wf-rail, wf-rail-heading, and data-rail.
Lesson: layout_ux_inconsistency: Sarasota rails held and pageviews rose, but outbound clicks did not change and holiday traffic confounds the comparison.
Weight layout_ux_inconsistency: 1 -> 1

### Measured `slow-252671b599a8` on 2026-12-28
Measured effect: Before 2026-12-19 to 2026-12-22, 0 pageviews. After 2026-12-24 to 2026-12-27, 1. Not enough data. A live read finished under 4 seconds.
Lesson: page_404_or_slow reads are now under 4 seconds, and traffic is too thin to see an engagement effect.
Weight page_404_or_slow: 1 -> 1

### Measured `slow-3749565d6b39` on 2026-12-28
Measured effect: 0 pageviews before and after. Not enough data. A live read finished under 4 seconds.
Lesson: page_404_or_slow reads are now under 4 seconds, and traffic is too thin to see an engagement effect.
Weight page_404_or_slow: 1 -> 1

### Measured `slow-9206c6d8f4b1` on 2026-12-28
Measured effect: 0 pageviews before and after. Not enough data. A live read finished under 4 seconds.
Lesson: page_404_or_slow reads are now under 4 seconds, and traffic is too thin to see an engagement effect.
Weight page_404_or_slow: 1 -> 1

### Measured `rails-3cce009594d8` on 2026-12-28
Measured effect: Before 0 pageviews, after 1. Not enough data. Live rail markers present.
Lesson: layout_ux_inconsistency: the rail markers held, and traffic is too thin to measure engagement.
Weight layout_ux_inconsistency: 1 -> 1

### Measured `placeholder-05d15526f377` on 2026-12-28
Measured effect: Before 1 pageview, after 0. Not enough data. Live first 512 KB of HTML has no data-photo-fallback="unavailable" and no "Photo not available". The 2026-12-28 scan did not flag a placeholder on this page.
Lesson: broken_or_placeholder_image: not enough data.
Weight broken_or_placeholder_image: 1 -> 1

### Measured `past-listed-97139f071f3b` on 2026-12-28
Measured effect: Before 2 pageviews and 2 outbound clicks. After 2 pageviews and 0 outbound clicks. Not enough data. The 2026-12-28 scan did not flag a past event on /florida/this-weekend.
Lesson: expired_or_past_event: not enough data.
Weight expired_or_past_event: 1 -> 1

General lesson: pick pages with real traffic so a 3 to 7 day window can measure them.

Picks:

1. `copy-best-shared-labels-20261228` score 0.900
   Page: https://www.gowayfind.com/things-to-do/sarasota
   Problem: Shared rail labels and Wayfind award names still say best in body copy, including Today's Best Options, Best Breakfast Picks, Best Theme Park, and Best Escape Room.
   Expected metric: scan copy-best count on body copy
   Expected effect: Body copy on the affected pages no longer contains best from these shared labels.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3912

2. `hotels-nearby-empty-path-20261228` score 1.400
   Page: https://www.gowayfind.com/hotels-nearby
   Problem: On 2026-12-27 Eastern, /hotels-nearby had 62 pageviews from 62 people, 0 outbound clicks, and 0 page_exit events. A visit with no map point is a dead end.
   Expected metric: outbound clicks and page_exit per visitor on /hotels-nearby
   Expected effect: A visit with no map point has a working path to hotel cards and Check rates.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3913

3. `home-first-town-action-20261228` score 1.200
   Page: https://www.gowayfind.com/
   Problem: On 2026-12-27 Eastern, / had 128 pageviews, 118 people, median active time 1.1 s, and 1 outbound click. A first phone visit sees ticket cards before the town search.
   Expected metric: median page_active_time and outbound or detail_open per visitor on /
   Expected effect: A first visit shows a clear town search action on the first screen.
   PR: https://github.com/wallstreethyena/Wayfind/pull/3914

Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.

Needs Gabe (not a pick):
- `copy-best-search-0a1a4e5f44ae` status needs_gabe
  Page: https://www.gowayfind.com/beaches/anna-maria-island
  Problem: 98 pages show the word best in a title, a meta description, or the page URL.
