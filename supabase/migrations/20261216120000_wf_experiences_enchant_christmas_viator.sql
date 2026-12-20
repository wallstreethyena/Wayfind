-- Enchant Christmas St. Petersburg on Viator (5502830P10), supplied by
-- Enchant Christmas LLC, the organizer itself. Read on viator.com 2026-12-16:
-- admission to the Enchant Christmas Experience at Tropicana Field, Check
-- Availability live, from $30.26, free cancellation up to 24 hours.
-- /api/commerce/go resolves Viator offers from wf_experiences, so the event's
-- ticket button (lib/eventTicketDeals.js) needs this catalog row. The nightly
-- Viator refresh only upserts, so it never removes this row; it may refresh it.
-- No categories: the row exists to resolve the event button, not to join the
-- St. Petersburg experience rails.
-- Rollback: delete from public.wf_experiences where product_code = '5502830P10';
insert into public.wf_experiences
  (product_code, provider, dest_id, city, categories, title, product_url, from_price, duration_min, flags, selling_out, affiliate_provider)
values
  ('5502830P10', 'viator', '5403', 'St. Petersburg', '{}',
   'Enchant Christmas St. Petersburg',
   'https://www.viator.com/tours/St-Petersburg/Enchant-Christmas-St-Petersburg-Ticket/d5403-5502830P10?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   30, 120, '{FREE_CANCELLATION}', false, 'viator')
on conflict (product_code) do nothing;
