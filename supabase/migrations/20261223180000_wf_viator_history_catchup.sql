-- Replay the Viator affiliate booking feed from the beginning of history.
--
-- Root cause (2026-12-23): wf_viator_sync_state started on 2026-11-06 with a
-- 24-hour modified-since lookback. Viator's /bookings/modified-since feed only
-- returns events inside that window, so the three 2026-10-28 confirmations
-- never entered wf_viator_bookings. One of those bookings later emitted an
-- AMENDMENT (2026-11-14) and a CUSTOMER_CANCELLATION (2026-12-17); those
-- events carry no price fields, so the stored row has no amounts.
--
-- Viator documents that a first ingest (and a full replay) must omit both
-- `cursor` and `modified-since`. This flag tells the sync job to do that
-- until the last page of history arrives, then resume cursor polling.
--
-- Additive. Does not rewrite booking rows. The next successful cron run
-- after this file is applied performs the replay. Rollback: drop the column
-- and leave next_cursor as-is.

alter table public.wf_viator_sync_state
  add column if not exists history_caught_up boolean not null default false;

comment on column public.wf_viator_sync_state.history_caught_up is
  'False until /partner/bookings/modified-since has been replayed with neither cursor nor modified-since. While false, the sync job ignores a stored cursor and starts from Viator affiliate history (bookings after 2025-09-01).';

update public.wf_viator_sync_state
   set history_caught_up = false,
       next_cursor = null
 where id = 1;
