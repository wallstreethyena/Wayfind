import GuideStandardShell, { GuideSection } from "./GuideStandardShell";
import GuideFigure from "./GuideFigure";
import { fieldArticleSections } from "./FloridaFieldArticle";
import ShareButton from "./ShareButton";
import SaveContentButton from "./SaveContentButton";
import { FIELD_ARTICLES } from "../../lib/floridaFieldArticles.js";
import { FIELD_IMAGES } from "../../lib/fieldGuideImages.js";
import { guideDayAction } from "../../lib/guideActionPlan.js";
import { SITE_URL } from "../../lib/site";
import styles from "./FloridaFieldArticle.module.css";

export function FieldGuideArticle({ slug, guide }) {
  const article = FIELD_ARTICLES[slug];
  const shareUrl = SITE_URL + "/guides/" + slug;
  const sections = fieldArticleSections(article, guide.officialAction);
  const faq = Array.isArray(article?.faq) ? article.faq : [];
  const extraLd = faq.length ? [{
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  }] : [];
  const introNode = article?.quickSummary ? (
    <>
      <section className={styles.quickAnswer} data-q1-answer-box="" aria-label="Quick answer">
        <strong>Quick answer</strong>
        <p>{article.quickSummary}</p>
      </section>
      <p className="wf-guide-intro" data-editorial-summary="">{guide.intro}</p>
    </>
  ) : guide.intro;
  const table = article?.quickTable;
  return <GuideStandardShell
    slug={slug} title={guide.title} description={guide.description} region={guide.region} category={guide.category}
    published={guide.published} updated={guide.updated} image={FIELD_IMAGES[slug]} intro={introNode}
    byline={article?.byline} editorialDisclosure={article?.disclosure}
    dayAction={guideDayAction({ slug, guide })} jumpLabel="Read the guide"
    facts={Array.isArray(article?.facts) ? { items: article.facts.map(([label, value]) => ({ label, value })) } : null}
    extraLd={extraLd}
    actions={<><SaveContentButton id={`guide:${slug}`} type="guide" title={guide.title} image={FIELD_IMAGES[slug]?.src || null} url={shareUrl} /><ShareButton url={shareUrl} title={guide.title} text={guide.title} event="guide_share" meta={{ slug, region: guide.region, placement: "hero" }} /></>}
    contents={sections.map(({ id, title }) => ({ href: "#" + id, label: title }))}
  >
    <div className={styles.article}>
      <GuideFigure image={FIELD_IMAGES[slug]} role="pick" />
      {table && Array.isArray(table.columns) && Array.isArray(table.rows) && table.rows.length ? (
        <section className={styles.tableSection} aria-labelledby="q1-quick-facts-table">
          <h2 id="q1-quick-facts-table" className={styles.tableHeading}>{table.caption}</h2>
          <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
            <table className={styles.quickTable} data-q1-table="">
              <caption className={styles.srOnly}>{table.caption}</caption>
              <thead>
                <tr>{table.columns.map((col) => <th key={col} scope="col">{col}</th>)}</tr>
              </thead>
              <tbody>
                {table.rows.map((row, idx) => (
                  <tr key={row[0] || idx}>
                    {row.map((cell, cIdx) => cIdx === 0 ? <th key={cIdx} scope="row">{cell}</th> : <td key={cIdx}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {sections.map(({ id, title, body }, i) =>
        <GuideSection key={id} index={i + 1} id={id} title={title}>{body}</GuideSection>)}
      {faq.length ? (
        <section id="visit-faq" className={styles.faqSection} data-q1-faq="" aria-labelledby="visit-faq-heading">
          <h2 id="visit-faq-heading">Questions people ask</h2>
          {faq.map((item) => (
            <div key={item.q} className={styles.faqItem}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </div>
          ))}
        </section>
      ) : null}
    </div>
    <ShareButton url={shareUrl} title={guide.title} text={guide.title} event="guide_share" meta={{ slug, region: guide.region, placement: "footer" }} />
  </GuideStandardShell>;
}
