# Peak traffic profile

Export 28 to 90 contiguous days of production CDN requests at one-minute resolution. Scope the export to the Wayfind app and the user-facing HTML and API paths in the load suite. Preserve an origin count for each class of CDN request and keep background jobs in a separate input to the test. Exclude static assets from this request profile and verify their cache behavior in the browser suite.

Supply one JSON document with `environment: "production"` and a `minutes` array in UTC order. Each row has an ISO UTC minute boundary `at` and a `routes` object. The required families are `landing`, `rails`, `search`, `detail`, `map`, `write`, `redirect` and `other`. Each family has integer `requests` and `origin` counts. Include explicit zeros from the complete export. A missing minute or unavailable origin count fails validation. Supply `campaignForecastRps` only when a forecast has been approved.

```bash
node ops/performance/peak-traffic.mjs traffic.json > peak-profile.json
node --test ops/performance/peak-traffic.test.mjs
```

The report preserves the exact highest five-minute window and its route and origin mix. It also records the individual highest minute. The planned rate is the greater of measured five-minute RPS and the forecast. Scenario rates are required request arrival rates per minute, rounded up. Drive them against the isolated, production-shaped environment and compare warm, cold and fault conditions independently. The report is a required input to a capacity result.
