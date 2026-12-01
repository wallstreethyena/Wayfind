-- Owner-asserted category for a name-based place request (lib/placeNameIngest.js
-- requestAnchor). Same meaning as an entry in data/anchors.json: used when
-- Google's types do not say what the place is. Additive; RLS and grants on the
-- table are unchanged (service role only).
-- Rollback: alter table public.wf_place_name_requests drop column anchor_tags, drop column anchor_category;
alter table public.wf_place_name_requests
  add column if not exists anchor_category text
    check (anchor_category in ('food','nightlife','attractions','beach','hotels','shopping')),
  add column if not exists anchor_tags text[];
