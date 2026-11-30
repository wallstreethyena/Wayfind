-- Expand the signup allowlist before publishing the new area options.
begin;

alter table public.wf_newsletter_subscribers
  drop constraint wf_newsletter_subscribers_region_check,
  add constraint wf_newsletter_subscribers_region_check check (region in (
    'tampa', 'sarasota', 'orlando', 'miami',
    'jacksonville', 'fort-myers', 'fort-lauderdale', 'west-palm-beach',
    'lakeland', 'melbourne', 'port-st-lucie', 'daytona-beach',
    'st-augustine', 'gainesville', 'ocala', 'tallahassee',
    'pensacola', 'destin', 'panama-city-beach', 'key-west',
    'port-charlotte', 'the-villages'
  ));

commit;
