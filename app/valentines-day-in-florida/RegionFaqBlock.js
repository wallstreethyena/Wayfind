import { ValentinesFaq } from "../components/ValentinesListings";
import { valentinesFaqSchema } from "../../lib/valentines";
import styles from "../guides/guides.module.css";

export default function RegionFaqBlock({ regionLabel, faq }) {
  if (!Array.isArray(faq) || !faq.length) return null;
  const schema = valentinesFaqSchema(faq);
  return (
    <section className={styles.section} aria-labelledby="vday-region-faq" data-q1-faq="">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <div className={styles.sectionHead}>
        <h2 id="vday-region-faq">Valentine&rsquo;s Day in {regionLabel}: common questions</h2>
      </div>
      <ValentinesFaq faq={faq} />
    </section>
  );
}
