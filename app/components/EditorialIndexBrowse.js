"use client";
// app/components/EditorialIndexBrowse.js — the filter bar over the published
// Editorial Index cards: region, city, neighborhood, category, occasion and
// why-locals-go reason. Cards arrive already gated (lib/editorialIndex.js
// hubCards + cardModel), so this file only narrows what is shown.
import { useMemo, useState } from "react";
import EditorialIndexCard from "./EditorialIndexCard";
import styles from "./EditorialIndex.module.css";

const ALL = "";

function options(cards, pick) {
  const seen = new Map();
  for (const c of cards) for (const v of [].concat(pick(c) || [])) if (v && !seen.has(v)) seen.set(v, true);
  return [...seen.keys()].sort((a, b) => a.localeCompare(b));
}

function Select({ id, label, value, onChange, values, labels }) {
  if (values.length < 2) return null;
  return (
    <label className={styles.filter} htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value={ALL}>All</option>
        {values.map((v) => <option key={v} value={v}>{labels ? labels[v] || v : v}</option>)}
      </select>
    </label>
  );
}

export default function EditorialIndexBrowse({ cards, categoryLabels, occasionLabels, whyLabels }) {
  const [f, setF] = useState({ region: ALL, city: ALL, neighborhood: ALL, category: ALL, occasion: ALL, why: ALL });
  const set = (k) => (v) => setF((prev) => ({ ...prev, [k]: v }));
  const shown = useMemo(() => cards.filter((c) =>
    (!f.region || c.region === f.region) &&
    (!f.city || c.city === f.city) &&
    (!f.neighborhood || c.neighborhood === f.neighborhood) &&
    (!f.category || c.category === f.category) &&
    (!f.occasion || c.occasions.includes(f.occasion)) &&
    (!f.why || c.whyTags.includes(f.why))), [cards, f]);
  const active = Object.values(f).some(Boolean);
  return (
    <div>
      <div className={styles.filterBar} role="search" aria-label="Filter places">
        <Select id="ei-region" label="Region" value={f.region} onChange={set("region")} values={options(cards, (c) => c.region)} />
        <Select id="ei-city" label="City" value={f.city} onChange={set("city")} values={options(cards, (c) => c.city)} />
        <Select id="ei-hood" label="Neighborhood" value={f.neighborhood} onChange={set("neighborhood")} values={options(cards, (c) => c.neighborhood)} />
        <Select id="ei-cat" label="Type" value={f.category} onChange={set("category")} values={options(cards, (c) => c.category)} labels={categoryLabels} />
        <Select id="ei-occ" label="Occasion" value={f.occasion} onChange={set("occasion")} values={options(cards, (c) => c.occasions)} labels={occasionLabels} />
        <Select id="ei-why" label="Why locals go" value={f.why} onChange={set("why")} values={options(cards, (c) => c.whyTags)} labels={whyLabels} />
        {active ? <button type="button" className={styles.clearBtn} onClick={() => setF({ region: ALL, city: ALL, neighborhood: ALL, category: ALL, occasion: ALL, why: ALL })}>Clear filters</button> : null}
      </div>
      <p className={styles.count} aria-live="polite">{shown.length} {shown.length === 1 ? "place" : "places"}</p>
      {shown.length ? (
        <div className={styles.grid}>
          {shown.map((c, i) => <EditorialIndexCard key={c.id} card={c} headingLevel={3} priority={i === 0} />)}
        </div>
      ) : (
        <p className={styles.empty}>Nothing matches all of those yet. Try clearing one filter.</p>
      )}
    </div>
  );
}
