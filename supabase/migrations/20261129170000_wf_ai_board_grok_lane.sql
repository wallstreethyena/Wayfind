-- Grok's lane on the AI team board (owner Gabe, 2026-11-29).
-- The original seed wrote "Not decided yet" and does not update on conflict.
-- This replaces only that placeholder. A lane already rewritten is left alone.
--
-- No new grants, no policies. The board stays service-role only.
-- Reverse:
--   update public.wf_ai_board_lanes
--      set owns = 'Not decided yet', updated_at = now()
--    where provider = 'grok'
--      and owns = 'Live X buzz and Florida trend checks';

update public.wf_ai_board_lanes
   set owns = 'Live X buzz and Florida trend checks',
       updated_at = now()
 where provider = 'grok'
   and owns = 'Not decided yet';
