# WAY-9: Measurement v2

This companion change makes guide and event actions auditable while preserving the original Measurement v1 definitions and historical query evidence. It is a candidate implementation. The production deployment timestamp is null until an actual deployment is verified.

## Implementation and queries

- [Application specification](application-spec.md): exact components/handlers, shared content identity, event payloads, persistence outcomes, inline map/directions tracking, audience evidence and release checks.
- [PostHog specification](posthog/README.md): v2 cohort, observation policy, exact pilot identities, separate action series, raw/external/unknown/excluded views, and query validation.
- [Versioned configuration](posthog/query_config.json): locked UTC/Pacific calendars and deployment/maturity evidence fields.
- [Query renderer](posthog/build_queries.py) and [query templates](posthog/queries/): native visits, separate action series and event-quality/raw parity counts.

## Measurement boundaries

The original onsite baseline remains `[2026-10-31T00:00:00Z, 2026-11-28T00:00:00Z)`. The nine new guides are **Not published** in that baseline. The 42-elapsed-day onsite cutoff is `2027-01-09T03:12:43Z` (`2027-01-08 22:12:43 America/New_York`).

The Pacific Search Console companion uses October 30–November 26 for the clean 28-day baseline, November 27 as a separate transition, November 28–December 25 for 28 full postlaunch dates, and November 28–January 8 for the 42-day series. Search sign-off requires verified settlement through January 8 Pacific. Search page totals and query rows remain separate.

Do not relabel predeployment events as v2. The renderer requires real deployment evidence and an explicit extraction timestamp; it reports partial coverage and unknown ingestion maturity where appropriate. A merged PR is not a production deployment timestamp.

Keep successful local saves, successful server saves, unsaves, failures and pending/unobserved results separate. Generic map opens, explicit directions, guide map/directions CTAs, official nonmonetized planning CTAs, monetized guide CTAs and commerce CTAs are distinct series. Monetized guide and commerce rows can describe the same activation and must never be summed.

## Review state

Focused application regression tests and existing native analytics tests pass locally. Full repository guards, JSX checks, Next build and rendered mobile/preview verification remain release gates in a complete checkout. Synthetic PostHog query fixtures validate definitions; they are not observed production v2 performance. Private analytics and database receipts remain in the WAY-9 evidence package, outside this source change.
