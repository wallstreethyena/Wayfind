"use client";

import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-holiday-quick-links{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0}
.wf-holiday-quick-links a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border:1px solid rgba(232,180,138,.65);border-radius:999px;color:#FFE9C8;background:#18020838;font-size:13px;font-weight:800;text-decoration:none}
.wf-holiday-quick-links a[data-holiday-tickets]{background:linear-gradient(180deg,#FFE9C8,#E8C395);border-color:#E8B48A;color:#3D0914}
.wf-holiday-quick-links a:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
[data-holiday-jump-target]{scroll-margin-top:calc(var(--wf-fixed-top,0px) + 16px)}
`;

export default function StatewideHolidayQuickLinks({ ticketsId, filtersId }) {
  function openFilters(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(filtersId);
    if (!target?.matches("button:not([disabled]), summary")) return;

    event.preventDefault();
    target.focus();
    target.click();
  }

  return (
    <nav className="wf-holiday-quick-links" aria-label="Tickets and filters">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      {ticketsId ? <a href={`#${ticketsId}`} data-holiday-tickets="">Tickets</a> : null}
      {filtersId ? <a href={`#${filtersId}`} onClick={openFilters}>Filters</a> : null}
    </nav>
  );
}
