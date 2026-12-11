import { springBreakFaqSchema } from "../../lib/springBreak";
import styles from "../guides/guides.module.css";

export default function RegionFaqBlock({ regionLabel, faq }) {
  if (!Array.isArray(faq) || !faq.length) return null;
  const schema = springBreakFaqSchema(faq);
  return (
    <section className={styles.section} aria-labelledby="sb-region-faq" data-q1-faq="">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <div className={styles.sectionHead}>
        <h2 id="sb-region-faq">Spring break in {regionLabel}: common questions</h2>
      </div>
      <div className={styles.q1FaqList}>
        {faq.map((item) => (
          <div key={item.q} className={styles.q1FaqItem}>
            <h3>{item.q}</h3>
            <p>{item.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
