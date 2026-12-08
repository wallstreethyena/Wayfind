# Local Page Usefulness Standard — Wayfind Florida Place Pages (2026-12-07)

**Owner Contract:** Every kept `/places/{slug}` page and consolidated Florida town/city hub must be genuinely useful to someone deciding where to go today or this weekend — never a thin Google Places wrapper.  
**Code Enforcement:** `lib/placeUsefulness.js` (`assessPlaceUsefulness`, `placeSourcingProvenance`, `hasUnverifiedFirstPersonClaim`), `lib/placeEligibility.js`, `lib/placePage.js`, and `scripts/test-seo-20261207-places-quality.mjs`.  
**Content Priority Queue:** Cross-referenced directly with `@growth-kit`'s Tier 1–4 rollout queue in `seo-growth-kit.md` (§6).

---

## 1. The 6-Point Local Page Usefulness Standard

Every prioritized Florida place page is evaluated against six practical visitor questions using **only verified, held data** (empty sections render nothing rather than guessing):

| # | Visitor Question | Code Surface & Data Source | Strict Honesty Rule |
|---|---|---|---|
| **1** | **Why choose it & who enjoys it** | `p.description` (editorial `why_here` / guide blurb / Atlas `knownFor + whyGo`), `p.standout` ("What makes it unique"), `p.vibeCheck` ("The vibe"), `p.bestFor` ("Who it's for") | Concrete local differentiators only; never generic hype ("something for everyone", "worth a look"). |
| **2** | **Realistic budget** | `p.admission`, `p.isFree`, `p.priceBand` (`lib/atlasDecisionEnrichment.js`), `p.priceSummary` / `p.price`, rendered under **"Practical details -> Typical budget"** in `lib/placePage.js` | Show exact dollar figures or "Free entry" **only** when backed by a verified official/Atlas enrichment record. Never guess dollar prices. |
| **3** | **When to go** | `p.bestTime` ("When to go"), `p.duration` ("Typical visit"), `p.hours` ("Hours"), `p.seasonalClosure` | Ground in verified opening hours, seasonal windows, and real local arrival tips. Never fabricate "open right now" claims on static pages. |
| **4** | **Parking info** | `<PlaceParkingMap place={p} />` (`app/components/PlaceParkingMap.js`, `docs/venue-parking.md`) + verified `p.localTip` / `p.watchOut` parking notes where held | Reuse `PlaceParkingMap` for nearby blue `P` parking pins and Apple/Google directions. Per `docs/venue-parking.md`, **never invent parking lot fees, hours, or public-access rules** from raw map pins. |
| **5** | **Rainy-day / weather note** | Verified `p.weatherNote`, `p.watchOut` ("Good to know"), or `p.localTip` covering indoor/covered/shaded vs. exposed outdoor realities & nearby rain backups | Crucial in Florida; state only verified venue realities (e.g., open-air pier, covered patio, air-conditioned museum). |
| **6** | **Nearby pairing activity** | `featuredInFor(p, { city })` (`lib/placeFeaturedIn.js`): **"On Wayfind -> Nearby on Wayfind"** (up to 6 durably eligible spots within 10 mi), city hubs, culture hubs, creator pages, and guide links | Every pairing must resolve to an actual verified Wayfind destination or indexable hub — never guessed distances or dead links. |

---

## 2. Mandatory Provenance & Honest Sourcing Contract

Wayfind **never fabricates personal visits**. `placeSourcingProvenance(id)` in `lib/placeUsefulness.js` assigns one of two explicit labels by **exact Google `place_id`** (never fuzzy name match) and surfaces it in `lib/placePage.js`:

1. **`team_visit` (ONLY verified `@cindy.selects` first-hand Wayfind video coverage by exact `place_id`):**
   > *"Sourcing: Includes first-hand notes from Wayfind's @cindy.selects video coverage alongside verified venue details and public Google listings. Wayfind is an independent guide, not affiliated with the places listed. Confirm hours and prices before you go."*
2. **`editorial_sourced` (Default for every venue NOT personally visited by the Wayfind team):**
   > *"Sourcing: Compiled from Wayfind editorial research, official venue details, and public Google listings (not a personal team visit). Wayfind is an independent guide, not affiliated with the places listed. Confirm hours and prices before you go."*

`hasUnverifiedFirstPersonClaim(text, sourcingKind)` enforces that `editorial_sourced` copy never uses unverified first-person visit phrases (`"we visited"`, `"when we went"`, `"on our visit"`, `"our favorite dish"`, etc.).

---

## 3. Rollout Priority Queue (Aligned with `@growth-kit` §6.2)

Enrichment of remaining missing usefulness fields (`admission`/`isFree`, `bestTime`, `weatherNote`, verified parking tips) follows this exact 4-tier order:

1. **Tier 1 (Weeks 1–2 — Gulf Coast Beachheads & Sarasota–Bradenton Home Market):**
   - Team-visited `@cindy.selects` spots first (*Ryan's Coffee House*, *Tuscan Hills Coffee Company*, *ATRIA Cafe*, *Joy Coffee*, *Orange Blossom Coffee*, *Hashtag Café*, *Riviera French Café*, *Fruitville Grove*, etc.).
   - Clearly sourced Gulf Coast flagships (*Siesta Beach*, *Lido Beach*, *Coquina Beach*, *Marie Selby Botanical Gardens*, *The Bay Park*, *The Bishop Museum*, *Myakka River State Park*, *Oscar Scherer State Park*, *Historic Spanish Point*, *De Soto National Memorial*, *Venice Fishing Pier*).
2. **Tier 2 (Weeks 2–4 — Tampa Bay & Pinellas):**
   - Team-visited spots (*Rreal Tacos Downtown Tampa*, *SpookEasy Lounge*, *Café Soleil*) + clearly sourced flagships (*Oxford Exchange*, *Glazer Children's Museum*, *Tampa Riverwalk*, *St. Pete Pier*, *Fort De Soto*, *Clearwater Beach*).
3. **Tier 3 (Weeks 4–6 — Central Florida & Springs):**
   - Team-visited spots (*Jabal Coffee House*, *Dolce*) + clearly sourced flagships (*Gatorland*, *Harry P. Leu Gardens*, *Lake Eola Park*, *Mead Botanical Garden*, *Bok Tower Gardens*, *Orlando Science Center*, *Blue Spring State Park*).
4. **Tier 4 (Weeks 6–8 — South Florida, First Coast & Keys):**
   - Clearly sourced flagships with explicit `editorial_sourced` labeling (*Lummus Park*, *Sunny's Steakhouse*, *Vizcaya*, *Castillo de San Marcos*, *Key West* & *Naples* anchors).
