// Shared heading and list controls for collection pages.
import { activeSeasonalMark, NORMAL_MARK } from "../../lib/seasonalBrand";

export function editorialHeroCss(prefix = "wf-beach-premium") {
  const P = prefix;
  return `
.${P}-wrap{box-sizing:border-box;width:min(920px,100%);margin-inline:auto;padding:16px 20px 12px;min-width:0}
.${P}-chrome{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}
.${P}-brand{display:block;width:104px;height:34px;flex:none}
.${P}-brand img{display:block;width:100%;height:100%;object-fit:contain}
.${P}-back{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 12px;border:1px solid rgba(255,255,255,.16);border-radius:999px;background:rgba(255,255,255,.05);color:#CBD5E1;font-size:13px;font-weight:650;text-decoration:none}
.${P}-back:hover{background:rgba(255,255,255,.09);color:#F1F5F9}
.${P}-chrome a:focus-visible{outline:2px solid #FBBF24;outline-offset:3px}
.${P}-panel{min-width:0;overflow-wrap:anywhere}
.${P}-panel h1{margin:0;color:#F1F5F9;font-size:clamp(26px,4vw,40px);font-weight:800;letter-spacing:-.025em;line-height:1.15}
.${P}-dek{max-width:68ch;margin:8px 0 0;color:#CBD5E1;font-size:15px;line-height:1.5}
.${P}-quick-title{margin:16px 0 8px;color:#F1F5F9;font-size:15px;font-weight:750}
.${P}-picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px 16px;margin:0}
.${P}-pick{min-width:0;border-bottom:1px solid rgba(255,255,255,.14);padding:8px 0}
.${P}-pick-label{color:#CBD5E1;font-size:12px}
.${P}-pick-name{margin:2px 0 0;color:#F1F5F9;font-size:14px;font-weight:750}
.${P}-footer{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:16px}
.${P}-footer>*{min-width:0;max-width:100%}
.${P}-trust{margin:0;color:#AEB9C8;font-size:12px;line-height:1.45}
.${P}-trust span{display:block}
@media(max-width:520px){
  .${P}-wrap{padding:12px 16px}
  .${P}-chrome{margin-bottom:14px}
}
`;
}

export default function EditorialLandingHero({
  prefix = "wf-beach-premium",
  backControl = null,
  brandHref = "/",
  backHref = "/",
  backLabel = "Wayfind",
  headlineId = "wf-editorial-title",
  headline = null,
  dekBody = null,
  quickTitle = null,
  quickPicks = [],
  actionSlot = null,
  trustLines = [],
}) {
  const P = prefix;
  const picks = Array.isArray(quickPicks) ? quickPicks : [];
  const seasonalWordmark = activeSeasonalMark() || NORMAL_MARK;
  return (
    <header className={`${P}-wrap`}>
      <div className={`${P}-chrome`}>
        {backControl || (
          <a className={`${P}-back`} href={backHref} aria-label={backLabel}>
            <span aria-hidden="true">&#8249;</span>{backLabel}
          </a>
        )}
        <a className={`${P}-brand`} href={brandHref} aria-label="Wayfind home">
          <img src={seasonalWordmark.png} alt="Wayfind" />
        </a>
      </div>
      <section className={`${P}-panel`} aria-labelledby={headlineId}>
        <h1 id={headlineId}>{headline}</h1>
        {dekBody ? <p className={`${P}-dek`}>{dekBody}</p> : null}
        {picks.length ? (
          <>
            {quickTitle ? <h2 className={`${P}-quick-title`}>{quickTitle}</h2> : null}
            <dl className={`${P}-picks`}>
              {picks.map((pick) => (
                <div className={`${P}-pick`} key={pick.label + pick.name}>
                  <dt className={`${P}-pick-label`}>{pick.label}</dt>
                  <dd className={`${P}-pick-name`}>{pick.name}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
        {actionSlot || trustLines.length ? (
          <div className={`${P}-footer`}>
            {actionSlot}
            {trustLines.length ? (
              <p className={`${P}-trust`}>
                {trustLines.map((line) => <span key={line}>{line}</span>)}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>
    </header>
  );
}
