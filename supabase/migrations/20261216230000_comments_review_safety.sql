-- Community takes safety (App Store guideline 1.2, owner go-ahead 2026-12-16).
--
-- 1. hidden_at / hidden_reason: a reported post is hidden from everyone at once
--    (set by /api/reviews/report with the service role); the team clears
--    hidden_at to restore a post that was reported by mistake.
-- 2. Posting now goes through /api/reviews/post, which runs the content filter
--    and writes with the service role. The browser's own insert and update
--    policies are removed so nobody can skip the filter by calling the REST API
--    directly. Members keep deleting their own posts from the browser.
-- 3. Public reads skip hidden posts; a member still sees their own.
--
-- Reverse: drop the two columns' use by restoring the dropped policies:
--   create policy comments_insert_own on public.comments for insert with check (auth.uid() = user_id);
--   create policy comments_update_own on public.comments for update using (auth.uid() = user_id);
--   alter policy comments_read on public.comments using (true);

alter table public.comments add column if not exists hidden_at timestamptz;
alter table public.comments add column if not exists hidden_reason text;

drop policy if exists comments_insert_own on public.comments;
drop policy if exists comments_update_own on public.comments;

drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments
  for select
  using (hidden_at is null or (select auth.uid()) = user_id);
