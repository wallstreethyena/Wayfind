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
   Problem: 377 pages show the word best in visible text. Examples: https://www.gowayfind.com/things-to-do/orlando, https://www.gowayfind.com/things-to-do/tampa, https://www.gowayfind.com/things-to-do/anna-maria-island, https://www.gowayfind.com/things-to-do/cortez, https://www.gowayfind.com/things-to-do/palmetto, https://www.gowayfind.com/restaurants/lakewood-ranch, https://www.gowayfind.com/restaurants/miami, https://www.gowayfind.com/restaurants/venice. Excerpt: Best Things to Do in Orlando, FL (2026) | Real Reviews Best things to do in Orla
   Expected metric: pages whose visible text contains the word
   Expected effect: Visible text on these pages no longer contains the word.
   PR: (not shipped yet)

3. `rails-098329c41d11` score 0.450
   Page: https://www.gowayfind.com/things-to-do/sarasota
   Problem: /things-to-do/sarasota does not render the shared rail markers Florida uses (wf-rail, wf-rail-heading, and data-rail).
   Expected metric: market pages whose HTML renders the shared rail markers
   Expected effect: This page renders wf-rail, wf-rail-heading, and data-rail.
   PR: (not shipped yet)

Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.
