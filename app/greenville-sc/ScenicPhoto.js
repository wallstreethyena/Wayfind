"use client";

import { useState } from "react";
import Image from "next/image";
import styles from "./market.module.css";

// Local files retain the original 3:2 composition. Unsplash License, Dec. 13, 2026.
const photos = {
  falls: {
    label: "Falls Park",
    file: "/greenville/falls-park.webp", width: 1680, height: 1120,
    alt: "The Reedy River spills over the rocks below Greenville’s downtown skyline.",
    author: "Brad Shortridge", source: "https://unsplash.com/photos/a-waterfall-in-the-middle-of-a-park-with-buildings-in-the-background-NUKwotImP6U",
  },
  charlotte: {
    label: "Charlotte", file: "/greenville/charlotte-dusk.webp", width: 1200, height: 800,
    alt: "Uptown Charlotte’s skyline against a peach sky at dusk.",
    author: "Christian Balentine", source: "https://unsplash.com/photos/charlotte-north-carolina-skyline-at-dusk-JLBzFk7DoUg",
  },
  lights: {
    label: "Asheville, 2021",
    file: "/greenville/arboretum-winter-lights.webp", width: 1200, height: 800,
    alt: "A white reindeer outlined in lights among the trees at the North Carolina Arboretum in 2021.",
    author: "Wes McFee", source: "https://unsplash.com/photos/a-lighted-deer-in-a-yard-at-night--XLZdIErs6U",
  },
};

export default function ScenicPhoto({ scene }) {
  const [failed, setFailed] = useState(false);
  const photo = photos[scene];
  if (!photo || failed) return null;
  return (
    <figure className={styles.scenic}>
      <Image src={photo.file} width={photo.width} height={photo.height} alt={photo.alt}
        loading={scene === "falls" ? "eager" : "lazy"} sizes="(max-width: 760px) 94vw, (max-width: 1120px) 46vw, 510px"
        onError={() => setFailed(true)} />
      <figcaption>
        {photo.label} · Photo by <a href={photo.source}>{photo.author}</a> · <a href="https://unsplash.com/license">Unsplash</a>
      </figcaption>
    </figure>
  );
}
