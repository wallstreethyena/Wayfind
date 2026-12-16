import { WF_SEARCH_CSS, WF_TASTE_CSS, WF_RAIL_SECTION_CSS, WF_RAIL_COLLAPSED_CSS, WF_ASIDE_CSS } from "./css";
import { WF_RAIL_MENU_CSS } from "./railMenuCss";
import { styleHtml } from "../../lib/styleHtml.js";

// Server-only stylesheet block for the home shell. Rendered from app/page.js
// and app/p/[id]/page.js so these static CSS strings stay out of the client JS
// bundle while emitting the exact same SSR <style> tag.
export default function HomeShellStyles() {
  return (
    <style
      dangerouslySetInnerHTML={styleHtml(
        `${WF_SEARCH_CSS}${WF_TASTE_CSS}${WF_RAIL_SECTION_CSS}${WF_RAIL_COLLAPSED_CSS}${WF_ASIDE_CSS}${WF_RAIL_MENU_CSS}`
      )}
    />
  );
}
