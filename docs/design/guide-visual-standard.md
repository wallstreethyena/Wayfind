# Wayfind Guide Visual Standard (GVS v1)

Owner directive, 2026-09-22: "i want all of our guides to use this style
https://www.onlyinyourstate.com/florida … all of the guides need to look premium
like this and there needs to be a rule and instruction on the site that will
always leverage this standard for all of our guides … never create pictures like
that ever again" (said of tall, uneven photo strips), plus "dont change the main
page — only the guide and blogs".

This file IS that rule. Every guide and blog article on Wayfind complies with it.
`scripts/check-guide-visual-standard.mjs` enforces the machine-checkable claims
and blocks CI when a page drifts. Surfaces outside `app/guides/**` (the home app
shell, city and category landing pages) are out of scope and must not be
restyled to match.

Owner update, 2026-09-24: guide and blog recommendations must be shown with
beautiful, generous photographs instead of embedded discovery place cards.
Each numbered pick shows one relevant `GuideFigure` before its prose and
insider note. Supplemental editorial venue lists use the same photo treatment.
Keep the pick number, title, real place links, photo credit and required licence.
Do not repeat the same image in a figure and a card. This is the narrow editorial
exception to AGENTS §14; separate interactive discovery maps and all
non-editorial cards retain their established appearance and controls.

## GVS-1. Image shapes are fixed by role, never by the photo

| Role | Ratio | Where |
| --- | --- | --- |
| Article hero | 3:2, capped at 72vh or 660px | `EditorialStandard` uses the UTC Holidays photo rail |
| Numbered pick photo | 16:9 | every pick in a guide body |
| Gallery tile | 1:1 | multi-photo galleries (e.g. Pinto's) |
| Index card | 16:10 | `/guides` grid |

No masonry, no `column-count`, no per-photo heights, no ratio outside this table.
The only exception is an interactive map canvas (a `*MapCanvas` container that
pins are positioned over): it keeps its illustration's own ratio, because any
other ratio would put every pin in the wrong place. See GVS-7.
A photo that does not fit its frame is cropped by `object-fit:cover`, never
allowed to set the row height.

## GVS-2. The five-rule CSS set (the `height:auto` trap)

Every guide body, gallery, and index image with a fixed ratio ships all five
declarations together. The shared editorial hero sets its ratio and height
limit on the media container and crops the image inside it.

```css
aspect-ratio: <role ratio>;
width: 100%;
height: auto;      /* REQUIRED */
object-fit: cover;
display: block;
```

`height:auto` is mandatory because `GuidePhoto` emits the photo's intrinsic
`width`/`height` as HTML attributes. Those attributes are a presentation hint
that gives the box a definite height, and a definite height defeats
`aspect-ratio` silently. That is exactly how the Pinto's gallery shipped as
tall strips on 2026-09-22. If you add an `aspect-ratio` to a guide image and do
not add `height:auto`, the guard fails the build.

## GVS-3. Caption and credit under every photo

Directly under the photo, 8px gap, 13px, muted, never over the image:

    Caption sentence. Photo: Credit

The credit links to the source. A license code (CC BY-SA 4.0, Unsplash License,
Pexels License, or a permission line) follows when the licence requires it. A
Google place photo carries the attribution its provider returns. Captions
describe only what is visible in the frame; a photo that does not show the named
place says so in its own words ("Illustrative photo. …"), per
`lib/guideImagePolicy.js`. Keep the description, linked photographer and licence
visible. Put longer image-editing and adaptation notices in the native
“Photo details” disclosure immediately below, once, so required provenance
remains available without overwhelming the article.

## GVS-4. Article shape

Hero → intro (the useful answer) → contents → numbered picks → plan-your-visit
facts → FAQ → related guides. Picks are numbered `01`, `02` … in the accent
colour, photo first, then prose, then the insider note. Text measure stays at or
under 68 characters (about 720px). Section rhythm is 64px desktop, 48px mobile,
on an 8px base.

## GVS-5. Photography ladder for picks (free first, honest always)

1. An owned or permission-granted photo of that exact place
   (`public/places/**`, `lib/curatedOwnedPlacePhotos.js`, credited in
   `CREDITS.md`).
2. The place's own photo, but only when Wayfind already holds it (cache or
   inventory). A guide must never trigger a paid Google lookup: a miss renders
   no photo rather than escalating to spend, and `/api/photo?ref=` is never
   used from a guide. Large place photos carry the provider's attribution in
   the caption line.
3. A licensed photo (Wikimedia CC, Unsplash, Pexels) that genuinely depicts that
   place.
4. A reviewed, licensed contextual photograph relevant to the pick's subject.
   The caption begins "Illustrative" and names its topic (for example,
   "Illustrative beach photo."). Its alt text describes what is visible and
   makes clear that the named recommendation is not pictured. Keep the real
   photographer, source and licence together below the image. Never assign
   this photograph the venue's place id or use it as evidence of that venue.

Owner update, 2026-10-15: "everythign needs to have pictures go to unsplash.com
for free phots or istock or adopbe stock photos". This replaces the previous
typography-only fourth rung for editorial guide and blog recommendations.
Exact-place photographs remain first. Context media must fit the topic; it is
never an arbitrary filler image and never authorizes a paid purchase. Seasonal
editorial pages use the same credited photographs at their content sections,
rather than adding a decorative image to every paragraph.

When an exact-place source fails to load or decode, replace its image, alt,
caption, photographer and licence together with the local contextual record.
Do not leave the original venue credit under a different photograph. A failed
fallback does not retry indefinitely. The coverage guard decodes every local
context asset and checks every guide pick's available final rung.

## GVS-6. Nothing renders blank

Every image box reserves its ratio before the bytes arrive, so a guide never
shows a black hole while the hero loads and never shifts layout after it does.
The hero is eager and high priority. Everything below the fold is lazy.

## GVS-7. One implementation, no local re-styling

Guides render through the shared guide components. A guide with its own folder
(Pinto's farm map, the fall explorer, the Universal and Disney park maps) keeps
its custom module as a child of the standard shell; it does not fork the shell.

The page frame is the UTC Holidays layout (`docs/GUIDE_BLOG_STANDARD.md`,
`app/components/EditorialStandard.js`). Owner, 2026-11-23: guide and blog pages
must look like `/florida-events/utc-holidays-2026`, and that appearance is
locked by `scripts/check-editorial-standard.mjs`. Dedicated routes still enter
through `app/components/GuideStandardShell.js` (owner, 2026-11-18: "make
sure we have a uniform standard look and dont allow any other blogs or guide to
be created that does not fit our standards"). The shell now renders that shared
frame, then the byline, "In this guide", the partner disclosure, and the
guide's numbered `GuideSection` blocks. Pick photos stay on `GuideFigure`.
Guide section CSS is `lib/guideStandardCss.js`, the same rules the `[slug]` template
renders. `scripts/check-guide-standard.mjs` fails the build when a dedicated
route skips the shell or `GuideSection`, imports `EditorialStandard` directly,
declares its own Article/BreadcrumbList schema, re-styles a `.wf-guide-*`
selector, or when a parallel `app/blog` style route appears. Raw `<img>` in `app/guides/**` is
not allowed outside `GuidePhoto`. One narrow exemption: an interactive map
canvas (the base layer that pins sit on, such as the Pinto's illustrated farm
map) is not editorial photography. It may use a plain `<img>` only when the tag
declares `data-guide-map-canvas` and carries an explicit width, height and alt.

## GVS-8. Scope

Guides and blog articles only. The home page, the app shell and the commercial
landing pages are explicitly out of scope, by owner instruction.

## Changing this standard

Edit this file and the guard in the same commit, with the owner's decision
quoted. The guard's baseline file is a shrinking list: slugs may leave it, never
join it.
